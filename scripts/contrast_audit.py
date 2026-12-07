#!/usr/bin/env python3
"""Contrast audit (BK, 7 Dec 2026: no black text on a dark colour). Opens every beta page in headless Chrome in dark AND light mode,
walks every visible text element, finds the colour actually behind it and reports WCAG ratios under 4.5 (3 for large text).
Needs the beta built: python3 scripts/build_beta.py ../zpc-beta       python3 scripts/contrast_audit.py [page ...]"""
import glob,http.server,json,os,re,subprocess,sys,threading,functools
CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
root=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..','zpc-beta'))
class H(http.server.SimpleHTTPRequestHandler):
    def translate_path(self,p):
        r=super().translate_path(p)
        return r+'.html' if not os.path.exists(r) and os.path.exists(r+'.html') else r
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8797),functools.partial(H,directory=root)); threading.Thread(target=srv.serve_forever,daemon=True).start()
JS='''<script>addEventListener("load",function(){setTimeout(function(){
function P(c){var m=c.match(/rgba?\\(([^)]+)\\)/);if(!m)return null;var p=m[1].split(/[ ,\\/]+/).map(Number);return {r:p[0],g:p[1],b:p[2],a:p.length>3?p[3]:1}}
function L(c){function f(v){v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)}return .2126*f(c.r)+.7152*f(c.g)+.0722*f(c.b)}
function bg(e){var layers=[];for(var n=e;n;n=n.parentElement){var cs=getComputedStyle(n),c=P(cs.backgroundColor);if(c&&c.a>0)layers.push(c);if(c&&c.a>=.98)break;}
 var base={r:18,g:28,b:36,a:1};if(!layers.length||layers[layers.length-1].a<.98)layers.push(matchMedia("(prefers-color-scheme: dark)").matches?base:{r:245,g:248,b:247,a:1});
 var out=layers[layers.length-1];for(var i=layers.length-2;i>=0;i--){var t=layers[i];out={r:t.r*t.a+out.r*(1-t.a),g:t.g*t.a+out.g*(1-t.a),b:t.b*t.a+out.b*(1-t.a),a:1}}return out}
function ratioOf(f,b){var l1=L(f),l2=L(b);return (Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05)}
function gradCols(e){for(var n=e;n;n=n.parentElement){var cs=getComputedStyle(n),c=P(cs.backgroundColor);var gi=cs.backgroundImage;if(gi&&gi!=="none"&&gi.indexOf("radial-gradient")<0&&gi.indexOf("linear-gradient")>-1&&!/^\S+ [0-9.]{1,4}px/.test(cs.backgroundSize)&&!/ (?:[0-9]{1,2}(?:\.[0-9]+)?)px$/.test(cs.backgroundSize)){var m=gi.match(/rgba?\\([^)]+\\)/g);if(m&&n.getBoundingClientRect().height<400)return m.map(P).filter(function(x){return x&&x.a>.5})}if(c&&c.a>=.98)return null}return null}
var bad=[],seen={};document.querySelectorAll("body *").forEach(function(e){
 if(e.closest(".brand b")||["SCRIPT","STYLE","svg","path","circle","g","title","SVG"].indexOf(e.tagName)>-1||e.closest("svg"))return;
 var own="";[].forEach.call(e.childNodes,function(n){if(n.nodeType===3)own+=n.textContent});own=own.trim();if(!own)return;
 var r=e.getBoundingClientRect();if(r.width<2||r.height<2)return;var cs=getComputedStyle(e);if(cs.visibility==="hidden"||cs.display==="none"||+cs.opacity<.3)return;
 var tc=P(cs.color);if(!tc)return;var b=bg(e);var fg={r:tc.r*tc.a+b.r*(1-tc.a),g:tc.g*tc.a+b.g*(1-tc.a),b:tc.b*tc.a+b.b*(1-tc.a)};
 var l1=L(fg),l2=L(b),ratio=(Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05);var fs=parseFloat(cs.fontSize),bold=+cs.fontWeight>=700,large=fs>=24||(fs>=18.66&&bold);
 var gc=gradCols(e);if(gc&&gc.length){gc.forEach(function(g){var rr=ratioOf(fg,g);if(rr<ratio)ratio=rr})}
 if(ratio<(large?3:4.5)){var k=e.tagName.toLowerCase()+"."+(e.className&&e.className.baseVal===undefined?e.className:"")+"|"+own.slice(0,30);if(seen[k])return;seen[k]=1;bad.push(ratio.toFixed(2)+" "+k+" fg="+cs.color+" bg=rgb("+Math.round(b.r)+","+Math.round(b.g)+","+Math.round(b.b)+")")}});
[].forEach.call(document.styleSheets,function(ss){var rules;try{rules=ss.cssRules}catch(x){return}[].forEach.call(rules,function(r){if(!r.selectorText||r.selectorText.indexOf(":hover")<0||!r.style)return;if(!r.style.color&&!r.style.backgroundColor&&!r.style.background)return;
 r.selectorText.split(",").forEach(function(sel){if(sel.indexOf(":hover")<0)return;var base=sel.replace(/:hover/g,"").trim();var els;try{els=document.querySelectorAll(base)}catch(x){return}
 for(var i=0;i<Math.min(2,els.length);i++){var e=els[i],pr=document.createElement("span");e.appendChild(pr);var cm=r.style.cssText.match(/background(?:-color)?:\\s*([^;]+)/);var fgv=r.style.color||getComputedStyle(e).color,bgv=r.style.backgroundColor||(cm&&cm[1].indexOf("gradient")<0?cm[1]:"");
  pr.style.color=fgv;var fc=P(getComputedStyle(pr).color);var bc;if(bgv){pr.style.backgroundColor=bgv;bc=P(getComputedStyle(pr).backgroundColor)}else bc=bg(e);pr.remove();if(!fc||!bc||!bgv)continue;
  var rr=ratioOf(fc,bc);if(rr<4.5&&bc.a>.5){var k="HOVER "+sel.trim().slice(0,70);if(!seen[k]){seen[k]=1;bad.push(rr.toFixed(2)+" "+k+" fg="+fgv+" bg="+bgv)}}}})})});
var d=document.createElement("pre");d.id="res";d.textContent=JSON.stringify(bad);document.body.appendChild(d)},800)})</script></body>'''
pages=sys.argv[1:] or [os.path.basename(f)[:-5] for f in sorted(glob.glob(root+'/beta/*.html'))]
total=0
for name in pages:
    f=f'{root}/beta/{name}.html'
    if name in('404',) or 'http-equiv="refresh"' in open(f).read(2500): continue
    tmp=root+'/beta/zz-contrast.html'; open(tmp,'w').write(open(f).read().replace('</body>',JS,1))
    for mode,flag in(('dark','--blink-settings=preferredColorScheme=1'),('light','--blink-settings=preferredColorScheme=0')):
        out=subprocess.run([CHROME,'--headless=new',flag,'--window-size=1100,900','--virtual-time-budget=4000','--dump-dom','http://127.0.0.1:8797/beta/zz-contrast.html'],capture_output=True,text=True,timeout=60).stdout
        m=re.search(r'<pre id="res">(.*?)</pre>',out,re.S)
        bad=json.loads(m.group(1).replace('&quot;','"').replace('&amp;','&').replace('&lt;','<').replace('&gt;','>')) if m else ['(no result)']
        for b in bad: print(f'{name:18} {mode:5} {b}'); total+=1
os.remove(root+'/beta/zz-contrast.html'); print(f'\n{total} contrast problems'); sys.exit(1 if total else 0)
