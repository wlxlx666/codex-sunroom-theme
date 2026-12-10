"""Offline structural and renderer check from a new directory with only listed files."""
import argparse
import base64
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

SOURCE = Path(__file__).resolve().parents[1]


def rendering(root, edge):
    sys.path.insert(0, str(root))
    import engine
    import fontprefs
    assert engine.here == root
    faces = engine.local_faces()
    assert {key:face[:2] for key, face in faces.items()} == {
        'SunroomCloudRound': ['云朵圆体', 308],
        'SunroomLilyNote': ['铃兰手札', 70],
        'SunroomHornPudding': ['龙角布丁', 70],
    }
    assert faces['SunroomCloudRound'][4] == 6763
    supplement = root / 'sunroom-cloud-supplement.woff2'
    supplement.write_bytes(b'synthetic invalid supplement')
    assert engine.local_faces()['SunroomCloudRound'] == faces['SunroomCloudRound'][:3]
    supplement.write_bytes(base64.b64decode(faces['SunroomCloudRound'][3]))
    assert not engine.accepted('https://example.invalid/') and not engine.accepted('app://-/browser')
    assert engine.accepted('app://-/local/example') and not engine.accepted('app://other/local/example')
    assert fontprefs.read(root / 'fonts.v1.json') == (fontprefs.DEFAULT, False)
    background = base64.b64encode((root / 'window.png').read_bytes()).decode('ascii')
    assert engine.art_payload() == (background, True)
    assert 'data:image/webp;base64,' in engine.payload(sample=True)
    override = root / 'local-art.png'
    override.write_bytes(b'not an image')
    assert engine.art_payload() == (background, True)
    override.write_bytes((root / 'mascot.png').read_bytes())
    assert engine.art_payload() == (base64.b64encode(override.read_bytes()).decode('ascii'), False)
    override.unlink()
    assert engine.art_payload() == (background, True)
    (root / 'window.png').unlink()
    assert engine.art_payload()[0] and not engine.art_payload()[1]
    (root / 'placeholder.png').unlink()
    assert engine.art_payload() == ('', False)
    page = root / 'synthetic.html'
    page.write_text('''<!doctype html><meta charset="utf-8"><title>合成聊天</title>
<style>body{display:flex;height:100vh}aside{width:210px}main{width:72%;height:92vh}
article{padding:32px}footer{height:100px;width:82%;margin:90px auto}button{min-width:30px}</style>
<aside class="app-shell-left-panel"><button aria-label="设置">设置</button></aside>
<main><article data-message-author-role="assistant">合成回复。𠮷，繁體，🙂。<pre>print('test')</pre></article>
<footer data-composer-surface-variant="default"><div contenteditable="true">合成草稿</div>
<div data-composer-trailing-controls><button aria-label="发送" data-testid="send-button"><svg width="16" height="16"><path d="M0 0 L16 16"/></svg></button></div></footer></main>
<output id="result">pending</output><script>window.onerror=()=>{document.querySelector('#result').textContent='error'};
// Headless DOM dumping advances virtual timers while display frames can be suspended.
window.requestAnimationFrame=callback=>setTimeout(()=>callback(performance.now()),16);
window.cancelAnimationFrame=clearTimeout;
(async()=>{
 const result=document.querySelector('#result');
 const ready=await (PAYLOAD);
 if(ready!=='ready')throw Error('startup');
 for(let i=0;i<3;i++)await new Promise(requestAnimationFrame);
 const s=sunroom.state();
 if(!s.painted||!s.composerStyled||s.characterReady||s.environmentReady)throw Error('empty artwork fallback '+JSON.stringify(s));
 if(document.querySelectorAll('[data-sun-decor]').length!==1)throw Error('duplicate decor');
 sessionStorage.clear();sunroom.stop();
 if(document.querySelector('[data-sun-decor],[data-sun-active],[data-sun-mini-girl]'))throw Error('theme residue');
 if(document.querySelector('button[aria-label="发送"]').textContent!=='')throw Error('native control changed');
 result.textContent='passed';
})().catch(e=>{document.querySelector('#result').textContent=e.message});</script>'''.replace('PAYLOAD',engine.payload(sample=True)), 'utf8')
    if not edge:
        print('PASS source, artwork handling and payload. Renderer skipped without --edge.')
        return
    output = subprocess.run([str(edge), '--headless=new', '--disable-gpu', '--no-first-run',
                             '--disable-background-networking', '--proxy-server=http://127.0.0.1:1',
                             '--user-data-dir='+str(root/'edge'), '--timeout=12000', '--virtual-time-budget=8000',
                             '--window-size=1270,820', '--dump-dom', page.as_uri()], capture_output=True, timeout=35)
    if output.returncode != 0 or b'<output id="result">passed</output>' not in output.stdout:
        import re
        match = re.search(rb'<output id="result">([^<]{0,180})', output.stdout)
        raise RuntimeError(f'Isolated renderer failed: {output.returncode}, {match.group(1) if match else None}')
    print('PASS isolated Edge rendered the no-art fallback and restored the native controls.')


def main(edge):
    with tempfile.TemporaryDirectory(prefix='sunroom-offline-', ignore_cleanup_errors=True) as tmp:
        path = Path(tmp).resolve() / '全新环境 有空格'
        path.mkdir()
        manifest = json.loads((SOURCE / 'runtime.json').read_bytes())
        for name in manifest['files']:
            shutil.copyfile(SOURCE / name, path / name)
            if name.endswith('.py'):
                compile((path/name).read_text('utf-8-sig'), name, 'exec')
        rendering(path, edge)


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--edge', type=Path)
    main(p.parse_args().edge)
