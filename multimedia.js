// Paige Industries Multimedia Company - preview behaviour (Dec 16, 2026)
(()=>{
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const rm=matchMedia('(prefers-reduced-motion: reduce)').matches;

// mobile menu
const bg=$('.mburger'), nv=$('.mnav');
if(bg&&nv){bg.addEventListener('click',()=>{const o=nv.classList.toggle('open');bg.setAttribute('aria-expanded',o)});}

// Old hash links from existing pages (/#games, /#music, /#wallet ...) -> new pages
if(document.body.dataset.page==='home'&&location.hash){
 const h=location.hash.slice(1);
 const map={games:'games.html#play-free',music:'music.html',webtoons:'writing.html','start-of-the-end':'books.html',wallet:'portal.html#wallet',about:'portal.html#about'};
 if(map[h]) location.replace(map[h]);
}

function rotator(root,items,render,interval){
 if(!root||!items.length) return;
 const stage=root.querySelector('.stage')||root;
 stage.insertAdjacentHTML('beforeend',items.map((it,i)=>render(it,i)).join(''));
 const slides=[...stage.querySelectorAll('.slide')], dots=root.querySelector('.dots'), info=root.querySelector('.blurb'), extra=root.parentElement.querySelector('.acts');
 let k=0,timer=null;
 if(dots) dots.innerHTML=items.map((_,i)=>`<button type="button" aria-label="Show ${i+1} of ${items.length}"></button>`).join('');
 function go(n){k=(n+items.length)%items.length;slides.forEach((s,i)=>{s.classList.toggle('on',i===k);s.setAttribute('aria-hidden',i!==k)});if(dots)[...dots.children].forEach((d,i)=>d.setAttribute('aria-current',i===k));if(info)info.innerHTML=items[k].blurbHtml||esc(items[k].blurb||'');if(extra)extra.innerHTML=items[k].actsHtml||'';if(root.onShow)root.onShow(items[k],k);}
 function start(){if(!rm&&items.length>1){stop();timer=setInterval(()=>go(k+1),interval)}}
 function stop(){timer&&clearInterval(timer)}
 root.querySelector('.prev')?.addEventListener('click',()=>{go(k-1);start()});
 root.querySelector('.next')?.addEventListener('click',()=>{go(k+1);start()});
 if(dots)[...dots.children].forEach((d,i)=>d.addEventListener('click',()=>{go(i);start()}));
 root.addEventListener('mouseenter',stop);root.addEventListener('mouseleave',start);
 root.addEventListener('focusin',stop);
 go(0);start();
}

// GAMES pillar
const gp=$('#games-rotator');
if(gp&&window.MM_GAMES){
 const G=window.MM_GAMES.map(g=>({...g,blurbHtml:`<b>${esc(g.title)}</b>${g.sub?' · '+esc(g.sub):''} — ${esc(g.blurb)}`,
   actsHtml:`<a class="btn" href="${esc(g.page)}">About ${esc(g.title)}</a>${g.play?`<a class="btn ghost" href="${esc(g.play)}">▶ Play free</a>`:''}<a class="btn ghost" href="games.html#play-free">All games</a>`}));
 rotator(gp,G,g=>`<a class="slide" href="${esc(g.page)}">${g.img?`<img src="${esc(g.img)}" alt="${esc(g.title)} key art" loading="lazy">`:'<div class="noimg"></div>'}<div class="cap"><span class="tag">${esc(g.tag)}</span><b>${esc(g.title)}</b><span>${esc(g.sub||'')}</span></div></a>`,6000);
}

// NOVEL pillar (WordPad-style window). Flattens novels x pages into one rotation.
const np=$('#novel-rotator');
if(np&&window.MM_NOVELS){
 const pages=[];window.MM_NOVELS.forEach(n=>n.pages.forEach((p,pi)=>pages.push({novel:n,p,pi})));
 const stage=np.querySelector('.wp-page'), status=np.querySelector('.wp-status .pg'), fname=np.querySelector('.wt'), links=document.querySelector('#books .nlinks');
 let k=0,timer;
 const dots=np.querySelector(`.dots`);if(dots)dots.innerHTML=pages.map((_,i)=>`<button type="button" aria-label="Page ${i+1}"></button>`).join('');
 function go(n){k=(n+pages.length)%pages.length;const {novel,p,pi}=pages[k];
  stage.innerHTML=`<h3>${esc(p.heading)}</h3><p class="meta">${esc(novel.title)} · ${esc(novel.series)} · by ${esc(novel.author)}</p>`+p.paras.map(t=>/^TODO/.test(t)?`<p><span class="todo">${esc(t)}</span></p>`:`<p>${esc(t)}</p>`).join('');
  fname.textContent=novel.file+' - Editor';status.textContent=`Page ${pi+1} of ${novel.pages.length}`;
  [...dots.children].forEach((d,i)=>d.setAttribute('aria-current',i===k));
  if(links)links.innerHTML=novel.links.map(l=>`<a href="${esc(l.url)}" rel="noopener">${esc(l.label)}</a>`).join('')+'<a href="books.html">Books page →</a>';}
 function start(){if(!rm&&pages.length>1){clearInterval(timer);timer=setInterval(()=>go(k+1),7000)}}
 np.querySelector('.prev').onclick=()=>{go(k-1);start()};np.querySelector('.next').onclick=()=>{go(k+1);start()};
 [...dots.children].forEach((d,i)=>d.onclick=()=>{go(i);start()});
 np.addEventListener('mouseenter',()=>clearInterval(timer));np.addEventListener('mouseleave',start);
 go(0);start();
}

// MUSIC: randomized artist cards (link straight to YouTube) + artist list -> releases
function shuffle(a){a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const AC=window.MM_ARTISTS||[];
const art={fp:'assets/records/false-paradox-logo.webp'};
function artistCards(el,linkTo){if(!el)return;el.innerHTML=shuffle(AC).map(a=>{
 const inner=a.id==='false-paradox'?`<img class="fpl" src="/assets/records/fp/fp-logo-white.webp" alt="" loading="lazy"><img class="fpw" src="/assets/records/fp/fp-wordmark-white.webp" alt="${esc(a.name)}" loading="lazy">`:`<span class="gsname">${esc(a.name)}</span>`;
 const href=linkTo==='page'?(a.page||a.youtube):(a.youtube);
 const badge=linkTo==='page'?'View artist':'&#9654; YouTube';
 return `<a class="acard ${a.id==='false-paradox'?'fp':'gs'}" href="${esc(href)}"${linkTo==='page'?'':' rel="noopener" target="_blank"'}>${inner}<span class="yt">${badge}</span><span class="nm">${esc(a.name)}</span></a>`}).join('')}
const STREAM={spotify:'Spotify',appleMusic:'Apple Music',youtubeMusic:'YouTube Music',amazonMusic:'Amazon Music',deezer:'Deezer',itunes:'iTunes'};
function releaseList(a){
 if(!a.releases.length) return '<p class="note">No public releases yet.</p>';
 return '<div class="releases">'+a.releases.map(r=>{const streams=Object.entries(r.links||{}).filter(([,u])=>u).map(([k,u])=>`<a href="${esc(u)}" rel="noopener">${esc(STREAM[k]||k)}</a>`).join('');
  return `<div class="rel">${r.youtube?`<img src="https://i.ytimg.com/vi/${esc(r.youtube)}/mqdefault.jpg" alt="" loading="lazy" onerror="this.style.visibility='hidden'">`:''}<div class="t"><b>${esc(r.title)}</b><small>${esc(r.type)}</small>${streams?`<div class="streams">${streams}</div>`:''}</div>${r.youtube?`<a class="yl" href="https://www.youtube.com/watch?v=${esc(r.youtube)}" rel="noopener" target="_blank">▶ Listen free</a>`:'<span class="todo">TODO link</span>'}</div>`}).join('')+'</div>'}
function artistList(listEl,outEl){
 if(!listEl)return;
 listEl.innerHTML=AC.map(a=>`<li><button type="button" data-a="${a.id}" aria-expanded="false" aria-controls="${outEl.id}"><span>${esc(a.name)}</span><small>${esc(a.kind)} · ${a.releases.length} on YouTube</small></button></li>`).join('');
 const show=id=>{const a=AC.find(x=>x.id===id);if(!a)return;[...listEl.querySelectorAll('button')].forEach(b=>b.setAttribute('aria-expanded',b.dataset.a===id));
  outEl.innerHTML=`<h3 style="margin:6px 0 4px">${esc(a.name)}</h3><p class="sub" style="margin:0 0 10px;color:var(--mut)">${esc(a.note||'')} · <a href="${esc(a.youtube)}" rel="noopener">YouTube channel</a></p>`+releaseList(a);};
 listEl.addEventListener('click',e=>{const b=e.target.closest('button[data-a]');if(b){show(b.dataset.a);history.replaceState(null,'','#'+b.dataset.a)}});
 const want=location.hash.slice(1);show(AC.some(a=>a.id===want)?want:AC[0]?.id);
}
artistCards($('#artist-cards'),'youtube');artistList($('#artist-list'),$('#artist-releases'));
artistCards($('#artist-cards-2'),'page');artistList($('#artist-list-2'),$('#artist-releases-2'));

// WRITING pillar
const wg=$('#writing-grid');
if(wg&&window.MM_WRITING){wg.innerHTML=window.MM_WRITING.map(w=>`<${w.url?'a':'div'} class="wtoon" ${w.url?`href="${esc(w.url)}" rel="noopener"`:''}><img src="${esc(w.img)}" alt="${esc(w.title)} cover" loading="lazy"><span><b>${esc(w.title)}</b><small>${esc(w.tags)} · ${esc(w.status)}</small></span></${w.url?'a':'div'}>`).join('')}

// GAMES page
function gcard(g,paid){
 const img=g.img?`<img src="/${esc(g.img)}" alt="${esc(g.title)} key art" loading="lazy">`:`<span class="ph">${paid?'STEAM':'PAIGE GAMES'}</span>`;
 let acts='';
 if(!paid){acts=(g.play?`<a class="btn lime" href="${esc(g.play)}">▶ Play free</a>`:`<button class="btn off" disabled>${esc(g.tag)}</button>`)+(g.page?`<a class="btn ghost" href="${esc(g.page)}">Details</a>`:'')}
 else{acts=(g.steam?`<a class="btn" href="${esc(g.steam)}" rel="noopener">Get it on Steam</a>`:`<button class="btn off" disabled title="Steam page not verified">Get it on Steam</button> <span class="soon">Coming soon</span>`)+(g.page?`<a class="btn ghost" href="${esc(g.page)}">Details</a>`:'')}
 return `<article class="gcard ${paid?'paid':''}"><div class="im">${img}</div><div class="bd"><span class="tag">${esc(g.tag)}</span><h3>${esc(g.title)}${g.sub?'<small style="font:500 15px var(--sans);color:var(--mut)"> · '+esc(g.sub)+'</small>':''}</h3><p>${/^TODO/.test(g.blurb)?`<span class="todo">${esc(g.blurb)}</span>`:esc(g.blurb)}</p><div class="row">${acts}</div></div></article>`}
if($('#free-games')) $('#free-games').innerHTML=(window.MM_FREE_GAMES||[]).map(g=>gcard(g,false)).join('');
if($('#paid-games')) $('#paid-games').innerHTML=(window.MM_PAID_GAMES||[]).map(g=>gcard(g,true)).join('');

// BOOKS page: static WordPad view of the novel
const bp=$('#book-page');
if(bp&&window.MM_NOVELS){const n=window.MM_NOVELS[0],p=n.pages[0];bp.innerHTML=`<h3>${esc(p.heading)}</h3><p class="meta">${esc(n.title)} · ${esc(n.series)} · by ${esc(n.author)}</p>`+p.paras.map(t=>`<p>${esc(t)}</p>`).join('');
 $('#book-links').innerHTML=n.links.map(l=>`<a class="btn ghost" href="${esc(l.url)}" rel="noopener">${esc(l.label)}</a>`).join('')}

// SHOP
const ICONS={
 tee:'<svg class="icon" viewBox="0 0 100 100" aria-hidden="true"><path d="M35 12 15 22l7 16 8-4v52h40V34l8 4 7-16-20-10c-3 7-27 7-30 0z" fill="#1d1a24"/><path d="M35 12c3 7 27 7 30 0" fill="none" stroke="#c9f23c" stroke-width="3"/></svg>',
 hoodie:'<svg class="icon" viewBox="0 0 100 100" aria-hidden="true"><path d="M34 20c0-12 32-12 32 0l20 10-6 18-8-4v44H28V44l-8 4-6-18z" fill="#2b2733"/><path d="M36 20c4 10 24 10 28 0" fill="none" stroke="#c9f23c" stroke-width="3"/><path d="M46 30v14M54 30v14" stroke="#c9f23c" stroke-width="2"/><rect x="36" y="64" width="28" height="14" rx="3" fill="none" stroke="#8c84a0" stroke-width="2"/></svg>',
 hat:'<svg class="icon" viewBox="0 0 100 100" aria-hidden="true"><path d="M22 62c0-26 12-38 28-38s28 12 28 38z" fill="#1d1a24"/><path d="M14 62h72c4 0 4 8-2 9-18 3-50 3-68 0-6-1-6-9-2-9z" fill="#2b2733"/><circle cx="50" cy="26" r="3" fill="#c9f23c"/></svg>',
 poster:'<svg class="icon" viewBox="0 0 100 100" aria-hidden="true"><rect x="24" y="10" width="52" height="80" fill="#fff" stroke="#1d1a24" stroke-width="3"/><rect x="30" y="16" width="40" height="46" fill="#4a2c6d"/><circle cx="50" cy="38" r="12" fill="#c9f23c"/><rect x="30" y="68" width="40" height="4" fill="#1d1a24"/><rect x="30" y="76" width="26" height="4" fill="#8c84a0"/></svg>',
 sticker:'<svg class="icon" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="36" fill="#fff" stroke="#cfc8dc" stroke-width="2"/><circle cx="50" cy="50" r="29" fill="#b8325a"/><path d="M70 20c8 4 12 10 14 18l-16-4z" fill="#ece5d6"/><path d="M40 60V38l20-4v22" fill="none" stroke="#fff" stroke-width="4"/><circle cx="37" cy="61" r="5" fill="#fff"/><circle cx="57" cy="57" r="5" fill="#fff"/></svg>'};
function money(v){return '$'+Number(v).toFixed(2)}
function pcard(p){
 const img=p.image?`<img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy">`:(ICONS[p.icon]||'');
 const price=p.priceIsPlaceholder?`<span class="price">Price coming soon</span>`:`<span class="price">${p.priceRange&&p.priceRange.length>1?'From ':''}${money(p.price)}</span>`;
 const sizes=[...new Set((p.variants||[]).map(v=>v.size).filter(Boolean))].join(', ');
 const todo=/TODO/.test(sizes);
 return `<article class="pcard" data-coll="${esc(p.collection||'')}"><div class="pi">${img}</div><div class="pb"><h3>${esc(p.name)}</h3><div>${price}</div><div class="opts">${todo?'Sizes: coming soon':'Sizes: '+esc(sizes)}</div><button class="btn off" type="button" disabled aria-disabled="true">Coming soon</button></div></article>`}
function collOf(n){n=n.toLowerCase();if(/timber|duck bark|quack/.test(n))return 'Camo';if(/signature/.test(n))return 'Signature';if(/disciple/.test(n))return 'Disciple';return 'Other'}
const fpOut=$('#fp-releases');
if(fpOut){const a=AC.find(x=>x.id==='false-paradox');fpOut.innerHTML=`<p style="color:var(--mut)">${esc(a.note||'')} &middot; <a href="${esc(a.youtube)}" rel="noopener">YouTube channel</a></p>`+releaseList(a)}
async function shop(){
 const page=document.body.dataset.page;if(!/^shop/.test(page))return;
 const data=await (await fetch('/shop/products.json')).json();
 if(page==='shop'){
  $('#brand-cards').innerHTML=data.brands.map(b=>`<a class="bcard ${b.id==='lift-within'?'lw':'fp'}" href="${esc(b.page)}"><div class="bi"><img src="${esc(b.image)}" alt="${esc(b.name)}"></div><div class="bb"><p class="eyebrow">${esc(b.kind)}</p><h2>${esc(b.name)}</h2><p>${esc(b.tagline)}</p><span class="btn">Visit the ${esc(b.name)} shop →</span></div></a>`).join('');
 }
 const grid=$('#product-grid');if(!grid)return;
 const brand=page==='shop-lw'?'lift-within':'false-paradox';
 let items=data.products.filter(p=>p.brand===brand);
 if(brand==='lift-within')items.forEach(p=>p.collection=collOf(p.name));
 const draw=(c)=>grid.innerHTML=items.filter(p=>!c||c==='All'||p.collection===c).map(pcard).join('');
 draw();
 const f=$('#coll-filters');
 if(f){const cs=['All',...new Set(items.map(p=>p.collection))];f.innerHTML=cs.map((c,i)=>`<button type="button" aria-pressed="${i===0}">${esc(c)}</button>`).join('');
  f.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;[...f.children].forEach(x=>x.setAttribute('aria-pressed',x===b));draw(b.textContent)})}
}
shop();
})();
