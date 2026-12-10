"""A/B probe: baseline release vs current source, same synthetic page in an isolated Edge.

Evidence is collected in two layers over one live renderer driven through the
project's own CDP pipe client (transport.Pipes), never the Codex profile:

  * page work counted inside the renderer: requestAnimationFrame callbacks, canvas
    draw calls, interval fires grouped by requested delay (the room's 650 ms /
    65 s watchdog shows up here), live canvas pixels read back from the real
    canvas, and blur layers that the browser actually computes;
  * wall-clock cost of the Edge process tree: CPU percent of one core and peak
    working set, sampled around the same fixed measurement window, with an
    empty-page control so browser overhead can be subtracted.

Both builds are snapshotted before measuring, so a parallel source edit cannot
shift them mid-run, and every run uses a fresh temporary profile.

    python -B tests/performance_check.py
    python -B tests/performance_check.py --edge "<msedge>" --reps 2 --window 8
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import time

SOURCE = Path(__file__).resolve().parents[1]
DEFAULT_BASELINE = SOURCE / '.hotfix-work' / 'baseline' / 'Sunroom-0.1.1-hotfix.2'
RUNTIME_SUFFIXES = {'.py', '.js', '.css', '.svg', '.png', '.webp', '.ttf', '.woff2', '.json', '.txt'}
PAYLOAD_FILES = ('room.js', 'room.css', 'fonts.css', 'engine.py')
sys.path.insert(0, str(SOURCE))


def edge_path(explicit):
    if explicit:
        path = Path(explicit)
        if not path.is_file():
            raise SystemExit(f'Edge not found: {path}')
        return path
    candidates = [Path(os.environ.get('ProgramFiles(x86)', r'C:\Program Files (x86)')) / 'Microsoft' / 'Edge' / 'Application' / 'msedge.exe',
                  Path(os.environ.get('ProgramFiles', r'C:\Program Files')) / 'Microsoft' / 'Edge' / 'Application' / 'msedge.exe']
    for path in candidates:
        if path.is_file():
            return path
    try:
        import winreg
        with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE,
                            r'SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\msedge.exe') as key:
            return Path(winreg.QueryValue(key, None))
    except OSError:
        pass
    raise SystemExit('Edge not found; pass --edge')


def snapshot(root, target):
    """Copy only shipped runtime files, so tests, docs and backups stay out."""
    target.mkdir(parents=True)
    for path in root.iterdir():
        if path.is_file() and path.suffix.lower() in RUNTIME_SUFFIXES:
            shutil.copyfile(path, target / path.name)
    return target


def fingerprint(root):
    parts = {}
    for name in PAYLOAD_FILES:
        path = root / name
        if path.is_file():
            raw = path.read_bytes()
            parts[name] = [hashlib.sha256(raw).hexdigest()[:12], len(raw)]
    return parts


def build_payload(root, out):
    """Use the build's own engine.payload(), exactly as the launcher does."""
    code = ('import pathlib,sys;sys.path.insert(0,sys.argv[1]);import engine;'
            'pathlib.Path(sys.argv[2]).write_bytes(engine.payload(sample=True).encode("utf-8"))')
    run = subprocess.run([sys.executable, '-B', '-c', code, str(root), str(out)],
                         cwd=str(root), capture_output=True, timeout=180)
    if run.returncode or not out.is_file():
        raise RuntimeError('payload build failed: ' + (run.stderr or b'').decode('utf-8', 'replace')[-400:])
    return out.read_text('utf-8')


PAGE = '''<!doctype html><meta charset="utf-8"><title>perf</title>
<style>body{display:flex;height:100vh;margin:0}aside{width:210px}main{width:72%;height:92vh}
article{padding:32px}footer{height:100px;width:82%;margin:90px auto}button{min-width:30px}</style>
<aside class="app-shell-left-panel"><button aria-label="设置">设置</button></aside>
<main><article data-message-author-role="assistant">合成回复。𠮷，繁體，🙂。<pre>print('test')</pre></article>
<footer data-composer-surface-variant="default"><div contenteditable="true">合成草稿</div>
<div data-composer-trailing-controls><button aria-label="发送" data-testid="send-button">
<svg width="16" height="16"><path d="M0 0 L16 16"/></svg></button></div></footer></main>
<script>
'use strict';
const M={raf:0,ops:0,reg:{},fires:{},changedPixels:0,samples:0,changedSamples:0,painted:false,state:null,error:null};
window.__perf=M;
document.hasFocus=()=>true;
const rafBase=callback=>setTimeout(()=>callback(performance.now()),16);
window.requestAnimationFrame=callback=>rafBase(t=>{M.raf++;callback(t)});
window.cancelAnimationFrame=handle=>clearTimeout(handle);
for(const name of ['fillRect','drawImage','fill','stroke','arc','clearRect','putImageData','fillText']){
  const original=CanvasRenderingContext2D.prototype[name];
  CanvasRenderingContext2D.prototype[name]=function(...args){M.ops++;return original.apply(this,args)};
}
const nativeInterval=window.setInterval;
window.setInterval=function(fn,delay,...args){
  const key=String(delay);M.reg[key]=(M.reg[key]||0)+1;
  return nativeInterval(function(){M.fires[key]=(M.fires[key]||0)+1;return fn.apply(this,args)},delay);
};
const scratch=document.createElement('canvas');scratch.width=80;scratch.height=100;
const scratchContext=scratch.getContext('2d',{willReadFrequently:true});
let previous=null;
function sample(){
  const list=[...document.querySelectorAll('canvas')].filter(c=>c.width>256&&c.height>256);
  if(!list.length)return;
  scratchContext.clearRect(0,0,80,100);
  try{scratchContext.drawImage(list[0],0,0,80,100)}catch(e){return}
  const data=scratchContext.getImageData(0,0,80,100).data;
  if(previous){
    let changed=0;
    for(let i=0;i<data.length;i+=4)
      if(data[i]!==previous[i]||data[i+1]!==previous[i+1]||data[i+2]!==previous[i+2])changed++;
    M.samples++;M.changedPixels+=changed;if(changed)M.changedSamples++;
  }
  previous=data;
}
nativeInterval(sample,200);
try{(PAYLOAD)}catch(error){M.error=String(error&&error.message||error)}
</script>'''


def render(payload):
    return PAGE.replace('PAYLOAD', payload)


def evaluate(client, session, expression):
    result = client.call('Runtime.evaluate', dict(expression=expression, returnByValue=True,
                                                  awaitPromise=True), session)
    if 'exceptionDetails' in result:
        raise RuntimeError(result['exceptionDetails'].get('text', 'renderer error'))
    return result['result'].get('value')


CANVAS = "[...document.querySelectorAll('canvas')].map(c=>[c.width,c.height])"
BLUR = ("[...document.querySelectorAll('*')].filter(el=>{const s=getComputedStyle(el);"
        "return (s.backdropFilter&&s.backdropFilter!=='none'&&s.backdropFilter.includes('blur'))||"
        "(s.filter&&s.filter.includes('blur('))}).length")


def open_page(edge, html, work, name):
    from transport import Pipes
    page = work / name / 'page.html'
    page.parent.mkdir(parents=True, exist_ok=True)
    page.write_text(html, 'utf-8')
    client = Pipes(str(edge), isolated=True)
    try:
        client.call('Browser.getVersion')
        target = client.call('Target.createTarget', {'url': page.as_uri()})['targetId']
        session = client.call('Target.attachToTarget', {'targetId': target, 'flatten': True})['sessionId']
        return client, session, target
    except BaseException:
        client.endtest()
        client.close()
        raise


def tree(pid):
    import psutil
    try:
        parent = psutil.Process(pid)
        return [parent] + parent.children(recursive=True)
    except psutil.Error:
        return []


def cpu_seconds(processes):
    import psutil
    total = 0.0
    for proc in processes:
        try:
            times = proc.cpu_times()
            total += times.user + times.system
        except psutil.Error:
            pass
    return total


def working_set(processes):
    import psutil
    total = 0
    for proc in processes:
        try:
            total += proc.memory_info().rss
        except psutil.Error:
            pass
    return total


def measure(edge, html, work, name, window, warm):
    """Open the page, wait for the room to paint, then sample one fixed window."""
    from transport import Pipes
    client, session, target = open_page(edge, html, work, name)
    processes = tree(client.proc.pid)
    try:
        deadline = time.monotonic() + warm + 20
        painted = False
        while time.monotonic() < deadline:
            raw = evaluate(client, session,
                           'JSON.stringify((globalThis.sunroom&&sunroom.state)?sunroom.state():null)')
            try:
                state = json.loads(raw) if raw else None
            except ValueError:
                state = None
            if isinstance(state, dict) and state.get('painted'):
                painted = True
                break
            raw_perf = evaluate(client, session, 'JSON.stringify(window.__perf&&window.__perf.error)')
            if raw_perf and raw_perf.strip('"') not in ('null', ''):
                break
            time.sleep(0.2)
        start_cpu, start_time = cpu_seconds(processes), time.monotonic()
        peak = working_set(processes)
        while time.monotonic() - start_time < window:
            time.sleep(0.5)
            peak = max(peak, working_set(processes))
        elapsed = time.monotonic() - start_time
        used = cpu_seconds(processes) - start_cpu
        metrics = json.loads(evaluate(client, session, 'JSON.stringify(window.__perf)'))
        metrics['painted'] = painted
        canvases = evaluate(client, session, CANVAS) or []
        metrics['canvases'] = canvases
        metrics['blur'] = evaluate(client, session, BLUR) or 0
        metrics['state'] = evaluate(client, session, 'JSON.stringify(globalThis.sunroom && sunroom.state ? sunroom.state() : null)')
        metrics['cpu_percent'] = round(used / elapsed * 100, 1)
        metrics['rss_mb'] = round(peak / 1048576, 1)
        return metrics
    finally:
        try:
            client.call('Target.closeTarget', {'targetId': target})
        except (ValueError, OSError, EOFError):
            pass
        client.endtest()
        client.close()


def median(values):
    ordered = sorted(values)
    middle = len(ordered) // 2
    return ordered[middle] if len(ordered) % 2 else round((ordered[middle - 1] + ordered[middle]) / 2, 1)


def spread(values):
    return f'{min(values):g}..{max(values):g}'


def summarize(metrics):
    fires = metrics.get('fires') or {}
    small = sum(count for delay, count in fires.items() if int(delay) < 1000)
    large = sum(count for delay, count in fires.items() if int(delay) >= 1000)
    ready = sum(width * height for width, height in (metrics.get('canvases') or []))
    return {'canvas_pixels': ready, 'watchdog_fires': small, 'slow_fires': large,
            'raf': metrics.get('raf', 0), 'draw_ops': metrics.get('ops', 0),
            'changed_pixels': metrics.get('changedPixels', 0),
            'changed_samples': metrics.get('changedSamples', 0), 'blur_layers': metrics.get('blur', 0)}


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--edge', type=Path)
    parser.add_argument('--baseline', type=Path, default=DEFAULT_BASELINE)
    parser.add_argument('--reps', type=int, default=2)
    parser.add_argument('--window', type=float, default=8, help='measurement window in seconds')
    parser.add_argument('--warm', type=float, default=4, help='seconds allowed for the room to paint')
    parser.add_argument('--json-out', type=Path)
    options = parser.parse_args()

    edge = edge_path(options.edge)
    baseline = options.baseline.resolve()
    if not (baseline / 'room.js').is_file():
        raise SystemExit(f'baseline source missing: {baseline}')
    print(f'edge      {edge}')
    print(f'baseline  {baseline}')
    print(f'window    {options.window:g}s x {options.reps} reps, warm-up allowance {options.warm:g}s')

    with tempfile.TemporaryDirectory(prefix='sunroom-perf-', ignore_cleanup_errors=True) as tmp:
        work = Path(tmp)
        builds = {}
        for label, root in (('baseline', baseline), ('current', SOURCE)):
            copy = snapshot(root, work / label / 'source')
            payload = work / label / 'payload.js'
            payload.write_text(build_payload(copy, payload), 'utf-8')
            builds[label] = {'payload': payload.read_text('utf-8'), 'fingerprint': fingerprint(copy)}
            print(f'{label:9s} payload {len(builds[label]["payload"]) / 1048576:.2f} MiB  {builds[label]["fingerprint"]}')
        if builds['baseline']['fingerprint'] == builds['current']['fingerprint']:
            print('WARNING: current source equals the baseline; differences below are noise only.')

        report = {}
        for label, build in builds.items():
            html = render(build['payload'])
            runs = [measure(edge, html, work, f'{label}{index}', options.window, options.warm)
                    for index in range(options.reps)]
            empty = [measure(edge, render('(async()=>"ready")()'), work, f'{label}-empty{index}',
                             options.window, options.warm) for index in range(max(1, options.reps - 1))]
            report[label] = {
                'runs': runs, 'empty': empty,
                'cpu': median([run['cpu_percent'] for run in runs]),
                'rss': median([run['rss_mb'] for run in runs]),
            }
            report[label]['overhead_cpu'] = round(report[label]['cpu'] -
                                                  median([run['cpu_percent'] for run in empty]), 1)
            report[label]['overhead_rss'] = round(report[label]['rss'] -
                                                  median([run['rss_mb'] for run in empty]), 1)

        columns = ('canvas_pixels', 'watchdog_fires', 'slow_fires', 'raf', 'draw_ops',
                   'changed_pixels', 'changed_samples', 'blur_layers')
        print()
        print(f'{"metric (median of reps)":26s}' + ''.join(f'{label:>12s}' for label in builds))
        for name in columns:
            cells = ''.join(f'{median([summarize(run)[name] for run in report[label]["runs"]]):>12.0f}'
                            for label in builds)
            print(f'{name:26s}' + cells)
        print(f'{"painted":26s}' + ''.join(f'{str(all(run.get("painted") for run in report[label]["runs"])):>12s}' for label in builds))
        print(f'{"cpu% tree (100=1 core)":26s}' + ''.join(f'{report[label]["cpu"]:>12.1f}' for label in builds))
        print(f'{"cpu% spread":26s}' + ''.join(f'{spread([run["cpu_percent"] for run in report[label]["runs"]]):>12s}' for label in builds))
        print(f'{"cpu% vs empty page":26s}' + ''.join(f'{report[label]["overhead_cpu"]:>12.1f}' for label in builds))
        print(f'{"rss MB":26s}' + ''.join(f'{report[label]["rss"]:>12.1f}' for label in builds))
        print(f'{"rss MB spread":26s}' + ''.join(f'{spread([run["rss_mb"] for run in report[label]["runs"]]):>12s}' for label in builds))
        print(f'{"rss MB vs empty page":26s}' + ''.join(f'{report[label]["overhead_rss"]:>12.1f}' for label in builds))
        print()
        print('noise: page counters are medians of the runs and come from the live renderer over one fixed '
              f'window; CPU/RSS are medians of {options.reps} isolated runs and the "vs empty page" rows '
              'subtract a blank-page control of the same browser and window.')
        print('cpu% is summed over the page process tree, so 100% is one core and a GPU-assisted page can '
              'exceed 100%.')
        print(f'note: isolated headless Edge, warm-up {options.warm:g}s; compare the two builds, not the live Codex window.')

        if options.json_out:
            options.json_out.write_text(json.dumps({'edge': str(edge), 'baseline': str(baseline),
                                                    'builds': report}, indent=2), 'utf-8')
            print('report written to', options.json_out)


if __name__ == '__main__':
    main()
