/* Yoyo Finder: a guided helper that asks a few questions and recommends a yoyo.
   Runs entirely in the browser from window.CATALOG. No network calls, no storage,
   no free text: answers are picked from buttons, so nothing personal is collected or sent.
   Add buttons use [data-add], which index.html already handles (adds to cart, opens the drawer). */
(function(){
  'use strict';
  var CAT=(window.CATALOG&&window.CATALOG.products)||[]; if(!CAT.length) return;
  var byH={}; CAT.forEach(function(p){ byH[p.h]=p; });
  var STORE='https://gentrystein.com';

  /* ---- what we know about each yoyo: who it suits and why (from product pages and the blog) ---- */
  var PICKS=[
    {h:'yoyo-master-pack',lv:['new'],st:['learn'],w:10,why:'Three yoyos in the order you learn: responsive VYRAL first, Replay Pro for your first bind, then a metal G Speed.'},
    {h:'vyral-dna-trick-pack',lv:['new','basic'],st:['dna','learn'],w:8,why:'A responsive VYRAL that comes back with a tug, plus the swivel DNA string. The easy way into fingerspins.'},
    {h:'arrow-dna',lv:['new','basic'],st:['dna','learn'],w:6,why:'Responsive, with a fingerspin face. The lowest-cost way to start and to learn the DNA.'},
    {h:'replay-pro',lv:['basic'],st:['unresp'],w:8,why:'The plastic that won a US National title. Tough and cheap, so it is ideal for learning your first bind.'},
    {h:'shutter',lv:['basic','bind'],st:['unresp','stable'],w:9,why:'The yoyo that won Gentry\'s first World title. The classic first metal.'},
    {h:'g-speed-yoyo',lv:['basic','bind'],st:['unresp','speed'],w:9,why:'Compact 52mm full metal. Fast on the string and forgiving to land.'},
    {h:'dna-king-yoyo',lv:['basic','bind'],st:['dna'],w:10,why:'Self-centering metal fingerspin area, and DNA string comes in the box.'},
    {h:'dna',lv:['basic','bind'],st:['dna'],w:7,why:'Built for the DNA, the fingerspin trick with 100M+ views.'},
    {h:'vyral-mini-yoyo',lv:['bind'],st:['dna','fun'],w:8,why:'A mini tri-material fingerspin yoyo. Small enough to pocket, more strands per throw.'},
    {h:'99-dragons',lv:['bind'],st:['dna','fun'],w:7,why:'Free-spinning shells let you catch it mid-air while it spins. Steel rims for longer spin.'},
    {h:'nine-dragons-yoyo',lv:['bind'],st:['fun','dna'],w:6,why:'Free-spinning outer shells: catch it in mid-air while it is still spinning.'},
    {h:'super-g-yoyo',lv:['bind','comp'],st:['stable'],w:9,why:'56mm wide aluminum. Big spin times and big stability for long combos.'},
    {h:'shutter-wide-angle',lv:['bind'],st:['stable'],w:6,why:'A slightly wider Shutter: stable, comfortable, contest-ready.'},
    {h:'vantage-yoyo',lv:['bind','comp'],st:['speed','stable'],w:9,why:'Monometal competition yoyo with the Olympus shape and a softer, more agile feel.'},
    {h:'olympus-yoyo',lv:['bind','comp'],st:['speed','stable'],w:10,why:'The flagship. Fusion Rim tri-material: aluminum, stainless steel and POM.'},
    {h:'g-force-yoyo',lv:['bind','comp'],st:['stable','speed'],w:8,why:'Polycarbonate body with stainless steel rims. Power with finesse.'},
    {h:'overchill-yoyo',lv:['bind'],st:['fun'],w:8,why:'Thomas Rajan\'s signature. 50mm across and 55mm wide, built for fun.'},
    {h:'aira-yoyo',lv:['bind'],st:['fun','speed'],w:7,why:'50 grams. A hyper-light trainer that rewards clean, sharp play.'},
    {h:'jingle-balls-yoyo',lv:['bind'],st:['fun'],w:4,why:'Two metal balls on a bearing. Somehow, it really plays.'}
  ];
  var Q={
    level:{t:'Hi! I can find the right yoyo in a few taps. Who is it for?',o:[
      ['new','Brand new to yoyo'],['basic','Knows the basics'],['bind','Can bind (unresponsive)'],['comp','Competes, wants the best'],['gift','It is a gift']]},
    gift:{t:'Nice. How much does the person you are buying for already play?',o:[
      ['new','Total beginner'],['basic','Plays a little'],['bind','Plays a lot'],['new','Not sure']]},
    style:{
      new:{t:'What sounds most like the goal?',o:[['learn','Learn step by step'],['dna','Learn the DNA trick']]},
      basic:{t:'What is the next step?',o:[['unresp','Learn to bind'],['dna','Fingerspins and the DNA']]},
      bind:{t:'What kind of play?',o:[['speed','Fast, technical'],['stable','Long spins, stable'],['dna','Fingerspins and DNA'],['fun','Something different']]}
    },
    budget:{t:'What is the budget?',o:[[25,'Under $25'],[60,'Up to $60'],[100,'Up to $100'],[1e9,'No limit']]},
    height:{t:'One more: DNA string comes in two lengths. How tall is the player?',o:[['Short','Under 5′4″'],['Long','5′4″ or taller']]}
  };

  function esc(s){ return String(s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function money(n){ return '$'+(Math.round(n*100)%100?n.toFixed(2):n.toFixed(0)); }
  function avs(p){ return p.v.filter(function(v){ return v.a; }); }
  function minP(p){ var a=avs(p); return a.length?Math.min.apply(null,a.map(function(v){ return v.p; })):Infinity; }
  function lenOf(v){ var t=v.o.join(' '); return /short/i.test(t)?'Short':/long/i.test(t)?'Long':''; }
  function hasLen(p){ return avs(p).some(lenOf); }
  function nm(p){ return p.t.replace(/ \+ FREE.*$/i,''); }

  var A={}, root, log, launcher, panel;

  function recommend(){
    var c=PICKS.filter(function(k){ var p=byH[k.h]; return p&&avs(p).length&&k.lv.indexOf(A.level)>-1; }).map(function(k){
      var p=byH[k.h], s=k.w+(A.style&&k.st.indexOf(A.style)>-1?(k.st[0]===A.style?12:8):0)+(A.level==='comp'&&k.lv.indexOf('comp')>-1?6:0);
      return {k:k,p:p,pr:minP(p),s:s}; });
    if(A.style) { var m=c.filter(function(x){ return x.k.st.indexOf(A.style)>-1; }); if(m.length) c=m; }
    var inB=c.filter(function(x){ return x.pr<=A.budget; }), over=false;
    if(!inB.length){ over=true; inB=c.slice().sort(function(a,b){ return a.pr-b.pr; }).slice(0,2); }
    else inB.sort(function(a,b){ return b.s-a.s||b.pr-a.pr; });
    return {list:inB.slice(0,3),over:over};
  }
  function variantFor(p){ var a=avs(p); if(A.height){ var m=a.filter(function(v){ return lenOf(v)===A.height; }); if(m.length) a=m; } return a.slice().sort(function(x,y){ return x.p-y.p; })[0]; }

  /* ---- rendering ---- */
  function say(html,cls){ var d=document.createElement('div'); d.className='yf-msg '+(cls||'bot'); d.innerHTML=html; log.appendChild(d); scroll(); return d; }
  function scroll(){ log.scrollTop=log.scrollHeight; }
  function ask(q,cb){
    say(esc(q.t));
    var box=document.createElement('div'); box.className='yf-opts'; box.setAttribute('role','group'); box.setAttribute('aria-label',q.t);
    q.o.forEach(function(o){ var b=document.createElement('button'); b.type='button'; b.className='yf-chip'; b.textContent=o[1];
      b.addEventListener('click',function(){ box.remove(); say(esc(o[1]),'me'); cb(o[0]); }); box.appendChild(b); });
    log.appendChild(box); scroll(); var f=box.querySelector('button'); if(f&&panel.classList.contains('on')) f.focus({preventScroll:true});
  }
  function start(){ A={}; log.innerHTML=''; ask(Q.level,function(v){ if(v==='gift'){ A.gift=1; ask(Q.gift,gotLevel); } else gotLevel(v); }); }
  function gotLevel(v){ A.level=v; var s=Q.style[v]; if(s) ask(s,function(x){ A.style=x; askBudget(); }); else askBudget(); }
  function askBudget(){ ask(Q.budget,function(b){ A.budget=b; var r=recommend();
    if(r.list.length&&hasLen(r.list[0].p)) ask(Q.height,function(h){ A.height=h; show(r); }); else show(r); }); }
  function show(r){
    if(!r.list.length){ say('Nothing in stock fits that right now. Browse everything in the shop below, or start over.'); return tail(); }
    var top=r.list[0], p=top.p, v=variantFor(p), img=(v.o[0]&&p.vimg&&p.vimg[v.o[0]])||p.img;
    var lead=r.over?'Nothing in stock fits under that budget. The closest match is:':(A.gift?'Here is the gift I would pick:':'Here is my pick:');
    say(esc(lead));
    say('<div class="yf-card"><img src="'+esc(img)+'" alt="" width="96" height="96"><div><div class="yf-nm">'+esc(nm(p))+'</div><div class="yf-pr">'+money(v.p)+(p.opts&&p.opts.length?' · '+esc(v.o.join(' / ')):'')+'</div></div></div>'+
      '<p class="yf-why">'+esc(top.k.why)+'</p>'+
      '<div class="yf-act"><button type="button" class="yf-btn" data-add="'+v.id+'" aria-label="Add '+esc(nm(p))+' to cart">Add to cart</button>'+
      '<a class="yf-link" href="'+STORE+'/products/'+esc(p.h)+'?variant='+v.id+'" target="_blank" rel="noopener">Details</a></div>','bot yf-pick');
    var alts=r.list.slice(1);
    if(alts.length) say('<div class="yf-alt-h">Also a good fit</div>'+alts.map(function(x){ var av=variantFor(x.p);
      return '<div class="yf-alt"><img src="'+esc(x.p.img)+'" alt="" width="44" height="44"><div><b>'+esc(nm(x.p))+'</b> · '+money(av.p)+'<small>'+esc(x.k.why)+'</small></div><button type="button" class="yf-btn sm" data-add="'+av.id+'" aria-label="Add '+esc(nm(x.p))+' to cart">Add</button></div>'; }).join(''),'bot');
    if(A.gift) say('Not sure they will love it? An e-gift card lets them choose.');
    tail();
  }
  function tail(){
    var box=document.createElement('div'); box.className='yf-opts';
    var a=document.createElement('button'); a.type='button'; a.className='yf-chip'; a.textContent='Start over'; a.addEventListener('click',start);
    var c=document.createElement('button'); c.type='button'; c.className='yf-chip'; c.textContent='Compare specs'; c.addEventListener('click',function(){ close(); location.hash='#compare'; });
    box.appendChild(a); var cmp=document.getElementById('compare'); if(cmp&&cmp.offsetParent!==null) box.appendChild(c); log.appendChild(box); scroll();
  }

  function open(){ panel.classList.add('on'); panel.removeAttribute('inert'); launcher.setAttribute('aria-expanded','true'); if(!log.children.length) start();
    var f=log.querySelector('.yf-opts button')||panel.querySelector('.yf-x'); f.focus({preventScroll:true}); }
  function close(){ panel.classList.remove('on'); panel.setAttribute('inert',''); launcher.setAttribute('aria-expanded','false'); launcher.focus({preventScroll:true}); }

  var css='.yf-launch{position:fixed;right:14px;bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:65;display:inline-flex;align-items:center;gap:8px;min-height:48px;padding:0 18px 0 14px;border-radius:999px;border:2px solid #151515;background:#b9ff1f;color:#151515;font:800 13.5px/1 "Jost",system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;cursor:pointer;box-shadow:0 14px 30px -12px rgba(0,0,0,.55);transition:bottom .4s cubic-bezier(.2,.7,.1,1),transform .2s}'+
  '.yf-launch:hover{transform:translateY(-2px)}.yf-launch:focus-visible,.yf-chip:focus-visible,.yf-btn:focus-visible,.yf-x:focus-visible,.yf-link:focus-visible{outline:3px solid #151515;outline-offset:2px}'+
  '.yf-launch svg{width:20px;height:20px}.yf-lift .yf-launch{bottom:calc(84px + env(safe-area-inset-bottom,0px))}.yf-open .yf-launch{visibility:hidden}'+
  '.yf-panel{position:fixed;right:14px;bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:80;width:min(390px,calc(100vw - 28px));max-height:min(640px,calc(100dvh - 100px));display:flex;flex-direction:column;background:#fff;color:#151515;border:2px solid #151515;border-radius:18px;box-shadow:0 30px 70px -20px rgba(0,0,0,.6);font-family:"Jost",system-ui,sans-serif;overflow:hidden;opacity:0;visibility:hidden;transform:translateY(16px);transition:opacity .25s,transform .35s cubic-bezier(.2,.7,.1,1),visibility 0s .35s}'+
  '.yf-panel.on{opacity:1;visibility:visible;transform:none;transition-delay:0s}'+
  '.yf-hd{display:flex;align-items:center;gap:10px;padding:12px 12px 12px 16px;background:#0b0b0b;color:#fff}.yf-hd b{font-weight:800;text-transform:uppercase;letter-spacing:.06em;font-size:16px;display:block}.yf-hd small{display:flex;align-items:center;gap:5px;color:#a9a9a4;font-size:12px;margin-top:2px}.yf-hd small svg{width:12px;height:12px;color:#b9ff1f;flex:none}.yf-hd>div{flex:1}'+
  '.yf-x{width:44px;height:44px;border-radius:50%;border:1px solid #2a2a2a;background:none;color:#fff;font-size:20px;cursor:pointer}.yf-x:focus-visible{outline-color:#b9ff1f}'+
  '.yf-log{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:8px;background:#f4f4f2;overscroll-behavior:contain}'+
  '.yf-msg{max-width:92%;padding:10px 13px;border-radius:14px;font-size:15px;line-height:1.4}.yf-msg.bot{background:#fff;border:1px solid #e4e4e0;align-self:flex-start;border-bottom-left-radius:4px}.yf-msg.me{background:#151515;color:#fff;align-self:flex-end;border-bottom-right-radius:4px;font-weight:600}.yf-msg.yf-pick{max-width:100%;width:100%;border:2px solid #151515}'+
  '.yf-log>*,.yf-hd{flex:none}.yf-btn,.yf-chip{white-space:nowrap}.yf-card>div{min-width:0;flex:1}.yf-panel p{max-width:none}.yf-panel img{max-width:none}.yf-log{min-height:0}'+
  '.yf-opts{display:flex;flex-wrap:wrap;gap:8px;padding:2px 0 6px}.yf-chip{min-height:44px;padding:0 15px;border-radius:999px;border:1.5px solid #151515;background:#fff;color:#151515;font:700 14px/1 "Jost",system-ui,sans-serif;cursor:pointer}.yf-chip:hover{background:#b9ff1f}'+
  '.yf-card{display:flex;gap:12px;align-items:center}.yf-card img{width:96px;height:96px;border-radius:12px;object-fit:cover;border:1px solid #e4e4e0;flex:none}.yf-nm{font-weight:800;text-transform:uppercase;font-size:17px;line-height:1.15}.yf-pr{font-weight:700;margin-top:4px;font-size:14px;color:#6a6a66}'+
  '.yf-why{margin:10px 0;font-size:14.5px}.yf-act{display:flex;align-items:center;gap:14px}.yf-btn{min-height:46px;padding:0 22px;border-radius:999px;border:0;background:#b9ff1f;color:#151515;font:800 13.5px/1 "Jost",system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;cursor:pointer;box-shadow:inset 0 0 0 2px #151515}.yf-btn.sm{min-height:44px;padding:0 16px;background:#151515;color:#fff}.yf-link{color:#151515;font-weight:700;font-size:14px;text-underline-offset:3px;padding:12px 0}'+
  '.yf-alt-h{font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#6a6a66;margin-bottom:6px}.yf-alt{display:grid;grid-template-columns:44px 1fr auto;gap:10px;align-items:center;padding:6px 0}.yf-alt img{width:44px;height:44px;border-radius:8px;object-fit:cover;border:1px solid #e4e4e0}.yf-alt small{display:block;color:#6a6a66;font-size:12.5px;line-height:1.3;margin-top:2px}.yf-alt b{font-weight:800}'+
  '@media (max-width:560px){.yf-attop .yf-launch{opacity:0;pointer-events:none;visibility:hidden}.yf-panel{right:0;left:0;bottom:0;width:100%;max-height:82dvh;border-radius:18px 18px 0 0;border-width:2px 0 0}.yf-launch{padding:0 14px 0 12px;font-size:12.5px}.yf-log{padding-bottom:calc(14px + env(safe-area-inset-bottom,0px))}}'+
  '@media (prefers-reduced-motion:reduce){.yf-panel,.yf-launch{transition:none}}';

  function build(){
    var st=document.createElement('style'); st.textContent=css; document.head.appendChild(st);
    root=document.createElement('div'); root.className='yf';
    root.innerHTML='<button type="button" class="yf-launch" aria-expanded="false" aria-controls="yfPanel"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M9.5 10a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.8-.9 1.4M12 16.5v.1"/></svg>Help me choose</button>'+
      '<div class="yf-panel" id="yfPanel" role="dialog" aria-label="Yoyo Finder" inert><div class="yf-hd"><div><b>Yoyo Finder</b><small><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>Private: runs on your device, nothing is sent</small></div><button type="button" class="yf-x" aria-label="Close Yoyo Finder">×</button></div><div class="yf-log" role="log" aria-live="polite"></div></div>';
    document.body.appendChild(root);
    launcher=root.querySelector('.yf-launch'); panel=root.querySelector('.yf-panel'); log=root.querySelector('.yf-log');
    launcher.addEventListener('click',function(){ document.documentElement.classList.add('yf-open'); open(); });
    root.querySelector('.yf-x').addEventListener('click',function(){ document.documentElement.classList.remove('yf-open'); close(); });
    panel.addEventListener('keydown',function(e){ if(e.key==='Escape'){ e.stopPropagation(); document.documentElement.classList.remove('yf-open'); close(); } });
    /* stay clear of the sticky cart bar */
    var bar=document.getElementById('cartBar');
    if(bar&&window.MutationObserver){ var sync=function(){ document.documentElement.classList.toggle('yf-lift',bar.classList.contains('on')); };
      new MutationObserver(sync).observe(bar,{attributes:true,attributeFilter:['class']}); sync(); }
    /* on phones, stay out of the way of the hero buttons until the shopper scrolls */
    var atTop=function(){ document.documentElement.classList.toggle('yf-attop',window.scrollY<420); };
    window.addEventListener('scroll',atTop,{passive:true}); atTop();
    /* any page element with data-finder opens the helper */
    document.addEventListener('click',function(e){ var t=e.target.closest('[data-finder]'); if(t){ e.preventDefault(); document.documentElement.classList.add('yf-open'); open(); } });
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',build); else build();
})();
