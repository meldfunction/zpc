#!/usr/bin/env python3
"""Builds guide.html ("Start where you are") from partners.html shell.
   python3 scripts/build_guide.py && python3 scripts/postprocess_site.py"""
import re,html
e=html.escape
src=open('partners.html').read()
head=src[:src.index('<main')]; foot=src[src.index('</main>')+len('</main>'):]
head=re.sub(r'<title>.*?</title>','<title>Start where you are: Zen Privacy Collective</title>',head,count=1,flags=re.S)
head=re.sub(r'<meta name="description" content="[^"]*">','<meta name="description" content="Seven steps from noticing your tech to questioning the age we live in, and the practice families that run through them. Start where you are.">',head,count=1)
foot=foot.replace('</body>','<script src="zdog.min.js" defer></script>\n<script src="guide.js" defer></script>\n</body>',1)
START=[('Out of the box','"I use what came with it."','Level 1','Level 2'),
 ('Worried or burned','"I got scammed, or I am afraid to."','Level 1','Level 5, because recovery comes first'),
 ('Looking after others','Parent, caregiver, or group leader','Level 2','Level 4'),
 ('Tinkerer','"I like fixing things."','Level 3','Level 5'),
 ('Tech-immersed','"I live in it, and I wonder."','Level 7','Level 6')]
LEV=[
 ('Notice','See what your technology asks of you and what it does to you. No new tools.','The pause. A permissions walk. Notifications off.',[('Try it now on the Home','./#try')]),
 ('Have less','Second-hand, a basic phone, fewer accounts, a lower digital presence, a shared shed. For many people this is half the battle.','Delete one account. Try a basic phone for a weekend. Borrow before you buy.',[('Dumb phones and minimalism','tech-shed.html#dumb'),('Repair and reuse','tech-shed.html#repair')]),
 ('Choose better tools','Swap one default for a better fit, with the trade-offs in view.','A password manager. Private messaging. A tracker blocker. A backup.',[('Passwords and keys','tech-shed.html#pw'),('Browsers','tech-shed.html#browse'),('Messages','tech-shed.html#msg')]),
 ('Tend it together','Make the choices with other people: a family agreement, a shared vault, someone to call.','Set up a relative\'s phone with them. Agree a family code word for scam calls.',[('Community tech','tech-shed.html#comm')]),
 ('In a pinch','Set up secure tech quickly: a new device, a borrowed one, after a breach, while travelling, in an outage. A deeper skill, and best practiced before you need it.','Recover an account without your phone. Rehearse a day offline.',[('Help and reporting','tech-shed.html#help'),('Power and offline','tech-shed.html#power')]),
 ('Understand and defend','Learn how attackers and manipulative designs work, so you recognize a new version of an old trick, and help others do the same.','Take apart a fake bank text: why it feels urgent, what it asks for, where you would stop.',[('Tech partners','partners.html#tech')]),
 ('Question the techgeist','Wake up inside the age you live in. You cannot step outside it, but you can see its seams, ask what technology is for and who it serves, choose what to plug into, and unplug on purpose when "no" is the answer. Look at the assumption that everything should be AI. This is wider, not higher.','Read, talk, and sit with it. Ask the calm tech question of any tool.',[('The techgeist','about.html#techgeist'),('Calm tech','tech-shed.html#calm'),('Getting unstuck: stories','library.html#tales')])]
FAM=[('Attention','The pause, notifications, scrolling, calm tech','1 to 3'),('Consent and choices','"Agree" boxes, permissions, settings','1 to 3'),('Keep less','Second-hand, basic phone, fewer accounts, shared shed','1 to 3'),
 ('Protect','Passwords, keys, updates, backups','2 to 4'),('Talk','Email, messages, calls, group chats','2 to 4'),('Scams and manipulation','Fake calls, dark patterns, deepfakes','2 to 4'),
 ('Family and care','Kids, older relatives, partners, consent for people in your photos','2 to 4'),('Body and health','Wearables, bio tracking, sleep','2 to 4'),('AI and authorship','What to tell it, fakes, reliance','2 to 5'),
 ('Money and identity','Cards, banking, digital ID, what links accounts','2 to 4'),('Community and place','Shared shed, mesh networks, libraries','3 to 5'),('Recover and resilience','In a pinch, breach, outage','3 to 5'),
 ('Make and repair','Repair, tinkering, low-end tech','2 to 5'),('Civic voice and standards','What we ask of tech makers, buyers and libraries','3 to 5'),('Philosophy','Questioning the techgeist, contemplative traditions, refusal','depth, not difficulty')]

import sys; sys.path.insert(0,'scripts')
import metro_html
def metro_data():
    cols=['sky','rose','leaf','violet','lamp']; dys=[-12,-6,0,6,12]; lines=[]; used=set()
    for k,(nm,quote,a,b) in enumerate(START):
        sa,sb=int(re.search(r'\d',a).group()),int(re.search(r'\d',b).group())
        lines.append({'id':'s%d'%k,'name':nm,'color':cols[k],'dy':dys[k],'stops':['l%d'%sa,'l%d'%sb],'note':f'Start at step {sa}, then step {sb}. {quote.strip(chr(34))}'.strip()})
    stops={}
    for i,(n,what,tryit,links) in enumerate(LEV):
        stops['l%d'%(i+1)]={'t':f'Step {i+1}: {n}','s':n,'x':i,'y':0,'m':'Step %d of 7'%(i+1),'d':what+' Try: '+tryit,'href':'#level-%d'%(i+1),'cta':'Read this step'}
    # grid view: the seven steps are one trunk line; each starting point is a coloured loop that leaves its start step and rejoins at its next step
    SHORT=['Notice','Have less','Choose tools','Tend together','In a pinch','Defend','Question']
    X=lambda i:100+160*i; nodes={}
    for i in range(7):
        nodes['n-l%d'%(i+1)]={'t':'Step %d: %s'%(i+1,LEV[i][0]),'s':'%d %s'%(i+1,SHORT[i]),'sessions':[],'kind':'step','pos':[X(i),300],'lab':[22,34,'start'],'line':'steps','lv':0,
          'note':LEV[i][1]+' Try: '+LEV[i][2],'href':'#level-%d'%(i+1),'cta':'Read this step','meta':'Step %d of 7'%(i+1)}
    lanes={0:(252,0),1:(205,-14),2:(350,0),3:(395,0),4:(252,0)}
    for k,(nm,quote,a,bb) in enumerate(START):
        sa,sb=int(re.search(r'\d',a).group())-1,int(re.search(r'\d',bb).group())-1
        lane,sdx=lanes[k]; up=lane<300; d=24; sg=-1 if up else 1; x1,x2=X(sa)+sdx,X(sb); dirn=1 if x2>x1 else -1
        ly=lane; pts=[[x1,300],[x1,ly-sg*d],[x1+dirn*d,ly],[x2-dirn*d,ly],[x2,ly-sg*d],[x2,300]]
        lines[k].update({'pts':pts,'badge':[x1,ly-sg*d+sg*0 if False else ly],'nodes':['n-l%d'%(sa+1),'n-l%d'%(sb+1)]})
    lines.append({'id':'steps','name':'Seven steps','color':'grey','stops':['l%d'%i for i in range(1,8)],'nodes':['n-l%d'%i for i in range(1,8)],'pts':[[100,300],[1060,300]],'badge':[56,300],'note':'The steps run in depth, from noticing to questioning. Every starting point joins them.'})
    for i in range(7): stops['l%d'%(i+1)].setdefault('lv',0)
    return {'layout':{'w':1160,'h':470},'nodes':nodes,'joins':[],'lvNames':['','','',''],'lines':lines,'stops':stops,'links':[],'cols':7,'rows':1,'w':5,'rowLabels':False,'lv':False,'label':'Map of the seven steps and five common starting points','empty':'Pick a step to see what it is, and which starting points pass through it.'}

def lev(i,l):
    n,what,tryit,links=l
    ls=' &middot; '.join(f'<a href="{u}">{e(t)}</a>' for t,u in links)
    return (f'<section class="glevel" id="level-{i+1}"><button class="gicon" data-i="{i}" aria-pressed="false" aria-label="Level {i+1}, {e(n)}: spin the 3D icon">'
            f'<canvas width="150" height="150" aria-hidden="true"></canvas></button>'
            f'<div><h3>Level {i+1}: {e(n)}</h3><p>{e(what)}</p><p><b>Try:</b> {e(tryit)}</p><p class="small">{ls}</p></div></section>')
rows=''.join(f'<tr><th scope="row">{e(a)}</th><td>{e(b)}</td><td>{e(c)}</td><td>{e(d)}</td></tr>' for a,b,c,d in START)
fam=''.join(f'<tr><th scope="row">{e(a)}</th><td>{e(b)}</td><td>{e(c)}</td></tr>' for a,b,c in FAM)
body=f'''<main id="content" data-pager="off" data-view="scroll">
<div class="hero ghero">
<div><h1>Start where you are.</h1>
<p class="lede">There is no right place to begin and nothing to be behind on. Find where you are, take the next step, and move sideways whenever you like. The levels describe depth, not rank.</p>
<p class="small">Drag the phone to turn it. Click any icon below to spin it.</p></div>
<div class="gscene" aria-hidden="true"><div class="gph" id="gphone"><div class="f"><i></i></div><div class="b"></div><div class="l"></div><div class="r"></div><div class="t"></div><div class="m"></div></div></div>
</div>

<h2 id="starting">Where are you starting?</h2>
<table class="gtable"><caption class="small">Five common starting points</caption><thead><tr><th scope="col">You are</th><th scope="col">In your words</th><th scope="col">Start at</th><th scope="col">Then</th></tr></thead><tbody>{rows}</tbody></table>

{metro_html.section('map-h','Your route','Each line is a common starting point. Find yours, then follow it. Lines can meet at a step, and you can change line whenever you like.',metro_data())}
<h2 id="levels">Seven steps</h2>
{''.join(lev(i,l) for i,l in enumerate(LEV))}

<h2 id="families">Practice families</h2>
<p>The steps run in depth. These fifteen families run across them. The score says how involved the family gets, from 1 (one tap) to 5 (technical skill or judgment). It does not say how important it is.</p>
<table class="gtable"><thead><tr><th scope="col">Family</th><th scope="col">Examples</th><th scope="col">Complexity</th></tr></thead><tbody>{fam}</tbody></table>

<section class="next cta"><h2>Not sure where you are?</h2><p>Take the five-minute quiz, or vote for a city so a practice group can open near you.</p>
<div class="actions"><a class="btn" href="learn.html#quiz">Take the quiz</a><a class="btn alt" href="ask.html#pollform">Vote for your city</a><a class="btn alt" href="tech-shed.html">Visit the tech shed</a><a class="btn alt" href="library.html">Read the library</a></div></section>
</main>'''
head,foot=metro_html.wire(head,foot)
open('guide.html','w').write(head+body+foot)
print('guide.html written')
