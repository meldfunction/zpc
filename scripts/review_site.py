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
    def __init__(s): super().__init__(); s.t=[]; s.links=[]; s.h=[]; s.imgs=[]; s.title=''; s.desc=''; s.cur=None; s.skip=0; s.main=False; s.btn=[]; s._b=None; s.inmain=0
    def handle_starttag(s,tag,a):
        a=dict(a)
        if tag in('script','style','noscript'): s.skip+=1
        if tag=='main': s.inmain+=1
        if tag=='title': s.cur='title'
        if tag=='meta' and a.get('name')=='description': s.desc=a.get('content','')
        if tag=='a' and a.get('href'): s.links.append(a['href'])
        if tag in('h1','h2','h3'): s.cur=tag; s.h.append([tag,''])
        if tag=='img': s.imgs.append(a)
        if tag=='a' and 'btn' in (a.get('class') or ''): s._b=''
    def handle_endtag(s,tag):
        if tag in('script','style','noscript'): s.skip=max(0,s.skip-1)
        if tag=='main': s.inmain=max(0,s.inmain-1)
        if tag in('title','h1','h2','h3'): s.cur=None
        if tag=='a' and s._b is not None: s.btn.append(s._b.strip()); s._b=None
    def handle_data(s,d):
        if s.skip: return
        if s.cur=='title': s.title+=d
        elif s.cur in('h1','h2','h3'): s.h[-1][1]+=d
        if s._b is not None: s._b+=d
        if s.inmain: s.t.append(d)

def fetch(u):
    r=urllib.request.Request(u,headers={'User-Agent':'zpc-review-bot/1.0 (read-only, own site)'})
    with urllib.request.urlopen(r,timeout=20) as x:
        if 'text/html' not in x.headers.get('Content-Type',''): return None
        return x.read().decode('utf-8','replace')

def sentences(t): return [x.strip() for x in re.split(r'(?<=[.!?])\s+',t) if x.strip()]

def review(url,h):
    p=P(); p.feed(h); text=re.sub(r'\s+',' ',html.unescape(' '.join(p.t))).strip(); out=[]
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
    quoted='news' in path   # headlines from other outlets are quoted, not our voice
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
    return out,words,text,p

def llm(model,url,text,rules):
    body={'model':model,'temperature':0.3,'messages':[
      {'role':'system','content':'You edit web copy for the Zen Privacy Collective: punk-zen, solarpunk, plain short sentences, concrete verbs, calm not fearful, never promise safety, pay what you can. Reply with 3 to 5 numbered edit suggestions. Each: quote the current line, then give the replacement. No preamble.'},
      {'role':'user','content':'Page: %s\nKnown issues: %s\n\nText:\n%s'%(url,'; '.join(r[1][:80] for r in rules[:6]) or 'none',text[:6000])}]}
    r=urllib.request.Request('http://localhost:4000/v1/chat/completions',data=json.dumps(body).encode(),headers={'Content-Type':'application/json','Authorization':'Bearer '+os.environ.get('LITELLM_API_KEY','sk-local')})
    try:
        with urllib.request.urlopen(r,timeout=90) as x: return json.load(x)['choices'][0]['message']['content'].strip()
    except Exception as e: return '(model call failed: %s)'%e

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
        iss,words,text,p=review(u,h); results.append((u,iss,words,text))
        for l in p.links:
            n=urllib.parse.urljoin(u,l).split('#')[0]; pr=urllib.parse.urlparse(n)
            if pr.netloc==base.netloc and n.startswith(root.rstrip('/')) and not re.search(r'\.(pdf|png|jpg|svg|ics|json|xml|css|js|webp|txt|zip)$',pr.path) and n not in seen: q.append(n)
        time.sleep(0.4)
    tally=collections.Counter(c for _,i,_,_ in results for c,_,_ in i)
    L=['# Site review, %s'%datetime.date.today().isoformat(),'','Start: %s. Pages visited: %d. Read-only; nothing was changed.'%(a.url,len(results)),'']
    L+=['**Issue counts:** '+(', '.join('%s %d'%(k,v) for k,v in tally.most_common()) or 'none'),'']
    if broken: L+=['## Pages that did not load']+['- %s (%s)'%b for b in broken]+['']
    for u,iss,words,text in sorted(results,key=lambda r:-len(r[1])):
        L+=['## %s'%u.replace(root,'/'),'%d words, %d findings.'%(words,len(iss)),'']
        for c,what,fix in iss: L.append('- **%s:** %s  \n  Edit: %s'%(c,what,fix))
        if a.llm:
            L+=['','Model suggestions (%s):'%a.model,'',llm(a.model,u,text,iss)]
        L.append('')
    os.makedirs(os.path.dirname(a.out) or '.',exist_ok=True); open(a.out,'w').write('\n'.join(L))
    print('pages %d, findings %d -> %s'%(len(results),sum(len(i) for _,i,_,_ in results),a.out)); print(dict(tally))
main()
