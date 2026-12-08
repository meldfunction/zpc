#!/usr/bin/env python3
"""Builds principles.html: the six principles on their own page (cards copied from about.html so the wording lives in one place).
   Run after postprocess_site.py (build_all.sh does)."""
import re
a=open('about.html').read(); head=a[:a.index('<main')]; foot=a[a.index('</main>'):]
head=re.sub(r'<title>.*?</title>','<title>Our principles: Zen Privacy Collective</title>',head,count=1,flags=re.S)
head=re.sub(r'<meta name="description" content="[^"]*">','<meta name="description" content="Six habits for thinking and acting differently around technology: notice, choose, keep less, tend it together, match the care to the need, pass it on.">',head,count=1)
head=re.sub(r'<link rel="canonical" href="[^"]*">','<link rel="canonical" href="https://zenprivacycollective.org/principles">',head)
head=head.replace(' aria-current="page"','')
m=re.search(r'<div class="cards principles deck"[^>]*>(.*?)</div>\n',a,re.S)
cards=re.findall(r'<div class="card">.*?</div>(?=<div class="card">|$)',m.group(1)+'',re.S) if m else []
inner=m.group(1) if m else ''
main=f'''<main id="content" data-pager="off" data-view="scroll">
<div class="hero"><h1>Think differently. Act differently.</h1>
<p class="lede">Most technology is built to be used without thinking. These six habits are how we think and act around it. They start from calm, not fear, and they work with a phone, a laptop or a smart speaker.</p>
<p class="small">Not sure which to try first? <a href="guide.html">Start where you are</a>.</p></div>
<div class="cards principles">{inner}</div>
<h2>How we use them</h2>
<p>Every class we teach turns one or more of these into a small step you do yourself, beside a teacher from your community. We promise attention and never promise safety.</p>
<div class="actions"><a class="btn" href="curriculum.html">See the classes</a><a class="btn alt" href="ask.html">Ask for a seat</a><a class="btn alt" href="about.html">About us</a></div>
'''
open('principles.html','w').write(head+main+foot); print('principles.html written',len(re.findall('class="card"',inner)),'principles')
