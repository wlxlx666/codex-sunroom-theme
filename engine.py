from transport import BINDING, Pipes
import fontprefs
import base64,sys,time,json,os
from pathlib import Path
from queue import Empty
from uuid import UUID
from urllib.parse import urlsplit
here=Path(__file__).resolve().parent
WORLD = 'Sunroom.Appearance.v2'
IDLE_RECHECK = 150
def local_faces():
 import hashlib
 folder=here/'TASK-09' if (here/'TASK-09').is_dir() else here
 pack_path=folder/'fontpack.json'
 filenames={'CloudRound':'CloudRound.ttf','LilyNote':'LilyNote.ttf','HornPudding':'HornPudding.ttf','CloudSupplement':'CloudSupplement.woff2'}
 if not pack_path.is_file():
  folder=here
  pack_path=here/'sunroom-fontpack.json'
  filenames={'CloudRound':'sunroom-cloud-round.ttf','LilyNote':'sunroom-lily-note.ttf','HornPudding':'sunroom-horn-pudding.ttf','CloudSupplement':'sunroom-cloud-supplement.woff2'}
 try:pack=json.loads(pack_path.read_text('utf8'))
 except (OSError,ValueError):return {}
 faces={}
 for name in ('CloudRound','LilyNote','HornPudding'):
  try:
   item=pack[name]
   raw=(folder/filenames[name]).read_bytes()
   if hashlib.sha256(raw).hexdigest()!=item['sha256']:continue
   faces['Sunroom'+name]=[item['title'],item['count'],base64.b64encode(raw).decode('ascii')]
  except (KeyError,OSError,TypeError):continue
 if 'SunroomCloudRound' in faces:
  try:
   extra=pack['CloudSupplement']
   raw=(folder/filenames['CloudSupplement']).read_bytes()
   if hashlib.sha256(raw).hexdigest()==extra['sha256']:
    faces['SunroomCloudRound'].extend([base64.b64encode(raw).decode('ascii'),extra['han']])
  except (KeyError,OSError,TypeError):pass
 return faces

def art_payload():
 for name in ('local-art.png','window.png','placeholder.png'):
  try:
   with (here/name).open('rb') as handle:raw=handle.read(10*1024*1024+1)
   if raw[:16]!=b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR' or len(raw)>10*1024*1024:continue
   width,height=int.from_bytes(raw[16:20],'big'),int.from_bytes(raw[20:24],'big')
   if 1<=width<=4096 and 1<=height<=4096:return base64.b64encode(raw).decode('ascii'),name=='window.png'
  except OSError:continue
 return '',False

def payload(sample=False,*,study=False,private_output=False):
 css=(here/'room.css').read_text('utf-8-sig')
 js=(here/'room.js').read_text('utf-8-sig').strip()
 img,anchored=art_payload()
 try:scenes=(here/'scenes.js').read_text('utf-8-sig').strip() or 'null'
 except (OSError,UnicodeError):scenes='null'
 try:character=(here/'character.js').read_text('utf-8-sig').strip() or 'null'
 except (OSError,UnicodeError):character='null'
 try:environment=(here/'environment.js').read_text('utf-8-sig').strip() or 'null'
 except (OSError,UnicodeError):environment='null'
 companion=(here/'companion.js').read_text('utf-8-sig').strip()
 panel=(here/'fonts.js').read_text('utf-8-sig').strip()
 icons=(here/'icons.js').read_text('utf-8-sig').strip()
 theme=(here/'fonts.css').read_text('utf-8-sig')
 wings=(here/'wings.js').read_text('utf-8-sig').strip()
 whisper=(here/'whisper.js').read_text('utf-8-sig').strip()
 try:mascot='data:image/webp;base64,'+base64.b64encode((here/'dragon-girl.webp').read_bytes()).decode('ascii')
 except FileNotFoundError:mascot='data:image/png;base64,'+base64.b64encode((here/'mascot.png').read_bytes()).decode('ascii')
 options=dict(mascot=mascot,anchoredArt=anchored,study=study,privateOutput=private_output,originals=local_faces(),families=fontprefs.inventory(),defaults=fontprefs.DEFAULT,sample=sample,css=theme,
              icons=(here/'icons.svg').read_text('utf-8-sig'))
 return js+'('+json.dumps(css)+',"'+img+'",'+panel+','+icons+','+json.dumps(options).replace('<',r'\u003c')+','+whisper+','+companion+','+character+','+environment+','+scenes+','+wings+')'
def accepted(url):
 u=urlsplit(url)
 return u.scheme=='app' and u.netloc=='-' and u.path not in ('/application-network','/browser')
class Rooms:
 def __init__(self,p):
  self.p=p;self.seen={};self.contexts={};self.outputs={}
  self.bridges={};self.receipts={};self.editing=False
  self.values,self.warning=fontprefs.read()
  self.revision=1
  self.whisper_revision=1
  self.greeted=False
  self.chat_relay=None
  self.chat_views={}
  self.closing={}
  self.latest={}
  self.events=False
  self.chat_retry_after=0
 def listen(self):
  try:
   self.p.call('Target.setDiscoverTargets',dict(discover=True,filter=[dict(type='page'),dict(exclude=True)]))
   self.events=True
  except ValueError:
   self.events=False
 def delay(self, ready):
  if not ready:return .7
  if self.chat_relay:return .25
  if not self.events or not all(self.bridges.values()) or self.editing:return 1.2
  return 30 if self.values['whisperMode']!='off' else IDLE_RECHECK
 def start_chats(self):
  from chatrelay import ChatRelay
  self.chat_relay=ChatRelay(here,here)
 def close_chats(self):
  relay=self.chat_relay
  if not relay:return
  self.chat_relay=None
  try:relay.close()
  except OSError:pass
  self.chat_views.clear();self.closing.clear();self.latest.clear()
  for port in self.outputs.values():
   self._output(port,'function(){this.disable()}',[])
 def update_chat_service(self):
  if self.values['whisperMode']=='off':self.close_chats()
  elif not self.chat_relay and time.monotonic()>=self.chat_retry_after:
   try:self.start_chats()
   except OSError:self.chat_retry_after=time.monotonic()+30
 def chat_mute(self,chat):
  from chatrelay import mute_for
  return mute_for(self.chat_relay.mute_folder,chat)
 def sync_chat(self,key,port,result):
  import sqlite3
  view=self._output(port,'function(){return this.read()}',[])
  if not isinstance(view,dict):return 'conflict' if result.pop('muteRequest',None) is not None else None
  try:
   UUID(view['chat'])
   muted,version=self.chat_mute(view['chat']).read()
  except (ValueError,KeyError,OSError,sqlite3.Error):
   view['chat']='';muted,version=True,0
  view.update(muted=bool(muted),version=version,port=port)
  dismissed=view.get('dismissed')
  if isinstance(dismissed,dict) and self.latest.get(dismissed.get('chat'),{}).get('id')==dismissed.get('id'):
   self.latest.pop(dismissed['chat'],None)
  previous=self.chat_views.get(key,{})
  same=all(previous.get(k)==view.get(k) for k in ('chat','turn','epoch','busy','visible'))
  view['since']=previous['since'] if same and 'since' in previous else time.monotonic()
  self.chat_views[key]=view
  self._output(port,'function(...args){return this.policy(...args)}',[view['chat'],bool(muted),version])
  request=result.pop('muteRequest',None)
  if request is None:return
  if (not isinstance(request,dict) or not view['chat'] or request.get('chat')!=view['chat']
      or type(request.get('muted')) is not bool or type(request.get('revision')) is not int):
   return 'conflict'
  try:self.chat_mute(view['chat']).save(request['muted'],request['revision'])
  except (ValueError,OSError,sqlite3.Error):return 'conflict'
  if request['muted']:
   self.closing.pop(view['chat'],None);self.latest.pop(view['chat'],None)
 def dispatch_chats(self):
  relay=self.chat_relay
  views={key:v for key,v in self.chat_views.items() if key in self.outputs and not v['muted']}
  policy=(self.values['whisperMode'],self.values['whisperWorking'],self.values['whisperClosing'],self.whisper_revision)
  if relay.policy!=policy and (policy[0]=='off' or relay.policy is None):
   self.closing.clear();self.latest.clear()
  if not policy[2]:self.closing.clear()
  relay.update(views,policy)
  for (chat,turn),call,version,born,line in relay.drain():
   if line=='finished':
    pending=self.closing.get(chat)
    if pending and pending['turn']==turn and pending['version']==version:pending['finished']=True
    continue
   record=dict(id=call,turn=turn,version=version,line=line)
   self.closing.pop(chat,None)
   if line['phase']=='closing':
    if len(self.closing)>=256:self.closing.pop(next(iter(self.closing)))
    self.closing[chat]={**record,'finished':False}
   else:self.remember(chat,record)
  for target,v in self.chat_views.items():
   chat=v['chat'];port=self.outputs.get(target)
   if not port or v['port']!=port or not v['visible']:continue
   pending=self.closing.get(chat)
   if pending and pending['finished'] and not v['muted'] and pending['version']==v['version']:
    if self._output(port,'function(c,t){return this.finalSeen(c,t)}',[chat,pending['turn']]):
     self.remember(chat,self.closing.pop(chat))
   record=self.latest.get(chat)
   if record and (v['muted'] or record['version']!=v['version'] or
       not policy[1 if record['line']['phase']=='working' else 2]):
    self.latest.pop(chat,None);record=None
   self._output(port,'function(...args){return this.retain(...args)}',
                [chat,v['epoch'],record['id'] if record else None,record['line'] if record else None])
 def remember(self,chat,record):
  self.latest.pop(chat,None)
  if len(self.latest)>=256:self.latest.pop(next(iter(self.latest)))
  self.latest[chat]=record
 def evaluate(self,session,context,expr):
  v=self.p.call('Runtime.evaluate',dict(expression=expr,contextId=context,awaitPromise=True,returnByValue=True),session)
  if 'exceptionDetails' in v:raise RuntimeError(v['exceptionDetails'].get('text','Renderer error'))
  return v['result'].get('value')
 def bind_working_output(self,target,thread,turn):
  """Called only by a host that has independently verified the submitter and turn."""
  from whisper import valid_id
  port=self.outputs.get(target)
  if not port or not valid_id(thread) or not valid_id(turn) or self.values['whisperMode']=='off' or not self.values['whisperWorking']:return None
  token=self._output(port,'function(t,u){return this.arm(t,u)}',[thread,turn])
  if token:return target,port,token,self.whisper_revision
 def show_bound_working(self,ticket,line):
  from whisper import clean
  line=clean(line)
  if not ticket or not line or line['phase']!='working':return False
  target,port,token,revision=ticket
  if self.outputs.get(target)!=port or revision!=self.whisper_revision or self.values['whisperMode']=='off' or not self.values['whisperWorking']:return False
  return self._output(port,'function(token,line){return this.show(token,line)}',[token,line]) is True
 def _output(self,port,action,args):
  session,_,handle=port
  try:
   r=self.p.call('Runtime.callFunctionOn',dict(objectId=handle,functionDeclaration=action,
     arguments=[dict(value=x) for x in args],returnByValue=True),session)
   return r.get('result',{}).get('value') if 'exceptionDetails' not in r else None
  except (ValueError,KeyError,OSError,EOFError,Empty):return None
 def arm_whisper(self,session,context):
  return self.evaluate(session,context,'globalThis.sunroom?.armWhisper?.() ?? null')
 def deliver_whisper(self,session,context,lease,line):
  # The study host checks active-call or final completion events before delivery.
  if not lease or not isinstance(line,dict):return False
  args=json.dumps([lease,line],ensure_ascii=True)
  return self.evaluate(session,context,'globalThis.sunroom?.showWhisper?.(...'+args+') === true')
 def save_preferences(self,request,base_revision):
  if type(request) is not dict:return False
  policy=any(key.startswith('whisper') for key in request)
  if policy and (type(base_revision) is not int or not 1<=base_revision<=self.revision):return 'conflict'
  if policy and base_revision<self.whisper_revision:
   if request.get('whisperMode')!='off':return 'conflict'
   # An explicit off wins. A stale panel cannot change the other policy fields.
   request={k:v for k,v in request.items() if not k.startswith('whisper') or k=='whisperMode'}
  candidate={**self.values,**request}
  try:candidate=fontprefs.validate(candidate)
  except ValueError:return 'invalid'
  if candidate==self.values and not self.warning:return True
  if not fontprefs.save(candidate):return 'write-error'
  if any(key.startswith('whisper') and value!=self.values.get(key) for key,value in request.items()):
   self.whisper_revision=self.revision+1
  self.values=candidate
  self.warning=False
  self.revision+=1
  return True
 def detach(self,key):
  for state in (self.contexts,self.outputs,self.chat_views,self.bridges,self.receipts):state.pop(key,None)
  session=self.seen.pop(key,None)
  if session:
   try:self.p.call('Target.detachFromTarget',dict(sessionId=session),timeout=1)
   except (ValueError,KeyError,OSError,EOFError,Empty):pass
 def inspect(self,key,live_chats):
  if key not in self.seen:
   session=self.p.call('Target.attachToTarget',dict(targetId=key,flatten=True))['sessionId']
   self.seen[key]=session
   if self.events:
    try:
     self.p.call('Page.enable',{},session)
    except ValueError:self.events=False
  session=self.seen[key]
  ctx=self.contexts.get(key)
  if ctx is None:
   frame=self.p.call('Page.getFrameTree',{},session)['frameTree']['frame']
   if not accepted(frame['url']):return 'pending'
   ctx=self.p.call('Page.createIsolatedWorld',dict(frameId=frame['id'],worldName=WORLD),session)['executionContextId']
   self.contexts[key]=ctx
   # V8 doesn't install a name-scoped binding in a future world unless Runtime is enabled.
   # Bind the existing isolated context only, then verify that the function actually exists.
   self.bridges[key]=False
   try:
    self.p.call('Runtime.addBinding',dict(name=BINDING,executionContextId=ctx),session)
    self.bridges[key]=self.evaluate(session,ctx,f'typeof globalThis.{BINDING} === "function"') is True
   except ValueError:pass
  result=self.evaluate(session,ctx,"location.protocol==='app:'&&location.host==='-'&&location.pathname!=='/application-network'&&location.pathname!=='/browser'&&document.head&&document.body ? globalThis.sunroom?.state()||'load' : 'pending'")
  if result=='load':
   loaded=self.p.call('Runtime.evaluate',dict(contextId=ctx,expression=payload(private_output=True),awaitPromise=True),session)
   if 'exceptionDetails' in loaded:raise RuntimeError('Room initialization failed')
   result=self.evaluate(session,ctx,'globalThis.sunroom?.state() ?? null')
  if not isinstance(result,dict):return result
  if live_chats and key not in self.outputs:
   port=self.p.call('Runtime.evaluate',dict(contextId=ctx,expression='globalThis.sunroom?.privatePort',objectGroup='Sunroom'),session)
   if handle:=port['result'].get('objectId'):self.outputs[key]=(session,ctx,handle)
  request=result.pop('saveFonts',None)
  request_id=result.get('saveId')
  mute=result.pop('muteRequest',None)
  reply=None
  if type(request_id) is int and request_id>0 and request is not None:
   previous=self.receipts.get(key)
   if previous and request_id==previous['id']:
    reply=previous
   elif not previous or request_id>previous['id']:
    outcome=self.save_preferences(request,result.get('whisperBaseRevision'))
    reply={'id':request_id,'result':outcome}
    if outcome is True and mute is not None:result['muteRequest']=mute
    self.receipts[key]=reply
  if live_chats and key in self.outputs:
   mute_reply=self.sync_chat(key,self.outputs[key],result)
  else:mute_reply='conflict' if 'muteRequest' in result else None
  if mute_reply and reply is not None:reply['result']='mute-conflict'
  if reply is not None or result.get('revision')!=self.revision:
   args=json.dumps([self.values,self.warning,self.revision,reply])
   result=self.evaluate(session,ctx,'globalThis.sunroom?.fonts(...'+args+')')
  # A single startup greeting across tabs and renderer replacements.
  if isinstance(result,dict) and not self.greeted and result.get('canGreet'):
   self.greeted=bool(self.evaluate(session,ctx,'globalThis.sunroom?.greet()'))
  return result
 def tick(self,*,chats=True):
  if chats:self.update_chat_service()
  targets={i['targetId'] for i in self.p.call('Target.getTargets')['targetInfos'] if i['type']=='page' and accepted(i['url'])}
  for key in self.seen.keys()-targets:self.detach(key)
  statuses=[]
  for key in sorted(targets):
   try:statuses.append(self.inspect(key,self.chat_relay is not None))
   except (ValueError,RuntimeError,KeyError):
    self.detach(key)
    statuses.append('pending')
  if chats:
   self.update_chat_service()
   if self.chat_relay:self.dispatch_chats()
  self.editing=any(isinstance(s,dict) and (s.get('editing') or s.get('saveId')) for s in statuses)
  return statuses
def probe():
 p=Pipes(sys.argv[1]);room=Rooms(p)
 try:
  print('pipe',p.call('Browser.getVersion')['protocolVersion'])
  for i in range(18):
   time.sleep(1)
   try:status=room.tick(chats=False)
   except (RuntimeError,ValueError) as e:print(type(e).__name__,str(e)[:70]);continue
   print(i,status,flush=True)
   if any(isinstance(x,dict) and x['css'] for x in status):break
  print('has devtools port file',(p.profile/'DevToolsActivePort').exists())
 finally:
  try:p.endtest()
  finally:p.close()
if __name__=='__main__':probe()
