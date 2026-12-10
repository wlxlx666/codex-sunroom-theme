(function createWhisper(context){
 'use strict';
 let mode='off',working=false,closing=true,lease=null,node=null,entry=null,item=null,expiry=0,timer,fade,limit,manual=false,lastStyle='',lastSize='',count=0;
 const glyph={none:'',heart:'♡',star:'✧',smile:'◡̈'};
 let flight=null,shared=false,dismiss=null,animateArrival=true;
 function hide(){
  if(!lease)stopWatch(false);
  flight?.cancel();flight=null;
  clearTimeout(timer);clearTimeout(fade);
  if(node)context().companion.fold(null);
  node?.remove();node=null;entry?.remove();entry=null;item=null;manual=false;lastStyle=lastSize='';
  window.removeEventListener('scroll',scroll,true);window.removeEventListener('resize',refresh);
 }
 function scroll(e){if(e.target===document||context().main?.contains(e.target)){if(dismiss)refresh();else hide()}}
 // A stop gesture can veto a line before the asynchronous Interrupt hook arrives.
 // Neither this control nor its disappearance ever grants permission to show one.
 function veto(e){
  if(e.type==='keydown'||e.type==='keyup'){
   if(e.key==='Escape'&&!e.isComposing)clear();
  }else if(e.composedPath().some(n=>n?.matches?.('[data-sun-stop]')))clear();
 }
 function stopWatch(on){
  for(const name of ['pointerdown','click','keydown','keyup'])
   window[on?'addEventListener':'removeEventListener'](name,veto,true);
 }
 function clear(){stopWatch(false);hide();lease=null;count=0;shared=false;dismiss=null;clearTimeout(limit);window.removeEventListener('pagehide',clear)}
 function dissolve(){
  const current=node;
  if(!current||context().still){clear();return}
  if(current.dataset.dismissed)return;
  current.dataset.dismissed='';current.style.pointerEvents='none';current.tabIndex=-1;
  current.animate([{opacity:1},{opacity:0,transform:'translateY(-5px)'}],
   {duration:170,easing:'ease-out',fill:'forwards'}).finished.then(()=>{if(node===current)clear()},()=>{})
 }
 function set(next,allow,finish=true){
  next=['sometimes','natural','often'].includes(next)?next:'off';
  if(!allow&&!finish)next="off";
  if(next!==mode||working!==!!allow||closing!==finish){clear();closing=finish;mode=next;working=!!allow}
 }
 function eligible(){
  const c=context();
  return mode!=='off'&&c.valid&&(shared||c.focused&&document.hasFocus())&&!document.hidden&&c.main?.isConnected&&
   !c.forced&&!document.querySelector('dialog[open],[aria-modal=true]');
 }
 function arm(chatView=false,onDismiss=null,animate=true){
  clear();shared=chatView===true;dismiss=onDismiss;animateArrival=animate;if(!eligible())return null;
  stopWatch(true);window.addEventListener('pagehide',clear);if(!dismiss)limit=setTimeout(clear,600000);
  return lease=Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
 }
 function slot(c){
  const r=c.pic.getBoundingClientRect(),m=c.main.getBoundingClientRect();
  if(c.level==='off'||!r.width||m.width<690)return null;
  const x=n=>r.left+n*r.width/1122,y=n=>r.top+n*r.height/1402;
  const right=Math.round(x(852)),left=Math.floor(x(321)),top=Math.round(y(137));
  const floor=Math.min(y(360),m.bottom,innerHeight)-4,ceiling=Math.max(0,m.top)+8;
  const minWidth=Math.max(168,36+12*Math.ceil(item.text.length/2));
  const edge=Math.min(innerWidth,m.right)-9,begin=Math.max(m.left,0)+9;
  const haloX=x(c.ring.x),haloY=y(c.ring.y);
  const lift=Math.min(10,Math.max(0,haloY-Math.max(0,m.top)-15));
  if(top<ceiling||top+86>floor)return null;
  const hard='header button,[data-app-shell-page-header],[data-sun-composer],pre,code,table,button,[role=alert],[role=status],[role=menu],[role=dialog],[data-whisper-avoid],[data-user-message-bubble],input,textarea,[contenteditable=true],video,iframe,canvas:not([data-sun-decor] canvas)';
  const turns='[data-turn-key],[data-message-author-role],[data-final-response],.markdown';
  const fixed=[],rows=[];
  for(const el of c.main.querySelectorAll(hard+','+turns)){
   const b=el.getBoundingClientRect();
   if(!b.width||!b.height||b.top>=floor+6||b.bottom<ceiling-40||
      !el.checkVisibility({visibilityProperty:true,opacityProperty:true})||el.closest('details:not([open]) nav'))continue;
   if(el.matches(hard)){
    fixed.push(el.matches('header button')?
     {left:b.left-20,right:b.right+20,top:b.top-12,bottom:b.bottom+12}:b);
   }else if(!el.parentElement?.closest(turns))rows.push([el,b]);
  }
  function clearFlight(l,t,boxes){
   const endX=l+21,endY=t+20,midX=endX+.45*(haloX-endX),midY=haloY-lift;
   // The animated star's largest half-extents are 11.25 by 13.75 pixels.
   // Each leg interpolates linearly in space, including under timing easing.
   const rx=13,ry=15;
   if(Math.min(haloY,midY,endY)-ry<Math.max(0,m.top)||
      Math.max(haloY,midY,endY)+ry>Math.min(innerHeight,m.bottom)||
      Math.min(haloX,endX)-rx<begin-9||Math.max(haloX,endX)+rx>edge+9)return false;
   function crosses(x1,y1,x2,y2,b){
    let enter=0,leave=1;
    for(const [start,delta,min,max] of [[x1,x2-x1,b.left-rx,b.right+rx],[y1,y2-y1,b.top-ry,b.bottom+ry]]){
     if(delta===0){if(start<min||start>max)return false;continue}
     const a=(min-start)/delta,z=(max-start)/delta;
     enter=Math.max(enter,Math.min(a,z));leave=Math.min(leave,Math.max(a,z));
     if(enter>leave)return false;
    }
    return true;
   }
   return !boxes.some(b=>crosses(haloX,haloY,midX,midY,b)||crosses(midX,midY,endX,endY,b));
  }
  function place(boxes){
   const tops=[top,Math.ceil(ceiling)];
   for(const b of boxes){
    if(b.bottom>=ceiling&&b.bottom<top+94)tops.push(Math.ceil(b.bottom+7));
   }
   const ys=[...new Set(tops)].filter(t=>t+86<=floor).sort((a,b)=>Math.abs(a-top)-Math.abs(b-top));
   const reach=Math.min(170,Math.round(r.width*.23));
   // Both sides stay outside the horn silhouettes. A blocked star path
   // suppresses only the flight, never an otherwise safe cloud.
   let fallback=null;
   for(const mirror of [false,true])for(const t of ys){
    const extent=mirror?left-begin:edge-right;
    if(extent<minWidth)continue;
    const cuts=[];
    for(const b of boxes){
     if(t>=b.bottom+6||t+86<=b.top-6)continue;
     cuts.push(mirror?[left-b.right-7,left-b.left+7]:[b.left-right-7,b.right-right+7]);
    }
    cuts.sort((a,b)=>a[0]-b[0]);
    let offset=0,end=extent;
    for(const [a,b] of cuts){
     if(b<=offset)continue;
     if(a-offset>=minWidth){end=Math.min(end,a);break}
     offset=Math.ceil(b);
    }
    const width=Math.min(238,Math.floor(end-offset));
    if(width<minWidth||offset>reach)continue;
    const l=mirror?left-offset-width:right+offset;
    const fly=item.phase==='closing'&&!c.still&&!mirror&&clearFlight(l,t,boxes);
    const position={left:l,top:t,width,mirror,fly,lift,sx:haloX-l,sy:haloY-t};
    if(fly||item.phase!=='closing'||c.still)return position;
    fallback??=position;
   }
   return fallback;
  }
  const outside=place(fixed.concat(rows.map(pair=>pair[1])));
  if(!rows.length||outside&&(outside.fly||item.phase!=='closing'))return outside;
  // A full-width turn can be almost entirely blank. Measure only painted
  // geometry inside it. No text getter, selection change, screenshot or log.
  const ink=fixed.slice(),range=document.createRange();
  let budget=240;
  function measure(el){
   if(--budget<0)return false;
   const b=el.getBoundingClientRect(),s=getComputedStyle(el);
   if(s.display!=='contents'&&(b.bottom<ceiling-40||b.top>floor+6))return true;
   if(el.matches(hard+',a,svg,img,picture,details,[role=button],[data-terminal],[data-diff],hr')||
      s.backgroundImage!=='none'||s.backgroundColor!=='rgba(0, 0, 0, 0)'||s.boxShadow!=='none'||
      s.borderTopWidth!=='0px'||s.borderBottomWidth!=='0px'||el.shadowRoot){
    ink.push(b);return true
   }
   for(const child of el.childNodes){
    if(child.nodeType===1){if(!measure(child))return false}
    else if(child.nodeType===3){
     range.selectNodeContents(child);
     for(const box of range.getClientRects()){
      if(--budget<0)return false;
      if(box.width&&box.height&&box.top<floor+6&&box.bottom>ceiling-40)ink.push(box)
     }
    }
   }
   return true
  }
  for(const [row] of rows)if(!measure(row))return outside;
  const near=place(ink);
  return near?.fly||!outside?near:outside;
 }
 const colors={dawn:['#fff1ed','#f2d8e2','#ab7196','#f5ac76'],day:['#faf9ff','#dddff9','#8d7dc7','#628bd7'],sunset:['#fff0df','#eccfdc','#ab6c87','#d2794f'],night:['#eeedff','#c6ccef','#736da9','#8872cd']};
 function paint(c){
  const key=[c.level,c.scene,c.dark,c.still].join('/');
  if(!node||lastStyle===key)return;
  lastStyle=key;
  const [milk,tint,edge,accent]=colors[c.scene]||colors.day;
  const i=({soft:0,standard:1,strong:2})[c.level]??1;
  const mix=(a,b,n)=>'color-mix(in srgb,'+a+' '+n+'%,'+b+')';
  const vars={milk:mix(milk,tint,[96,72,43][i]),edge,accent,ink:c.dark?'#221d43':'#312454',opacity:[.73,.89,.97][i],line:[.44,.68,.93][i],glow:[.5,.77,1][i],shadow:[.09,.18,.29][i],move:c.still?'0s':'.32s'};
  for(const [k,v] of Object.entries(vars))node.style.setProperty('--'+k,v);
  node.dataset.tint=key;
 }
 function note(){
  const line=item,until=expiry;hide();item=line;expiry=until;
  const btn=context().entry();
  if(!btn){hide();return false}
  stopWatch(true);entry=btn;btn.onpointerdown=e=>e.preventDefault();
  btn.onclick=()=>{if(btn!==entry||!eligible()||performance.now()>=expiry){hide();return}
   btn.remove();entry=null;draw(true)};
  if(!dismiss)timer=setTimeout(hide,Math.max(0,expiry-performance.now()));return true;
 }
 function refresh(){
  if(!node)return;
  const c=context();
  if(manual){paint(c);return}
  const pos=slot(c);
  if(!pos){note();return}
  const key=[pos.left,pos.top,pos.width,pos.mirror].join('/');
  if(flight&&(!pos.fly||lastSize!==key)){flight.cancel();flight=null}
  if(lastSize!==key){
   lastSize=key;node.toggleAttribute('data-sun-left',pos.mirror);
   node.style.setProperty('--size',Math.min(16,Math.floor((pos.width-36)/Math.max(7,Math.ceil(item.text.length/2))))+'px');
   Object.assign(node.style,{left:pos.left+'px',top:pos.top+'px',width:pos.width+'px'});
  }
  paint(c);
 }
 function draw(inline=false){
  const c=context(),pos=inline?null:slot(c),final=item.phase==='closing';
  if(!inline&&!pos)return shared&&c.anchor()?.getBoundingClientRect().width>=145?draw(true):note();
  const anchor=inline&&c.anchor();
  if(inline&&(!anchor||anchor.getBoundingClientRect().width<145)){hide();return false}
  c.font();manual=inline;
  const host=node=document.createElement('div');
  host.dataset.sunWhisper=item.phase;
  host.style.cssText='position:fixed;z-index:1200;pointer-events:none;user-select:none;contain:layout style;left:0;top:0;height:86px';
  if(dismiss){
   host.style.pointerEvents='auto';host.style.cursor='pointer';host.tabIndex=0;
   host.setAttribute('role','button');host.setAttribute('aria-label',item.text+'，点一下收起');host.title='点一下收起';
   const close=e=>{e.preventDefault();e.stopPropagation();dismiss?.();dissolve()};
   host.onclick=close;host.onkeydown=e=>{if(e.key==='Enter'||e.key===' ')close(e)};
  }
  const root=host.attachShadow({mode:'closed'}),box=document.createElement('section');
  // Local outline and detail only. Text is always assigned through textContent.
  root.innerHTML='<style>:host{all:initial}*{pointer-events:none;user-select:none;box-sizing:border-box}section,svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}:host([data-sun-left]) svg{transform:scaleX(-1)}:host([data-sun-left]) section{transform-origin:87% 70%}section{transform-origin:13% 70%;filter:drop-shadow(0 5px 7px rgb(68 46 112 / var(--shadow)));transition:filter var(--move)}path{fill:var(--milk);fill-opacity:var(--opacity);stroke:var(--edge);stroke-width:1.35;stroke-opacity:var(--line);vector-effect:non-scaling-stroke;transition:fill var(--move),stroke var(--move),fill-opacity var(--move),stroke-opacity var(--move)}p{position:absolute;inset:16px 16px 15px 19px;display:grid;align-content:center;text-align:center;margin:0;color:var(--ink);font:var(--size,15px)/1.47 SunroomLilyNote,SunroomCloudRound,CloudCompanionCN,"Microsoft YaHei UI",sans-serif;line-break:strict;text-wrap:balance;overflow-wrap:anywhere}i{position:absolute;left:12px;top:9px;width:18px;height:22px;clip-path:polygon(50% 0,62% 39%,100% 50%,62% 61%,50% 100%,38% 61%,0 50%,38% 39%);background:var(--accent);opacity:var(--glow);transition:background var(--move),opacity var(--move)}em{position:absolute;right:21px;bottom:10px;color:var(--ink);font:15px "Segoe UI Symbol";opacity:calc(.65 + var(--glow)*.35);transition:opacity var(--move)}@media print{section,i{display:none}}</style>';
  box.innerHTML='<svg viewBox="0 0 238 86" preserveAspectRatio="none" aria-hidden="true"><path d="M24 66 C-1 63 -3 27 22 23 C28 8 48 5 62 11 C75 -1 104 0 117 8 C133 -1 160 2 169 11 C192 4 212 12 215 23 C243 26 244 60 220 66 C215 79 191 81 176 76 Q153 86 130 78 Q102 86 82 77 Q60 84 45 75 Q29 75 12 83 Q22 75 24 66 Z"/></svg><p role="status"></p><em aria-hidden="true"></em>';
  const text=box.querySelector('p'),star=document.createElement('i');
  text.textContent=item.text;box.querySelector('em').textContent=glyph[item.decoration]||'';
  root.append(box,star);
  if(inline){Object.assign(host.style,{position:'relative',display:'block',width:'100%',maxWidth:'246px',margin:'0 auto'});anchor.before(host)}
  else document.body.append(host);
  refresh();
  if(node!==host)return !!entry;
  const width=host.getBoundingClientRect().width;
  const size=Math.min(16,Math.floor((width-36)/Math.max(7,Math.ceil(item.text.length/2))));
  if(inline&&size<12){
   // A very narrow navigation column uses a plain card within its own row.
   box.querySelector('svg').remove();star.hidden=true;
   Object.assign(box.style,{background:'var(--milk)',border:'1px solid var(--edge)',borderRadius:'14px'});
   text.style.inset='5px 7px';text.style.fontSize='13px';
  }else if(size<12)return note();
  host.style.setProperty('--size',size+'px');
  if(text.scrollHeight>(inline?79:56)){if(inline){hide();return false}return note()}
  const fly=final&&!inline&&pos.fly&&!c.still,delay=fly?480:0;
  if(!c.still&&animateArrival){
   if(fly){
    c.companion.fold(performance.now());
    const x=pos.sx-21,y=pos.sy-20;
    flight=star.animate([{transform:'translate('+x+'px,'+y+'px) scale(.15)',opacity:0},{offset:.29,transform:'translate('+x+'px,'+y+'px) scale(1.25)',opacity:1},{offset:.65,transform:'translate('+x*.45+'px,'+(y-pos.lift)+'px) scale(1.05)'},{transform:'none'}],{duration:600,easing:'ease-in-out'});
   }
   box.animate([{opacity:0,transform:'scale('+(fly?.27:.91)+') translateY(5px)'},{opacity:1,transform:'none'}],{duration:fly?335:230,delay,fill:'backwards',easing:'cubic-bezier(.18,.76,.25,1)'});
   if(item.expression==='cloudBlink'||item.expression==='blink')c.blink();
   if(!dismiss)fade=setTimeout(()=>host.animate([{opacity:1},{opacity:0}],{duration:230,fill:'forwards'}),Math.max(0,expiry-performance.now()-230));
  }
  if(!dismiss)timer=setTimeout(hide,Math.max(0,expiry-performance.now()));return true;
 }
 function show(token,line){
  const phase=line?.phase??'closing';
  if(!lease||lease!==token||!eligible()||!['working','closing'].includes(phase)||
     phase==='closing'&&!closing||phase==='working'&&(!working||count>=2||item)||typeof line?.text!=='string'||
     !/^[\u3400-\u9fff，。！？、；「」“”… ]{2,28}$/u.test(line.text)||!/^.{2,24}$/u.test(line.text.replace(/[^\u3400-\u9fff]/gu,''))||
     !Object.hasOwn(glyph,line.decoration??'none'))return false;
  hide();
  if(phase==='closing')lease=null;else count++;
  item={...line,phase};expiry=dismiss?Infinity:performance.now()+5000+(phase==='closing'&&!context().still?815:0);
  window.addEventListener('resize',refresh);window.addEventListener('scroll',scroll,true);
  return draw();
 }
 return {set,clear,arm,show,refresh,dissolve,retained:()=>!!(dismiss&&(node?.isConnected||entry?.isConnected))};
})
