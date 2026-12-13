#!/usr/bin/env python3
"""Builds library.html from data/library.json. Each book is our own retelling with a link to the source.
   python3 scripts/build_library.py && python3 scripts/postprocess_site.py"""
import json,re,html
e=html.escape
src=open('partners.html').read()
head=src[:src.index('<main')]; foot=src[src.index('</main>')+len('</main>'):]
head=re.sub(r'<title>.*?</title>','<title>The Library: Zen Privacy Collective</title>',head,count=1,flags=re.S)
head=re.sub(r'<meta name="description" content="[^"]*">','<meta name="description" content="Short retellings of reports, stories and ideas that shape how we practice, each with a link to the original.">',head,count=1)
import os
d=json.load(open('data/library.json'))
# Darknet Diaries retellings are beta-only: left out of the live page unless LIB_BETA=1 (build_beta.py sets it).
BETA=os.environ.get('LIB_BETA')=='1'
def beta_only(b): return b.get('beta') or any('darknetdiaries.com' in u for _,u in b['sources'])
if not BETA:
    for sh in d['shelves']: sh['books']=[b for b in sh['books'] if not beta_only(b)]
    d['shelves']=[sh for sh in d['shelves'] if sh['books']]
    d['unread']=[u for u in d['unread'] if 'darknetdiaries.com' not in u[2]]
DIMS={'social':'Social','culture':'Cultural','mental':'Mental','biological':'Body','livelihood':'Livelihood'}
def slug(t): return re.sub(r'[^a-z0-9]+','-',t.lower()).strip('-')
def book(b):
    s=' &middot; '.join(f'<a href="{e(u)}" rel="noopener">{e(n)}</a>' for n,u in b['sources'])
    l=' &middot; '.join(f'<a href="{e(u)}">{e(n)}</a>' for n,u in b['links'])
    st=f'<p><b>Staying steady:</b> {e(b["steady"])}</p>' if b.get('steady') else ''
    chips=''.join(f'<span class="dim d-{k}">{DIMS[k]}</span>' for k in b.get('touches',[]))
    return (f'<li class="shed-item" id="{slug(b["title"])}"><h4>{e(b["title"])}</h4><p class="dims" aria-label="Touches">{chips}</p><p>{e(b["story"])}</p>'
            f'<p><b>Read the original:</b> {s}</p><p><b>In practice:</b> {e(b["practice"])}</p>'+st+f'<p class="small">{l}</p></li>')
def shelf(s):
    return (f'<section class="shed-cat" id="{s["id"]}"><h3>{e(s["title"])}</h3><p class="shed-def">{e(s["def"])}</p>'
            f'<ul class="shed-list" style="--n:1">{"".join(book(b) for b in s["books"])}</ul></section>')
cols=['rose','sky','lamp','leaf']
spines=''.join(f'<a class="spine c-{cols[(i+j)%4]}" href="#{slug(b["title"])}" style="--h:{230+((i*37+j*53)%5)*16}px" title="{e(sh["title"])}"><span>{e(b["title"])}</span></a>' for i,sh in enumerate(d['shelves']) if sh['id']!='tales' for j,b in enumerate(sh['books']))
shelf_html='<section class="bookshelf" aria-label="Bookshelf"><h2 class="visually">Bookshelf</h2><div class="spines">'+spines+'</div><div class="plank"></div><p class="small">Each spine opens a book. The chips on a book show which parts of life it touches: social, cultural, mental, body, livelihood. That is our reading, not data.</p></section>'+''.join(shelf(s) for s in d['shelves'] if s['id']!='tales')
un=''.join(f'<li><a href="{e(u)}" rel="noopener">{e(t)}</a> <span class="small">({e(n)}, not yet retold)</span></li>' for t,n,u in d['unread'])
body=f'''<main id="content" data-pager="off" data-view="scroll">
<div class="hero"><h1>The Library.</h1>
<p class="lede">Short retellings of reports, stories and ideas that shape how we practice. Each one is in our own words and links to the original, so you can read it yourself.</p>
<p class="small">Nothing here is a copy of someone else's article. If we got a source wrong, <a href="mailto:hello@zenprivacycollective.org?subject=Library%20correction">tell us</a>. Pick a spine to open a book.</p></div>
{shelf_html}
<section class="shed-cat" id="next"><h3>On the reading list</h3><p class="shed-def">Sources we found but have not yet read closely enough to retell.</p><ul>{un}</ul></section>
{"".join(shelf(x) for x in d["shelves"] if x["id"]=="tales")}
<section class="next cta"><h2>Know a story that belongs here?</h2><p>Tell us what it is and where to read it.</p><p><a class="btn" href="mailto:hello@zenprivacycollective.org?subject=Library%20suggestion">Suggest a source</a></p></section>
</main>'''
head=head.replace('</head>','<link rel="stylesheet" href="css/views.css">\n</head>',1) if 'css/views.css' not in head else head
foot=foot.replace('</body>','<script src="listviews.js" defer></script>\n</body>',1) if 'listviews.js' not in foot else foot
open('library.html','w').write(head+body+foot); print('library.html written')
