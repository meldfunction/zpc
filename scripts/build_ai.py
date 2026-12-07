#!/usr/bin/env python3
"""Builds ai.html (our stance on AI and the AI classes) using about.html's head and foot.
   python3 scripts/build_ai.py   (run from the repo root, after postprocess_site.py)"""
import json,re,html
e=html.escape
R=lambda f:json.load(open('data/'+f))
tit,lv=R('titles.json'),R('levels.json')
ids=sorted([(x['order'],i) for i,x in lv['courses'].items() if x.get('path')=='ai'])
extra=['a-kids-chatbots','a-ai-tool-check']
def li(i): return f'<li><a href="curriculum.html#{i}">{e(tit["names"][i])}</a></li>'
classes=''.join(li(i) for _,i in ids)+''.join(li(i) for i in extra)
a=open('about.html').read(); head=a[:a.index('<main')]; foot=a[a.index('</main>'):]
head=re.sub(r'<title>.*?</title>','<title>AI and your everyday privacy: Zen Privacy Collective</title>',head,count=1,flags=re.S)
head=re.sub(r'<meta name="description" content="[^"]*">','<meta name="description" content="What we think about AI, what we teach about it, and a few things to try tonight. Practical, not scared, and we do not promise safety.">',head,count=1)
head=re.sub(r'<link rel="canonical" href="[^"]*">','<link rel="canonical" href="https://zenprivacycollective.org/ai">',head)
main=f'''<main id="content">
<p class="eyebrow">AI and your data</p>
<h1>AI is a tool someone sells you. Treat it like one.</h1>
<p class="lede">Chatbots, cloned voices and assistants that act on your accounts are here. We teach what they do with what you give them, and how to keep a say. We do not promise safety, and we do not tell you to love it or leave it.</p>
<div class="actions"><a class="btn uv" href="curriculum.html#ai">See the AI classes</a><a class="btn alt" href="#tonight">Try this tonight</a><a class="btn alt" href="ask.html">Ask for a seat</a></div>

<h2 id="stance">What we think</h2>
<ul>
<li><strong>It is not magic and it is not doom.</strong> AI tools are made by companies, trained on data, and sold. Ask what they want from you, the way you would with any other product.</li>
<li><strong>Everything you type is a decision.</strong> A prompt can end up stored, read by staff, or used to train the next model. The question is who learns what about you, and whether you chose that.</li>
<li><strong>AI makes fakes and scams cheap.</strong> A voice, a face or a message can be copied from a few seconds of material. The answer is a plan you make together before it happens, not panic.</li>
<li><strong>The tools can be tricked.</strong> Assistants that read your email or browse for you can be steered by text hidden in a page. The more they can do on their own, the more it matters what they are allowed to touch.</li>
<li><strong>It is your call.</strong> Some people will use these tools every day and some will refuse them. Both are fine. We help you decide on purpose.</li>
<li><strong>We cannot make you safe.</strong> Nobody can. We can help you see what is happening and take some of the say back.</li>
</ul>

<h2 id="teach">What we teach</h2>
<p>Pay what you can for every class. Start with the first, and skip what you already know.</p>
<ol class="aiclasses">{classes}</ol>
<p class="small">Each class says what to bring and who can skip it. Some are drafts while we test them with neighbors.</p>

<h2 id="tonight">Try this tonight</h2>
<ol>
<li><strong>Pick a code word.</strong> Agree one with the people closest to you, to use if a call or message ever sounds wrong. Say it out loud once so it sticks.</li>
<li><strong>Look at what your chatbot remembers.</strong> Find its history and memory settings. Delete what you would not want read aloud.</li>
<li><strong>Decide your never list.</strong> Write three things you will not paste into a chatbot, for example passwords, a client's details, a medical result.</li>
<li><strong>Check what an assistant can touch.</strong> If you use one that reads your email or calendar, look at what it is allowed to do, and turn off what you do not need.</li>
<li><strong>Ask before you trust a voice.</strong> If a call asks for money or a code, hang up and call back on a number you already have.</li>
</ol>

<h2 id="boundaries">What we will not do</h2>
<ul>
<li>We will not promise you are safe, or sell fear.</li>
<li>We will not tell you which company to trust. We teach questions, and show you how to check.</li>
<li>We will not ask you to give a real person's data or a live account to a tool in class. We use practice tools.</li>
<li>We are a school and a set of neighbors, not an emergency service.</li>
</ul>

<h2 id="deeper">Go deeper</h2>
<p>People who test AI for a living teach in the open. The <a href="https://aivillage.org/" rel="noopener">AI Village</a> at the DEF CON security conference runs public red-team events where thousands of people try to trick chatbots. It is a good place to see how the tricks work. It is run by other people, so check its own practices, and a link here is not a partnership.</p>
<p>Want to bring this to your group, workplace or school? Same classes, booked as a <a href="curriculum.html#party">learning party</a> or as <a href="consulting.html">training</a>.</p>
<div class="actions"><a class="btn uv" href="curriculum.html#ai">See the AI classes</a><a class="btn alt" href="consulting.html">For groups</a><a class="btn alt" href="your-city.html">Tell us what to teach</a></div>
</main>
'''
open('ai.html','w').write(head+main+foot[len('</main>'):] if foot.startswith('</main>') else head+main+foot)
print('ai.html',len(ids)+len(extra),'classes')
