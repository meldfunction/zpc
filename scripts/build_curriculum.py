#!/usr/bin/env python3
"""Builds curriculum.html from data/catalog.json, data/course-samples.json, data/titles.json, data/levels.json.
   python3 scripts/build_curriculum.py   (run from the repo root)"""
import json,re,html
R=lambda f:json.load(open('data/'+f))
cat,smp,tit,lv=R('catalog.json'),R('course-samples.json'),R('titles.json'),R('levels.json')
# descriptions the sample file does not have yet (plain words, to be reviewed)
EXTRA={'office-hours':('Bring a question about a phone, an account or something odd you saw. We take them one at a time.','An answer, or a clear next step.'),
 's5-org':('How a group can set a few simple rules about the tools, accounts and information it shares.','A short written agreement your group will keep.'),
 'a-holiday-gadgets':('Smart toys, kids\' watches and first phones: what they collect, and what to check before you give one.','A short checklist for the gift you are about to buy.'),
 'a-shared-drives':('Who can open the files your group shares, and how to tighten it without making it hard to use.','A shared drive set up so only the right people can open it.')}
courses={c['id']:c for c in cat['courses'] if c['layer']<4}
e=html.escape
def tier(c):
    t='dropin' if c['layer']==1 else 'special' if (c.get('expert') or (c.get('kit') or 0)>=500) else 'course'
    return cat['tiers'][t]
def hrs(h): return '1 hour' if h==1 else f'{h:g} hours'
def card(i):
    c=courses[i]; d=smp['courses'].get(i) or EXTRA.get(i); v=lv['courses'].get(i,{}); t=tier(c)
    name=tit['names'].get(i,c['title']); who='Two facilitators and a guest expert' if c.get('expert') else 'Two facilitators' if c['fac']>1 else 'One facilitator'
    kind='Drop-in' if c['layer']==1 else 'Course'
    chips=''.join(f'<span class="chip">{e(x)}</span>' for x in [lv['levels'].get(v.get('level'),''),hrs(c['hrs']),f"up to {c['cap']} people",kind] if x)
    return (f'<li class="course"><div class="ch"><h3>{e(name)}</h3><p class="chips">{chips}</p></div>'
            f'<div class="cb"><p>{e(d[0])}</p><p class="leave"><strong>You leave with:</strong> {e(d[1])}</p>'
            f'<p class="small">{e(c["title"])}. {who}. Pay what you can: suggested ${t["suggested"]}, from ${t["minimum"]}.</p></div></li>')
paths=lv['paths']; sections=[]; used=set()
for pid,pname in paths.items():
    steps=sorted([(x['order'],i) for i,x in lv['courses'].items() if x.get('path')==pid and i in courses])
    if steps:
        sections.append((pid,pname,[i for _,i in steps])); used|={i for _,i in steps}
rest=[i for i in courses if i not in used]
sections.append(('single','Stand-alone sessions',rest))
intro={'foundations':'Start here. Each step builds on the one before, and you can come to just one.','family':'For the people you live with: parents, teens, kids and gifts.','groups':'For organizers, co-ops and teams who share tools and information.','ai':'What chatbots, deepfakes and AI tools do with what you give them.','higher-risk':'For people whose work or situation puts them at more risk. These move faster and often have a guest expert.','single':'Useful on their own, with no prerequisite. Come once, or try several.'}
jump=''.join(f'<a class="btn alt" href="#{p}">{e(n)}</a>' for p,n,_ in sections)
body=''.join(f'<h2 id="{p}">{e(n)}</h2><p>{intro.get(p,"")}</p><ol class="courses">'+''.join(card(i) for i in ids)+'</ol>' for p,n,ids in sections if ids)
a=open('about.html').read(); head=a[:a.index('<main')]; foot=a[a.index('</main>'):]
head=re.sub(r'<title>.*?</title>','<title>Curriculum: Zen Privacy Collective</title>',head,count=1,flags=re.S)
head=re.sub(r'<meta name="description" content="[^"]*">','<meta name="description" content="Every class we teach, grouped by what you want to do: everyday foundations, families, groups, AI and your data, and higher-risk situations. Pay what you can.">',head,count=1)
head=re.sub(r'<link rel="canonical" href="[^"]*">','<link rel="canonical" href="https://zenprivacycollective.org/curriculum">',head)
n=len(courses)
main=f'''<main id="content">
<p class="eyebrow">Curriculum</p>
<h1>What we teach</h1>
<p class="lede">{n} classes, grouped by what you want to do. Start with one that fits what has been bothering you. Every class is pay what you can, and no one is turned away.</p>
<p class="small">These are examples of what could run, not a schedule. Dates are posted when enough neighbors ask. <a href="ask.html">Ask for a seat</a>.</p>
<div class="actions jump">{jump}</div>
{body}
<div class="actions"><a class="btn" href="ask.html">Ask for a seat</a><a class="btn alt" href="learn.html#quiz">Take the quiz</a><a class="btn alt" href="your-city.html">Tell us what to teach</a></div>
'''
open('curriculum.html','w').write(head+main+foot); print(n,'courses',[(p,len(i)) for p,_,i in sections])
