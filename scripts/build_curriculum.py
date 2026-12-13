#!/usr/bin/env python3
"""Builds curriculum.html from data/catalog.json, data/course-samples.json, data/titles.json, data/levels.json.
   python3 scripts/build_curriculum.py   (run from the repo root)"""
import json,re,html
R=lambda f:json.load(open('data/'+f))
cat,smp,tit,lv=R('catalog.json'),R('course-samples.json'),R('titles.json'),R('levels.json')
det=R('course-details.json')['courses']; ext=R('outside-training.json')['resources']; gb=R('givebutter.json')
# descriptions the sample file does not have yet (plain words, to be reviewed)
EXTRA={'office-hours':('Bring a question about a phone, an account or something odd you saw. We take them one at a time.','An answer, or a clear next step.'),
 's5-org':('How a group can set a few simple rules about the tools, accounts and information it shares.','A short written agreement your group will keep.'),
 'a-holiday-gadgets':('Smart toys, kids\' watches and first phones: what they collect, and what to check before you give one.','A short checklist for the gift you are about to buy.'),
 'a-shared-drives':('Who can open the files your group shares, and how to tighten it without making it hard to use.','A shared drive set up so only the right people can open it.')}
courses={c['id']:c for c in cat['courses'] if c['layer']<4}
e=html.escape
def lvl_pips(l):
    n={"beginner":1,"intermediate":2,"advanced":3}.get(l or "",1)
    return "".join('<b class="on"></b>' if k<n else "<b></b>" for k in range(3))

def tier(c):
    t='dropin' if c['layer']==1 else 'special' if (c.get('expert') or (c.get('kit') or 0)>=500) else 'course'
    return cat['tiers'][t]
def hrs(h): return '1 hour' if h==1 else f'{h:g} hours'
def ul(items): return '<ul>'+''.join(f'<li>{e(x)}</li>' for x in items)+'</ul>' if items else ''
def card(i,pname=''):
    c=courses[i]; d=smp['courses'].get(i) or EXTRA.get(i); v=lv['courses'].get(i,{}); t=tier(c); x=det.get(i,{})
    name=tit['names'].get(i,c['title']); who='Two teachers and a guest expert' if c.get('expert') else 'Two teachers' if c['fac']>1 else 'One teacher'
    kind='Drop-in' if c['layer']==1 else 'Course'
    level=lv['levels'].get(v.get('level'),'')
    chips=''.join(f'<span class="chip">{e(q)}</span>' for q in [level,hrs(c['hrs']),f"up to {c['cap']} people",kind] if q)
    skip=x.get('skip_if') or []
    skiptag=f'<p class="skip-tag"><span class="chip skip">Skip if</span> {e(skip[0])}</p>' if skip else ''
    more=[]
    bring=(x.get('hardware') or [])+(x.get('software') or [])+(x.get('accounts') or [])
    if x.get('hardware'): more.append('<h4>Bring</h4>'+ul(x['hardware']))
    if x.get('software'): more.append('<h4>Software</h4>'+ul(x['software']))
    if x.get('accounts'): more.append('<h4>Accounts and logins</h4>'+ul(x['accounts']))
    if skip: more.append('<h4>You can skip this one if</h4><p>Every one of these is true for you:</p>'+ul(skip))
    if x.get('note'): more.append(f'<p class="small">{e(x["note"])}</p>')
    more.append(f'<p class="small">Full title: {e(c["title"])}. {who}. Pay what you can: suggested ${t["suggested"]}, from ${t["minimum"]}.</p>')
    hay=' '.join([name,c['title'],d[0],d[1],level,pname,x.get('tags',''),kind]+bring).lower()
    pid=v.get('path','')
    return (f'<li class="course" id="{i}" data-path="{pid or 'single'}" data-level="{e(v.get('level') or '')}" data-kind="{kind.lower()}" data-id="{i}" data-name="{e(name)}" data-search="{e(hay)}"><div class="ch"><h3><button type="button" class="c-toggle" aria-expanded="false" aria-controls="cb-{i}">{e(name)}<span class="lvl" role="img" aria-label="Level: {e(v.get('level') or '')}">{lvl_pips(v.get('level'))}</span></button></h3><p class="chips">{chips}</p>'
            f'<button type="button" class="party-add" aria-pressed="false">Add to learning party</button></div>'
            f'<div class="cb" id="cb-{i}" hidden><p>{e(d[0])}</p><p class="leave"><strong>You leave with:</strong> {e(d[1])}</p>{skiptag}'
            f'<details class="more"><summary>What to bring, and who can skip it</summary><div class="more-body">{"".join(more)}</div></details></div></li>')
paths=lv['paths']; sections=[]; used=set()
for pid,pname in paths.items():
    steps=sorted([(x['order'],i) for i,x in lv['courses'].items() if x.get('path')==pid and i in courses])
    if steps:
        sections.append((pid,pname,[i for _,i in steps])); used|={i for _,i in steps}
rest=[i for i in courses if i not in used]
sections.append(('single','Stand-alone sessions',rest))
intro={'foundations':'Start here. Each step builds on the one before, and you can come to just one.','family':'For the people you live with: parents, teens, kids and gifts.','groups':'For organizers, co-ops and teams who share tools and information.','ai':'What chatbots, deepfakes and AI tools do with what you give them. <a href="ai.html">What we think about AI</a>.','higher-risk':'For people whose work or situation puts them at more risk. These move faster and often have a guest expert.','single':'Useful on their own, with no prerequisite. Come once, or try several.'}

import sys; sys.path.insert(0,'scripts')
import metro_html
def metro_data():
    ml=R('map-labels.json'); SH=ml['short']; LM=ml['lines']
    order=['foundations','family','ai','groups','higher-risk']; cols=['sky','rose','violet','leaf','lamp']
    lvn={'beginner':1,'intermediate':2,'advanced':3}
    lines=[];stops={};row=0
    for k,pid in enumerate(order):
        ids=[i for _,i in sorted((x['order'],i) for i,x in lv['courses'].items() if x.get('path')==pid and i in courses)]
        if not ids: continue
        lines.append({'id':pid,'name':paths[pid],'color':cols[k],'stops':ids})
        for n,i in enumerate(ids):
            c=courses[i]; nm=tit['names'].get(i,c['title'])
            stops[i]={'t':nm,'s':SH.get(i,nm),'x':n,'y':row,'lv':lvn.get(lv['courses'][i].get('level'),1),'m':hrs(c['hrs']),'href':'#'+i,'cta':'See this class'}
        tot=sum(courses[j]['hrs'] for j in ids); lvs=[k for k in ('beginner','intermediate','advanced') if any(lv['courses'][j].get('level')==k for j in ids)]
        span='all '+lvs[0] if len(lvs)==1 else lvs[0]+' to '+lvs[-1]
        lines[-1].update({'start':LM[pid]['start'],'who':LM[pid]['who'],'note':f"{len(ids)} sessions, about {tot:g} hours, {span}. Start here if {LM[pid]['who']}."+(' '+LM[pid]['extra'] if LM[pid].get('extra') else '')})
        row+=1
    solo=[i for i in courses if i not in stops]
    if solo:
        lines.append({'id':'single','name':'Single sessions','color':'grey','dash':True,'stops':solo,'note':f'{len(solo)} single sessions. Come to one, no path needed.'})
        for n,i in enumerate(solo):
            c=courses[i]; nm=tit['names'].get(i,c['title'])
            stops[i]={'t':nm,'s':SH.get(i,nm),'x':n,'y':row,'lv':lvn.get(lv['courses'].get(i,{}).get('level'),1),'m':hrs(c['hrs']),'href':'#'+i,'cta':'See this class'}
        row+=1
    ML=R('map-layout.json')
    links=[k for k in ML['crossings'] if k[0] in stops and k[1] in stops]   # editorial (data/map-layout.json): classes that also fit another line, with the reason
    inx={x for k in links for x in k[:2]}; lvk={'beginner':1,'intermediate':2,'advanced':3}
    nodes={}; ow={r['name']:r['url'] for r in ext}
    for nid,nd in ML['nodes'].items():
        ss=nd['sessions']; one=nd['t'].startswith('@')
        if not ss:
            nodes[nid]={'t':nd['t'],'s':nd['s'],'sessions':[],'pos':nd['pos'],'lab':nd['lab'],'line':nd['line'],'kind':'habit','note':nd['note'],'habits':nd['habits'],'dims':nd['dims'],'lv':0}
            continue
        nodes[nid]={'t':tit['names'].get(ss[0],courses[ss[0]]['title']) if one else nd['t'],'s':SH.get(ss[0],tit['names'].get(ss[0],'')) if one else nd['s'],'sessions':ss,'pos':nd['pos'],'lab':nd['lab'],'line':nd['line'],
          'lv':max(lvn.get(lv['courses'][i].get('level'),1) for i in ss)}
        if any(i in inx for i in ss): nodes[nid]['also']=1
        nodes[nid]['habits']=nd.get('habits',[]); nodes[nid]['dims']=nd.get('dims',[])
        if nd.get('journey'): nodes[nid]['journey']=nd['journey']
    for L in lines:
        if L['id'] in ML['lines']: L.update({k:ML['lines'][L['id']][k] for k in ('pts','badge','nodes','tag') if k in ML['lines'][L['id']]})
    lib=json.load(open('data/library.json')); smap={}
    for sh in lib['shelves']:
        for bk in sh['books']:
            for key,sid in ML['stories'].items():
                if bk['title'].startswith(key): smap.setdefault(sid,[]).append({'t':bk['title'],'href':'library.html#'+re.sub(r'[^a-z0-9]+','-',bk['title'].lower()).strip('-')})
    def story(t):
        for sh in lib['shelves']:
            for bk in sh['books']:
                if bk['title'].startswith(t): return {'t':bk['title'],'href':'library.html#'+re.sub(r'[^a-z0-9]+','-',bk['title'].lower()).strip('-')}
        print('JOURNEY STORY NOT FOUND',t)
    for nid,nd in nodes.items():
        j=nd.get('journey')
        if j:
            j['notice']=story(j['notice']) if j.get('notice') else None; j['deeper']=[{'t':x,'href':ow[x]} for x in j['deeper'] if x in ow]
        elif nd['sessions']:
            i0=nd['sessions'][0]; leave=(smp['courses'].get(i0) or EXTRA.get(i0) or ['',''])[1]
            nd['journey']={'notice':(smap.get(i0) or [None])[0],'try':'Come to this session.','keep':('You leave with: '+leave[0].lower()+leave[1:]) if leave else '','deeper':[]}
    miss=[k for k in ML['stories'] if not any(b['title'].startswith(k) for sh in lib['shelves'] for b in sh['books'])]
    if miss: print('STORY NOT FOUND',miss)
    res={'ideas':ML['ideas'],'starts':ML['starts'],'layout':ML['layout'],'nodes':nodes,'joins':ML['joins'],'tray':ML['tray'],'stories':smap,'lines':lines,'stops':stops,'links':links,'cols':max(len(l['stops']) for l in lines),'rows':row,'rowLabels':True,'lv':True,'lvNames':['','Beginner','Intermediate','Advanced'],'label':'Map of the curriculum: each line is a pathway, each stop a stage or class'}
    return {**res,'lines':lines,'stops':stops,'links':links,'cols':max(len(l['stops']) for l in lines),'rows':row,'rowLabels':True,'lv':True,'lvNames':['','Beginner','Intermediate','Advanced'],'label':'Map of the curriculum: each line is a pathway, each stop a stage or class','empty':'Pick a stop to see the class, then open it in the list below.'}

pathbtns=''.join(f'<button type="button" class="btn alt" data-f="path" data-v="{p}" aria-pressed="false">{e(n)}</button>' for p,n,_ in sections)
body=''.join(f'<h2 id="{p}">{e(n)}</h2><p>{intro.get(p,"")}</p><ol class="courses">'+''.join(card(i,n) for i in ids)+'</ol>' for p,n,ids in sections if ids)
a=open('about.html').read(); head=a[:a.index('<main')]; foot=a[a.index('</main>'):]
head=re.sub(r'<title>.*?</title>','<title>Curriculum: Zen Privacy Collective</title>',head,count=1,flags=re.S)
head=re.sub(r'<meta name="description" content="[^"]*">','<meta name="description" content="Every class we teach, grouped by what you want to do: everyday foundations, families, groups, AI and your data, and higher-risk situations. Pay what you can.">',head,count=1)
head=re.sub(r'<link rel="canonical" href="[^"]*">','<link rel="canonical" href="https://zenprivacycollective.org/curriculum">',head)
n=len(courses)
book=gb.get('partyBookingUrl','').strip()
book_html=(f'<p class="book"><a class="btn" href="{e(book)}" rel="noopener noreferrer">Support a learning party</a> Pay what you can. Our Givebutter page handles the gift for ISI; it is not a booking calendar yet. Tell us your classes in the email below so we can plan them with you.</p>' if book else '')
send_cls=' alt' if book else ''
ext_html=''.join(f'<li class="res" data-search="{e((r["name"]+" "+r["what"]+" "+r["tags"]).lower())}"><a href="{e(r["url"])}" rel="noopener"><strong>{e(r["name"])}</strong></a> <span class="chip">{e(r["kind"].capitalize())}</span><br>{e(r["what"])}</li>' for r in ext)
main=f'''<main id="content" data-pager="off" data-view="list">
<h1>What we teach</h1>
<p class="lede">{n} classes, grouped by what you want to do. Start with one that fits what has been bothering you. Every class is pay what you can, and no one is turned away.</p>
<p class="small">These are examples of what could run, not a schedule. Dates are posted when enough people ask. <a href="ask.html">Ask for a seat</a>.</p>
{metro_html.section('map-h','See where each pathway leads','See every pathway at once. Press a line to follow it on its own, or pick a stop to see what it is.',metro_data())}
<div class="gh"><h2 id="narrow-h">Narrow the list</h2><p>Search, or press the buttons below. The list underneath updates as you go.</p></div>
<section class="tools" aria-label="Find a class">
<label class="f" for="cq">Search the classes</label>
<input type="search" id="cq" placeholder="Try passkeys, scams, Signal, kids, AI" autocomplete="off" maxlength="60">
<p id="cstatus" class="small" role="status" aria-live="polite"></p>
</section>
<section class="filters" aria-label="Filter the classes">
<p class="f">Tune the list: what it is about</p>
<div class="flt flt3">{pathbtns}</div>
<p class="f">Set the level: how much you know already</p>
<div class="flt flt4"><button type="button" class="btn alt" data-f="level" data-v="beginner" aria-pressed="false">Beginner</button><button type="button" class="btn alt" data-f="level" data-v="intermediate" aria-pressed="false">Intermediate</button><button type="button" class="btn alt" data-f="level" data-v="advanced" aria-pressed="false">Advanced</button><button type="button" class="btn" id="flt-clear">Clear filters</button></div>
<p class="f">How it runs, and the list</p>
<div class="flt flt4"><button type="button" class="btn alt" data-f="kind" data-v="drop-in" aria-pressed="false">Drop-in</button><button type="button" class="btn alt" data-f="kind" data-v="course" aria-pressed="false">Course</button><button type="button" class="btn alt" id="exp-all">Open every class</button><button type="button" class="btn alt" id="col-all">Close every class</button></div>
</section>
<p class="small">Planning for a group? Press "Add to learning party" on any class, then <a href="#party">plan your party</a>.</p>
<div class="gh"><h2 id="pick-h">Pick a session</h2><p>Open a row to see what it covers and what you leave with. Press Add to start a learning party.</p></div>
{body}
<details class="party fold" id="party">
<summary><h2 id="party-h">Plan a learning party</h2><span class="fold-note" id="party-note">Optional. Pick classes for your group.</span></summary>
<p>A learning party is a class, or a short series, picked for your group: a family, a co-op, a team, a congregation, a classroom. Choose your own classes below, or start from a ready-made path.</p>
<div class="actions presets"><button type="button" class="btn alt" data-tree="foundations">Everyday foundations</button><button type="button" class="btn alt" data-tree="family">Families and home</button><button type="button" class="btn alt" data-tree="groups">Groups and co-ops</button><button type="button" class="btn alt" data-tree="ai">AI and your data</button></div>
<div class="party-box"><p id="party-empty">Nothing picked yet. Press "Add to learning party" on any class, or start from a path.</p><ol id="party-list" class="party-list"></ol>
<label class="f" for="pg">Your group, and how many people</label><input type="text" id="pg" maxlength="100" autocomplete="off" placeholder="For example, Maple Street tenants, about 15 people">
{book_html}<p><a class="btn{send_cls}" id="party-send" href="mailto:hello@zenprivacycollective.org?subject=Learning%20party">Ask us about this party</a> <button type="button" class="btn alt" id="party-clear">Clear</button></p>
<p class="small">Nothing is saved or sent from this page. The button opens an email draft for you to read and send. Organizations can book parties as <a href="consulting.html#party">training</a>.</p></div>
</details>
<details class="fold" id="elsewhere">
<summary><h2 id="else-h">Learn right now</h2><span class="fold-note">Free places to start today, run by other people.</span></summary>
<p>Don't want to wait for a live class? These are good places to start today. They are run by other people, so check each site's own privacy practices, and a link here is not a partnership.</p>
<ul class="elsewhere">{ext_html}</ul>
<p id="enone" class="small" hidden>Nothing outside matches that search.</p></details>
<p id="cnone" class="small" hidden>No class matches that. <a href="ask.html#pollform">Tell us what to teach</a>.</p>
<div class="actions"><a class="btn" href="ask.html">Ask for a seat</a><a class="btn alt" href="learn.html#quiz">Take the quiz</a><a class="btn alt" href="ask.html#pollform">Tell us what to teach</a></div>
<script src="curriculum.js" defer></script>
'''
head,foot=metro_html.wire(head,foot)
head,foot=metro_html.wire_views(head,foot)
open('curriculum.html','w').write(head+main+foot); print(n,'courses',[(p,len(i)) for p,_,i in sections])
