#!/usr/bin/env python3
"""Colour audit (BK's rule: never a muted site). Opens every beta page in headless Chrome, finds the accent colours really painted
(backgrounds, borders, text) and counts which of pink, blue, yellow, green, violet each page shows.
A page passes with pink, blue and at least two more. Needs the beta built: python3 scripts/build_beta.py ../zpc-beta
   python3 scripts/color_audit.py [--dark|--light]"""
import glob,http.server,json,os,re,subprocess,sys,threading,functools
CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
root=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..','zpc-beta'))
class H(http.server.SimpleHTTPRequestHandler):
    def translate_path(self,p):
        r=super().translate_path(p)
        return r+'.html' if not os.path.exists(r) and os.path.exists(r+'.html') else r
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8798),functools.partial(H,directory=root)); threading.Thread(target=srv.serve_forever,daemon=True).start()
JS='''<script>addEventListener("load",function(){setTimeout(function(){
function fam(c){var m=c.match(/rgba?\\(([^)]+)\\)/);if(!m)return null;var p=m[1].split(/[ ,\\/]+/).map(Number),a=p.length>3?p[3]:1;if(a<.5)return null;
 var r=p[0]/255,g=p[1]/255,b=p[2]/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,d=mx-mn;if(d<.12||l<.25||l>.9)return null;
 var s=d/(1-Math.abs(2*l-1)),h;if(mx===r)h=((g-b)/d+6)%6;else if(mx===g)h=(b-r)/d+2;else h=(r-g)/d+4;h*=60;if(s<.2)return null;
 return h>=325||h<12?"pink":h>=170&&h<235?"blue":h>=30&&h<68?"yellow":h>=68&&h<165?"green":h>=250&&h<300?"violet":null}
var seen={},n=0;document.querySelectorAll(document.querySelector("main")?"main *":"body *").forEach(function(e){var r=e.getBoundingClientRect();if(r.width<8||r.height<3)return;var cs=getComputedStyle(e);
 var pa=getComputedStyle(e,'::after');var gi=((cs.backgroundImage+' '+(pa.content!=='none'?pa.backgroundImage:'')).match(/rgb[a]?\\([^)]+\\)/g)||[]);gi.forEach(function(c){var f=fam(c);if(f){seen[f]=(seen[f]||0)+1;n++}});
 [cs.backgroundColor,cs.borderTopColor,cs.borderLeftColor,cs.color,cs.outlineColor].forEach(function(c,i){if(i>=1&&i<=2&&parseFloat(cs.borderTopWidth)<2&&parseFloat(cs.borderLeftWidth)<2)return;var f=fam(c);if(f){seen[f]=(seen[f]||0)+1;n++}})});
var d=document.createElement("pre");d.id="res";d.textContent=JSON.stringify(seen);document.body.appendChild(d)},900)})</script></body>'''
mode='--force-dark-mode' if '--light' not in sys.argv else ''
rows=[];bad=0
for f in sorted(glob.glob(root+'/beta/*.html')):
    name=os.path.basename(f)[:-5]
    if name in('404','thanks','flyer','learn') or open(f).read(2500).find('http-equiv="refresh"')>0: continue
    tmp=root+'/beta/zz-audit.html'; open(tmp,'w').write(open(f).read().replace('</body>',JS,1))
    args=[CHROME,'--headless=new','--window-size=1100,900','--virtual-time-budget=4000','--dump-dom','http://127.0.0.1:8798/beta/zz-audit.html']
    if mode: args.insert(2,mode)
    out=subprocess.run(args,capture_output=True,text=True,timeout=60).stdout
    m=re.search(r'<pre id="res">(.*?)</pre>',out)
    seen=json.loads(m.group(1).replace('&quot;','"')) if m else {}
    ok=seen.get('pink',0)>0 and seen.get('blue',0)>0 and len(seen)>=4
    bad+=not ok; rows.append((name,seen,ok))
os.remove(root+'/beta/zz-audit.html')
for n,s,ok in rows: print(('ok   ' if ok else 'MUTE ')+n.ljust(18)+' '.join(f'{k}:{v}' for k,v in sorted(s.items())))
print(f'\n{len(rows)-bad} of {len(rows)} pages show pink, blue and two more colors'); sys.exit(1 if bad else 0)
