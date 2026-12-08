/* Rotating figures: verified numbers from our Library sources. Pause button; static under reduced motion. */
(function(){
 var F=[["56%","of U.S. adults say they frequently click \"agree\" without reading what it says. (Pew, 2023)"],
  ["36%","of U.S. adults say they never read a privacy policy. (Pew, 2019)"],
  ["$20.9 billion","in losses reported to the FBI's Internet Crime Complaint Center in 2025."],
  ["201,266","complaints came from people 60 and older in 2025, with $7.7 billion in reported losses. (FBI)"]];
 var box=document.getElementById('figs'); if(!box)return;
 var b=box.querySelector('b'),sp=box.querySelector('span'),btn=box.querySelector('.figpause'),i=0,paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
 function show(n){i=(n+F.length)%F.length;box.classList.remove('in');b.textContent=F[i][0];sp.textContent=F[i][1];void box.offsetWidth;box.classList.add('in')}
 show(0); if(paused){btn.setAttribute('aria-pressed','true');btn.textContent='Play'}
 btn.addEventListener('click',function(){paused=!paused;btn.setAttribute('aria-pressed',paused);btn.textContent=paused?'Play':'Pause'});
 setInterval(function(){if(!paused)show(i+1)},6000);
 box.addEventListener('keydown',function(e){if(e.key==='ArrowRight')show(i+1);if(e.key==='ArrowLeft')show(i-1)});
})();
