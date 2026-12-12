#!/usr/bin/env python3
"""Turns the long funders page into a three-slice carousel: the case, the plan, the money.
   Runs after the page is built (build_all.sh). Content is only regrouped, never changed."""
import re
p='funders.html'; s=open(p).read()
if 'class="slices"' in s: raise SystemExit('already sliced')
a=s.index('<h2>The problem</h2>'); mend=s.index('</main>')
# where each slice starts, by heading text
def at(t): return re.search(r'<h2(?: [^>]*)?>'+re.escape(t)+r'</h2>',s).start()
c2=at('Where we have a few advocates'); c3=at('What each level of funding makes possible'); end=at('If you are giving as yourself, not as a funder')
def dials(h):
    for amt,v in(('250,000',100),('150,000',60),('100,000',40),('45,000',18)):
        h=re.sub(r'(<h2[^>]*>\$'+amt+r':[^<]*</h2>)',lambda m:m.group(1)+f'<div class="dial" style="--v:{v}"><i role="img" aria-label="Gauge at {v} percent of the full build"></i><span>${amt}<small>{v}% of the full build, biggest version first</small></span></div>',h,count=1)
    return h
case,plan,money,tail=s[a:c2],s[c2:c3],dials(s[c3:end]),s[end:mend]
names=[('The case','The problem, what exists, our approach'),('The plan','The cities, and how we choose them'),('The money','What each level makes possible')]
tabs=''.join(f'<button type="button" class="btn{" " if i else " uv"}{"" if i==0 else " alt"}" role="tab" id="st-{i}" aria-controls="sl-{i}" aria-selected="{"true" if i==0 else "false"}" data-i="{i}"><b>{n}</b><span>{d}</span></button>' for i,(n,d) in enumerate(names))
def slice_(i,body): return f'<div class="slice" id="sl-{i}" role="tabpanel" aria-labelledby="st-{i}"{"" if i==0 else " hidden"}>{body}</div>'
nav='<div class="slice-nav"><button type="button" class="btn alt" id="sl-prev">Previous slice</button><p class="small" id="sl-count" role="status">1 of 3</p><button type="button" class="btn" id="sl-next">Next slice</button></div>'
js='''<script>
(function(){
  var tabs=[].slice.call(document.querySelectorAll(".slices [role=tab]")),panels=[].slice.call(document.querySelectorAll(".slices .slice")),i=0,box=document.querySelector(".slices");
  function show(n,scroll){i=Math.max(0,Math.min(2,n));panels.forEach(function(p,k){p.hidden=k!==i});tabs.forEach(function(t,k){t.setAttribute("aria-selected",k===i?"true":"false");t.className="btn"+(k===i?" uv":" alt")});
    document.getElementById("sl-count").textContent=(i+1)+" of 3";document.getElementById("sl-prev").disabled=i===0;document.getElementById("sl-next").disabled=i===2;
    if(scroll)box.scrollIntoView({block:"start"});}
  tabs.forEach(function(t,k){t.addEventListener("click",function(){show(k,true)})});
  document.getElementById("sl-prev").addEventListener("click",function(){show(i-1,true)});
  document.getElementById("sl-next").addEventListener("click",function(){show(i+1,true)});
  var x0=null;box.addEventListener("touchstart",function(e){var t=e.target;x0=(e.touches.length===1&&!t.closest("table,.tablewrap,input,textarea"))?e.touches[0].clientX:null},{passive:true});
  box.addEventListener("touchend",function(e){if(x0===null)return;var dx=e.changedTouches[0].clientX-x0;x0=null;if(Math.abs(dx)>80)show(i+(dx<0?1:-1),true)});
  function fromHash(){var h=decodeURIComponent(location.hash.slice(1));if(!h)return false;var el=document.getElementById(h);var pn=el&&el.closest(".slice");if(!pn)return false;show(panels.indexOf(pn),false);el.scrollIntoView();return true}
  if(!fromHash())show(0,false);
  window.addEventListener("hashchange",fromHash);
})();
</script>'''
block=f'<section class="slices" aria-label="This page in three slices"><div class="slice-tabs" role="tablist">{tabs}</div>{slice_(0,case)}{slice_(1,plan)}{slice_(2,money)}{nav}</section>\n'
s=s[:a]+block+tail+s[mend:]
s=s.replace('</main>','</main>',1)
# script before the end of main's footer: append just after the slices block
s=s.replace(block,block+js,1)
open(p,'w').write(s); print('funders.html sliced: 3 slices')
