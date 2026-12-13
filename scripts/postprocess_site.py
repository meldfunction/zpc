#!/usr/bin/env python3
"""Applies the current site shell and voice to the pages the generators write
(city-*.html, donate, funders, wishes, thanks, map, text). Run after the generators; safe to run twice.
   python3 scripts/postprocess_site.py   (from the repo root)
   scripts/build_all.sh                  runs the generators and then this"""
import re,glob,os
def scheme(p):
    if p.startswith('city-') or p in('map.html','es.html','pide.html','voluntariado.html','events.html'): return 'garden'
    if p in('learn.html','curriculum.html','text.html','tech-confessional.html','conduct.html','tech-shed.html','guide.html','library.html') or p.startswith('ai'): return 'water'
    if p in('ask.html','your-city.html','donate.html','funders.html','volunteer.html','partners.html','consulting.html','thanks.html'): return 'lamp'
    return 'dawn'
SKIP_SHELL={'learn.html','text.html','es.html','pide.html','voluntariado.html','404.html','flyer.html'}
LM={'host.html':'partners.html#room','art.html':'volunteer.html#art','wishes.html':'funders.html#wishes','press.html':'about.html#plain-facts','class.html':'ask.html#class'}
NAV=[("./","Home"),("curriculum.html","Curriculum"),("donate.html","Support"),("funders.html","For funders"),("map.html","Find groups"),("ask.html","Ask for a seat"),("volunteer.html","Volunteer"),("partners.html","Partners")]
def col(h,items): return f'<div class="fc"><p class="fh">{h}</p><ul>'+''.join(f'<li><a href="{u}">{t}</a></li>' for u,t in items)+'</ul></div>'
FOOT=('<footer class="pz"><div class="in foot">\n<div class="cols">'
 +col('Learn',[('curriculum.html','Curriculum'),('ai.html','AI'),('principles.html','Principles'),('map.html','Find groups'),('events.html','Events'),('learn.html#quiz','Take the quiz')])
 +col('Take part',[('volunteer.html','Volunteer'),('partners.html#room','Offer a room'),('consulting.html','For groups'),('partners.html#tech','Tech partners'),('tech-shed.html','Tech shed'),('guide.html','Start where you are'),('library.html','Library'),('donate.html','Give')])
 +col('About',[('about.html','About'),('about.html#plain-facts','Press'),('funders.html','For funders'),('tech-confessional.html','Tech Confessional')])
 +col('Fine print',[('privacy.html','Privacy'),('conduct.html','Conduct'),('accessibility.html','Accessibility'),('text.html','Text version')])
 +'</div>\n<p class="legal">Zen Privacy Collective works through Inquiring Systems, Inc. (ISI), a 501(c)(3) public charity (EIN 94-2524840). Gifts go to ISI. Questions about the organization: <a href="https://limicelia.org">limicelia.org</a>. <a href="mailto:hello@zenprivacycollective.org">hello@zenprivacycollective.org</a></p>\n</div></footer>')
VOICE=[("What you could take here","What we could teach here"),("Who we wish were in the room","Who we hope to work with"),("What we hope it's also known for","What we hope it grows into"),("Help bring it here","Help us start here"),("teaches everyday privacy and security in libraries and community rooms.","teaches everyday privacy and security through practice, philosophy and projects, wherever people gather."),("Libraries and community rooms. Pay-what-you-can.","Wherever people gather. Pay-what-you-can."),("Public library rooms or community space, ideally free or close to it.","Any room, a screen, or a kitchen table, ideally free or close to it."),("and we're growing slowly after that.","and grow slowly from there, one city at a time, wherever people ask and a partner is ready."),("a 501(c)(3) public charity (EIN 94-2524840) that serves as our fiscal sponsor.","a 501(c)(3) public charity (EIN 94-2524840). ZPC works through ISI."),
 ("a 501(c)(3) public charity (EIN 94-2524840) that is our fiscal sponsor.","a 501(c)(3) public charity (EIN 94-2524840). ZPC works through ISI."),
 ("and our fiscal sponsor makes the final call","and ISI makes the final call"),
 ("Teach each other how to stay safe.","Learn what your tech is doing. Teach each other."),
 ("We cover staying safe once you are, including","We cover living with it once you are, including"),
 ("You just helped someone stay safer.","You just helped someone learn."),
 ("will leave with their phone and accounts safer than they arrived.","will leave knowing more about what their phone and accounts are doing."),
 ("A city of people who know how to be safe together across languages and neighborhoods.","A city of people who look after each other's privacy across languages and neighborhoods."),
 ("Privacy is a team effort, and plenty of groups are already at it. ",""),("Search by city, a group's name or a topic. If a group","Privacy is a team effort, and plenty of groups are already at it. Search by city, a group's name or a topic. If a group")]
THIRD={'funders':'<a class="btn alt" href="donate.html">Give</a>','city':'<a class="btn alt" href="map.html">Find groups</a>','donate':'<a class="btn alt" href="partners.html#room">Offer a room</a>'}
BTNP=re.compile(r'<p>((?:\s*<a class="btn[^"]*"[^>]*>[^<]*</a>\s*){2,3})</p>')
def shell(p,s):
    if 'css/daylight.css' not in s and 'css/plain.css' in s:
        i=s.find('</style>',s.find('css/plain.css')); i=s.find('>',s.find('css/plain.css'))+1 if i<0 else i+8
        s=s[:i]+'\n<link rel="stylesheet" href="css/daylight.css">'+s[i:]
    nav='<nav aria-label="Site">'+''.join(f'<a href="{h}"'+(' aria-current="page"' if h==p else '')+f'>{l}</a>' for h,l in NAV)+'</nav>'
    s=re.sub(r'<nav aria-label="Site">.*?</nav>',nav,s,count=1,flags=re.S)
    s=re.sub(r'<footer class="pz">.*?</footer>',lambda m:FOOT,s,count=1,flags=re.S)
    def grp(m):
        L=re.findall(r'<a class="btn.*?</a>',m.group(1),re.S)
        if len(L)==2:
            k='city' if p.startswith('city-') else 'donate' if p=='donate.html' else 'funders' if p=='funders.html' else None
            if not k: return m.group(0)
            L.append(THIRD[k])
        return '<div class="actions">'+''.join(L)+'</div>'
    return BTNP.sub(grp,s)
def frame(p,s):
    nav='<nav aria-label="Site">'+''.join(f'<a href="{h}"'+(' aria-current="page"' if h==p else '')+f'>{l}</a>' for h,l in NAV)+'</nav>'
    s=re.sub(r'<nav aria-label="Site">.*?</nav>',nav,s,count=1,flags=re.S)
    return re.sub(r'<footer class="pz">.*?</footer>',lambda m:FOOT,s,count=1,flags=re.S)
VIEW={'about.html':'scroll','funders.html':'scroll','conduct.html':'scroll','accessibility.html':'scroll','city-richmond.html':'scroll','city-washington-dc.html':'scroll','city-dorchester.html':'scroll','city-los-angeles.html':'scroll','city-portland.html':'scroll','city-austin.html':'scroll','city-dallas.html':'scroll','city-mexico-city.html':'scroll','donate.html':'scroll','consulting.html':'scroll','partners.html':'scroll','tech-shed.html':'scroll','guide.html':'scroll','library.html':'scroll','privacy.html':'scroll'}   # pages that read as one editorial scroll
def inner(s): a=s.index('<main'); b=s.index('</main>'); m=s[a:b]; return m[m.index('>')+1:]
import voice_words
def fix_levels(s):
    """Where a heading jumps more than one level (h1 straight to h3), tell assistive tech the right level and keep the look."""
    st={'prev':0,'n0':9,'d':0}
    def f(m):
        n=int(m.group(1)); a=m.group(0)
        if 'aria-level' in a: return a
        if n<st['n0']: st['n0']=9; st['d']=0
        eff=n-st['d'] if n>=st['n0'] else n
        if st['prev'] and eff>st['prev']+1:
            st['d']=eff-(st['prev']+1); st['n0']=n; eff=st['prev']+1
            st['prev']=eff
            return f'<h{n} role="heading" aria-level="{eff}"{m.group(2)}'
        st['prev']=eff
        if n>=st['n0'] and st['d']: return f'<h{n} role="heading" aria-level="{eff}"{m.group(2)}'
        return a
    return re.sub(r'<h([1-6])((?:\s[^>]*)?>)',f,s)
def main():
    # merge wishes into funders (the generator still writes both)
    if os.path.exists('wishes.html') and os.path.exists('funders.html'):
        w=inner(open('wishes.html').read()); w=re.sub(r'<div class="hero">.*?</div>','',w,count=1,flags=re.S)
        w=w.replace('<h1>','<h2 id="wishes-top">').replace('</h1>','</h2>',1)
        f=open('funders.html').read()
        f=f.replace('<a class="btn" href="wishes.html">Our wishes</a>','<a class="btn" href="#wishes">See the dollars</a>')
        if 'id="wishes"' not in f: f=f.replace('</main>','\n<section id="wishes">\n'+w+'\n</section>\n</main>',1)
        open('funders.html','w').write(f); os.remove('wishes.html')
    for p in sorted(glob.glob('*.html')):
        s=open(p).read(); o=s
        if p not in SKIP_SHELL and p!='tech-confessional.html' and not ('city-' in p or p in('donate.html','funders.html','thanks.html','map.html')): s=frame(p,s)
        if p not in SKIP_SHELL and ('city-' in p or p in('donate.html','funders.html','thanks.html','map.html')): s=shell(p,s)
        if p!='flyer.html' and 'css/accents.css' not in s and '</head>' in s: s=s.replace('</head>','<link rel="stylesheet" href="css/accents.css">\n</head>',1)
        if 'class="brand"' in s and 'gear-teeth' not in s: s=re.sub(r'(<a class="brand"[^>]*><svg[^>]*>)',lambda m:m.group(1)+'<circle class="gear-teeth" cx="100" cy="100" r="92" fill="none" stroke="currentColor" stroke-width="10" stroke-dasharray="13 14" opacity=".55"/>',s,count=1)
        if '<body>' in s and p!='flyer.html': s=s.replace('<body>','<body data-tone="'+str(sum(map(ord,p))%5)+'">',1)
        if '<body data-tone' in s: s=re.sub(r'<body data-tone="(\d)"( data-scheme="[a-z]+")?',lambda m:'<body data-tone="'+m.group(1)+'" data-scheme="'+scheme(p)+'"',s,count=1)
        if p!='flyer.html' and 'css/zen.css' not in s and 'css/steam.css' in s: s=s.replace('<link rel="stylesheet" href="css/steam.css">','<link rel="stylesheet" href="css/steam.css">\n<link rel="stylesheet" href="css/zen.css">',1)
        if p!='flyer.html' and 'css/plain.css' not in s and 'css/footer.css' not in s and 'css/oldtop.css' in s: s=s.replace('<link rel="stylesheet" href="css/oldtop.css">','<link rel="stylesheet" href="css/footer.css">\n<link rel="stylesheet" href="css/oldtop.css">',1)
        if p!='flyer.html' and 'css/oldtop.css' not in s and 'css/zen.css' in s: s=s.replace('<link rel="stylesheet" href="css/zen.css">','<link rel="stylesheet" href="css/zen.css">\n<link rel="stylesheet" href="css/oldtop.css">',1)
        if p!='flyer.html' and 'css/steam.css' not in s and 'css/accents.css' in s: s=s.replace('<link rel="stylesheet" href="css/accents.css">','<link rel="stylesheet" href="css/accents.css">\n<link rel="stylesheet" href="css/steam.css">',1)
        if p not in SKIP_SHELL and p!='tech-confessional.html' and 'pager.js' not in s: s=s.replace('</body>','<script src="pager.js" defer></script>\n</body>',1)
        if p in VIEW and 'data-view=' not in s: s=s.replace('<main id="content">','<main id="content" data-pager="off" data-view="'+VIEW[p]+'">',1)
        if p not in ('learn.html','flyer.html') and '<main' in s: s=fix_levels(s)
        for a,b in VOICE: s=s.replace(a,b)
        if p!='flyer.html': s=voice_words.page(s)
        for a,b in LM.items(): s=s.replace(f'href="{a}"',f'href="{b}"')
        if s!=o: open(p,'w').write(s); print('updated',p)
if __name__=='__main__': main()
