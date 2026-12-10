import os,sys,time,tempfile,subprocess,threading,queue,json
from pathlib import Path

BINDING = 'sunroomNotifyHost'


class Pipes:
 def __init__(self,exe,isolated=True,*,packaged=False):
  self.exe=exe
  self.packaged=packaged or not isolated
  self.q=queue.Queue()
  self.wake=threading.Event()
  self.closed=threading.Event()
  self.n=0
  self.profile=None
  self.temp=None
  self.thread=None
  fds=[]
  try:
   r,self.w=os.pipe();fds.extend((r,self.w))
   self.r,w=os.pipe();fds.extend((self.r,w))
   os.set_inheritable(r,True);os.set_inheritable(w,True)
   import msvcrt
   handles=[msvcrt.get_osfhandle(x) for x in (r,w)]
   args=[exe,'--remote-debugging-pipe','--remote-debugging-io-pipes='+','.join(map(str,handles))]
   si=subprocess.STARTUPINFO()
   if isolated:
    self.temp=tempfile.TemporaryDirectory(prefix='SunroomProbe-',ignore_cleanup_errors=True)
    root=Path(self.temp.name)
    self.profile=root/'profile';self.profile.mkdir();(root/'home').mkdir()
   if self.packaged:
    from package_launch import activate
    self.proc=activate(handles,self.profile)
   else:
    env={k:v for k,v in os.environ.items() if not k.upper().startswith(('CODEX_','OPENAI_','ELECTRON_'))}
    env.update(CODEX_ELECTRON_USER_DATA_PATH=str(self.profile),CODEX_HOME=str(root/'home'))
    args.append('--user-data-dir='+str(self.profile))
    si.dwFlags|=subprocess.STARTF_USESHOWWINDOW;si.wShowWindow=subprocess.SW_HIDE
    si.lpAttributeList={'handle_list':handles}
    self.proc=subprocess.Popen(args,env=env,cwd=str(Path(exe).parent),startupinfo=si,stdin=subprocess.DEVNULL,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
  except BaseException:
   for fd in fds:os.close(fd)
   if self.temp:self.temp.cleanup()
   raise
  os.close(r);os.close(w)
  self.thread=threading.Thread(target=self.reader,daemon=True)
  self.thread.start()
 def close(self):
  if self.w is not None:
   os.close(self.w);self.w=None
  if self.thread:self.thread.join(timeout=1)
  if self.packaged:self.proc.close()
  if self.temp:self.temp.cleanup()
 def reader(self):
  buf=b''
  try:
   while True:
    data=os.read(self.r,65536)
    if not data:break
    parts=(buf+data).split(b'\0')
    buf=parts.pop()
    for part in parts:
     msg=json.loads(part)
     if 'id' in msg:
      if msg['id']==self.n:self.q.put(msg)
     elif self.relevant(msg):self.wake.set()
  except (OSError,ValueError):pass
  finally:
   os.close(self.r);self.r=None
   self.closed.set()
   self.wake.set()
   self.q.put(None)
 @staticmethod
 def relevant(msg):
  method=msg.get('method')
  if method in {'Target.targetCreated','Target.targetDestroyed','Target.targetInfoChanged',
                'Target.detachedFromTarget','Page.domContentEventFired'}:return True
  params=msg.get('params',{})
  if method=='Page.frameNavigated':return 'parentId' not in params.get('frame',{})
  return method=='Runtime.bindingCalled' and params.get('name')==BINDING
 def call(self,method,params=None,session=None,timeout=10):
  if self.closed.is_set():raise EOFError('pipe ended')
  self.n+=1
  msg=dict(id=self.n,method=method,params=params or {})
  if session:msg['sessionId']=session
  raw=memoryview(json.dumps(msg).encode()+b'\0')
  while raw:raw=raw[os.write(self.w,raw):]
  until=time.monotonic()+timeout
  while True:
   result=self.q.get(timeout=max(0,until-time.monotonic()))
   if result is None:raise EOFError('pipe ended')
   if result['id']==self.n:
    if 'error' in result:raise ValueError(result['error'].get('message','protocol error'))
    return result['result']
 def endtest(self):
  if self.profile and self.proc.poll() is None:
   self.proc.terminate(); self.proc.wait(timeout=8)
if __name__=='__main__':
 p=Pipes(sys.argv[1])
 try:
  print('CDP via inherited handles',p.call('Browser.getVersion')['protocolVersion'])
  print('listener-file',(p.profile/'DevToolsActivePort').exists())
  time.sleep(2)
  print('targets',[(t['type'],t['url'].split(':')[0]) for t in p.call('Target.getTargets')['targetInfos']][:10])
 finally:
  try:p.endtest()
  finally:p.close()
