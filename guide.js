/* Start where you are: 3D stage icons (Zdog, self-hosted). Click or press Enter to spin, drag to turn. */
(function(){
 if(!window.Zdog)return;
 var RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
 var C={rose:'#F28CA8',sky:'#8FC3E0',lamp:'#F6BC3B',leaf:'#9ACF8A',ink:'#1f2a33'};
 var COL=[C.rose,C.sky,C.lamp,C.leaf,C.rose,C.sky,C.lamp];
 function mk(i,el){
  var I=new Zdog.Illustration({element:el,zoom:1.5,rotate:{x:-.3,y:.5}}),c=COL[i];
  if(i===0){new Zdog.Ellipse({addTo:I,width:70,height:36,stroke:8,color:c});new Zdog.Shape({addTo:I,stroke:18,color:C.ink})}
  if(i===1){new Zdog.Box({addTo:I,width:30,height:30,depth:30,stroke:3,color:c,leftFace:C.sky,rightFace:C.lamp,topFace:C.leaf,bottomFace:C.rose})}
  if(i===2){new Zdog.Box({addTo:I,width:56,height:28,depth:30,stroke:3,color:c,topFace:C.rose,leftFace:C.sky,rightFace:C.lamp,bottomFace:C.leaf,translate:{y:8}});new Zdog.Shape({addTo:I,path:[{x:-14,y:-6},{x:-14,y:-18},{x:14,y:-18},{x:14,y:-6}],closed:false,stroke:6,color:C.ink})}
  if(i===3){new Zdog.Ellipse({addTo:I,width:44,height:44,stroke:8,color:C.rose,translate:{x:-14}});new Zdog.Ellipse({addTo:I,width:44,height:44,stroke:8,color:C.sky,translate:{x:14},rotate:{y:Zdog.TAU/4}})}
  if(i===4){new Zdog.Ellipse({addTo:I,width:62,height:62,stroke:16,color:c})}
  if(i===5){new Zdog.Shape({addTo:I,path:[{x:-24,y:-28},{x:24,y:-28},{x:24,y:4},{arc:[{x:24,y:26},{x:0,y:34}]},{arc:[{x:-24,y:26},{x:-24,y:4}]}],closed:true,stroke:8,color:c,fill:true})}
  if(i===6){new Zdog.Shape({addTo:I,path:[{x:-16,y:-22},{arc:[{x:-16,y:-40},{x:2,y:-40}]},{arc:[{x:20,y:-40},{x:20,y:-22}]},{arc:[{x:20,y:-6},{x:2,y:-6}]},{x:2,y:8}],closed:false,stroke:9,color:c});new Zdog.Shape({addTo:I,translate:{y:28},stroke:11,color:c})}
  return I}
 document.querySelectorAll('.gicon').forEach(function(btn){
  var cv=btn.querySelector('canvas'),I=mk(+btn.dataset.i,cv),spin=false,drag=null;
  function draw(){I.updateRenderGraph()}
  btn.addEventListener('click',function(){spin=!spin&&!RM;btn.setAttribute('aria-pressed',spin)});
  btn.addEventListener('keydown',function(e){if(e.key==='ArrowLeft'){I.rotate.y-=.3;draw()}if(e.key==='ArrowRight'){I.rotate.y+=.3;draw()}});
  cv.addEventListener('pointerdown',function(e){drag={x:e.clientX,y:e.clientY};cv.setPointerCapture(e.pointerId)});
  cv.addEventListener('pointermove',function(e){if(!drag)return;I.rotate.y+=(e.clientX-drag.x)*.015;I.rotate.x+=(e.clientY-drag.y)*.015;drag={x:e.clientX,y:e.clientY};draw()});
  cv.addEventListener('pointerup',function(){drag=null});
  draw();(function loop(){if(spin&&!drag){I.rotate.y+=.03;draw()}requestAnimationFrame(loop)})();
 });
 /* hero phone (native CSS 3D) */
 var ph=document.getElementById('gphone');
 if(ph){var y=.6,x=-.2,d=null,p=RM;function set(){ph.style.transform='rotateX('+x+'rad) rotateY('+y+'rad)'}set();
  ph.parentNode.addEventListener('pointerdown',function(e){d={x:e.clientX,y:e.clientY}});
  addEventListener('pointermove',function(e){if(!d)return;y+=(e.clientX-d.x)*.01;x+=(e.clientY-d.y)*.01;d={x:e.clientX,y:e.clientY};set()});
  addEventListener('pointerup',function(){d=null});
  (function loop(){if(!p&&!d){y+=.005;set()}requestAnimationFrame(loop)})();}
})();
