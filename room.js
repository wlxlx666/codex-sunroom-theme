(async function sunroom(css,png,createFonts,createIcons,options,createWhisper,createCompanion,createCharacter,createEnvironment,paintScene,paintWings) {
 'use strict';
 if(window.top!==window || !document.head)return 'pending';
 if(globalThis.sunroom)return 'ready';
 const root=document.documentElement;
 const style=document.createElement('style');style.id='sky-room-css';style.textContent=css;
 document.head.append(style);
 if(!style.sheet){style.remove();return 'style-unavailable'}
 let original=null;
 function decodeBase64(encoded){
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(encoded);
  const binary=atob(encoded),bytes=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
  return bytes;
 }
 try{if(png)original=await createImageBitmap(new Blob([decodeBase64(png)],{type:'image/png'}))}catch{}
 png='';
 const notifyHost=()=>{if(options.privateOutput)globalThis.sunroomNotifyHost?.('')};
 let lastHostState='';
 function notifyIfChanged(){
  const current=[valid,!!main,!!compose,!!clock,focused,document.hidden].join();
  if(current!==lastHostState){lastHostState=current;notifyHost()}
 }
 let art=original,sceneChoice=options.defaults.scene||'auto',linked=false,rendered='',transition=null;
 const anchoredArt=options.anchoredArt!==false;
 if(!original||!anchoredArt){createCharacter=createEnvironment=paintScene=paintWings=null}
 const drawArt=(brush,image,width=1122,height=1402)=>{
  if(anchoredArt){brush.drawImage(image,0,0,width,height);return}
  const s=Math.min(width/image.width,height/image.height),w=s*image.width,h=s*image.height;
  brush.clearRect(0,0,width,height);brush.drawImage(image,(width-w)/2,(height-h)/2,w,h);
 };
 const layer=document.createElement('div');layer.className='sun-layer';
 const stage=document.createElement('div');stage.setAttribute('aria-hidden','true');stage.setAttribute('data-sun-decor','');
 const pic=document.createElement('canvas'),fx=document.createElement('canvas'),signal=document.createElement('canvas');
 const atmosphere=document.createElement('div'),light=document.createElement('div');
 pic.width=1122;pic.height=1402;
 // Environment light and dust never write outside this top-left rectangle.
 fx.width=fx.height=0;light.className='sun-light';
 pic.setAttribute('data-sun-scenery','');atmosphere.className='sun-atmosphere';
 signal.setAttribute('data-sun-signal','');const edges=document.createElement('canvas');
 edges.setAttribute('data-sun-wings','');edges.style.cssText='inset:0;width:100%;height:100%;mask-image:none;display:none';
 layer.append(edges,pic);atmosphere.append(layer,light,fx);stage.append(atmosphere,signal);
 const ctx=pic.getContext('2d');
 const motion=matchMedia('(prefers-reduced-motion: reduce)'),contrast=matchMedia('(forced-colors: active)');
 const icons=createIcons(options.icons);
 // Artwork coordinates. Keep the ring and its farewell sparkles beside the viewer-right horn.
 const ring={x:804,y:94};
 const signalRadius=76,signalLeft=ring.x-signalRadius,signalTop=ring.y-signalRadius;
 signal.width=signal.height=signalRadius*2;
 const status=signal.getContext('2d');
 status.translate(-signalLeft,-signalTop);
 const editorSelector='[contenteditable="true"],[contenteditable="plaintext-only"],textarea';
 const protectedArea='[role=dialog],dialog,[role=menu],[role=alert],.monaco-editor,.cm-editor,.xterm,[data-terminal],[data-diff-view],[data-diff],[class*="diff-view" i],[class*="code-editor" i],[data-mcp-app-scroll-host]:not(.thread-scroll-container),[data-app-shell-trailing-sidebar]';
 let main,compose,editor,busy=false,dark=false,moving=false;
 let actor=null,characterMotion=options.defaults.characterMotion;
 let wind=null,environmentMotion=options.defaults.environmentMotion,windStrength=options.defaults.windStrength;
 let elapsed=0,previous=null,lastWind=-Infinity,lastFabric=-Infinity,dustMargin=0,wasStill=false,wasSignal=false;
 function effects(){
  const enabled=backgroundLevel!=='off'&&!motion.matches&&!contrast.matches;
  if(enabled&&characterMotion&&createCharacter){
   if(!actor)try{actor=createCharacter(ctx,art,original)}catch{createCharacter=null}
  }else if(actor){if(moving)actor.reset();actor=null;moving=false}
  if(enabled&&environmentMotion&&windStrength&&createEnvironment){
   if(!wind)try{fx.width=350;fx.height=561;wind=createEnvironment(ctx,fx.getContext('2d'),art)}catch{createEnvironment=null}
  }else if(wind){wind.reset();wind=null}
  if(!wind&&fx.width){fx.width=fx.height=0}
 }
 function suspendClock(){previous=null;dirty=true}

 let backgroundLevel=options.defaults.backgroundLevel,inputFeedback=options.defaults.inputFeedback;
 let composing=false,glow,glowTimer,lastGlow=-Infinity;
 let marks=new Map(),next=new Map(),frame=0,lastFrame=0,dirty=true,clock='';
 function mark(n,k,v=''){
  if(!n)return;
  let keys=next.get(n);if(!keys)next.set(n,keys=new Set());keys.add(k);
  if(n.getAttribute(k)!==v)n.setAttribute(k,v);
 }
 function finish(){
  for(const [node,keys] of marks)for(const key of keys)if(!next.get(node)?.has(key))node.removeAttribute(key);
  marks=next;next=new Map();
 }
 function clearGlow(){clearTimeout(glowTimer);glow?.remove();glow=null}
 const companion=createCompanion(null);
 let interaction=options.defaults.interaction,followPointer=options.defaults.followPointer;
 let valid=false,focused=document.hasFocus(),greeted=false,engaged=false,watching=null;
 let selected=null,stopControl=null,stale=null,view=null,ready=options.sample;
 const surface='[class*="ComposerLayoutRoot"],[data-composer-surface-variant],.composer-surface-chrome';
 const current='.app-shell-left-panel [aria-current=page],[data-app-shell-left-panel-appearance] [aria-current=page]';
 const blocked=protectedArea+', [hidden],[inert],[aria-hidden=true],[data-app-shell-active-page=false],.app-shell-left-panel,[data-app-shell-left-panel-appearance],[data-turn-key],[data-message-author-role],[data-final-response]';
 // Codex also marks its own transcript as an MCP scroll host.
 const threadScroll='.thread-scroll-container[data-mcp-app-scroll-host]';
 function shown(n){
  return !!n?.getClientRects().length&&!n.closest(blocked)&&n.checkVisibility({visibilityProperty:true,opacityProperty:true});
 }
 function inView(n){
  const r=n.getBoundingClientRect();
  return r.width>0&&r.height>0&&r.right>0&&r.bottom>0&&r.left<innerWidth&&r.top<innerHeight;
 }
 const responsive=()=>valid&&ready&&focused&&!document.hidden&&interaction&&characterMotion&&!!actor&&!motion.matches&&backgroundLevel!=='off';
 function greet(){
  if(!valid||!focused||document.hidden||!ready)return false;
  if(!greeted&&!engaged&&!busy&&responsive())companion.greet(elapsed);
  greeted=true;return true;
 }
 function activity(){if(responsive()){engaged=true;companion.wake(elapsed)}}
 function point(e){
  // Text overlays the face. Only use the pointer position, never the message.
  if(!responsive()||e.pointerType!=='mouse'||e.target.closest(protectedArea)||compose?.contains(e.target)){companion.leave();return}
  const r=pic.getBoundingClientRect();
  if(!r.width||!r.height)return;
  companion.pointer(elapsed,((e.clientX-r.left)*1122/r.width-610)/405,((e.clientY-r.top)*1402/r.height-475)/370);
 }
 function leave(){companion.leave()}
 function watch(host){
  if(host===watching)return;
  watching?.removeEventListener('pointermove',point,true);
  watching?.removeEventListener('pointerleave',leave);
  leave();watching=host;
  host?.addEventListener('pointermove',point,{passive:true,capture:true});
  host?.addEventListener('pointerleave',leave,{passive:true});
 }
 function bind(host){
  for(const name of ['scroll','pointerdown','focusin']){
   main?.removeEventListener(name,activity,true);
   host?.addEventListener(name,activity,{capture:true,passive:true});
  }
 }
 const whispers=createWhisper(()=>({main,pic,valid,focused,busy,dark,forced:contrast.matches,study:options.sample&&options.study,
  level:original&&anchoredArt?backgroundLevel:"off",scene:anchoredArt&&art===original?"day":rendered,companion,ring,still:motion.matches||!characterMotion||!interaction,font:fonts.lily,entry:fonts.whisperEntry,anchor:fonts.anchor,
  blink:()=>actor?.cloudBlink(elapsed)}));
 function clearState(keepWhisper=false){
  if(!keepWhisper)whispers.clear();
  companion.reset(elapsed);composing=false;clearGlow();lastGlow=-Infinity;dirty=true;
  if(wasSignal&&!document.hidden){status.clearRect(signalLeft,signalTop,signal.width,signal.height);wasSignal=false}
 }
 function sense(ime){
  if(!responsive()||!editor?.isConnected)return;
  engaged=true;
  if(!busy)companion.input(elapsed,ime);
 }
 function startComposition(){if(!whispers.retained())whispers.clear();composing=true;sense(true)}
 function endComposition(){composing=false;sense(false)}
 function input(event){
  if(!whispers.retained())whispers.clear();
  if(composing||event.isComposing){sense(true);return}
  sense(false);
  const now=performance.now();
  if(!main||!valid||!focused||!inputFeedback||busy||motion.matches||now-lastGlow<170)return;
  clearGlow();lastGlow=now;
  glow=document.createElement('span');glow.setAttribute('data-sun-input-glow','');glow.setAttribute('aria-hidden','true');
  compose.append(glow);
  glowTimer=setTimeout(clearGlow,470);
 }
 const mini=document.createElement('img');
 mini.src=options.mascot;mini.alt='';mini.draggable=false;mini.setAttribute('aria-hidden','true');mini.dataset.sunMiniGirl='';
 let miniOn=true,miniX=null,miniFrame=0;
 function positionMini(){
  miniFrame=0;
  if(!miniOn||!valid||!compose?.isConnected||document.hidden||document.querySelector('dialog[open],[aria-modal=true]')||fonts.state().editing){mini.remove();return}
  const rect=compose.getBoundingClientRect(),width=rect.width<400?42:52;
  if(rect.width<100||rect.top<42||rect.top>innerHeight||rect.right<=0||rect.left>=innerWidth){mini.remove();return}
  if(!mini.isConnected)document.body.append(mini);
  const left=Math.max(rect.left+3,Math.min(rect.right-width-3,(miniX??rect.right-52)-width/2));
  mini.style.width=width+'px';mini.style.left=Math.round(left)+'px';mini.style.top=Math.round(rect.top+5)+'px'
 }
 function queueMini(){if(!document.hidden&&(miniOn||mini.isConnected)&&!miniFrame)miniFrame=requestAnimationFrame(positionMini)}
 function pointerMini(e){if(compose?.contains(e.target)){miniX=e.clientX;queueMini()}}
 function caretMini(){
  const sel=document.getSelection();if(!editor||!sel?.rangeCount||!editor.contains(sel.focusNode))return;
  const r=document.createRange();r.setStart(sel.focusNode,sel.focusOffset);r.collapse(true);
  const box=r.getClientRects()[0];miniX=box?.left??editor.getBoundingClientRect().left;queueMini()
 }
 const miniEvents=new AbortController(),miniListen={capture:true,passive:true,signal:miniEvents.signal};
 document.addEventListener('pointermove',pointerMini,miniListen);
 document.addEventListener('selectionchange',caretMini,miniListen);
 document.addEventListener('input',caretMini,miniListen);
 document.addEventListener('scroll',queueMini,miniListen);
 window.addEventListener('resize',queueMini,miniListen);
 function useEditor(next){
  if(next===editor)return;
  editor?.removeEventListener('input',input);
  editor?.removeEventListener('compositionstart',startComposition);
  editor?.removeEventListener('compositionend',endComposition);
  clearGlow();composing=false;editor=next;miniX=null;queueMini();
  editor?.addEventListener('input',input,{passive:true});
  editor?.addEventListener('compositionstart',startComposition,{passive:true});
  editor?.addEventListener('compositionend',endComposition,{passive:true});
 }
 let edgeKey='';
 function expand(){
  const w=stage.clientWidth,h=stage.clientHeight,s=Math.min(w/870,h/1030),left=(w-1122*s)*.56;
  // Side wings are soft gradients; more than 0.55 backing pixels per CSS pixel adds little detail.
  const d=Math.min(.55,devicePixelRatio,Math.sqrt(750000/(w*h||1)));
  const key=[w,h,d,rendered,backgroundLevel==='off'].join('/');
  if(edgeKey===key)return;
  edgeKey=key;
  let blend=art&&paintWings&&s&&backgroundLevel!=='off'?Math.min(1,Math.max(0,left/(50*s))):0;
  if(blend){
   try{
    edges.style.display='block';edges.width=Math.round(w*d);edges.height=Math.round(h*d);
    // The original daytime bitmap has no canvas context. Only sample its two static edges.
    paintWings(edges,art===original?pic:art,s,left,Math.min(0,72-(ring.y+34)*s),art===original?'day':rendered);
    edges.style.opacity=blend;
   }catch{blend=0}
  }
  if(!blend){edges.style.display='none';edges.width=edges.height=0}
  pic.style.maskImage=blend?'linear-gradient(90deg,transparent,#000 '+(10-8.1*blend)+'%,#000 '+(93+5.1*blend)+'%,transparent)':'';
 }
 const size=new ResizeObserver(layout);
 function layout(){
  if(!main)return;
  endFade();
  const w=stage.clientWidth,h=stage.clientHeight;
  if(!w||!h)return;
  const scale=Math.min(w/870,h/1030),left=(w-1122*scale)*.56;
  // Leave the first message row clear while keeping the illustration and signal aligned.
  const top=Math.min(0,72-(ring.y+34)*scale);
  for(const c of [pic,fx])Object.assign(c.style,{width:c.width*scale+'px',height:c.height*scale+'px',left:left+'px',top:top+'px'});
  Object.assign(signal.style,{width:signal.width*scale+'px',height:signal.height*scale+'px',
   left:left+signalLeft*scale+'px',top:top+signalTop*scale+'px'});
  if(clock)expand();dirty=true;whispers.refresh();wakeDraw();
 }
 function phase(choice=sceneChoice){
  if(choice!=='auto')return choice;
  const h=new Date().getHours();return h<6||h>=20?'night':h<9?'dawn':h<17?'day':'sunset';
 }
 function source(key){
  if(!original||!paintScene||key==='day')return original;
  const c=document.createElement('canvas');c.width=1122;c.height=1402;
  try{c.eyeLight=paintScene(c,original,key);return c}catch{c.width=c.height=0;return original}
 }
 function release(c){if(c&&c!==original)c.width=c.height=0}
 function previewScene(c,choice){
  const key=phase(choice),image=key===rendered?art:source(key);
  c.width=336;c.height=420;
  const brush=c.getContext('2d');brush.imageSmoothingQuality='high';
  if(image)drawArt(brush,image,c.width,c.height);
  if(image!==art)release(image);
  return !image?'off':image===original?'day':key;
 }
 function endFade(){
  if(!transition)return;
  const {snapshot,fade}=transition;transition=null;
  fade.onfinish=null;fade.cancel();snapshot.remove();release(snapshot);
 }
 function changeScene(key){
  if(key===rendered)return;
  endFade();
  const nextArt=source(key);
  if(rendered&&clock&&nextArt!==art&&!motion.matches&&!document.hidden&&backgroundLevel!=='off'){
   const snapshot=document.createElement('canvas');
   snapshot.width=1122;snapshot.height=1402;snapshot.style.cssText=pic.style.cssText;
   snapshot.getContext('2d').drawImage(pic,0,0);layer.append(snapshot);
   const fade=snapshot.animate([{opacity:1},{opacity:0}],{duration:620,easing:'ease-in-out'});
   transition={snapshot,fade};fade.onfinish=endFade;
  }
  rendered=key;
  if(nextArt===art)return;
  const old=art;art=nextArt;
  actor=wind=null;fx.width=fx.height=0;
  release(old);drawArt(ctx,art);dirty=true;moving=false;
  effects();
 }
 function sync(){
  if(document.hidden)return;
  queueMini();
  // Only the unambiguous visible composer can own a signal. Nested layout wrappers count once.
  const boxes=contrast.matches?[]:[...document.querySelectorAll(surface)].filter(el=>
   el.clientWidth>100&&shown(el)&&el.querySelector(editorSelector)&&el.closest('main,[role=main],[data-app-shell-main-content-layout]'));
  const candidates=boxes.filter(el=>!boxes.some(inner=>inner!==el&&el.contains(inner)));
  const box=candidates[0]||null;
  let host=box?.closest('main,[role=main]')||box?.closest('[data-app-shell-main-content-layout]');
  if(host&&(!shown(host)||host.clientHeight<280))host=null;
  // Keep the artwork mounted while the native composer is being replaced.
  const thread=contrast.matches?null:[...document.querySelectorAll(threadScroll)].find(n=>shown(n)&&inView(n));
  if(!box&&thread){
   const pane=thread.closest('main,[role=main]')||thread.closest('[data-app-shell-main-content-layout]');
   if(pane&&shown(pane)&&pane.clientHeight>=280)host=pane;
  }
  const editors=host&&box?[...box.querySelectorAll(editorSelector)].filter(shown):[];
  const activeEditor=editors.length===1?editors[0]:null;
  const selection=document.querySelector(current);
  const changedPage=selected!==selection;
  if(box!==compose)stale=null;
  else if(changedPage&&stopControl)stale=stopControl;
  const unique=candidates.length===1&&!!activeEditor&&inView(activeEditor)&&
    !activeEditor.matches('[role=searchbox],[type=search]')&&!activeEditor.closest('[role=search],search');
  if(changedPage||host!==main||box!==compose||activeEditor!==editor||valid!==unique)clearState();
  selected=selection;compose=box;valid=unique;
  useEditor(valid?activeEditor:null);
  watch(responsive()&&followPointer?host:null);
  if(host!==main||!stage.isConnected){
    bind(host);size.disconnect();stage.remove();main=host;suspendClock();
    if(host){host.prepend(stage);size.observe(host);layout();dirty=true}
  }
  icons.use(host,box);
  if(!host){busy=false;stopControl=null;finish();notifyIfChanged();return}
  const nextDark=root.matches('[data-theme=dark],.dark,[data-color-mode=dark]')||getComputedStyle(root).colorScheme==='dark';
  if(dark!==nextDark){dark=nextDark;dirty=true}
  mark(root,'data-sun-active');if(dark)mark(root,'data-sun-dark');
  changeScene(phase());effects();
  if(clock)expand();
  const scene=anchoredArt&&art===original?'day':rendered;
  mark(host,'data-sun-room',scene);mark(root,'data-sun-scene',scene);
  if(linked)mark(host,'data-sun-palette');
  mark(host,'data-sun-background',backgroundLevel);
  if(host.hasAttribute('data-sun-pos')||getComputedStyle(host).position==='static')mark(host,'data-sun-pos');
  mark(box,'data-sun-composer');
  if(box&&inputFeedback&&(box.hasAttribute('data-sun-composer-pos')||getComputedStyle(box).position==='static'))mark(box,'data-sun-composer-pos');
  const clean=node=>{for(let p=node?.parentElement;p&&p!==host&&host.contains(p);p=p.parentElement){
    if(!p.closest(protectedArea)&&p.clientWidth>=host.clientWidth*.65&&p.clientHeight>=host.clientHeight*.5)mark(p,'data-sun-clear')
  }};
  clean(box); clean(host.querySelector('[data-message-author-role], [data-turn], .markdown'));
  if(thread&&host.contains(thread)){
   mark(thread,'data-sun-clear');
   clean(thread);
  }
  // Only use the boundary of the reading column. No text or message contents.
  const column=host.querySelector('article,[data-message-author-role],[data-markdown-text-style="assistant-message"]');
  const bounds=pic.getBoundingClientRect();
  dustMargin=column&&bounds.width?Math.min(125,Math.max(0,(column.getBoundingClientRect().left-bounds.left-18)*1122/bounds.width)):0;
  const stops=[],sends=[];
  for(const b of box?.querySelectorAll('button')??[]){
   if(!shown(b)||!inView(b)||b.closest(editorSelector)||!box.contains(b.closest('[data-composer-trailing-controls]')))continue;
   const action=icons.composerAction(b);
   if(action==='send'){sends.push(b);mark(b,'data-sun-send')}
   if(action==='stop'){stops.push(b);mark(b,'data-sun-stop')}
  }
  stopControl=stops.length===1?stops[0]:null;
  if(stale&&(!stale.isConnected||icons.composerAction(stale)!=='stop'))stale=null;
  const active=!!(valid&&stopControl&&stopControl!==stale&&!sends.length&&
   !stopControl.matches(':disabled,[aria-disabled=true],[aria-busy=true]'));
  if(active){mark(box,'data-sun-composer-busy');clearGlow();engaged=true}
  if(active&&!busy&&!whispers.retained())whispers.clear();
  const changed=busy!==active;busy=active;
  // Stop disappearing is not proof of success. Never infer a celebration.
  if(!valid||!focused||motion.matches||document.hidden||!interaction||stale||(stops.length&&!active))companion.reset(elapsed);
  companion.signal(elapsed,busy);
  whispers.refresh();
  if(options.sample&&!greeted)greet();
  if(changed)dirty=true;
  finish();
  wakeDraw();
  notifyIfChanged();
 }
 function wakeDraw(){
  if(!frame&&main&&stage.isConnected&&!document.hidden)frame=requestAnimationFrame(draw);
 }
 function draw(t){
  frame=0;
  if(!main||document.hidden||!stage.isConnected){previous=null;return}
  const still=motion.matches,visible=!still&&backgroundLevel!=='off';
  const animate=focused&&visible&&characterMotion&&!!actor;
  const breeze=focused&&visible&&environmentMotion&&windStrength>0&&!!wind;
  const signalMoves=anchoredArt&&!still&&interaction&&characterMotion;
  if(focused&&(animate||breeze||signalMoves&&(busy||wasSignal)))wakeDraw();
  if(previous!==null&&!still)elapsed+=Math.max(0,Math.min(100,t-previous));
  previous=t;
  view=companion.sample(elapsed,{interactive:interaction&&valid&&ready,still:!animate,focused});
  const quick=animate&&(view.quick||actor.active(elapsed)),force=dirty||moving&&!animate||wasStill!==still;
  wasStill=still;
  const hasSignal=anchoredArt&&(busy||signalMoves&&focused&&(view.alpha>0||view.burst>=0&&view.burst<1));
  if(!force&&!animate&&!breeze&&!wasSignal&&(!signalMoves||!hasSignal)){previous=null;return}
  if(!force&&(still||t-lastFrame<(quick?16:animate||breeze?47:busy?55:95)))return;
  lastFrame=t;dirty=false;

  if(!clock){if(art)drawArt(ctx,art);clock='painted';expand();notifyIfChanged()}
  const air=breeze?wind.sample(elapsed,windStrength/100):null;
  if(!breeze)wind?.reset();
  else if(force||elapsed-lastWind>=40){
   wind.draw(air,{margin:dustMargin,gain:dark?.28:.68});lastWind=elapsed;
  }
  if(animate){
   const pose=actor.pose(elapsed);
   if(air?.hair){
    pose.hair=Math.max(-1.15,Math.min(1.15,pose.hair+.6*air.hair));
    pose.sleeve=Math.max(-1.15,Math.min(1.15,pose.sleeve+.48*air.bell));
   }
   if(interaction&&valid&&ready)pose.gaze=view.gaze;
   // Eye tracking may run at display rate. Keep the larger patches at idle cadence.
   const fabric=force||elapsed-lastFabric>=40;
   actor.draw(elapsed,pose,fabric);moving=true;
   if(fabric)lastFabric=elapsed;
  }else if(moving){actor.reset();moving=false}
  if(hasSignal)companion.paint(status,view,signalMoves?elapsed:0,dark);
  else if(wasSignal)status.clearRect(signalLeft,signalTop,signal.width,signal.height);
  wasSignal=hasSignal;
 }
 function resume(e){
  // Focus can move inside the settings iframe without leaving this window.
  if(e.type==='blur'&&document.hasFocus()&&fonts.state().editing)return;
  if(e.type==='focus'&&focused&&document.hasFocus())return;
  focused=e.type==='focus'||(e.type!=='blur'&&document.hasFocus());
  if(document.hidden){
   cancelAnimationFrame(frame);frame=0;cancelAnimationFrame(miniFrame);miniFrame=0;mini.remove();
  }
  suspendClock();clearState(options.privateOutput&&!document.hidden);scheduleSync();notifyIfChanged();
 }
 function navigate(){
  stale=stopControl||stale;clearState();sync();fonts.sync();
 }
 // React to control or pane replacement before paint. Never observe character data.
 let syncFrame=0;
 function scheduleSync(){
  if(!syncFrame&&!document.hidden)syncFrame=requestAnimationFrame(()=>{syncFrame=0;sync();fonts.sync()});
 }
 const rootObserver=new MutationObserver(scheduleSync);
 rootObserver.observe(root,{attributes:true,attributeFilter:['class','data-theme','data-color-mode']});
 const watchSlots=surface+','+current+','+threadScroll+',aside,[data-sidebar-navigation-root],[data-settings-search-entry],[id^="appearance-"]';
 const observer=new MutationObserver(records=>{
  for(const r of records){
   if(r.type==='attributes'){
    if(r.attributeName==='aria-current'||r.attributeName==='data-app-shell-active-page'||r.target===main||r.target===compose||r.target===editor||
       r.target.matches(surface+',main,[role=main],[data-app-shell-main-content-layout],aside,[data-settings-search-entry]')||r.target.contains(compose)||compose?.contains(r.target)&&!editor?.contains(r.target)){scheduleSync();return}
   }else if((main&&!main.isConnected)||(compose&&!compose.isConnected)||(editor&&!editor.isConnected)||
      [...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&!n.matches('[data-sun-icon],[data-sun-input-glow]')&&
       (n.matches(watchSlots)||n.querySelector(watchSlots)||compose?.contains(r.target)&&!editor?.contains(r.target)&&
        (n.matches('button,'+editorSelector)||n.querySelector('button,'+editorSelector))))){scheduleSync();return}
  }
 });
 const fonts=createFonts({...options,decodeBase64,notifyHost,onWhisper:whispers.set,onIconStyle:icons.setMode,previewScene,onRoomStyle(level,feedback,enabled,environment,strength,interactive,follow,choice,palette,showMini){
  miniOn=showMini;
  sceneChoice=choice||'auto';linked=palette;
  ready=true;
  if(interaction!==interactive||characterMotion!==enabled)clearState();
  interaction=interactive;followPointer=follow;
  environmentMotion=environment;windStrength=strength;
  characterMotion=enabled;dirty=true;
  backgroundLevel=level;inputFeedback=feedback;
  if(!feedback)clearGlow();
  effects();sync();layout();
 }});
 window.addEventListener('blur',resume);window.addEventListener('focus',resume);
 document.addEventListener('visibilitychange',resume);
 window.navigation?.addEventListener('currententrychange',navigate);
 observer.observe(document.body,{subtree:true,childList:true,attributes:true,
  attributeFilter:['aria-current','data-app-shell-active-page','role','contenteditable','aria-labelledby','aria-label','aria-hidden','aria-disabled','aria-busy','hidden','inert','disabled','title','data-tooltip','data-composer-trailing-controls']});
 // Fast updates are event-driven; the slow watchdog covers unrecognized native UI changes.
 let timer=setInterval(scheduleSync,65000);sync();fonts.sync();wakeDraw();
 const reset=()=>{clearState();dirty=true;sync();layout();fonts.sync()};motion.addEventListener('change',reset);contrast.addEventListener('change',reset);
 let closePrivateOutput;
 globalThis.sunroom={greet,...(options.sample||options.study?{armWhisper:whispers.arm,showWhisper:whispers.show,cancelWhisper:whispers.clear}:{}),state:()=>({canGreet:!greeted&&valid&&focused&&!document.hidden&&ready,
  iconKinds:icons.kinds(),editorReady:valid,composerStyled:!!compose?.hasAttribute('data-sun-composer'),
  ...(options.sample?{mode:view?.mode,alpha:view?.alpha,following:!!watching,interaction,followPointer}:{}),painted:!!clock,active:!!main,busy,composer:!!compose,css:!!style.sheet,characterMotion,characterReady:!!actor,environmentMotion,windStrength,environmentReady:!!wind,...fonts.state()}),
 fonts(...args){fonts.receive(...args);return this.state()},stop(){
  closePrivateOutput?.();whispers.clear();fonts.stop();icons.stop();actor=null;wind=null;
  observer.disconnect();rootObserver.disconnect();cancelAnimationFrame(syncFrame);watch(null);bind(null);
  window.removeEventListener('blur',resume);window.removeEventListener('focus',resume);
  window.navigation?.removeEventListener('currententrychange',navigate);
  document.removeEventListener('visibilitychange',resume);
  clearInterval(timer);cancelAnimationFrame(frame);size.disconnect();motion.removeEventListener('change',reset);
  contrast.removeEventListener('change',reset);
  useEditor(null);miniEvents.abort();cancelAnimationFrame(miniFrame);mini.remove();stage.remove();finish();style.remove();endFade();release(art);
  for(const canvas of [pic,fx,signal,edges])release(canvas);
  original?.close();delete globalThis.sunroom
 }};
 if(options.privateOutput){
  // Only the launcher's isolated-world object handle receives this port.
  // Rendered chat attributes can veto delivery. They cannot authorize a sender.
  let binding=null,closed=false,epoch=0,viewKey='',lastPage=null;
  const activePage='[data-app-shell-active-page=true]',activeRow='[data-app-action-sidebar-thread-active=true]';
  function matches(b){
   const rows=document.querySelectorAll(activeRow),pages=document.querySelectorAll(activePage);
   if(rows.length!==1||pages.length!==1||!document.hasFocus()||document.hidden||!busy)return false;
   const row=rows[0],page=pages[0],marks=[...page.querySelectorAll('[data-response-update-turn]')].filter(e=>
    e.getClientRects().length&&!e.closest('[inert],[hidden],[aria-hidden=true]'));
   if(!marks.length||marks.some(e=>e.dataset.responseUpdateHost!=='local'||e.dataset.responseUpdateThread!==b.thread))return false;
   const last=marks.at(-1);
   return row===b.row&&page===b.page&&row.dataset.appActionSidebarThreadHostId==='local'&&
    row.dataset.appActionSidebarThreadId==='local:'+b.thread&&last?.dataset.responseUpdateThread===b.thread&&
    last.dataset.responseUpdateHost==='local'&&last.dataset.responseUpdateTurn===b.turn
  }
  function cancel(){
   if(!binding)return;
   clearTimeout(binding.timer);binding.guard.disconnect();binding.events.abort();binding=null;whispers.clear()
  }
  function view(){
   const pages=document.querySelectorAll(activePage),rows=document.querySelectorAll(activeRow);
   const page=pages.length===1?pages[0]:null;
   const marks=page?[...page.querySelectorAll('[data-response-update-turn]')].filter(e=>
    e.getClientRects().length&&!e.closest('[inert],[hidden],[aria-hidden=true]')):[];
   const mark=marks.at(-1)?.dataset;
   const row=rows.length===1?rows[0].dataset:null;
   const fromRow=row?.appActionSidebarThreadHostId==='local'&&row.appActionSidebarThreadId?.startsWith('local:')?
    row.appActionSidebarThreadId.slice(6):'';
   const thread=page&&rows.length<=1&&(fromRow||(!rows.length&&mark?.responseUpdateHost==='local'&&mark.responseUpdateThread))||'';
   const matching=thread&&mark?.responseUpdateHost==='local'&&marks.every(e=>e.dataset.responseUpdateThread===thread&&e.dataset.responseUpdateHost==='local');
   const turn=matching?mark.responseUpdateTurn:'';
   const key=JSON.stringify([thread,turn,document.hidden]);
   if(key!==viewKey||lastPage!==page){viewKey=key;lastPage=page;epoch++;if(sharedLine){sharedLine=null;whispers.clear()}}
   return {chat:thread,turn,epoch,dismissed,visible:!!page&&!document.hidden,busy,final:!!(matching&&mark&&
    marks.at(-1).matches('[data-final-response]'))}
  }
  let sharedLine=null,dismissed=null,lastDrawn=null;
  function redrawGuard(){view()}
  const guard=new MutationObserver(redrawGuard);
  let watchingChats=false;
  function moved(){epoch++;sharedLine=null;whispers.clear()}
  function disable(){
   if(!watchingChats)return;
   watchingChats=false;cancel();guard.disconnect();moved();lastPage=null;viewKey='';dismissed=null;lastDrawn=null;
   window.navigation?.removeEventListener('currententrychange',moved);document.removeEventListener('visibilitychange',moved);
   fonts.disconnectChat();
  }
  closePrivateOutput=()=>{closed=true;disable();cancel()};
  globalThis.sunroom.privatePort=Object.freeze({disable,read(){
   if(!watchingChats&&!closed){
    watchingChats=true;
    guard.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:[
     'data-app-shell-active-page','data-app-action-sidebar-thread-active','data-app-action-sidebar-thread-id',
     'data-response-update-thread','data-response-update-turn','data-response-update-host']});
    window.navigation?.addEventListener('currententrychange',moved);
    document.addEventListener('visibilitychange',moved);
   }
   return view();
  },finalSeen(chat,turn){
   const v=view();if(!chat||v.chat!==chat||v.turn===turn&&v.busy)return false;
   return [...document.querySelector(activePage).querySelectorAll('[data-final-response][data-response-update-turn]')].some(n=>
    n.dataset.responseUpdateThread===chat&&n.dataset.responseUpdateTurn===turn&&n.dataset.responseUpdateHost==='local')
  },retain(chat,expected,id,line){
   const v=view();if(closed||v.chat!==chat||v.epoch!==expected||!v.visible||id&&!v.turn)return false;
   if(!id){if(sharedLine){sharedLine=null;whispers.dissolve()}return true}
   if(dismissed?.id===id)return false;
   if(sharedLine?.id===id&&whispers.retained())return true;
   const token=whispers.arm(true,()=>{dismissed={chat,id};sharedLine=null},lastDrawn!==id);
   if(!token)return false;
   if(!whispers.show(token,line))return false;
   sharedLine={chat,id};lastDrawn=id;return true
  },policy(chat,muted,revision){
   if(view().chat!==chat)return false;
   fonts.chatPolicy(chat,muted,revision);if(muted){sharedLine=null;whispers.clear()}return true
  },deliver(chat,turn,expected,line){
   const v=view();
   if(closed||!chat||!turn||!v.visible||v.chat!==chat||v.turn!==turn||expected!==v.epoch||
      (line.phase==='working'?!v.busy:v.busy||!v.final))return false;
   const token=whispers.arm(true);if(!token)return false;
   sharedLine={chat,turn};return whispers.show(token,line)
  },arm(thread,turn){
   cancel();
   if(closed)return null;
   const b={thread,turn,row:document.querySelector(activeRow),page:document.querySelector(activePage)};
   if(!matches(b))return null;
   const token=whispers.arm();if(!token)return null;
   b.token=token;b.events=new AbortController();
   b.guard=new MutationObserver(changes=>{
    if(changes.some(c=>c.type==='attributes'&&(c.target===b.row||c.target===b.page)||
     [...c.removedNodes].some(n=>n===b.row||n===b.page||n.contains?.(b.row)||n.contains?.(b.page)))||!matches(b))cancel()
   });
   binding=b;
   b.timer=setTimeout(cancel,10000);
   b.guard.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:[
    'data-app-shell-active-page','data-app-action-sidebar-thread-active','data-app-action-sidebar-thread-id','data-response-update-turn']});
   for(const name of ['blur','pagehide','visibilitychange','beforeinput','compositionstart','pointerdown','keydown'])
    window.addEventListener(name,cancel,{capture:true,signal:b.events.signal});
   window.navigation?.addEventListener('currententrychange',cancel,{signal:b.events.signal});
   return token
  },show(token,line){
   if(!binding||binding.used||binding.token!==token)return false;
   if(!matches(binding)||line?.phase!=='working'){cancel();return false}
   binding.used=true;
   return whispers.show(token,line)
  }})
 }
 return 'ready'
})
