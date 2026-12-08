#!/usr/bin/env python3
"""Builds the AI pages: ai.html (entry) plus ai-personal.html, ai-safety.html, ai-data.html.
   Uses about.html's head and foot.   python3 scripts/build_ai.py   (run from the repo root, after postprocess_site.py)"""
import json,re,html,urllib.parse
e=html.escape
R=lambda f:json.load(open('data/'+f))
tit,smp=R('titles.json')['names'],R('course-samples.json')['courses']
a=open('about.html').read(); H=a[:a.index('<main')]; F=a[a.index('</main>')+len('</main>'):]
def shell(path,title,desc):
    h=re.sub(r'<title>.*?</title>',f'<title>{e(title)}: Zen Privacy Collective</title>',H,count=1,flags=re.S)
    h=re.sub(r'<meta name="description" content="[^"]*">',f'<meta name="description" content="{e(desc)}">',h,count=1)
    return re.sub(r'<link rel="canonical" href="[^"]*">',f'<link rel="canonical" href="https://zenprivacycollective.org/{path}">',h)
def classes(ids):
    return '<ol class="aiclasses">'+''.join(f'<li><a href="curriculum.html#{i}"><strong>{e(tit[i])}</strong></a><br>{e(smp[i][0])}</li>' for i in ids)+'</ol>'
def speakers(area,asks):
    sub=urllib.parse.quote(f'Speaker idea: {area}')
    body=urllib.parse.quote(f'Who I am:\nWhat I could talk about:\nWho it is for (families, groups, workplaces, a general room):\nHow long, and in person or online:\n')
    return (f'<h2 id="speakers">Speakers wanted: {e(area)}</h2>'
      f'<p>Things change fast here. We are looking for people who work in this area and can explain it to a room of people, to keep our communities up to speed. Guest experts are paid.</p>'
      f'<ul>{"".join(f"<li>{e(x)}</li>" for x in asks)}</ul>'
      f'<p>No jargon and no sales pitch. Tell us who you are and what you would talk about, and a person will write back. Nothing is promised until we have agreed it together. The button opens an email draft for you to read and send.</p>'
      f'<div class="actions"><a class="btn uv" href="mailto:hello@zenprivacycollective.org?subject={sub}&amp;body={body}">Suggest a talk</a><a class="btn alt" href="volunteer.html">Volunteer another way</a><a class="btn alt" href="ai.html">All three AI areas</a></div>')
def page(path,title,desc,eyebrow,h1,lede,inner):
    out=shell(path,title,desc)+f'<main id="content" data-pager="off" data-view="doors">\n<p class="eyebrow">{e(eyebrow)}</p>\n<h1>{e(h1)}</h1>\n<p class="lede">{lede}</p>\n{inner}\n</main>'+F
    open(path,'w').write(out); print(path)
doors='<div class="actions"><a class="btn uv" href="ai-personal.html">Personal AI safety</a><a class="btn alt" href="ai-data.html">AI and your data</a><a class="btn alt" href="ai-safety.html">AI safety, the field</a></div>'
HONEST='<p class="small">We promise attention, not safety. We are a school and a set of people, not an emergency service. Some classes here are drafts while we test them with people.</p>'

AREA={}

# ---- personal
AREA['personal']=('Personal AI safety: stay a step ahead of the fakes.','Cloned voices, fake faces, scams that sound exactly like someone you love, kids talking to chatbots, assistants that get steered by a stranger. This page is about plans and habits, not fear.','''<h2 id="think">How we think about it</h2>
<ul>
<li><strong>Fakes are cheap now.</strong> A voice or a face can be copied from a few seconds of material. The answer is a plan you make together before it happens, not panic.</li>
<li><strong>A code word beats a detector.</strong> Tools that spot fakes will always trail the fakes. A word your people agree on ahead of time works every time.</li>
<li><strong>Kids need a seat at the table.</strong> Spying on young people backfires. We teach house rules everyone helped write.</li>
<li><strong>Assistants can be tricked.</strong> A tool that reads your email or browses for you can be steered by text hidden in a page. The more it can do alone, the more it matters what it may touch.</li>
<li><strong>We cannot make you safe.</strong> Nobody can. We can help you see what is happening and take some of the say back.</li>
</ul>

<h2 id="classes">Our classes</h2>
<p>Pay what you can for every one.</p>'''+classes(['a-cloned-voice','a-kids-chatbots','a-ai-agents','a-scam-parents'])+'''

<h2 id="tonight">Try this tonight</h2>
<ol>
<li><strong>Pick a code word.</strong> Agree one with the people closest to you, for a call or message that ever sounds wrong. Say it out loud once so it sticks.</li>
<li><strong>Ask before you trust a voice.</strong> If a call asks for money or a code, hang up and call back on a number you already have.</li>
<li><strong>Check what an assistant can touch.</strong> If you use one that reads your email or calendar, look at what it may do, and turn off what you do not need.</li>
</ol>
'''+speakers('Personal AI safety',['Scams, fraud and voice cloning: what is new and what works','Young people, chatbots and AI companions','Safe practice for people who help others, such as librarians, caregivers and teachers','Anything else that keeps a neighborhood a step ahead']))

# ---- data
AREA['data']=('AI and your data: decide what you hand over.','Every prompt is a decision about who learns what about you. This page is about what the tools keep, who can see it, and how to run AI on your own machine if you would rather.','''<h2 id="think">How we think about it</h2>
<ul>
<li><strong>It is not magic and it is not doom.</strong> AI tools are made by companies, trained on data and sold. Ask what they want from you, the way you would for any product.</li>
<li><strong>Everything you type is a decision.</strong> A prompt can be stored, read by staff, or used to train the next model. Choose it on purpose.</li>
<li><strong>Write a never list.</strong> Three things you will not paste into a chatbot, such as passwords, a client's details or a medical result.</li>
<li><strong>Local is an option.</strong> Open models can run on your own machine, so your words stay with you. It takes some work and it is not for everyone, and we say so.</li>
<li><strong>Groups need a check.</strong> A short, repeatable question list beats a policy nobody reads.</li>
<li><strong>It is your call.</strong> Some people will use these tools daily and some will refuse. Both are fine.</li>
</ul>

<h2 id="classes">Our classes</h2>
<p>Pay what you can for every one.</p>'''+classes(['a-ai-literacy','s3-local-ai','a-local-ai-afternoon','a-ai-tool-check'])+'''

<h2 id="tonight">Try this tonight</h2>
<ol>
<li><strong>Look at what your chatbot remembers.</strong> Find its history and memory settings. Delete what you would not want read aloud.</li>
<li><strong>Decide your never list.</strong> Write three things you will not paste in, and put it where you will see it.</li>
<li><strong>Turn off training where you can.</strong> Many tools let you opt out of your chats being used to improve the model. Look for it in settings.</li>
</ol>
'''+speakers('AI and your data',['Privacy law and your rights over data held by AI companies','Running models locally, in plain words','AI tools in workplaces, schools and clinics: what to ask before adopting one','Anything else that helps people keep a say']))

# ---- field
AREA['safety']=('AI safety, the field: we study it closely, but we are not part of it.','AI safety is a research and policy field with its own people, journals and arguments. We are a school for everyday privacy. This page says where we sit, and points you to the people who work there.','''<h2 id="what">What the field is</h2>
<p>People in the field work on how to test AI systems and find where they fail. They work on making systems behave as intended, and on the wider risks to society. They disagree about a lot, including how big the risks are. We do not settle those arguments.</p>

<h2 id="sit">Where we sit</h2>
<ul>
<li><strong>We are not researchers.</strong> We do not do AI safety research, and we do not claim an expert view on the field's big questions.</li>
<li><strong>We do not take a side.</strong> We will not tell you the field's worries are overblown or underblown. We tell you where to read the people who know.</li>
<li><strong>We teach the everyday side.</strong> What these tools do to you and with you is on our other two pages: <a href="ai-personal.html">personal AI safety</a> and <a href="ai-data.html">AI and your data</a>.</li>
<li><strong>We borrow one idea, carefully.</strong> Red teaming, trying to break a system on purpose to learn where it fails, is a field practice. One beginner class lets you try it on a practice chatbot.</li>
</ul>

<h2 id="classes">Our classes</h2>'''+classes(['a-break-chatbot'])+'''
<p class="small">We do not teach the field itself. We would rather bring in people who work in it, which is what the speakers call below is for.</p>

<h2 id="learn">Where to learn more</h2>
<p>These are run by other people, so check each one's own practices. A link here is not a partnership.</p>
<ul>
<li><a href="https://aivillage.org/" rel="noopener"><strong>AI Village</strong></a>, part of the DEF CON security conference. It runs public red-team events where thousands of people try to trick AI systems, and it shares talks and write-ups.</li>
</ul>
<p class="small">We will add more places as we check them. Know a good one? Tell us below.</p>
'''+speakers('AI safety, the field',['Researchers or practitioners who can explain testing and red teaming to non-specialists','People who work on AI policy, standards or auditing','Voices who disagree with each other, in the same room','Anything else that helps people follow a fast-moving field']))


KEYS=[('personal','Personal AI safety','Fakes, scams, kids and chatbots, and assistants that get tricked.','who else needs to agree on a plan?'),
      ('data','AI and your data','What you hand to the tools, who keeps it, and how to keep a say.','what is worth keeping?'),
      ('safety','AI safety, the field','The research and policy world. We study it closely, but we are not part of it.','whose work should we follow?')]
def door(k):
    h1,lede,inner=AREA[k]
    inner=re.sub(r'id="([a-z]+)"',lambda m:f'id="{k}-{m.group(1)}"',inner)
    inner=re.sub(r'href="ai-(personal|data|safety)\.html#speakers"',lambda m:f'href="#{m.group(1)}-speakers"',inner)
    inner=inner.replace('<a class="btn alt" href="ai.html">All three AI areas</a>','')
    return (f'<div class="door-view" id="{k}" role="tabpanel" aria-labelledby="tab-{k}" tabindex="-1">'
            f'<h2 class="door-h">{e(h1)}</h2><p class="lede">{lede}</p>{inner}</div>')
tabs=''.join(f'<a class="btn{" uv" if i==0 else " alt"}" id="tab-{k}" href="#{k}" role="tab">{e(n)}</a>' for i,(k,n,_,_) in enumerate(KEYS))
cards=''.join(f'<div class="card"><h3>{e(n)}</h3><p>{e(d)}</p><p class="small"><strong>The question:</strong> {e(q)}</p><p><a class="btn alt" href="#{k}">Open this door</a></p></div>' for k,n,d,q in KEYS)
page('ai.html','AI: three ways in','Three things people mean by AI safety, how we think about each, which classes we teach, and speakers we are looking for.','AI','AI is three conversations. We keep them apart.',
 'People say "AI safety" and mean very different things. We split it into three, say what we think about each, and show which classes fit. We do not promise safety, and we do not tell you to love AI or leave it.',
 f'''<div class="cards areas">{cards}</div>

<h2 id="think">What we invite you to think about</h2>
<p>Before any setting, a question. These come from our principles, and they work on any tool, new or old.</p>
<div class="cards">
<div class="card"><h3>What is worth keeping?</h3><p>Name what matters to you. Then decide, on purpose, what a tool gets to see.</p></div>
<div class="card"><h3>Who decides?</h3><p>Is it you, the company, or a default nobody chose? A clicked "accept" is a choice you did not make.</p></div>
<div class="card"><h3>Where does my attention go?</h3><p>Tools are built to hold it. Notice what it costs you, and where you would rather spend it.</p></div>
<div class="card"><h3>What would enough look like?</h3><p>Use the least that does the job. Then rest. More is not always better.</p></div>
</div>
<p>Then act: <a href="about.html#principles">our six principles</a> turn each question into a small step.</p>

<h2 id="why">Why we keep them apart</h2>
<p>A person worried about a fake call from a grandchild needs a code word, not a debate about superintelligence. A researcher working on model evaluation does not need a lesson in chatbot settings. Mixing the three leaves everyone confused, so each gets its own space, its own classes and its own way of talking.</p>

<h2 id="pick">Pick a door</h2>
<div class="door-tabs" role="tablist" aria-label="The three AI areas">{tabs}</div>
{"".join(door(k) for k,_,_,_ in KEYS)}
'''+HONEST+'''
<script>
(function(){
  var keys=["personal","data","safety"], tabs=document.querySelector(".door-tabs");
  function show(){
    var h=decodeURIComponent(location.hash.slice(1)), m=h.match(/^(personal|data|safety)/), k=m?m[1]:"personal";
    keys.forEach(function(x){
      var v=document.getElementById(x), t=document.getElementById("tab-"+x), on=x===k;
      v.hidden=!on; t.setAttribute("aria-selected",on?"true":"false"); t.className="btn "+(on?"uv":"alt");
    });
    if(h){ var el=document.getElementById(h); (h===k?tabs:el||tabs).scrollIntoView({block:"start"}); }
  }
  addEventListener("hashchange",show); show();
})();
</script>''')
# the old addresses now send people to the matching door
for k,n,_,_ in KEYS:
    open(f'ai-{k}.html','w').write(f'<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0; url=ai.html#{k}"><link rel="canonical" href="https://zenprivacycollective.org/ai.html"><title>{e(n)}: Zen Privacy Collective</title></head><body><p>This page moved. <a href="ai.html#{k}">Go to {e(n)}</a>.</p></body></html>\n')
    print(f'ai-{k}.html (redirect)')
