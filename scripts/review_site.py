#!/usr/bin/env python3
"""Research bot: visits a site, checks every page against the ZPC voice and layout rules, and recommends edits.
   python3 scripts/review_site.py [URL] [--max 60] [--llm] [--model gemini-vertex] [--out reports/review.md]
Default URL is the beta. Checks run with no outside service. --llm also asks a model, through LiteLLM on localhost:4000,
for 3 to 5 edit suggestions per page (page text is public, and only that text is sent). Read-only: it never edits the site.
Needs only the Python standard library."""
import argparse, collections, datetime, html, json, os, re, sys, time, urllib.parse, urllib.request
from html.parser import HTMLParser

BANNED = [  # (pattern, why, suggestion)
 (r'\b(guarantee[sd]?|100% (safe|secure|private)|completely (safe|secure)|totally (safe|secure))\b', 'Promises safety. The voice guide says we never do.', 'Say what we help people understand or decide.'),
 (r'\bkeep(s|ing)? you safe\b|\bmake(s)? you safe\b|\bprotect(s)? you from\b', 'Implies safety as an outcome.', 'Use: helps you see more and have more say.'),
 (r'\b(hackers?|cyber ?(war|attack|crime)|dark web|big brother|sheeple)\b', 'Hacker or doom cliche.', 'Name the plain thing: a stranger, a company, a leaked list.'),
 (r'\b(leverage|synergy|empower(s|ing|ed)?|cutting[- ]edge|state[- ]of[- ]the[- ]art|robust|seamless(ly)?|game[- ]changer|unlock)\b', 'Marketing filler.', 'Use a concrete verb.'),
 (r'\b(you must|everyone should|you need to be afraid|nobody is safe|they are watching)\b', 'Fear or scolding tone.', 'Calm and plain: here is one thing you can do.'),
 (r'\b(land acknowledg|we acknowledge the land|traditional (owners|custodians))', 'Land acknowledgments were dropped on 5 Dec 2026.', 'Keep people-then-and-now, drop the acknowledgment.'),
 (r'\b(fiscal sponsor|fiscally sponsored|Inquiring Systems)\b', 'Explains structure. Say only "through ISI".', 'Use: through ISI; questions go to limicelia.org.'),
 (r'\b(\d+|a few|couple of|several) (hours?|days?|weeks?)\b(?= (of work|to build|to finish|to complete))', 'Time estimate in planning copy.', 'Use a difficulty level.'),
 (r'\bquick exit\b|\bstalkerware\b|\bsurvivor', 'Survivor or stalkerware content is parked for now.', 'Remove or move to the parked folder.'),
 (r'\bwholesome\b', 'Wholesome living is pulled back.', 'Remove unless it is clearly a hypothesis.'),
]
CLICHE_OPEN = re.compile(r'^(in today\'s|welcome to|at zen privacy collective, we)', re.I)

class P(HTMLParser):
    def __init__(s): super().__init__(); s.t=[]; s.links=[]; s.h=[]; s.imgs=[]; s.title=''; s.desc=''; s.cur=None; s.skip=0; s.main=False; s.btn=[]; s._b=None; s.inmain=0; s.card=0; s.vis=0; s.runs=[0]; s.view='sections'; s.paras=[]; s._p=None
    def handle_starttag(s,tag,a):
        a=dict(a)
        if tag in('script','style','noscript','option','select'): s.skip+=1
        if tag=='main':
            s.inmain+=1
            if a.get('data-view'): s.view=a['data-view']
            elif a.get('data-pager')=='off': s.view='plain'
        if s.inmain:
            c=a.get('class') or ''
            if re.search(r'\bcard\b|\bpath\b|\bdoor\b|\bcourse\b',c): s.card+=1
            if tag in('img','svg','table','video','canvas') or re.search(r'\b(hero|ring|sticker|mapbox|realmap|facts|deck|cards|courses|steps|doors|paths|actions)\b',c): s.vis+=1
            if 'deck' in c: s.view='deck'
            if tag=='p': s.runs[-1]+=1; s._p=''
            elif tag in('h1','h2','h3','ul','ol','table','img','svg','details','summary') or re.search(r'\bcards?\b|\bbtn\b',c): s.runs.append(0)
        if tag=='title': s.cur='title'
        if tag=='meta' and a.get('name')=='description': s.desc=a.get('content','')
        if tag=='a' and a.get('href'): s.links.append(a['href'])
        if tag in('h1','h2','h3'): s.cur=tag; s.h.append([tag,''])
        if tag=='img': s.imgs.append(a)
        if tag=='a' and 'btn' in (a.get('class') or ''): s._b=''
    def handle_endtag(s,tag):
        if tag in('script','style','noscript','option','select'): s.skip=max(0,s.skip-1)
        if tag in('p','li','h1','h2','h3','h4','div','summary','dt','dd','td','th','figcaption') and s.inmain and not s.skip: s.t.append('\n')
        if tag=='main': s.inmain=max(0,s.inmain-1)
        if tag in('title','h1','h2','h3'): s.cur=None
        if tag=='p' and s._p is not None:
            if s._p.strip(): s.paras.append(s._p.strip())
            s._p=None
        if tag=='a' and s._b is not None: s.btn.append(s._b.strip()); s._b=None
    def handle_data(s,d):
        if s.skip: return
        if s.cur=='title': s.title+=d
        elif s.cur in('h1','h2','h3'): s.h[-1][1]+=d
        if s._b is not None: s._b+=d
        if s.inmain: s.t.append(d)
        if s._p is not None and s.inmain: s._p+=d

def fetch(u):
    r=urllib.request.Request(u,headers={'User-Agent':'zpc-review-bot/1.0 (read-only, own site)'})
    with urllib.request.urlopen(r,timeout=20) as x:
        if 'text/html' not in x.headers.get('Content-Type',''): return None
        return x.read().decode('utf-8','replace')

def sentences(t): return [x.strip() for x in re.split(r'(?<=[.!?])\s+|\n+',t) if x.strip()]

def review(url,h):
    if 'http-equiv="refresh"' in h[:3000]: return [],0,'',P()   # redirect stub, nothing to review
    p=P(); p.feed(h); text=re.sub(r' *\n[\n ]*','\n',re.sub(r'[ \t]+',' ',html.unescape(' '.join(p.t)))).strip(); out=[]
    words=len(text.split())
    if words<80 and 'redirect' not in h[:2000].lower(): out.append(('thin','Page has about %d words in <main>.'%words,'Add what the visitor needs to decide or do, or fold it into a neighbor page.'))
    h1=[x for x in p.h if x[0]=='h1']
    if len(h1)!=1 and len(h1)<6: out.append(('structure','%d h1 headings.'%len(h1),'Use exactly one h1.'))
    elif len(h1[0][1].split())>14: out.append(('headline','h1 is %d words: "%s"'%(len(h1[0][1].split()),h1[0][1].strip()[:70]),'Cut to a short, plain line (under 10 words).'))
    if not p.title.strip(): out.append(('meta','No <title>.','Add one.'))
    if not p.desc: out.append(('meta','No meta description.','Add one plain sentence.'))
    elif len(p.desc)>170: out.append(('meta','Meta description is %d characters.'%len(p.desc),'Trim under 160.'))
    for i in p.imgs:
        if i.get('alt') is None: out.append(('a11y','Image without alt: %s'%(i.get('src') or '')[:60],'Add alt text, or alt="" if decorative.'))
    path=urllib.parse.urlparse(url).path
    quoted=bool(re.search(r'news|/text',path))   # headlines from other outlets are quoted, not our voice
    legal=re.search(r'(donate|funders|privacy|about|es|pide|consulting|partners|accessibility|conduct)(\.html)?/?$',path)  # legal name is needed here
    for pat,why,fix in BANNED:
        if quoted and 'safety' not in why.lower(): continue
        if legal and 'structure' in why.lower(): continue
        for m in list(re.finditer(pat,text,re.I))[:3]:
            if re.search(r"(cannot|can't|can not|never|don't|do not|nobody|not|no one|won't)\b[^.]{0,45}$",text[max(0,m.start()-60):m.start()],re.I): continue   # a denial, which is what we want
            a=max(0,m.start()-50); out.append(('voice','"%s" in: ...%s...'%(m.group(0),text[a:m.end()+50]),why+' '+fix))
    long=[s for s in sentences(text) if len(s.split())>34][:3]
    for s in long: out.append(('plain','Long sentence (%d words): "%s..."'%(len(s.split()),s[:90]),'Split it. Short, concrete sentences.'))
    for s in sentences(text)[:1]:
        if CLICHE_OPEN.search(s): out.append(('voice','Opens with a stock line: "%s"'%s[:80],'Open with the thing itself.'))
    btn=[b for b in p.btn if b]
    if len(btn)==1 and False: pass
    bad=[b for b in btn if re.fullmatch(r'(click here|read more|learn more|submit|here)',b,re.I)]
    for b in bad: out.append(('copy','Vague button: "%s"'%b,'Say what happens: "Book a class", "Read the plan".'))
    if False: out.append(('layout','%d buttons: a hanging row is likely (rule: even rows of 3 or 4).'%len(btn),'Group as 3 or 4, or split into two sets.'))
    if p.view in('scroll','deck'): p.vis+=1   # colour-tagged headings and the sideways deck are visual structure
    wall=max(p.runs or [0])
    legacy=bool(re.search(r'/(learn|text)(\.html)?/?$',urllib.parse.urlparse(url).path))   # old single-file pages, being rebuilt
    if legacy: return out,words,text,p
    if wall>=7: out.append(('look','%d paragraphs in a row with no heading, card, list or image between them.'%wall,'Break it up: a card row, a pull line, or a list.'))
    if p.vis==0 and words>150: out.append(('look','No visual element on a %d-word page (no image, card row, hero or table).'%words,'Add one: a card row, a diagram, or a colored block.'))
    if p.card>12 and p.view=='sections' and 'curriculum' not in url: out.append(('look','%d cards on a sectional page.'%p.card,'Consider the deck or compare view so the page is not one long grid.'))
    return out,words,text,p

def llm(model,url,text,rules):
    body={'model':model,'temperature':0.3,'messages':[
      {'role':'system','content':'You edit web copy for the Zen Privacy Collective: punk-zen, solarpunk, plain short sentences, concrete verbs, calm not fearful, never promise safety, pay what you can. Reply with 3 to 5 numbered edit suggestions. Each: quote the current line, then give the replacement. No preamble.'},
      {'role':'user','content':'Page: %s\nKnown issues: %s\n\nText:\n%s'%(url,'; '.join(r[1][:80] for r in rules[:6]) or 'none',text[:6000])}]}
    r=urllib.request.Request('http://localhost:4000/v1/chat/completions',data=json.dumps(body).encode(),headers={'Content-Type':'application/json','Authorization':'Bearer '+os.environ.get('LITELLM_API_KEY','sk-local')})
    try:
        with urllib.request.urlopen(r,timeout=90) as x: return json.load(x)['choices'][0]['message']['content'].strip()
    except Exception as e: return '(model call failed: %s)'%e

def grams(t,n=6):
    w=re.findall(r"[a-z0-9']+",t.lower()); return {' '.join(w[i:i+n]) for i in range(max(0,len(w)-n+1))}

def score(results,root):
    """Repetitiveness 0 to 100 (higher = more repetitive) from three parts, and a plain list of what repeats."""
    pages=[(u.replace(root,'/'),t,p) for u,_,_,t,p in results if len(t.split())>60]
    if len(pages)<3: return ['(too few pages to score repetition)','']
    G=[grams(t) for _,t,_ in pages]; cnt=collections.Counter(g for s in G for g in s)
    shared=[sum(1 for g in s if cnt[g]>=3)/max(1,len(s)) for s in G]
    text_rep=sum(shared)/len(shared)                                  # share of 6-word phrases that appear on 3+ pages
    views=collections.Counter(p.view for _,_,p in pages); view_rep=max(views.values())/len(pages)   # how many pages share one layout
    opens=collections.Counter(o for _,_,p in pages for o in {' '.join(x.split()[:2]).lower() for x in p.paras if len(x.split())>6})
    top=opens.most_common(3); open_rep=min(1,sum(c for _,c in top)/max(1,len(pages))/3)  # paragraphs that begin the same way
    sk=collections.Counter((min(p.card,9),min(len(p.h),9)//2,p.view) for _,_,p in pages); skel_rep=sum(c for c in sk.values() if c>1)/len(pages)  # pages with the same skeleton
    total=round(100*(0.30*min(1,text_rep*4)+0.30*view_rep+0.15*open_rep+0.25*skel_rep))
    L=['## Repetitiveness score: %d / 100 (higher means more repetitive; under 40 is healthy)'%total,'',
       '| Part | Reading |','|---|---|',
       '| Repeated phrases | %d%% of 6-word phrases appear on 3 or more pages |'%round(text_rep*100),
       '| Same layout | %d%% of pages use the "%s" view (%s) |'%(round(view_rep*100),views.most_common(1)[0][0],', '.join('%s %d'%kv for kv in views.most_common())),
       '| Same openings | top paragraph openers: %s |'%'; '.join('"%s" on %d pages'%kv for kv in top),
       '| Same skeleton | %d%% of pages share a card/heading/view shape with another page |'%round(skel_rep*100),'']
    rep=[g for g,c in cnt.most_common(400) if c>=4][:8]
    if rep: L+=['**Most repeated phrases:** '+'; '.join('"%s" (%d pages)'%(g,cnt[g]) for g in rep),'']
    L+=['**Look and feel by page:** view / cards / visual elements / headings','']
    L+=['- %s: %s / %d / %d / %d'%(n,p.view,p.card,p.vis,len(p.h)) for n,_,p in sorted(pages,key=lambda x:x[2].vis)[:10]]
    return L+['']

def main():
    ap=argparse.ArgumentParser(); ap.add_argument('url',nargs='?',default='https://zenprivacycollective.org/beta/'); ap.add_argument('--max',type=int,default=60)
    ap.add_argument('--llm',action='store_true'); ap.add_argument('--model',default='gemini-vertex'); ap.add_argument('--out',default='reports/review-%s.md'%datetime.date.today().isoformat())
    a=ap.parse_args(); base=urllib.parse.urlparse(a.url); root=a.url if a.url.endswith('/') else a.url.rsplit('/',1)[0]+'/'
    seen=set(); q=collections.deque([a.url]); results=[]; broken=[]
    while q and len(seen)<a.max:
        u=q.popleft().split('#')[0]
        if u in seen: continue
        seen.add(u)
        try: h=fetch(u)
        except Exception as e: broken.append((u,str(e)[:60])); continue
        if h is None: continue
        iss,words,text,p=review(u,h); results.append((u,iss,words,text,p))
        for l in p.links:
            n=urllib.parse.urljoin(u,l).split('#')[0]; pr=urllib.parse.urlparse(n)
            if pr.netloc==base.netloc and n.startswith(root.rstrip('/')) and not re.search(r'\.(pdf|png|jpg|svg|ics|json|xml|css|js|webp|txt|zip)$',pr.path) and n not in seen: q.append(n)
        time.sleep(0.4)
    tally=collections.Counter(c for _,i,_,_,_ in results for c,_,_ in i)
    L=['# Site review, %s'%datetime.date.today().isoformat(),'','Start: %s. Pages visited: %d. Read-only; nothing was changed.'%(a.url,len(results)),'']
    L+=score(results,root)
    L+=['**Issue counts:** '+(', '.join('%s %d'%(k,v) for k,v in tally.most_common()) or 'none'),'']
    if broken: L+=['## Pages that did not load']+['- %s (%s)'%b for b in broken]+['']
    for u,iss,words,text,_p in sorted(results,key=lambda r:-len(r[1])):
        L+=['## %s'%u.replace(root,'/'),'%d words, %d findings.'%(words,len(iss)),'']
        for c,what,fix in iss: L.append('- **%s:** %s  \n  Edit: %s'%(c,what,fix))
        if a.llm:
            L+=['','Model suggestions (%s):'%a.model,'',llm(a.model,u,text,iss)]
        L.append('')
    os.makedirs(os.path.dirname(a.out) or '.',exist_ok=True); open(a.out,'w').write('\n'.join(L))
    print('pages %d, findings %d -> %s'%(len(results),sum(len(i) for _,i,_,_,_ in results),a.out)); print(dict(tally))
main()
