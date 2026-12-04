/* Yoyo Finder: a quick helper that recommends a yoyo.
   Runs entirely in the browser from window.CATALOG. No network calls and no storage: typed text is
   matched against keywords on this device and then discarded, so nothing personal leaves the page.
   Add buttons use [data-add], which index.html already handles (adds to cart, opens the drawer). */
(function(){
  'use strict';
  var CAT=(window.CATALOG&&window.CATALOG.products)||[]; if(!CAT.length) return;
  var byH={}; CAT.forEach(function(p){ byH[p.h]=p; });
  var STORE='https://gentrystein.com';

  /* ---- who each yoyo suits (from product pages and the YoYoChampion blog) ----
     lv: new | basic | bind | comp     st: learn | dna | unresp | speed | stable | fun
     resp: comes back with a tug (safe first yoyo for young kids)       */
  var PICKS=[
    {h:'yoyo-master-pack',lv:['new'],st:['learn'],w:10,resp:1,why:'Three yoyos in learning order: responsive, first bind, then metal.'},
    {h:'vyral-dna-trick-pack',lv:['new','basic'],st:['dna','learn'],w:8,resp:1,why:'Comes back with a tug, plus DNA string for the viral trick.'},
    {h:'arrow-dna',lv:['new','basic'],st:['dna','learn'],w:6,resp:1,why:'Comes back with a tug. The lowest-cost way to start.'},
    {h:'replay-pro',lv:['basic'],st:['unresp','learn'],w:8,why:'Tough plastic that won a US National title. Ideal for a first bind.'},
    {h:'shutter',lv:['basic','bind'],st:['unresp','stable'],w:9,why:'Won Gentry\'s first World title. The classic first metal.'},
    {h:'g-speed-yoyo',lv:['basic','bind'],st:['unresp','speed'],w:9,why:'Compact full metal. Fast and forgiving.'},
    {h:'dna-king-yoyo',lv:['basic','bind'],st:['dna'],w:10,why:'Self-centering fingerspin area. DNA string in the box.'},
    {h:'dna',lv:['basic','bind'],st:['dna'],w:7,why:'Built for the DNA trick.'},
    {h:'vyral-mini-yoyo',lv:['bind'],st:['dna','fun'],w:8,why:'Pocket-size fingerspin yoyo. More strands per throw.'},
    {h:'99-dragons',lv:['bind'],st:['fun','dna'],w:7,why:'Catch it mid-air while the shells keep spinning.'},
    {h:'nine-dragons-yoyo',lv:['basic','bind'],st:['fun'],w:6,why:'Catch it mid-air while the shells keep spinning.'},
    {h:'super-g-yoyo',lv:['bind','comp'],st:['stable'],w:9,why:'Wide and stable for long combos.'},
    {h:'shutter-wide-angle',lv:['bind'],st:['stable'],w:6,why:'A wider, steadier Shutter.'},
    {h:'vantage-yoyo',lv:['bind','comp'],st:['speed','stable'],w:9,why:'Olympus shape, softer and more agile.'},
    {h:'olympus-yoyo',lv:['comp','bind'],st:['speed','stable'],w:10,why:'The flagship. Aluminum, steel and POM.'},
    {h:'g-force-yoyo',lv:['bind','comp'],st:['stable','speed'],w:8,why:'Steel rims for power and spin.'},
    {h:'overchill-yoyo',lv:['bind'],st:['fun'],w:8,why:'Thomas Rajan\'s signature, built for fun.'},
    {h:'aira-yoyo',lv:['bind'],st:['speed','fun'],w:7,why:'50 grams. Rewards clean, sharp play.'},
    {h:'jingle-balls-yoyo',lv:['bind'],st:['fun'],w:4,why:'Two metal balls on a bearing. It really plays.'}
  ];
  var PK={}; PICKS.forEach(function(k){ PK[k.h]=k; });
  /* names people type -> product */
  var NAMES=[['olympus','olympus-yoyo'],['vantage','vantage-yoyo'],['shutter wide','shutter-wide-angle'],['wide angle','shutter-wide-angle'],['shutter mini','shutter-mini-bimetal'],['shutter','shutter'],
    ['g ?speed','g-speed-yoyo'],['g ?force','g-force-yoyo'],['super ?g','super-g-yoyo'],['dna king','dna-king-yoyo'],['overchill','overchill-yoyo'],['aira','aira-yoyo'],
    ['replay','replay-pro'],['arrow','arrow-dna'],['vyral mini','vyral-mini-yoyo'],['vyral','vyral-dna-trick-pack'],['master pack','yoyo-master-pack'],['99 dragons','99-dragons'],
    ['(nine|9) dragons','nine-dragons-yoyo'],['jingle|balls yoyo','jingle-balls-yoyo']];

  function esc(s){ return String(s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function money(n){ return '$'+(Math.round(n*100)%100?n.toFixed(2):n.toFixed(0)); }
  function avs(p){ return p.v.filter(function(v){ return v.a; }); }
  function minP(p){ var a=avs(p); return a.length?Math.min.apply(null,a.map(function(v){ return v.p; })):Infinity; }
  function lenOf(v){ var t=v.o.join(' '); return /short/i.test(t)?'Short':/long/i.test(t)?'Long':''; }
  function nm(p){ return p.t.replace(/ \+ FREE.*$/i,''); }
  function th(s){ return String(s).replace(/^img\//,'img/t/'); }

  /* A = what we know. who: me | kid | gift. level, style, age, budget (max $), len (Short|Long). */
  var A={}, pending=null, root, log, launcher, panel, input, shown=[];

  /* ---------- free text: local keyword reading ---------- */
  function read(t){
    var s=' '+t.toLowerCase().replace(/[’']/g,"'")+' ', o={}, m;
    if(/\b(my|our|the)\s+(\d+\s*(year|yr)s?[\s-]*old\s+)?(son|daughter|kids?|child|children|boy|girl|grand(son|daughter|kids?)|nephew|niece|stepson|stepdaughter)\b/.test(s)||/\b(son|daughter|grandson|granddaughter)\b/.test(s)) o.who='kid';
    else if(/\b(gift|present|christmas|birthday|stocking|for (him|her|them|my (husband|wife|friend|brother|sister|dad|mom|father|mother|boyfriend|girlfriend|partner|coworker|uncle|aunt|cousin)))\b/.test(s)) o.who='gift';
    else if(/\b(for me|myself|i'm|i am|i want|i can|i play|i've|im)\b/.test(s)) o.who='me';
    if((m=s.match(/\b(\d{1,2})\s*(?:-|\s)?(?:years?|yrs?|y\/?o)\b/))||(m=s.match(/\bage[ds]?\s*(\d{1,2})\b/))||(o.who==='kid'&&(m=s.match(/\b(?:is|are|turning|turned|just)\s+(\d{1,2})\b/)))) o.age=+m[1];
    if(o.age&&o.age<16&&!o.who) o.who='kid';
    if(/\b(never|beginner|brand new|new to|first (yoyo|time)|just start|starting out|novice|newbie|no experience|can't|cannot)\b/.test(s)) o.level='new';
    else if(/\b(compet\w*|contest|tournament|nationals|worlds|pro level|high[- ]end|flagship|top of the line)\b/.test(s)) o.level='comp';
    else if(/\b(can bind|binds?|unresponsive|intermediate|advanced|experienced|plays a lot|a lot)\b/.test(s)) o.level=/\bto bind|learn (to|how to) bind|next/.test(s)?'basic':'bind';
    else if(/\b(sleeper|basics|a little|some experience|knows? how|can throw)\b/.test(s)) o.level='basic';
    if(/\b(dna|finger ?spins?|fingerspin\w*|viral)\b/.test(s)) o.style='dna';
    else if(/\b(fast|speed|godspeed|tech\w*)\b/.test(s)) o.style='speed';
    else if(/\b(stable|stability|long spins?|spin time|wide|combos?)\b/.test(s)) o.style='stable';
    else if(/\b(fun|different|unique|weird|catch|dragons?|mini|small|pocket|novelty)\b/.test(s)) o.style='fun';
    else if(/\b(learn to bind|first bind|binding|unresponsive|metal)\b/.test(s)) o.style='unresp';
    if((m=s.match(/\$\s*(\d{1,4})/))||(m=s.match(/\b(\d{1,4})\s*(dollars|bucks|usd)\b/))||(m=s.match(/\b(?:under|below|less than|max|up to|around|about)\s*\$?(\d{1,4})\b/))) o.budget=+m[1]*(/around|about/.test(m[0])?1.15:1);
    else if(/\b(cheap|budget|inexpensive|affordable|stocking stuffer)\b/.test(s)) o.budget=25;
    else if(/\b(no limit|money is no object|best|premium|splurge)\b/.test(s)) o.budget=1e9;
    if((m=s.match(/\b([3-7])\s*(?:'|ft|feet|foot)\s*(\d{1,2})?/))) o.len=(+m[1]*12+(+(m[2]||0)))<64?'Short':'Long';
    else if((m=s.match(/\b(1\d\d|2\d\d)\s*cm\b/))) o.len=+m[1]<163?'Short':'Long';
    else if(/\b(short|small|little) (kid|player|person)\b/.test(s)) o.len='Short';
    for(var i=0;i<NAMES.length;i++){ if(new RegExp('\\b('+NAMES[i][0]+')\\b').test(s)){ o.product=NAMES[i][1]; break; } }
    if(/\b(difference|vs\.?|versus|what is|what's|whats)\b/.test(s)&&/responsive/.test(s)) o.faq='resp';
    else if(/\b(string length|short or long|which string|how long)\b/.test(s)) o.faq='len';
    if(o.faq){ delete o.level; delete o.style; }
    return o;
  }
  var FAQ={resp:'Responsive yoyos come back with a tug: best to learn on. Unresponsive ones keep spinning until you bind, for advanced tricks.',
    len:'DNA string: Short (33″) for players under 5′4″, Long (44″) for taller players.'};

  /* ---------- flow: ask only what is still missing ---------- */
  var Q={
    who:{t:'Hi! Who is the yoyo for?',o:[['me','Me'],['kid','My kid'],['gift','A gift for someone']]},
    age:{t:'How old are they?',o:[[6,'Under 8'],[10,'8 to 12'],[14,'13 or older']]},
    level:{
      me:{t:'How do you play right now?',o:[['new','Never tried'],['basic','I can throw a sleeper'],['bind','I can bind'],['comp','I compete']]},
      kid:{t:'Have they played before?',o:[['new','Never'],['basic','A little'],['bind','A lot (they can bind)']]},
      gift:{t:'How much do they play?',o:[['new','Not sure'],['new','Never'],['basic','A little'],['bind','A lot']]}},
    style:{
      basic:{t:'What do you want to learn next?',o:[['unresp','Binds and metal yoyos'],['dna','The DNA trick']]},
      bind:{t:'What do you like?',o:[['speed','Fast, technical'],['stable','Long, stable combos'],['dna','Fingerspins and DNA'],['fun','Something different']]}}
  };
  function next(){
    if(A.product){ var p=byH[A.product]; delete A.product; if(p&&avs(p).length){ say('Here it is:'); showCard(p,PK[p.h]?PK[p.h].why:p.b,true); return tail(); } }
    if(!A.who) return ask('who',Q.who);
    if(A.who==='kid'&&A.age==null&&!A.level) return ask('age',Q.age);
    if(A.who==='kid'&&A.age<8){ A.level='new'; }
    if(!A.level) return ask('level',Q.level[A.who]);
    /* style only for the player themself; parents and gift givers rarely know it */
    if(A.who==='me'&&!A.style&&Q.style[A.level]) return ask('style',Q.style[A.level]);
    results();
  }
  function setAns(key,val){ A[key]=val; if(key==='age'&&val<13&&!A.len) A.len='Short'; }
  function ask(key,q){
    pending=key; say(esc(q.t));
    var box=document.createElement('div'); box.className='yf-opts'; box.setAttribute('role','group'); box.setAttribute('aria-label',q.t);
    q.o.forEach(function(o){ var b=document.createElement('button'); b.type='button'; b.className='yf-chip'; b.textContent=o[1];
      b.addEventListener('click',function(){ clearChips(); say(esc(o[1]),'me'); setAns(key,o[0]); next(); }); box.appendChild(b); });
    log.appendChild(box); scroll(); focusFirst();
  }
  function clearChips(){ [].slice.call(log.querySelectorAll('.yf-opts')).forEach(function(b){ b.remove(); }); pending=null; }
  function onText(t){
    t=t.trim().slice(0,200); if(!t) return;
    say(esc(t),'me');
    var o=read(t), got=Object.keys(o).filter(function(k){ return k!=='faq'; });
    if(o.faq){ say(esc(FAQ[o.faq])); if(!got.length){ return; } }
    if(!got.length){
      /* maybe they typed one of the chip labels */
      var chip=[].slice.call(log.querySelectorAll('.yf-opts .yf-chip')).filter(function(b){ return b.textContent.toLowerCase().indexOf(t.toLowerCase())>-1; })[0];
      if(chip){ chip.click(); return; }
      say('I didn\'t catch that. Try something like "gift for my 10 year old", "DNA yoyo under $60" or just tap an option.');
      return;
    }
    clearChips();
    var redo=shown.length&&(o.budget!=null||o.style||o.level||o.who||o.age!=null);
    got.forEach(function(k){ setAns(k,o[k]); });
    if(o.level==='new'&&!o.style) delete A.style;
    /* enough to go on: don't make them answer what they already told us */
    if(!A.who&&(A.level||A.style||A.budget!=null)) A.who='me';
    if(!A.level&&A.style) A.level=A.who==='kid'&&!(A.age>=13)?'new':A.style==='dna'||A.style==='unresp'?'basic':'bind';
    if(redo&&!o.product) say('Got it, updating.');
    next();
  }

  /* ---------- picking ---------- */
  function rank(){
    var lv=A.level||'new', kidYoung=A.who==='kid'&&A.age!=null&&A.age<8;
    var c=PICKS.filter(function(k){ var p=byH[k.h]; return p&&avs(p).length&&k.lv.indexOf(lv)>-1&&(!kidYoung||k.resp); }).map(function(k){
      var s=k.w;
      if(A.style&&k.st.indexOf(A.style)>-1) s+=k.st[0]===A.style?14:9;
      if(lv==='comp'&&k.lv[0]==='comp') s+=6;
      if((A.who==='gift'||A.who==='kid')&&lv==='new'&&k.h==='yoyo-master-pack') s+=4;   /* the safest first gift */
      if((A.who==='gift'||A.who==='kid')&&!A.style){ if(k.st.indexOf('learn')>-1) s+=6; if(minP(byH[k.h])>60) s-=6; }   /* buyers who don't play: proven, lower-risk picks */
      return {k:k,p:byH[k.h],pr:minP(byH[k.h]),s:s}; });
    if(A.style){ var m=c.filter(function(x){ return x.k.st.indexOf(A.style)>-1; }); if(m.length) c=m.concat(c.filter(function(x){ return m.indexOf(x)<0; }).map(function(x){ x.s-=20; return x; })); }
    var over=false;
    if(A.budget!=null){ var b=c.filter(function(x){ return x.pr<=A.budget; }); if(b.length) c=b; else { over=true; c.sort(function(a,b){ return a.pr-b.pr; }); c=c.slice(0,2); } }
    if(!over) c.sort(function(a,b){ return b.s-a.s||a.pr-b.pr; });
    return {list:c.slice(0,3),over:over};
  }
  function results(){
    var r=rank(); shown=r.list.map(function(x){ return x.p.h; });
    if(!r.list.length){ say('Nothing in stock fits that right now. Try a different budget, or start over.'); return tail(); }
    var who=A.who==='kid'?'your kid':A.who==='gift'?'them':'you';
    say(esc(r.over?'Nothing in stock is under '+money(A.budget)+'. Closest:':(A.who==='me'?'Here\'s my pick for you:':'Here\'s my pick for '+who+':')));
    showCard(r.list[0].p,r.list[0].k.why,true);
    if(r.list.length>1){
      say('<div class="yf-alt-h">Also great</div>'+r.list.slice(1).map(function(x){
        return '<button type="button" class="yf-alt" data-pick="'+esc(x.p.h)+'"><img src="'+esc(th(x.p.img))+'" alt="" width="44" height="44"><span><b>'+esc(nm(x.p))+'</b> · from '+money(x.pr)+'<small>'+esc(x.k.why)+'</small></span><span class="yf-go" aria-hidden="true">›</span></button>'; }).join(''),'bot');
    }
    if(A.who==='gift'&&(A.level==='new'||!A.level)) say('Not sure what they\'d like? An <a href="'+STORE+'/products/gift-card" target="_blank" rel="noopener">e-gift card</a> lets them choose.');
    tail();
  }
  /* product card with its own color (and string length) picker */
  function showCard(p,why,main){
    /* only the yoyo's own color here; bundle extras (free string length, free Replay Pro color) are picked in the cart */
    var vs=p.v, sel=null, el=say('','bot yf-pick'), opts=p.opts||[];
    var EX=[]; opts.forEach(function(n,i){ if(/string|replay|length/i.test(n)) EX.push(i); });
    var LEN=/\s*\((?:short|long)[^)]*\)\s*$/i;
    function pv(v,i){ return i===0?String(v.o[0]).replace(LEN,''):v.o[i]; }
    var def=avs(p).filter(function(v){ return !A.len||!lenOf(v)||lenOf(v)===A.len; })[0]||avs(p)[0]||vs[0];
    sel=def.o.map(function(_,i){ return pv(def,i); });
    var showSw=opts.length&&EX.indexOf(0)<0, o1=[], im1={}; vs.forEach(function(v){ var k=pv(v,0); if(o1.indexOf(k)<0){ o1.push(k); im1[k]=p.vimg&&p.vimg[v.o[0]]; } });
    var others=[]; for(var i=1;i<opts.length;i++){ if(EX.indexOf(i)>-1) continue; var vals=[]; vs.forEach(function(v){ if(v.o[i]!=null&&vals.indexOf(v.o[i])<0) vals.push(v.o[i]); }); others.push({i:i,name:opts[i],vals:vals}); }
    el.innerHTML='<div class="yf-card"><img class="yf-main" src="" alt="" width="96" height="96"><div><div class="yf-nm">'+esc(nm(p))+'</div><div class="yf-pr"></div></div></div>'+
      (why?'<p class="yf-why">'+esc(why)+'</p>':'')+
      (showSw?'<div class="yf-lbl">'+esc(opts[0])+': <b></b></div><div class="yf-sw" role="radiogroup" aria-label="'+esc(opts[0])+'">'+o1.map(function(n){
        var im=im1[n], ok=vs.some(function(v){ return pv(v,0)===n&&v.a; });
        return '<button type="button" role="radio" data-o="0" data-v="'+esc(n)+'" class="'+(im?'':'txt ')+(ok?'':'oos')+'" title="'+esc(n)+'" aria-label="'+esc(n)+(ok?'':' (sold out)')+'">'+(im?'<img src="'+esc(th(im))+'" alt="" width="36" height="36" loading="lazy">':esc(n))+'</button>'; }).join('')+'</div>':'')+
      others.map(function(g){ return '<div class="yf-lbl">'+esc(g.name)+'</div><div class="yf-sw" role="radiogroup" aria-label="'+esc(g.name)+'">'+g.vals.map(function(x){ return '<button type="button" role="radio" class="txt" data-o="'+g.i+'" data-v="'+esc(x)+'">'+esc(x)+'</button>'; }).join('')+'</div>'; }).join('')+
      '<div class="yf-act"><button type="button" class="yf-btn"></button><a class="yf-link" target="_blank" rel="noopener">Details</a></div>';
    var img=el.querySelector('.yf-main'), pr=el.querySelector('.yf-pr'), lbl=el.querySelector('.yf-lbl b'), btn=el.querySelector('.yf-btn'), link=el.querySelector('.yf-link');
    function match(v){ return v.o.every(function(_,i){ return EX.indexOf(i)>-1||pv(v,i)===sel[i]; }); }
    function cur(){ var m=vs.filter(match), a=m.filter(function(v){ return v.a; }); var pref=a.filter(function(v){ return A.len&&lenOf(v)===A.len; });
      return pref[0]||a[0]||m[0]||vs.filter(function(v){ return pv(v,0)===sel[0]&&v.a; })[0]||vs.filter(function(v){ return pv(v,0)===sel[0]; })[0]; }
    function paint(){
      var v=cur(); sel=v.o.map(function(_,i){ return pv(v,i); });
      img.src=th((v.o[0]&&p.vimg&&p.vimg[v.o[0]])||p.img); img.alt=nm(p)+(showSw?', '+sel[0]:'');
      pr.innerHTML=money(v.p)+(v.c?' <s>'+money(v.c)+'</s>':'');
      if(lbl) lbl.textContent=sel[0];
      [].slice.call(el.querySelectorAll('.yf-sw button')).forEach(function(b){ var on=sel[+b.dataset.o]===b.dataset.v; b.setAttribute('aria-checked',on); b.tabIndex=on?0:-1;
        if(+b.dataset.o>0){ var ok=vs.some(function(x){ return pv(x,0)===sel[0]&&x.o[+b.dataset.o]===b.dataset.v&&x.a; }); b.classList.toggle('oos',!ok); } });
      btn.disabled=!v.a; btn.textContent=v.a?'Add to cart':'Sold out';
      if(v.a){ btn.dataset.add=v.id; btn.setAttribute('aria-label','Add '+nm(p)+(showSw?', '+sel[0]:'')+' to cart'); } else { delete btn.dataset.add; btn.removeAttribute('aria-label'); }
      link.href=STORE+'/products/'+p.h+'?variant='+v.id;
    }
    el.addEventListener('click',function(e){ var b=e.target.closest('.yf-sw button'); if(!b) return; sel[+b.dataset.o]=b.dataset.v; paint(); });
    paint(); scroll();
    return el;
  }
  function tail(){
    var box=document.createElement('div'); box.className='yf-opts';
    function chip(t,fn){ var b=document.createElement('button'); b.type='button'; b.className='yf-chip'; b.textContent=t; b.addEventListener('click',function(){ clearChips(); say(esc(t),'me'); fn(); }); box.appendChild(b); }
    var r=rank(); if(A.level&&r.list.length&&!r.over&&A.budget==null&&r.list[0].pr>30) chip('Something cheaper',function(){ A.budget=Math.max(20,Math.floor(r.list[0].pr-1)); next(); });
    log.appendChild(box); scroll();
  }
  function start(){ A={}; shown=[]; log.innerHTML=''; next(); }

  /* ---------- rendering ---------- */
  function say(html,cls){ var d=document.createElement('div'); d.className='yf-msg '+(cls||'bot'); d.innerHTML=html; log.appendChild(d); scroll(); return d; }
  function scroll(){ log.scrollTop=log.scrollHeight; }
  function focusFirst(){ var f=log.querySelector('.yf-opts button'); if(f&&panel.classList.contains('on')&&document.activeElement!==input) f.focus({preventScroll:true}); }

  function open(){ panel.classList.add('on'); panel.removeAttribute('inert'); launcher.setAttribute('aria-expanded','true'); if(!log.children.length) start();
    var f=log.querySelector('.yf-opts button')||input; f.focus({preventScroll:true}); }
  function close(){ panel.classList.remove('on'); panel.setAttribute('inert',''); launcher.setAttribute('aria-expanded','false'); launcher.focus({preventScroll:true}); }
  var css='.yf-launch{position:fixed;right:14px;bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:65;display:inline-flex;align-items:center;gap:8px;min-height:48px;padding:0 18px 0 14px;border-radius:999px;border:2px solid #151515;background:#b9ff1f;color:#151515;font:800 13.5px/1 "Jost",system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;cursor:pointer;box-shadow:0 14px 30px -12px rgba(0,0,0,.55);transition:bottom .4s cubic-bezier(.2,.7,.1,1),transform .2s}'+
  '.yf-launch:hover{transform:translateY(-2px)}.yf-launch:focus-visible,.yf-chip:focus-visible,.yf-btn:focus-visible,.yf-x:focus-visible,.yf-link:focus-visible{outline:3px solid #151515;outline-offset:2px}'+
  '.yf-launch svg{width:20px;height:20px}.yf-lift .yf-launch{bottom:calc(84px + env(safe-area-inset-bottom,0px))}.yf-open .yf-launch{visibility:hidden}'+
  '.yf-panel{position:fixed;right:14px;bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:80;width:min(390px,calc(100vw - 28px));max-height:min(640px,calc(100dvh - 100px));display:flex;flex-direction:column;background:#fff;color:#151515;border:2px solid #151515;border-radius:18px;box-shadow:0 30px 70px -20px rgba(0,0,0,.6);font-family:"Jost",system-ui,sans-serif;overflow:hidden;opacity:0;visibility:hidden;transform:translateY(16px);transition:opacity .25s,transform .35s cubic-bezier(.2,.7,.1,1),visibility 0s .35s}'+
  '.yf-panel.on{opacity:1;visibility:visible;transform:none;transition-delay:0s}'+
  '.yf-hd{display:flex;align-items:center;gap:10px;padding:12px 12px 12px 16px;background:#0b0b0b;color:#fff}.yf-hd b{font-weight:800;text-transform:uppercase;letter-spacing:.06em;font-size:16px;display:block}.yf-hd small{display:flex;align-items:center;gap:5px;color:#a9a9a4;font-size:12px;margin-top:2px}.yf-hd small svg{width:12px;height:12px;color:#b9ff1f;flex:none}.yf-hd>div{flex:1}'+
  '.yf-re{min-height:44px;padding:0 12px;border:0;background:none;color:#a9a9a4;font:600 13px/1 "Jost",system-ui,sans-serif;text-decoration:underline;text-underline-offset:3px;cursor:pointer}.yf-re:focus-visible{outline:3px solid #b9ff1f}.yf-x{width:44px;height:44px;border-radius:50%;border:1px solid #2a2a2a;background:none;color:#fff;font-size:20px;cursor:pointer}.yf-x:focus-visible{outline-color:#b9ff1f}'+
  '.yf-log{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:8px;background:#f4f4f2;overscroll-behavior:contain}'+
  '.yf-msg{max-width:92%;padding:10px 13px;border-radius:14px;font-size:15px;line-height:1.4}.yf-msg.bot{background:#fff;border:1px solid #e4e4e0;align-self:flex-start;border-bottom-left-radius:4px}.yf-msg.me{background:#151515;color:#fff;align-self:flex-end;border-bottom-right-radius:4px;font-weight:600}.yf-msg.yf-pick{max-width:100%;width:100%;border:2px solid #151515}'+
  '.yf-log>*,.yf-hd{flex:none}.yf-btn,.yf-chip{white-space:nowrap}.yf-card>div{min-width:0;flex:1}.yf-panel p{max-width:none}.yf-panel img{max-width:none}.yf-log{min-height:0}'+
  '.yf-opts{display:flex;flex-wrap:wrap;gap:8px;padding:2px 0 6px}.yf-chip{min-height:44px;padding:0 15px;border-radius:999px;border:1.5px solid #151515;background:#fff;color:#151515;font:700 14px/1 "Jost",system-ui,sans-serif;cursor:pointer}.yf-chip:hover{background:#b9ff1f}'+
  '.yf-card{display:flex;gap:12px;align-items:center}.yf-card img{width:96px;height:96px;border-radius:12px;object-fit:cover;border:1px solid #e4e4e0;flex:none}.yf-nm{font-weight:800;text-transform:uppercase;font-size:17px;line-height:1.15}.yf-pr{font-weight:700;margin-top:4px;font-size:14px;color:#6a6a66}'+
  '.yf-why{margin:10px 0;font-size:14.5px}.yf-act{display:flex;align-items:center;gap:14px}.yf-btn{min-height:46px;padding:0 22px;border-radius:999px;border:0;background:#b9ff1f;color:#151515;font:800 13.5px/1 "Jost",system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;cursor:pointer;box-shadow:inset 0 0 0 2px #151515}.yf-btn.sm{min-height:44px;padding:0 16px;background:#151515;color:#fff}.yf-link{color:#151515;font-weight:700;font-size:14px;text-underline-offset:3px;padding:12px 0}'+
  '.yf-alt-h{font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#6a6a66;margin-bottom:6px}.yf-alt{display:grid;grid-template-columns:44px 1fr auto;gap:10px;align-items:center;padding:6px 0}.yf-alt img{width:44px;height:44px;border-radius:8px;object-fit:cover;border:1px solid #e4e4e0}.yf-alt small{display:block;color:#6a6a66;font-size:12.5px;line-height:1.3;margin-top:2px}.yf-alt b{font-weight:800}'+
  '.yf-alt{all:unset;box-sizing:border-box;cursor:pointer;width:100%;border-radius:10px;display:grid;grid-template-columns:44px 1fr auto;gap:10px;align-items:center;padding:6px 4px;font:inherit;color:inherit}.yf-alt:hover{background:#f4f4f2}.yf-alt:focus-visible{outline:3px solid #151515}.yf-alt>span{min-width:0}.yf-go{font-size:26px;font-weight:700;padding:0 6px}'+
  '.yf-lbl{font-size:13px;color:#6a6a66;margin:10px 0 6px}.yf-lbl b{color:#151515;font-weight:600}.yf-sw{display:flex;flex-wrap:wrap;gap:8px}.yf-sw button{width:44px;height:44px;border-radius:50%;border:0;padding:3px;background:#fff;box-shadow:inset 0 0 0 1px #e4e4e0;cursor:pointer;display:grid;place-items:center;position:relative}.yf-sw button img{width:100%;height:100%;border-radius:50%;object-fit:cover}.yf-sw button[aria-checked="true"]{box-shadow:0 0 0 2.5px #151515}.yf-sw button.txt{width:auto;height:auto;min-height:40px;border-radius:999px;padding:0 14px;font:600 13.5px/1 "Jost",system-ui,sans-serif;color:#151515}.yf-sw button.oos{opacity:.4}.yf-sw button.oos:not(.txt)::after{content:"";position:absolute;left:7px;right:7px;top:50%;height:2px;background:#151515;transform:rotate(-45deg)}.yf-sw button.txt.oos{text-decoration:line-through}.yf-sw button:focus-visible{outline:3px solid #151515;outline-offset:2px}.yf-hint{font-size:13px;color:#6a6a66;margin:8px 0 0}.yf-act{margin-top:12px}.yf-btn:disabled{opacity:.45;cursor:default}.yf-pr s{color:#9a9a96;font-weight:500}.yf-msg a{color:#151515;font-weight:700}'+
  '.yf-in{display:flex;gap:8px;padding:10px 12px calc(10px + env(safe-area-inset-bottom,0px));border-top:1px solid #e4e4e0;background:#fff;flex:none}.yf-in input{flex:1;min-width:0;min-height:46px;border:1.5px solid #151515;border-radius:999px;padding:0 16px;font:500 16px/1 "Jost",system-ui,sans-serif;color:#151515;background:#fff}.yf-in input:focus-visible{outline:3px solid #b9ff1f;outline-offset:1px}.yf-in button{flex:none;width:46px;height:46px;border-radius:50%;border:0;background:#151515;color:#b9ff1f;cursor:pointer;display:grid;place-items:center}.yf-in button svg{width:20px;height:20px}.yf-in button:focus-visible{outline:3px solid #151515;outline-offset:2px}'+
  '@media (max-width:560px){.yf-attop .yf-launch{opacity:0;pointer-events:none;visibility:hidden}.yf-panel{right:0;left:0;bottom:0;width:100%;max-height:82dvh;border-radius:18px 18px 0 0;border-width:2px 0 0}.yf-launch{padding:0 14px 0 12px;font-size:12.5px}}'+
  '@media (prefers-reduced-motion:reduce){.yf-panel,.yf-launch{transition:none}}';

  function build(){
    var st=document.createElement('style'); st.textContent=css; document.head.appendChild(st);
    root=document.createElement('div'); root.className='yf';
    root.innerHTML='<button type="button" class="yf-launch" aria-expanded="false" aria-controls="yfPanel"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M9.5 10a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.8-.9 1.4M12 16.5v.1"/></svg>Help me choose</button>'+
      '<div class="yf-panel" id="yfPanel" role="dialog" aria-label="Yoyo Finder" inert><div class="yf-hd"><div><b>Yoyo Finder</b><small><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>Private · stays on your device</small></div><button type="button" class="yf-re">Start over</button><button type="button" class="yf-x" aria-label="Close Yoyo Finder">×</button></div><div class="yf-log" role="log" aria-live="polite"></div><form class="yf-in" autocomplete="off"><label class="sr" for="yfText" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Or type what you are looking for</label><input id="yfText" type="text" maxlength="200" enterkeyhint="send" placeholder="Or type, e.g. gift for my 9 year old"><button type="submit" aria-label="Send"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></form></div>';
    document.body.appendChild(root);
    launcher=root.querySelector('.yf-launch'); panel=root.querySelector('.yf-panel'); log=root.querySelector('.yf-log'); input=root.querySelector('#yfText');
    root.querySelector('.yf-re').addEventListener('click',function(){ start(); focusFirst(); });
    root.querySelector('.yf-in').addEventListener('submit',function(e){ e.preventDefault(); var t=input.value; input.value=''; onText(t); });
    log.addEventListener('click',function(e){ var a=e.target.closest('.yf-alt[data-pick]'); if(!a) return; var p=byH[a.dataset.pick]; if(p){ clearChips(); showCard(p,PK[p.h]&&PK[p.h].why,true); tail(); } });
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
