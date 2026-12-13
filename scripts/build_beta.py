#!/usr/bin/env python3
"""Builds the unlisted beta copy of this branch's pages into <target>/beta/ for the production repo.
   python3 scripts/build_beta.py /path/to/checkout-of-main
Run from the branch you want to show. Writes <target>/beta/ and <target>/_headers (noindex for /beta/*).
Pages and assets that already exist unchanged on production are linked there with absolute paths,
so beta holds only what the branch adds or changes. Nothing outside beta/ and _headers is touched."""
import sys,re,os,shutil,glob
root=os.getcwd(); target=sys.argv[1]; out=os.path.join(target,'beta')
SKIP_HTML={'404.html'}          # big or generated; beta links to the live copy
COPY_ASSETS=['css/zen.css','css/accents.css','css/steam.css','vendor/maplibre/maplibre-gl.js','vendor/maplibre/maplibre-gl.css','css/fonts.css','css/plain.css','css/daylight.css','forms.js','pager.js','curriculum.js','img/og-card.png','css/footer.css','askpoll.js','css/askpoll.css','css/metro.css','css/oldtop.css','css/views.css','listviews.js','metro.js','views.js']
pages=sorted(p for p in glob.glob('*.html') if p not in SKIP_HTML)
copied=set(pages)|set(COPY_ASSETS)
# Beta shows the full library, including Darknet Diaries retellings that the live page leaves out.
import subprocess
LIVE_LIB=open('library.html','rb').read()
subprocess.run(['python3','scripts/build_library.py'],env={**os.environ,'LIB_BETA':'1'},check=True,stdout=subprocess.DEVNULL)
subprocess.run(['python3','scripts/postprocess_site.py'],check=True,stdout=subprocess.DEVNULL)
BETA_LIB=open('library.html').read()
open('library.html','wb').write(LIVE_LIB)
if os.path.exists(out): shutil.rmtree(out)
os.makedirs(out)
BAR='<div class="betabar" role="note"><strong>Beta preview.</strong> A draft of the new Zen Privacy Collective site, shared for feedback. Things may change. <a href="/">See the live site</a></div>'
def fix(m):
    attr,val=m.group(1),m.group(2)
    if val in('./','index.html'): return f'{attr}="/beta/"'
    if re.match(r'(?:[a-z]+:|//|/|#)',val,re.I) or val=='': return m.group(0)
    path,frag=(val.split('#',1)+[''])[:2]; path=path.split('?')[0]
    if path=='': return m.group(0)
    f=('#'+frag) if frag else ''
    if path in copied:
        if path=='index.html': return f'{attr}="/beta/{f}"'
        return f'{attr}="/beta/'+(path[:-5] if path.endswith('.html') else path)+f'"'.replace('"',f+'"',1) if False else f'{attr}="/beta/'+(path[:-5] if path.endswith('.html') else path)+f+'"'
    new='/'+(path[:-5] if path.endswith('.html') else path)
    return f'{attr}="{new}{f}"'
for p in pages:
    s=BETA_LIB if p=='library.html' else open(p).read()
    s=re.sub(r'<link rel="canonical"[^>]*>\n?','',s)
    s=re.sub(r'<meta name="robots"[^>]*>\n?','',s)
    s=s.replace('<head>','<head>\n<meta name="robots" content="noindex, nofollow">',1)
    s=re.sub(r'\b(href|src)="([^"]*)"',fix,s)
    s=re.sub(r'(<body[^>]*>)',lambda m:m.group(1)+'\n'+BAR,s,count=1)
    open(os.path.join(out,p),'w').write(s)
for a in COPY_ASSETS:
    os.makedirs(os.path.dirname(os.path.join(out,a)) or out,exist_ok=True)
    d=open(a,'rb').read()
    if a=='css/fonts.css': d=d.replace(b'../fonts/',b'/fonts/')
    if a=='css/daylight.css': d+=b"\n/* beta bar */\n.betabar{background:#1F2A33;color:#EAF0F2;text-align:center;padding:8px 14px;font:700 15px/1.4 Archivo,system-ui,sans-serif}.betabar a{color:#F6BC3B}\n"
    open(os.path.join(out,a),'wb').write(d)
h=os.path.join(target,'_headers'); cur=open(h).read() if os.path.exists(h) else ''
if '/beta/*' not in cur:
    open(h,'w').write(cur+('\n' if cur and not cur.endswith('\n') else '')+'/beta/*\n  X-Robots-Tag: noindex, nofollow\n  Cache-Control: no-store\n')
print('beta pages:',len(pages),'-> ',out)
