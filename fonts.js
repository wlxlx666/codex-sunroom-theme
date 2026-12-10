(function createFonts({families,originals={},defaults,css,mascot,sample,study,privateOutput,decodeBase64,notifyHost,onWhisper,onIconStyle,onRoomStyle,previewScene}){

 const host=document.createElement('div'), sheet=document.createElement('style');
 host.setAttribute('data-sun-fonts','');
 sheet.id='sun-font-overrides';
 document.head.append(sheet);
 const shadow=host.attachShadow({mode:'open'});
 const icon='<svg aria-hidden="true" focusable="false" viewBox="0 0 32 32" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M9 24a6 6 0 0 1-1-12 8 8 0 0 1 15 2 5 5 0 0 1 0 10Z"/><path d="M25 3v6m-3-3h6M11 18h.2m5 0h.2"/></svg>';
 shadow.innerHTML=`<style></style>
 <button id="entry" aria-haspopup="dialog">${icon}<span><span class="prefix">云窗 · </span>晴空之室<small>画面、图标与字体</small></span><span class="next">打开设置　›</span></button>
 <dialog aria-label="云窗 · 晴空之室"><div id="panel">
 <header><h2 id="title">晴空之室设置</h2><img class="cloud-girl" src="${mascot}" alt=""><button id="close" type="button" aria-label="关闭"></button>
 <nav class="tabs" role="tablist" aria-label="设置分类"><button role="tab" id="tab-whispers" aria-controls="pane-whispers">悄悄话</button><button role="tab" id="tab-room" aria-controls="pane-room">房间</button><button role="tab" id="tab-fonts" aria-controls="pane-fonts">字体</button></nav></header>
 <div class="scroll">
 <section id="pane-whispers" role="tabpanel" aria-labelledby="tab-whispers">
 <div class="whisper-controls">
 <div class="paper"><label class="master"><span>小龙娘的悄悄话</span><input type="checkbox" id="whisper-enabled"></label>
 <label class="activity">活跃程度<select id="whisper-mode"><option value="sometimes">安静</option><option value="natural">自然</option><option value="often">活泼</option></select></label></div>
 <div class="paper choices"><div><label><input type="checkbox" id="whisper-working">工作中插话</label>
 <label><input type="checkbox" id="whisper-closing">回答后说一句</label></div><label><input type="checkbox" id="whisper-muted">仅静音本次聊天</label></div>
 <div class="panel-note"><strong id="whisper-state" role="status"></strong><p>每个聊天保留最新一句，点气泡就能收起。</p><small>总开关适用于已有和新建聊天。每次传话可能增加用量和等待，工具详情可能保留原句。只用当前模型。</small></div>
 </div></section>
 <section id="pane-room" role="tabpanel" aria-labelledby="tab-room" hidden>
 <div class="scene-controls">
 <canvas id="scene-preview" width="0" height="0" aria-label="场景静帧"></canvas>
 <label>场景<select id="scene"><option value="auto">跟随本机时间</option><option value="dawn">晨曦初醒</option><option value="day">晴空之室</option><option value="sunset">暮色来信</option><option value="night">星河入梦</option></select></label>
 <label><input id="scene-palette" type="checkbox">联动阅读配色</label>
 <button id="preview-scene" type="button">立即预览</button>
 <small id="scene-caption" aria-live="polite"></small>
 </div>
 <div class="appearance">
 <label>图标风格<select id="icon-style"><option value="sunroom">云窗</option><option value="native">原生</option></select></label>
 <label>背景浓度<select id="background-level"><option value="off">仅底色</option><option value="soft">淡</option><option value="standard">标准</option><option value="strong">浓</option></select></label>
 <label class="check"><input id="character-motion" type="checkbox">角色动态</label>
 <label class="check"><input id="input-feedback" type="checkbox">输入边缘光点</label>
 <label class="check"><input id="environment-motion" type="checkbox">环境动效</label>
 <label>风力强度<select id="wind-strength"><option value="0">静止</option><option value="45">轻柔</option><option value="75">标准</option><option value="100">明显</option></select></label>
 <label class="check"><input id="interaction" type="checkbox">陪伴互动</label>
 <label class="check"><input id="follow-pointer" type="checkbox">鼠标视线跟随</label>
 <label class="check"><input id="mini-dragon" type="checkbox">输入框小龙娘</label>
 <button id="reset-room" type="button">恢复画面默认</button>
 </div>
 </section><section id="pane-fonts" role="tabpanel" aria-labelledby="tab-fonts" hidden>
 <div class="groups"><button data-key="ui">界面<span></span></button><button data-key="body">正文<span></span></button><button data-key="code">代码<span></span></button></div>
 <div id="font-status" role="status"></div>
 <div class="columns">
 <section class="picker"><label class="search"><svg width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="7" cy="7" r="5"/><path d="m11 11 4 4"/></svg><input id="search" type="search" placeholder="搜索晴空或本机字体" aria-label="搜索晴空或本机字体" autocomplete="off" spellcheck="false"></label>
 <div id="list" role="listbox" aria-label="字体" tabindex="0"></div></section>
 <section class="reading"><div class="sample">
 <div class="label">试读</div>
 <div id="ui"><svg width="16" height="16" viewBox="0 0 20 20" stroke="currentColor" stroke-width="1.6" fill="none"><path d="M16 14H8l-5 3V5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2Z"/></svg>窗边的微风</div>
 <p id="body">窗外起风了，铃兰轻轻晃了两下。<br>CloudWindow 2.0 ☁️</p>
 <pre id="code"><b>const</b> sky = [0, 1, <em>"IlO"</em>];
<b>if</b> (sky.length) {
  console.log(<em>"晴空"</em>, sky);
}</pre></div>
 <div class="adjust"><label>正文字号<select id="size"></select></label><label>正文行距<select id="leading"></select></label></div>
 </section></div></section></div>
 <div id="status" role="status"></div>
 <footer><button id="reset">恢复默认字体</button><button id="cancel">取消</button><button id="save">保存</button></footer>
 </div></dialog>`;
 // A local blank frame keeps modal keystrokes out of the host capture phase.
 // Move the same controls on open and close, preserving the draft and bindings.
 const panel=shadow.querySelector('#panel'), entry=shadow.querySelector('#entry');
 const $=s=>shadow.querySelector(s)||panel.querySelector(s), dlg=$('dialog'), search=$('#search'), list=$('#list');
 const tabs=Array.from(panel.querySelectorAll('[role=tab]'));
 function selectTab(tab){
  for(const b of tabs){const selected=b===tab;b.setAttribute('aria-selected',String(selected));b.tabIndex=selected?0:-1;$('#'+b.getAttribute('aria-controls')).hidden=!selected}
  $('#reset').hidden=tab.id!=='tab-fonts';$('.scroll').scrollTop=0;
  if(tab.id==='tab-room'&&dlg.open)showScene()
 }
 for(const [i,tab] of tabs.entries()){
  tab.onclick=()=>selectTab(tab);
  tab.onkeydown=e=>{
   const step={ArrowRight:1,ArrowLeft:-1,Home:-i,End:tabs.length-1-i}[e.key];
   if(step===undefined)return;e.preventDefault();const next=tabs[(i+step+tabs.length)%tabs.length];selectTab(next);next.focus()
  }
 }
 selectTab(tabs[0]);
 $('style').textContent=css;
 const keys=['ui','body','code'], follow='跟随 Codex';
 const preferred=['Microsoft YaHei','DengXian','KaiTi','SimSun','FangSong','LXGW WenKai','Source Han Serif SC','Segoe UI','Georgia'];
 const mono=['Consolas','Cascadia Mono','Cascadia Code','JetBrains Mono','Courier New','Lucida Console'];
 if(!families.length){
  // FontFace.local fails for unavailable names, unlike document.fonts.check().
  for(const name of [...preferred,...mono]){
   const face=new FontFace('sun-probe','local("'+name+'")');
   face.load().then(()=>{families.push([name]);refresh();apply()}).catch(()=>{});
  }
 }
 let saved={...defaults}, draft={...saved}, baseline={...saved}, key='body', revision=0, warning=false, pending=null;
 let cursor=0, matches=[], anchor, timeout, stopped=false, error='', serial=0, pendingId=null;
 const originalRows=Object.entries(originals).map(([id,[title]])=>[id,title]);
 const family=name=>originalRows.find(row=>row[0]===name)||families.find(row=>row.includes(name));
 const loaded=new WeakMap();
 function ensure(doc,id,previewOnly=false){
  if(id==='SunroomCloudRound'&&!previewOnly&&originals[id]?.[3])register(doc,'CloudCompanionCN',originals[id][3]);
  if(Object.hasOwn(originals,id))register(doc,id,originals[id][2]);
 }
 function register(doc,id,encoded){

  if(!loaded.has(doc))loaded.set(doc,new Map());
  const faces=loaded.get(doc);
  if(faces.has(id))return;
  try{
   const bytes=decodeBase64(encoded);
   const face=new doc.defaultView.FontFace(id,bytes.buffer,{display:'swap'});
   faces.set(id,face);doc.fonts.add(face);
   face.load().catch(()=>{doc.fonts.delete(face);if(!stopped&&doc===panel.ownerDocument)$('#font-status').textContent='试样加载失败，已使用本机字体。'});
  }catch{faces.set(id,null)}
 }
 const display=row=>row?.find(n=>/[\u3400-\u9fff]/.test(n))||row?.[0]||follow;
 function stack(k,name){
  if(name==='SunroomCloudRound'&&originals[name]?.[3]&&k!=='code')return '"SunroomCloudRound","CloudCompanionCN","Segoe UI","Microsoft YaHei","Segoe UI Emoji",sans-serif';
  if(Object.hasOwn(originals,name))return k==='code'?'':'"'+name+'","Segoe UI","Microsoft YaHei","Segoe UI Emoji",sans-serif';
  const row=family(name);
  return row ? row.map(x=>'"'+CSS.escape(x)+'"').join(',')+
   (k==='code'?',Consolas,"Microsoft YaHei","Segoe UI Symbol","Segoe UI Emoji",monospace':',"Segoe UI","Microsoft YaHei","Segoe UI Symbol","Segoe UI Emoji",sans-serif') : '';
 }
 const chat='[data-sun-room] :is([data-message-author-role="assistant"],[data-message-author-role="user"],[data-user-message-bubble],[data-markdown-text-style="assistant-message"],[data-turn-key] .markdown,.markdown)';
 const protectedArea=':is(.monaco-editor,.cm-editor,.xterm,[data-terminal],[data-diff-view],[data-diff],[class*="diff-view" i],[class*="code-editor" i])';
 const exclude=':not('+protectedArea+','+protectedArea+' *)';
 const prose=chat+', '+chat+' :is(p,li,blockquote,td,th,[class*="bubble" i],.whitespace-pre-wrap,.font-content):not(pre *,code *,button *,pre,code), [data-sun-composer] :is([contenteditable=true],textarea,[contenteditable=true] p)';
 const code=chat+' :is(pre,code,pre .font-mono,code .font-mono):not(button *)'+exclude;
 const ui=':is(.app-shell-left-panel,[data-sidebar-navigation-root],[data-app-shell-main-titlebar],[data-app-shell-page-header],nav,[data-settings-nav-scroll-container],[data-settings-panel],button,[role=button],[role=menuitem])';
 function apply(){
  if(stopped)return;
  const rules=[];
  function rule(sel,values){
   const props=Object.entries(values).filter(([,v])=>v).map(([k,v])=>k+':'+v+'!important').join(';');
   if(props)rules.push(sel+'{'+props+'}');
  }
  for(const k of ['ui','body'])ensure(document,saved[k]);
  const font=k=>stack(k,saved[k]);
  rule(ui+exclude,{'font-family':font('ui')});
  rule(':is('+prose+')'+exclude,{'font-family':font('body'),'font-size':saved.size&&saved.size+'px','line-height':saved.leading});
  rule(chat+' :is(h1,h2,h3,h4,h5,h6)'+exclude,{'font-family':font('body')});
  if(saved.body==='SunroomCloudRound'&&Object.hasOwn(originals,saved.body)){
   // Use the same restrained emphasis on custom and fallback glyphs.
   const emphasis=chat+' :is(h1,h2,h3,h4,h5,h6,strong,b):not(pre *,code *,button *,[role=button] *)'+exclude;
   rule(emphasis,{'font-family':font('body'),'font-weight':'400','-webkit-text-stroke':'0.032em currentColor'});
   rule(chat+' :is(pre,code,button,[role=button])'+exclude,{'-webkit-text-stroke':'0px'});
  }
  rule(code,{'font-family':font('code')});
  const next=rules.join('\n');
  if(sheet.textContent!==next)sheet.textContent=next;
 }
 function ranges(id,start,end,step,suffix){
  const select=$('#'+id);
  select.add(new Option(follow,''));
  for(let i=start;i<=end;i++)select.add(new Option((i/step)+suffix,String(i/step)));
  select.onchange=()=>{draft[id]=Number(select.value)||null;preview()};
 }
 ranges('size',12,24,1,' px');ranges('leading',12,24,10,' 倍');
 // A sample has one fixed synthetic conversation. Never infer a live ID from the DOM.
 let muted=false,muteDraft=false,muteDirty=false,chatId='',chatRevision=0,editChat='',editRevision=0,muteRequest=null,connected=false;
 function chatPolicy(chat,value,rev){
  if(connected&&chatId===chat&&muted===value&&chatRevision===rev)return;
  connected=true;chatId=chat;muted=value;chatRevision=rev;
  if(dlg.open&&!editChat&&chatId&&!muteDirty)editChat=chatId;
  if(dlg.open&&editChat!==chatId)muteDirty=false;
  if(!dlg.open||!muteDirty){muteDraft=muted;editRevision=rev}
  onWhisper(muted?'off':saved.whisperMode,saved.whisperWorking,saved.whisperClosing);
  if(dlg.open)whisperControls()
 }
 let whisperBaseRevision=0;
 const whisperFields=['whisperMode','whisperActivity','whisperWorking','whisperClosing'];
 $('#whisper-state').textContent=sample?'离线试演 · 静音只在本页有效。':study?'隔离试验 · 由试验入口控制。':'未接通 · 可保存全局偏好。当前聊天不会自动传话。';
 function whisperControls(){
  const enabled=draft.whisperMode!=='off';
  if(!sample&&!study){
   const wanted=saved.whisperMode!=='off';
   let status='当前偏好为关闭';
   if(enabled!==wanted)status='更改尚未保存';
   else if(wanted){
    if(!connected)status='已保存开启偏好 · 桌面传话未接通';
    else if(!chatId)status=host.dataset.place==='appearance'
      ?'这里可调整总开关。请从本地聊天内打开晴空之室设置来调整当前聊天。'
      :'此窗口尚未确认当前本地聊天。可打开一条已有消息的本地聊天后重试。';
    else if(dlg.open&&editChat!==chatId)status='聊天已切换 · 重新打开设置可调整静音';
    else status=muted?'当前聊天已静音':'已开启 · 同一聊天的窗口同步显示';
   }
   $('#whisper-state').textContent=status;
  }
  const editable=sample||(!study&&revision>0);
  $('#whisper-enabled').disabled=!editable;
  $('#whisper-enabled').checked=enabled;
  for(const id of ['mode','working','closing'])$('#whisper-'+id).disabled=!editable||!enabled;
  $('#whisper-muted').disabled=!(sample||connected&&chatId&&editChat===chatId)||!enabled;
  $('#whisper-mode').value=enabled?draft.whisperMode:draft.whisperActivity;
  $('#whisper-working').checked=draft.whisperWorking;
  $('#whisper-closing').checked=draft.whisperClosing;
  $('#whisper-muted').checked=(sample||Boolean(connected&&chatId&&editChat===chatId))&&muteDraft;
 }
 $('#whisper-enabled').onchange=e=>{
  if(draft.whisperMode!=='off')draft.whisperActivity=draft.whisperMode;
  draft.whisperMode=e.target.checked?draft.whisperActivity:'off';whisperControls()
 };
 $('#whisper-mode').onchange=e=>{draft.whisperActivity=draft.whisperMode=e.target.value};
 $('#whisper-working').onchange=e=>{draft.whisperWorking=e.target.checked};
 $('#whisper-closing').onchange=e=>{draft.whisperClosing=e.target.checked};
 $('#whisper-muted').onchange=e=>{muteDraft=e.target.checked;muteDirty=true};
 $('#icon-style').onchange=e=>{draft.iconStyle=e.target.value};
 function showScene(){
  const key=previewScene($('#scene-preview'),draft.scene);
  $('#scene-caption').textContent=({dawn:'晨曦初醒',day:'晴空之室',sunset:'暮色来信',night:'星河入梦'}[key]||'仅底色')+' · 明暗跟随 Codex，保存后应用';
 }
 $('#scene').onchange=e=>{draft.scene=e.target.value;showScene()};
 $('#scene-palette').onchange=e=>{draft.scenePalette=e.target.checked};
 function expandPreview(on){
  $('#scene-preview').parentElement.classList.toggle('large',on);
  $('#preview-scene').textContent=on?'收起预览':'立即预览';
  $('#preview-scene').setAttribute('aria-expanded',String(on));
 }
 $('#preview-scene').onclick=()=>{
  showScene();expandPreview($('#preview-scene').getAttribute('aria-expanded')!=='true');
  $('#scene-preview').parentElement.scrollIntoView({block:'nearest'});
 };
 $('#background-level').onchange=e=>{draft.backgroundLevel=e.target.value};
 $('#environment-motion').onchange=e=>{draft.environmentMotion=e.target.checked;$('#wind-strength').disabled=!draft.environmentMotion};
 $('#wind-strength').onchange=e=>{draft.windStrength=Number(e.target.value)};
 $('#interaction').onchange=e=>{draft.interaction=e.target.checked;preview()};
 $('#follow-pointer').onchange=e=>{draft.followPointer=e.target.checked};
 $('#mini-dragon').onchange=e=>{draft.miniDragon=e.target.checked};
 $('#character-motion').onchange=e=>{draft.characterMotion=e.target.checked};
 $('#input-feedback').onchange=e=>{draft.inputFeedback=e.target.checked};
 $('#reset-room').onclick=()=>{
  draft.scene=defaults.scene;draft.scenePalette=defaults.scenePalette;showScene();
  draft.backgroundLevel=defaults.backgroundLevel;draft.inputFeedback=defaults.inputFeedback;draft.characterMotion=defaults.characterMotion;draft.miniDragon=defaults.miniDragon;
  draft.interaction=defaults.interaction;draft.followPointer=defaults.followPointer;
  draft.environmentMotion=defaults.environmentMotion;draft.windStrength=defaults.windStrength;preview();
 };
 function preview(){
  const missing=[];
  for(const k of keys){
   const row=family(draft[k]), label=$('[data-key='+k+'] span');
   if(draft[k]&&!row)missing.push(draft[k]);
   label.textContent=display(row);label.title=row?.join(' · ')||follow;
   $('[data-key='+k+']').setAttribute('aria-pressed',k===key);
   if(k!=='code')ensure(panel.ownerDocument,draft[k]);
   $('#'+k).style.fontFamily=stack(k,draft[k]);
  }
  const trial=Object.hasOwn(originals,draft.body);
  const example=draft.body==='SunroomCloudRound'&&originals[draft.body]?.[3]?'今天窗外有朵云，悄悄藏起了半个月亮。':trial?'今天风有点大，快把我的刘海吹成代码了！':'窗外起风了，铃兰轻轻晃了两下。';
  if($('#body').firstChild.data!==example)$('#body').firstChild.data=example;
  $('#ui').lastChild.data=Object.hasOwn(originals,draft.ui)?'新建聊天　搜索　设置':'窗边的微风';
  $('#body').style.fontSize=draft.size?draft.size+'px':'';
  $('#body').style.lineHeight=draft.leading||'';
  for(const k of ['size','leading'])$('#'+k).value=draft[k]??'';
  whisperControls();
  $('#icon-style').value=draft.iconStyle;
  $('#scene').value=draft.scene;$('#scene-palette').checked=draft.scenePalette;
  $('#background-level').value=draft.backgroundLevel;
  $('#environment-motion').checked=draft.environmentMotion;
  $('#wind-strength').value=String(draft.windStrength);$('#wind-strength').disabled=!draft.environmentMotion;
  $('#interaction').checked=draft.interaction;
  $('#follow-pointer').checked=draft.followPointer;
  $('#mini-dragon').checked=draft.miniDragon!==false;
  $('#follow-pointer').disabled=!draft.interaction;
  $('#character-motion').checked=draft.characterMotion;
  $('#input-feedback').checked=draft.inputFeedback;
  $('#status').textContent=error||(pending?'正在保存…':warning?'无法读取外观偏好，已使用默认设置。':'');
  let fontStatus='';
  if(missing.length)fontStatus='未找到 '+missing.join('、')+'，已跟随 Codex。';
  else if(!families.length)fontStatus='本机字体列表不可用，仍可跟随 Codex。';
  else if([draft.ui,draft.body].some(id=>originals[id]?.[4]))fontStatus='云朵圆体含资源圆体补字，覆盖 GB 2312 全部 6763 个汉字。字库外使用本机字体。';
  else if(trial||Object.hasOwn(originals,draft.ui))fontStatus='晴空原创仍在扩字，缺字会用本机字体补齐。';
  $('#font-status').textContent=fontStatus;
  $('.scroll').inert=!!pending;
  for(const id of ['save','reset'])$('#'+id).disabled=!!pending;
 }
 function highlight(scroll){
  const old=list.querySelector('.current'), el=list.querySelector('[data-index="'+cursor+'"]');
  old?.classList.remove('current');
  if(!el){list.removeAttribute('aria-activedescendant');return}
  el.classList.add('current');list.setAttribute('aria-activedescendant',el.id);
  if(scroll)el.scrollIntoView({block:'nearest'});
 }
 function refresh(){
  if(stopped)return;
  preview();
  const term=search.value.trim().toLowerCase();
  const top=key==='code'?mono:preferred;
  const rank=row=>{const i=top.indexOf(row[0]);return i<0?999:i};
  const rows=families.filter(row=>row.some(n=>n.toLowerCase().includes(term))).sort((a,b)=>rank(a)-rank(b)||display(a).localeCompare(display(b),'zh-CN'));
  const trials=key==='code'?[]:originalRows.filter(row=>row.some(n=>n.toLowerCase().includes(term))||'晴空原创'.includes(term));
  matches=term?[...trials,...rows]:[null,...trials,...rows];
  const fragment=document.createDocumentFragment();
  let heading='';
  matches.forEach((row,i)=>{
   const original=trials.includes(row);
   const title=original?'晴空原创 · 云朵含开放字形':term?'搜索结果':!row?'':rank(row)<999?(key==='code'?'常用等宽':'常用'):'全部字体';
   if(title!==heading){
    const h=document.createElement('div');h.className='label';h.textContent=heading=title;fragment.append(h);
   }
   const el=document.createElement('div');
   el.role='option';el.id='sun-option-'+i;el.dataset.index=i;
   el.setAttribute('aria-selected',row?row.includes(draft[key]):!draft[key]);
   el.textContent=display(row);el.title=row?.join(' · ')||follow;
   if(original){
    const id=row[0];ensure(panel.ownerDocument,id,true);
    el.dataset.face=id;el.style.fontFamily=stack(key,id);
    const info=document.createElement('small');
    info.textContent=originals[id][4]?originals[id][4]+' 汉字 · 资源圆体补字':originals[id][1]+' 字符 · '+({SunroomCloudRound:'菜单与正文',SunroomLilyNote:'短句',SunroomHornPudding:'标题'})[id];
    el.title=display(row)+' · '+info.textContent+'，缺字由本机字体补上';el.append(info);
   }else if(row&&display(row)!==row[0]){
    const alias=document.createElement('small');alias.textContent=row[0];el.append(alias);
   }
   fragment.append(el);
  });
  if(!matches.length)fragment.append('未找到匹配的字体');
  list.replaceChildren(fragment);
  cursor=Math.max(0,matches.findIndex(row=>row?.includes(draft[key])));
  list.scrollTop=0;highlight(false);
 }
 function choose(i){
  if(i<0||i>=matches.length)return;
  cursor=i;draft[key]=matches[i]?.[0]||'';
  for(const n of list.querySelectorAll('[role=option]'))n.setAttribute('aria-selected',+n.dataset.index===i);
  preview();highlight(true);
 }
 list.onclick=e=>{const n=e.target.closest('[role=option]');if(n){list.focus({preventScroll:true});choose(+n.dataset.index)}};
 search.oninput=refresh;
 for(const el of [search,list])el.onkeydown=e=>{
  if(e.isComposing||e.keyCode===229)return;
  if(e.key==='Enter'||(el===list&&e.key===' ')){e.preventDefault();choose(cursor)}
  else if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){
   if(el===search&&['Home','End'].includes(e.key))return;
   e.preventDefault();
   if(el===search)list.focus();
   else cursor=Math.max(0,Math.min(matches.length-1,e.key==='Home'?0:e.key==='End'?matches.length-1:cursor+(e.key==='ArrowDown'?1:-1)));
   highlight(true);
  }
 };
 for(const btn of shadow.querySelectorAll('[data-key]'))btn.onclick=()=>{key=btn.dataset.key;search.value='';refresh();search.focus()};
 let frame=null;
 function mountPanel(){
  frame=document.createElement('iframe');
  frame.title='云窗外观设置';
  dlg.append(frame);
  const doc=frame.contentDocument;
  if(!doc?.body){frame.remove();frame=null;return}
  doc.body.style.margin='0';
  const wrapper=doc.createElement('div');
  wrapper.toggleAttribute('dark',host.hasAttribute('dark'));
  doc.body.append(wrapper);
  const local=wrapper.attachShadow({mode:'open'}),style=doc.createElement('style');
  style.textContent=css;
  local.append(style,panel);
 }
 function close(){
  expandPreview(false);
  $('#scene-preview').width=$('#scene-preview').height=0;
  if(frame){dlg.append(panel);frame.remove();frame=null}
  if(dlg.open){dlg.close();notifyHost()}
  if(host.isConnected)entry.focus({preventScroll:true});
 }
 entry.onclick=()=>{
  if(dlg.open)return;
  if(!pending){
   whisperBaseRevision=revision;
   editChat=chatId;editRevision=chatRevision;muteRequest=null;muteDirty=false;
   muteDraft=muted;baseline={...saved};draft={...saved};error='';
  }
  key='body';search.value='';
  dlg.showModal();mountPanel();refresh();selectTab(tabs[0]);tabs[0].focus({preventScroll:true});
  notifyHost();
 };
 $('#close').onclick=$('#cancel').onclick=close;
 dlg.oncancel=e=>{e.preventDefault();close()};
 // Handle panel shortcuts exclusively inside the settings shadow root.
 function shortcut(e){
  if(!dlg.open||e.isComposing||e.keyCode===229)return;
  const target=e.target;
  if(e.key==='Escape'&&target?.tagName!=='SELECT'){
   e.preventDefault();e.stopPropagation();close();
  }else if(e.key==='Enter'&&(target===search||target===list)){
   e.preventDefault();e.stopPropagation();choose(cursor);
  }
 }
 panel.addEventListener('keydown',shortcut,true);
 for(const event of ['keydown','keypress','keyup'])panel.addEventListener(event,e=>{
  e.stopPropagation();
  if(event==='keydown'&&e.key==='Escape'&&!e.isComposing&&e.keyCode!==229&&dlg.open){e.preventDefault();close()}
 });
 $('#reset').onclick=()=>{
  for(const k of [...keys,'size','leading'])draft[k]=defaults[k];
  search.value='';error='';refresh();
 };
 $('#save').onclick=()=>{
  if(pending)return;
  // Only submit changes. Another renderer can save different settings while this dialog is open.
  pending=Object.fromEntries(Object.keys(defaults).filter(k=>draft[k]!==baseline[k]).map(k=>[k,draft[k]]));
  pendingId=++serial;error='';preview();
  if(!sample&&connected&&muteDirty&&editChat===chatId)
   muteRequest={chat:editChat,revision:editRevision,muted:muteDraft};
  if(sample){
   const values={...saved,...pending};
   try{
    if(!study)localStorage.setItem('sunroom.demo.v1',JSON.stringify(values));
    muted=muteDraft;receive(values,false,revision+1,{id:pendingId,result:true});
    if(study)window.dispatchEvent(new CustomEvent('sunroom-demo-mode',{detail:{...values,muted}}));
   }
   catch{receive(saved,warning,revision,{id:pendingId,result:'write-error'})}
  }else{
   const id=pendingId;
   function retry(){
    if(pendingId!==id||stopped)return;
    error='正在等待桌面主题回应。关闭面板不会取消已提交的保存。';preview();
    notifyHost();timeout=setTimeout(retry,3000);
   }
   timeout=setTimeout(retry,3000);notifyHost();
  }
 };
 function receive(values,bad,rev,reply){
  if(rev<revision)return;
  revision=rev;saved={...defaults,...values};warning=bad;
  const acknowledged=!!reply&&pendingId!==null&&reply.id===pendingId;
  if(dlg.open&&!acknowledged){
   if(!whisperFields.some(k=>draft[k]!==baseline[k]))whisperBaseRevision=rev;
   for(const k of Object.keys(defaults))if(draft[k]===baseline[k])draft[k]=baseline[k]=saved[k];
  }
  if(acknowledged){
   clearTimeout(timeout);pending=null;pendingId=null;muteRequest=null;
   const outcome=reply.result;
   if(outcome==='conflict'){
    for(const k of whisperFields)draft[k]=baseline[k]=saved[k];
    whisperBaseRevision=rev;
    error='另一窗口已更改悄悄话设置。请核对最新选择，再保存。';
   }else if(outcome==='mute-conflict'){
    draft={...saved};baseline={...saved};whisperBaseRevision=rev;
    muteDraft=muted;muteDirty=false;editRevision=chatRevision;
    error='通用设置已保存，但当前聊天的静音未更新，请核对后重试。';
   }else{
    error=outcome===true?'':outcome==='invalid'?'设置值无效，请核对后重试。':'无法写入本机设置，已保留上次设置。';
    if(outcome===true)close();
   }
  }
  apply();
  onWhisper((sample||study||privateOutput)&&!muted?saved.whisperMode:'off',saved.whisperWorking,saved.whisperClosing);
  onIconStyle(saved.iconStyle);
  onRoomStyle(saved.backgroundLevel,saved.inputFeedback,saved.characterMotion,saved.environmentMotion,saved.windStrength,saved.interaction,saved.followPointer,saved.scene,saved.scenePalette,saved.miniDragon!==false);
  if(dlg.open)preview();
 }
 if(sample&&!study){
  try{
   const data=JSON.parse(localStorage.getItem('sunroom.demo.v1'));
   if(data?.version===1&&keys.every(k=>typeof data[k]==='string')&&
    (data.size===null||Number.isInteger(data.size)&&data.size>=12&&data.size<=24)&&
    (data.leading===null||typeof data.leading==='number'&&data.leading>=1.2&&data.leading<=2.4)&&
    (data.iconStyle===undefined||['sunroom','native'].includes(data.iconStyle))&&
    (data.backgroundLevel===undefined||['off','soft','standard','strong'].includes(data.backgroundLevel))&&
    (data.whisperClosing===undefined||typeof data.whisperClosing==='boolean')&&
    (data.whisperActivity===undefined||['sometimes','natural','often'].includes(data.whisperActivity))&&
    (data.whisperWorking===undefined||typeof data.whisperWorking==='boolean')&&
    (data.whisperMode===undefined||['off','sometimes','natural','often'].includes(data.whisperMode))&&
    (data.scene===undefined||['auto','dawn','day','sunset','night'].includes(data.scene))&&
    (data.scenePalette===undefined||typeof data.scenePalette==='boolean')&&
    (data.interaction===undefined||typeof data.interaction==='boolean')&&
    (data.followPointer===undefined||typeof data.followPointer==='boolean')&&
    (data.environmentMotion===undefined||typeof data.environmentMotion==='boolean')&&
    (data.windStrength===undefined||[0,45,75,100].includes(data.windStrength))&&
    (data.characterMotion===undefined||typeof data.characterMotion==='boolean')&&
    (data.miniDragon===undefined||typeof data.miniDragon==='boolean')&&
    (data.inputFeedback===undefined||typeof data.inputFeedback==='boolean'))receive(data,false,1,null);
  }catch{warning=true}
 }
 const ids=['code-font-size','ui-font-size','code-font','font-family','content-font','mode','reduced-motion','theme'];
 function visibleSlot(node){
  if(node.closest('[hidden],[inert],[aria-hidden=true],[data-app-shell-active-page=false]'))return false;
  const rect=node.getBoundingClientRect();
  return rect.width>0&&rect.height>0&&rect.right>0&&rect.left<innerWidth&&node.checkVisibility({visibilityProperty:true});
 }
 function sync(){
  const root=document.documentElement;
  host.toggleAttribute('dark',root.matches('[data-theme=dark],.dark,[data-color-mode=dark]')||getComputedStyle(root).colorScheme==='dark');
  frame?.contentDocument?.body.firstElementChild?.toggleAttribute('dark',host.hasAttribute('dark'));
  const appearance=ids.flatMap(id=>[...document.querySelectorAll('#appearance-'+id+',[data-settings-search-entry="appearance-'+id+'"]')]).find(visibleSlot);
  const chat=document.querySelector('[data-sun-room]');
  let target=appearance,place='appearance';
  if(!target&&chat&&visibleSlot(chat)){
   // Reserve a row in the navigation column so the control never covers messages.
   for(const selector of ['[data-sidebar-navigation-root]','aside.app-shell-left-panel','aside[data-app-shell-left-panel-appearance]']){
    target=[...document.querySelectorAll(selector)].find(node=>visibleSlot(node)&&node.clientWidth>=145&&node.clientHeight>200);
    if(target)break;
   }
   place='sidebar';
   if(!target){
    target=[...chat.querySelectorAll('[data-sun-composer] [data-composer-leading-controls]')].find(visibleSlot);
    place='compact';
   }
  }
  if(dlg.open&&host.isConnected&&chat&&!appearance&&anchor?.isConnected&&host.dataset.place!=='appearance')return;
  if(target!==anchor||!host.isConnected&&target){
   if(anchor)close();
   host.remove();anchor=target;
   if(!target)return;
   host.dataset.place=place;
   entry.id=appearance?'entry':'sun-quick';
   entry.title='打开晴空之室设置';
   entry.setAttribute('aria-label','打开晴空之室设置');
   if(appearance)target.after(host);
   else target.append(host);
  }
 }
 function whisperAnchor(){return entry.isConnected&&entry.getClientRects().length?entry:null}
 function whisperEntry(){
  if(!whisperAnchor()||placeHidden())return null;
  const b=document.createElement('button');b.id='whisper-note';b.type='button';b.textContent='有一句悄悄话';
  b.setAttribute('aria-label','查看本轮悄悄话');entry.before(b);return b;
 }
 function placeHidden(){return dlg.open||host.dataset.place==='appearance'}
 return {anchor:whisperAnchor,whisperEntry,chatPolicy,disconnectChat(){chatPolicy('',false,0);connected=false},lily:()=>{ensure(document,'SunroomLilyNote');ensure(document,'SunroomCloudRound')},sync,receive,state:()=>({revision,editing:dlg.open,saveId:pendingId,saveFonts:pending,whisperBaseRevision,muteRequest,
  settingsSlot:host.isConnected&&entry.getClientRects().length?host.dataset.place:'none'}),
  stop(){stopped=true;for(const face of loaded.get(document)?.values()||[])if(face)document.fonts.delete(face);clearTimeout(timeout);panel.removeEventListener('keydown',shortcut,true);close();host.remove();sheet.remove()}};
})

