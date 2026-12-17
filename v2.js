// Paige Industries v2 motion layer (preview). Respects prefers-reduced-motion.
(()=>{
const rm=matchMedia('(prefers-reduced-motion: reduce)').matches;
// header goes solid after the hero
const mh=document.querySelector('.mh');
if(mh&&document.body.dataset.page==='home'){const f=()=>mh.classList.toggle('solid',scrollY>60);f();addEventListener('scroll',f,{passive:true});}
// hero showreel
const reel=document.getElementById('reel'),bar=document.getElementById('reelbar');
if(reel&&bar){
 const sl=[...reel.children],bt=[...bar.children],DUR=6000;let k=0,t;
 bar.style.setProperty('--dur',DUR/1000+'s');
 function go(n){k=(n+sl.length)%sl.length;sl.forEach((s,i)=>s.classList.toggle('on',i===k));bt.forEach((b,i)=>{b.setAttribute('aria-current',i===k);const fi=b.querySelector('i');if(fi){fi.style.animation='none';fi.offsetWidth;fi.style.animation=''}});
  sl[k].querySelector('img').loading='eager';sl[(k+1)%sl.length].querySelector('img').loading='eager';}
 function start(){if(rm)return;clearInterval(t);t=setInterval(()=>go(k+1),DUR)}
 bt.forEach((b,i)=>b.addEventListener('click',()=>{go(i);start()}));
 document.addEventListener('visibilitychange',()=>document.hidden?clearInterval(t):start());
 go(0);start();
 // slow parallax on the hero art
 if(!rm){addEventListener('scroll',()=>{const y=Math.min(scrollY,innerHeight);reel.style.transform='translateY('+(y*0.25)+'px)'},{passive:true});}
}
// reveal on scroll
const rv=[...document.querySelectorAll('.rv')];
if(rm||!('IntersectionObserver' in window)){rv.forEach(e=>e.classList.add('in'))}
else{const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{rootMargin:'0px 0px -8% 0px'});rv.forEach(e=>io.observe(e));}
// big section numbers drift
if(!rm){const nums=[...document.querySelectorAll('.world .num')];if(nums.length)addEventListener('scroll',()=>{nums.forEach(n=>{const r=n.parentElement.getBoundingClientRect();n.style.transform='translateY('+(r.top*-0.15)+'px)'})},{passive:true});}
})();
