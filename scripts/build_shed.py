#!/usr/bin/env python3
"""Builds tech-shed.html from data/shed.json. Shell (head/foot) comes from partners.html.
   python3 scripts/build_shed.py && python3 scripts/postprocess_site.py"""
import json,re,html,datetime
src=open('partners.html').read()
head=src[:src.index('<main')]; foot=src[src.index('</main>')+len('</main>'):]
head=re.sub(r'<title>.*?</title>','<title>Tech shed: tools to try: Zen Privacy Collective</title>',head,count=1,flags=re.S)
head=re.sub(r'<meta name="description" content="[^"]*">','<meta name="description" content="Tools to try, grouped by where technology touches your life, with plain definitions, trade-offs and links. Not an endorsement.">',head,count=1)
e=html.escape
d=json.load(open('data/shed.json'))
def item(i):
    link=f'<a href="{e(i["url"])}" rel="noopener">{e(i["name"])}</a>' if i['url'] else e(i['name'])
    return (f'<li class="shed-item"><h4>{link}</h4><p>{e(i["what"])}</p>'
            f'<p><b>Good for:</b> {e(i["good"])}</p><p><b>Trade-offs:</b> {e(i["trade"])}</p>'
            f'<p class="shed-meta"><span>{e(i["level"])}</span><span>{e(i["cost"])}</span></p></li>')
def cat(c):
    items=''.join(item(i) for i in c['items'])
    soon=f'<p class="small quiet">{e(c["soon"])}</p>' if c.get('soon') else ''
    ul=f'<ul class="shed-list" style="--n:{min(len(c["items"]),3)}">{items}</ul>' if items else ''
    return f'<section class="shed-cat" id="{c["id"]}"><h3>{e(c["title"])}</h3><p class="shed-def">{e(c["def"])}</p>{ul}{soon}</section>'
def grp(g):
    return (f'<section class="shed-group" id="{g["id"]}"><h2>{e(g["title"])}</h2><p class="shed-note">{e(g["note"])}</p>'
            +''.join(cat(c) for c in g['cats'])+'</section>')
chips=''.join(f'<a class="chip" href="#{g["id"]}">{e(g["title"])}</a>' for g in d['groups'])
today=datetime.date.today().strftime('%B %Y')
body=f'''<main id="content" data-pager="off" data-view="scroll">
<div class="hero">
<h1>The tech shed.</h1>
<p class="lede">Tools to pick up, try and put back. Some are on the shelf in the room, and the rest are in the list below, grouped by where technology touches your life.</p>
<p class="small"><strong>Things to try. Not an endorsement.</strong> Each entry says what it is, what it is good for and what it costs you. There is more than one option where we know of one, no one pays to be listed, and we use no affiliate links. These are short descriptions from each tool's own pages. We have not tested every one, so check a tool's own site before you rely on it.</p>
<p class="shed-chips">{chips}<a class="chip" href="#calm">Calm tech</a></p>
</div>

<section class="shed-calm" id="calm"><h2>Calm tech: the test for every tool</h2>
<p>Calm technology is a design idea from Mark Weiser and John Seely Brown at Xerox PARC in 1995, later expanded by Amber Case. Its core is that technology should ask for the smallest amount of your attention it can, and tell you what you need through the edge of your awareness without demanding it.</p>
<p>That gives us one question for anything on this page: <strong>does it ask for the least attention it can?</strong> Learn more at <a href="https://calmtech.com/" rel="noopener">calmtech.com</a>.</p></section>

{''.join(grp(g) for g in d['groups'])}

<section class="next cta"><h2>Know a tool that belongs here?</h2>
<p>Tell us what it is, who it is good for, and what it costs you. We list it with its trade-offs, the same as the rest.</p>
<p><a class="btn" href="mailto:hello@zenprivacycollective.org?subject=Tech%20shed%20suggestion">Suggest a tool</a> <a class="btn alt" href="guide.html">Start where you are</a> <a class="btn alt" href="library.html">Read the library</a></p></section>
</main>'''
head=head.replace('</head>','<link rel="stylesheet" href="css/views.css">\n</head>',1) if 'css/views.css' not in head else head
foot=foot.replace('</body>','<script src="listviews.js" defer></script>\n</body>',1) if 'listviews.js' not in foot else foot
open('tech-shed.html','w').write(head+body+foot)
print('tech-shed.html written;',sum(len(c['items']) for g in d['groups'] for c in g['cats']),'entries')
