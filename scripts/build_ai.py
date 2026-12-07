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
      f'<p>Things change fast here. We are looking for people who work in this area and can explain it to a room of neighbors, to keep our communities up to speed. Guest experts are paid.</p>'
      f'<ul>{"".join(f"<li>{e(x)}</li>" for x in asks)}</ul>'
      f'<p>No jargon and no sales pitch. Tell us who you are and what you would talk about, and a person will write back. Nothing is promised until we have agreed it together. The button opens an email draft for you to read and send.</p>'
      f'<div class="actions"><a class="btn uv" href="mailto:hello@zenprivacycollective.org?subject={sub}&amp;body={body}">Suggest a talk</a><a class="btn alt" href="volunteer.html">Volunteer another way</a><a class="btn alt" href="ai.html">All three AI areas</a></div>')
def page(path,title,desc,eyebrow,h1,lede,inner):
    out=shell(path,title,desc)+f'<main id="content">\n<p class="eyebrow">{e(eyebrow)}</p>\n<h1>{e(h1)}</h1>\n<p class="lede">{lede}</p>\n{inner}\n</main>'+F
    open(path,'w').write(out); print(path)
doors='<div class="actions"><a class="btn uv" href="ai-personal.html">Personal AI safety</a><a class="btn alt" href="ai-data.html">AI and your data</a><a class="btn alt" href="ai-safety.html">AI safety, the field</a></div>'
HONEST='<p class="small">We promise attention, not safety. We are a school and a set of neighbors, not an emergency service. Some classes here are drafts while we test them with neighbors.</p>'

# ---- entry
page('ai.html','AI: three ways in','Three things people mean by AI safety, how we think about each, which classes we teach, and speakers we are looking for.','AI','AI is three conversations. We keep them apart.',
 'People say "AI safety" and mean very different things. We split it into three, say what we think about each, and show which classes fit. We do not promise safety, and we do not tell you to love AI or leave it.',
 '''
<div class="cards areas">
<div class="card"><h3>Personal AI safety</h3><p>Fakes, scams, kids and chatbots, and assistants that get tricked.</p><p class="small"><strong>The question:</strong> who else needs to agree on a plan?</p><p><a class="btn" href="ai-personal.html">Open personal AI safety</a></p></div>
<div class="card"><h3>AI and your data</h3><p>What you hand to the tools, who keeps it, and how to keep a say.</p><p class="small"><strong>The question:</strong> what is worth keeping?</p><p><a class="btn alt" href="ai-data.html">Open AI and your data</a></p></div>
<div class="card"><h3>AI safety, the field</h3><p>The research and policy world. We are neighbors of it, not part of it.</p><p class="small"><strong>The question:</strong> whose work should we follow?</p><p><a class="btn alt" href="ai-safety.html">Open AI safety, the field</a></p></div>
</div>

<h2 id="think">What we invite you to think about</h2>
<p>Before any setting, a question. These come from our principles, and they work on any tool, new or old.</p>
<div class="cards">
<div class="card"><h3>What is worth keeping?</h3><p>Name what matters to you. Then decide, on purpose, what a tool gets to see.</p></div>
<div class="card"><h3>Who decides?</h3><p>Is it you, the company, or a default nobody chose? A clicked "accept" is a choice you did not make.</p></div>
<div class="card"><h3>Where does my attention go?</h3><p>Tools are built to hold it. Notice what it costs you, and where you would rather spend it.</p></div>
<div class="card"><h3>What would enough look like?</h3><p>Use the least that does the job. Then rest. More is not always better.</p></div>
</div>
<p>Then act: <a href="about.html#principles">our six principles</a> turn each question into a small step.</p>

<h2 id="map">The three areas, side by side</h2>
<ul>
<li><strong>Personal AI safety.</strong> A step ahead of AI-made fakes and scams, for you and the people close to you. <a href="ai-personal.html">How we think, and our classes</a>.</li>
<li><strong>AI and your data.</strong> What you hand to the tools, who keeps it, and how to run AI on your own machine. <a href="ai-data.html">How we think, and our classes</a>.</li>
<li><strong>AI safety, the field.</strong> The research and policy world that works on testing and steering AI systems. We say where we sit. <a href="ai-safety.html">Where we sit, and where to learn more</a>.</li>
</ul>

<h2 id="why">Why we keep them apart</h2>
<p>A person worried about a fake call from a grandchild needs a code word, not a debate about superintelligence. A researcher working on model evaluation does not need a lesson in chatbot settings. Mixing the three leaves everyone confused, so each gets its own page, its own classes and its own way of talking.</p>

<h2 id="where">Which class is for which</h2>
<p>All pay what you can. Every class says what to bring and who can skip it.</p>
<p><strong>Personal AI safety</strong></p>'''+classes(['a-cloned-voice','a-kids-chatbots','a-ai-agents'])+'''
<p><strong>AI and your data</strong></p>'''+classes(['a-ai-literacy','s3-local-ai','a-local-ai-afternoon','a-ai-tool-check'])+'''
<p><strong>AI safety, the field</strong></p>'''+classes(['a-break-chatbot'])+'<p class="small">One beginner window into red teaming. We do not teach the field itself. Talks from people in it are what we are looking for, below.</p>'+'''

<h2 id="speakers">Speakers wanted, in all three</h2>
<p>This area moves faster than any curriculum. We are looking for speakers in each of the three to keep our communities up to speed on what is changing. Guest experts are paid. Pick the area that fits you:</p>
<div class="actions"><a class="btn uv" href="ai-personal.html#speakers">Personal AI safety</a><a class="btn alt" href="ai-data.html#speakers">AI and your data</a><a class="btn alt" href="ai-safety.html#speakers">AI safety, the field</a></div>
'''+HONEST)

# ---- personal
page('ai-personal.html','Personal AI safety','How we think about keeping you and the people near you a step ahead of AI-made fakes and scams, and the classes we teach.','AI, area one','Personal AI safety: stay a step ahead of the fakes.',
 'Cloned voices, fake faces, scams that sound exactly like someone you love, kids talking to chatbots, assistants that get steered by a stranger. This page is about plans and habits, not fear.',
 '''<h2 id="think">How we think about it</h2>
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
'''+speakers('Personal AI safety',['Scams, fraud and voice cloning: what is new and what works','Young people, chatbots and AI companions','Safe practice for people who help others, such as librarians, caregivers and teachers','Anything else that keeps a neighborhood a step ahead'])+HONEST+doors)

# ---- data
page('ai-data.html','AI and your data','How we think about what you give AI tools, and the classes we teach on keeping a say.','AI, area two','AI and your data: decide what you hand over.',
 'Every prompt is a decision about who learns what about you. This page is about what the tools keep, who can see it, and how to run AI on your own machine if you would rather.',
 '''<h2 id="think">How we think about it</h2>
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
'''+speakers('AI and your data',['Privacy law and your rights over data held by AI companies','Running models locally, in plain words','AI tools in workplaces, schools and clinics: what to ask before adopting one','Anything else that helps people keep a say'])+HONEST+doors)

# ---- field
page('ai-safety.html','AI safety, the field','Where Zen Privacy Collective sits next to the research and policy field of AI safety, and where to learn more.','AI, area three','AI safety, the field: we are neighbors of it, not part of it.',
 'AI safety is a research and policy field with its own people, journals and arguments. We are a school for everyday privacy. This page says where we sit, and points you to the people who work there.',
 '''<h2 id="what">What the field is</h2>
<p>People in the field work on questions such as how to test AI systems, how to find where they fail, how to make them behave as intended, and what the wider risks to society might be. They disagree about a lot, including how big the risks are. We do not settle those arguments.</p>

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
'''+speakers('AI safety, the field',['Researchers or practitioners who can explain testing and red teaming to non-specialists','People who work on AI policy, standards or auditing','Voices who disagree with each other, in the same room','Anything else that helps neighbors follow a fast-moving field'])+HONEST+doors)
