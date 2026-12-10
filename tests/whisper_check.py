"""Exercise the real stdio catalog, skip gates and shutdown using a temporary relay."""
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from uuid import uuid4

SOURCE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(SOURCE))
from chatrelay import ChatRelay, endpoint, mute_for
import fontprefs


def main():
    with tempfile.TemporaryDirectory(prefix='sunroom-whisper-') as temp:
        path = Path(temp)
        for name in ('whisper.py','chatrelay.py','chatmute.py','fontprefs.py','guide.txt'):
            shutil.copyfile(SOURCE / name, path / name)
        prefs = path / 'fonts.v1.json'
        assert fontprefs.save({**fontprefs.DEFAULT,'whisperMode':'natural'},prefs)
        thread,turn,call=map(str,(uuid4(),uuid4(),uuid4()))
        inbox = ChatRelay(path,path)
        process = subprocess.Popen([sys.executable,'-I','-B',str(path/'whisper.py'),'--daily'],
                                   stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                                   encoding='utf8')
        message_id = 0
        def request(method, params):
            nonlocal message_id
            message_id += 1
            process.stdin.write(json.dumps(dict(jsonrpc='2.0', id=message_id, method=method, params=params))+'\n')
            process.stdin.flush()
            return json.loads(process.stdout.readline())['result']
        def submit(params):
            return request('tools/call',params)['content'][0]['text']
        line = dict(name='whisper', arguments=dict(text='云沿着合成坐标走了一圈。',phase='closing'))
        valid = dict(**line,_meta={'threadId':thread,'callId':call,
                                   'x-codex-turn-metadata':dict(thread_id=thread,turn_id=turn)})
        try:
            inbox.update({},('natural',False,True,1))
            tool, = request('tools/list', {})['tools']
            assert tool['inputSchema']['properties']['phase']['enum']==['closing']
            assert submit(line)=='skipped', 'missing host metadata should be skipped'
            slot = mute_for(path,thread)
            slot.save(True,0)
            assert submit(valid)=='skipped', 'muted channel should be skipped'
            assert not inbox.drain()
            slot.save(False,slot.read()[1])
            assert submit(valid)=='received'
            event, = inbox.drain()
            assert event[0]==(thread,turn) and event[-1]['phase']=='closing'
            assert submit(valid)=='skipped', 'accepted call cannot be replayed'
            stop = dict(hook_event_name='Stop',session_id=thread,turn_id=turn,last_assistant_message='合成最终答复')
            subprocess.run([sys.executable, '-I', '-B', str(path/'whisper.py'), '--finished'],
                           input=json.dumps(stop),capture_output=True,check=True,text=True,timeout=6)
            end, = inbox.drain()
            assert end[0]==(thread,turn) and end[-1]=='finished'
            assert fontprefs.save(fontprefs.DEFAULT,prefs)
            assert request('tools/list',{})['tools']==[]
        finally:
            inbox.close()
            process.stdin.close()
            try:
                assert process.wait(6)==0
            except subprocess.TimeoutExpired:
                process.terminate()
                process.wait(4)
                raise
        assert not (path/'whisper-session.bin').exists()
        crash = ('import os;from pathlib import Path;from chatrelay import ChatRelay;'
                 'root=Path.cwd();ChatRelay(root,root);os._exit(19)')
        failed = subprocess.run([sys.executable,'-B','-c',crash],cwd=path,capture_output=True,timeout=8)
        assert failed.returncode==19 and (path/'whisper-session.bin').exists()
        assert not endpoint(path), 'dead launcher still advertised an endpoint'
        restarted = ChatRelay(path,path)
        try:
            assert endpoint(path)
        finally:
            restarted.close()
        assert not (path/'whisper-session.bin').exists()
    print('PASS closing catalog, expected skips, eligible receipt, replay veto, Stop, stdio exit and stale endpoint after crash')


if __name__ == '__main__':
    main()
