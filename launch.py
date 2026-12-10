"""User-launched, per-process theme. No TCP listener, persistent debugger or copy of Codex."""
import queue,ctypes,os,sys,subprocess,time,json,winreg,datetime
from pathlib import Path
from engine import Rooms, Pipes, here
from package_launch import OFFICIAL_ENTRY, PackageLaunchError
K=ctypes.WinDLL('kernel32',use_last_error=True)
K.CreateMutexW.restype=K.OpenEventW.restype=ctypes.c_void_p
K.CloseHandle.argtypes=K.SetEvent.argtypes=[ctypes.c_void_p]
def notice(msg,mode=64):
 return ctypes.windll.user32.MessageBoxW(None,msg,'晴空之室 · Codex',mode|0x10000)
def log(text):
 try:(here/'state.txt').write_text(datetime.datetime.now().isoformat(timespec='seconds')+' '+text,encoding='utf8')
 except OSError:pass
def client():
 script=r"""
$ErrorActionPreference='Stop'
$env:PSModulePath="$PSHOME\Modules;"+$env:PSModulePath
$p=Get-AppxPackage -Name OpenAI.Codex
if($p.SignatureKind -ne 'Store' -or $p.PackageFamilyName -ne 'OpenAI.Codex_2p2nqsd0c76g0'){throw 'package'}
$x=Join-Path $p.InstallLocation 'app\ChatGPT.exe'
if(!(Test-Path -LiteralPath $x)){throw 'executable'}
$running=@(Get-Process -Name ChatGPT -ErrorAction SilentlyContinue | Where-Object {$_.Path -like '*\WindowsApps\OpenAI.Codex_*__2p2nqsd0c76g0\app\ChatGPT.exe'}).Count
[Console]::OutputEncoding=New-Object System.Text.UTF8Encoding($false)
[pscustomobject]@{exe=$x;running=$running}|ConvertTo-Json -Compress
"""
 shell=Path(os.environ['SystemRoot'])/'System32/WindowsPowerShell/v1.0/powershell.exe'
 return json.loads(subprocess.check_output([str(shell),'-NonInteractive','-NoProfile','-Command',script],creationflags=subprocess.CREATE_NO_WINDOW,timeout=18).decode('utf-8-sig'))
def legacy():
 return Path(os.environ['LOCALAPPDATA'])/'CloudWindowCodex'/'Cloud.exe'
def auto():
 try:
  with winreg.OpenKey(winreg.HKEY_CURRENT_USER,r'Software\Microsoft\Windows\CurrentVersion\Run') as key:
   return winreg.QueryValueEx(key,'CloudWindowCodex')[0]=='"'+str(legacy())+'"'
 except OSError:return False
def suspend():
 h=K.OpenEventW(2,False,r'Local\CloudWindowCodexV1')
 if not h:return False
 try:return bool(K.SetEvent(h))
 finally:K.CloseHandle(h)
def theme(exe,probe=False):
 p=Pipes(exe,isolated=probe,packaged=True)
 stopped=False
 renderer=None
 try:
  start=time.monotonic();last='';loaded=False;reason='closed';results=[]
  renderer=Rooms(p)
  renderer.listen()
  while p.proc.poll() is None:
   p.wake.clear()
   try:
    results=renderer.tick(chats=not probe)
    active=any(isinstance(r,dict) and r.get('active') and r.get('painted') for r in results)
    ready=any(isinstance(r,dict) and r.get('css') for r in results)
    loaded |= ready or active
    if ready and not probe and not stopped:stopped=suspend()
    state='active' if active else 'theme-ready' if ready else 'away' if loaded else 'waiting'
    if active:
     page=next(r for r in results if isinstance(r,dict) and r.get('active') and r.get('painted'))
     slot=page.get('settingsSlot')
     if slot not in ('sidebar','compact','appearance'):slot='none'
     known={'attach','copy','new-chat','search','send','settings','sidebar','stop','home','library','scheduled','filter','folder','folder-open','more','share','panel','like','listen','mic','voice','select','permissions','reasoning','dislike','space','plugins','branches','orbit','outline','back','forward','activity'}
     kinds=sorted(known.intersection(page.get('iconKinds',[])))
     state+=f" settings={slot} composer={int(bool(page.get('composerStyled')))} editor={int(bool(page.get('editorReady')))} icons={','.join(kinds) or 'none'}"
    if state!=last:log(('test store ' if probe else 'store ')+state);last=state
    if ready and probe:
     print('blank profile theme ready',results,'port file:',(p.profile/'DevToolsActivePort').exists(),flush=True);return
   except (ValueError,RuntimeError,KeyError):
    results=[];ready=False
   except (BrokenPipeError,EOFError,OSError,queue.Empty) as err:
    if probe:raise
    reason='closed pipe' if loaded else 'closed before ready'
    if isinstance(err,queue.Empty) and p.proc.poll() is None:
     p.wake.wait(.7)
     continue
    break
   if time.monotonic()-start>24 and probe:raise TimeoutError()
   stable=ready and all(isinstance(result,dict) for result in results)
   p.wake.wait(renderer.delay(stable))
  if probe:raise RuntimeError('Unexpected exit')
  if not loaded:reason='closed before ready'
 finally:
  if renderer:renderer.close_chats()
  try:
   if probe:p.endtest()
  finally:p.close()
  if not probe:
   if stopped and auto() and legacy().is_file():
    try:subprocess.Popen([str(legacy())],cwd=legacy().parent,creationflags=subprocess.CREATE_NO_WINDOW)
    except OSError:reason='closed legacy unavailable'
   log(reason)
def main():
 if '--check' in sys.argv:
  spec=client();print('verified package',spec['exe'],'existing processes',spec['running'],flush=True)
  theme(spec['exe'],True);return
 lock=K.CreateMutexW(None,False,r'Local\SunroomEmbeddedV2')
 if not lock:raise OSError()
 try:
  if ctypes.get_last_error()==183:
   os.startfile(OFFICIAL_ENTRY);return
  spec=client()
  while spec['running']:
   if notice('当前 Codex 仍在运行。请先保存工作并从系统托盘完全退出 Codex，然后点“重试”。\n\n取消会保留当前窗口，不会强制结束任何任务。',0x35)!=4:return
   spec=client()
  try:theme(spec['exe'])
  except PackageLaunchError as error:
   log('store activation fallback: '+str(error))
   os.startfile(OFFICIAL_ENTRY)
   notice('Windows 未能为主题创建带商店身份的进程。已通过官方入口打开 Codex，本次使用原生外观。',48)
 finally:K.CloseHandle(lock)
def run():
 try:main()
 except Exception as e:
  log('error '+type(e).__name__)
  if '--check' in sys.argv:raise
  notice('主题未能启动。请用原图标打开 Codex。\n错误类型：'+type(e).__name__,48)


if __name__=='__main__':run()
