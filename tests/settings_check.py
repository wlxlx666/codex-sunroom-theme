"""End-to-end check: the appearance panel saves through the real CDP binding.

What is exercised
-----------------
A throwaway Edge/Chromium instance (own profile, own pipes, nothing shared with a
running Codex) loads a fixture page that mounts the *real* `fonts.js` panel and
publishes the same `globalThis.sunroom` surface the app page exposes.  The engine
is loaded from a staged copy inside a temp directory, so `fontprefs.save()` writes
`fonts.v1.json` there and the installed copy is never touched.

The save path under test is the one the hotfix changed:

    Page.createIsolatedWorld -> Runtime.addBinding(executionContextId=world)
        -> typeof globalThis.sunroomNotifyHost === "function"

`fonts.js` calls `notifyHost()` on save; the engine only learns about it through
that binding (the launcher then ticks).  Baseline added the binding by *name*
before the world existed, so the page's notification is lost and the save waits
for the next idle poll (150 s).  Both engines are run against the same fixture so
the difference is the ordering, not the panel.

Interface expectations asserted here
------------------------------------
* engine binds the isolated context id and verifies `typeof ... === "function"`
  (`rooms.bridges[key] is True`); the baseline's `typeof` probe must be "undefined"
  for the regression to be real.
* `sunroom.state()` carries `revision:int`, `editing:bool`, `saveId:int|null`,
  `saveFonts:dict|null`; a click on save publishes `saveId>0` and `saveFonts`.
* the engine replies with `sunroom.fonts(values, warning, revision, {id, result})`;
  only `reply.id === saveId` is an acknowledgement, and `result:true` closes the
  dialog, after which `editing` is False and the idle delay returns to 150 s.

Usage
-----
    python -B tests/settings_check.py            # both engines
    python -B tests/settings_check.py fixed      # only the current engine
    python -B tests/settings_check.py --keep     # keep temp dirs for inspection
    SUNROOM_BROWSER=... python -B tests/settings_check.py

Exit code 0 = all assertions held, 1 = regression/fixture failure, 2 = skipped
(no browser, or the baseline snapshot is missing).
"""
from __future__ import annotations

import importlib
import json
import os
import shutil
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BASELINE = ROOT / '.hotfix-work' / 'baseline' / 'Sunroom-0.1.1-hotfix.2'
STAGED = ('engine.py', 'transport.py', 'fontprefs.py', 'fonts.js', 'fonts.css', 'room.css')
BUDGET = 5.0          # seconds a save may take to reach disk once notifyHost fires
IDLE_DELAY = 150      # engine.IDLE_RECHECK, the steady-state poll interval
BUSY_DELAY = 1.2      # poll interval while a save is pending / the panel is open
BROWSERS = [
    os.environ.get('SUNROOM_BROWSER', ''),
    r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
    r'C:\Program Files\Microsoft\Edge\Application\msedge.exe',
    r'C:\Program Files\Google\Chrome\Application\chrome.exe',
    r'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe',
]

FIXTURE_HTML = """<!doctype html>
<meta charset="utf-8">
<title>sunroom-settings-fixture</title>
<style>html,body{margin:0;padding:0;background:#eef3f8;font:14px/1.5 "Segoe UI",sans-serif}</style>
<body></body>
"""

# The real panel is a function expression; the fixture receives it as an argument
# exactly like room.js does (room.js:1 `(async function sunroom(css,png,createFonts,...)`).
FIXTURE_BODY = r"""
(function(css, createFonts, options){
  'use strict';
  const report = globalThis.__sunroomFixture = {steps: [], notify: 0, errors: []};
  const step = (name, extra) => report.steps.push(Object.assign({name, at: Math.round(performance.now())}, extra || {}));
  try {
    const surface = document.createElement('div');
    surface.id = 'sun-fixture-surface';
    surface.setAttribute('data-sun-room', '');
    const nav = document.createElement('div');
    nav.setAttribute('data-sidebar-navigation-root', '');
    nav.style.cssText = 'position:fixed;left:0;top:0;width:180px;height:420px';
    const slot = document.createElement('div');
    slot.id = 'appearance-font-family';
    slot.style.cssText = 'position:fixed;left:220px;top:0;width:220px;height:48px;padding:8px';
    slot.textContent = '字体';
    surface.append(nav, slot);
    document.body.append(surface);
    const fonts = createFonts(Object.assign({}, options, {
      decodeBase64(text) {
        try {
          const bin = atob(text), out = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
          return out;
        } catch (error) { return new Uint8Array(0); }
      },
      notifyHost() { report.notify += 1; globalThis.sunroomNotifyHost?.(''); },
      // room.js supplies these; the fixture only needs the save path, so they are no-ops.
      onWhisper() {}, onIconStyle() {}, onRoomStyle() {}, previewScene() {},
    }));
    fonts.sync();
    const state = () => Object.assign({}, fonts.state(), {css: true, characterReady: true});
    globalThis.sunroom = {
      state,
      fonts(...args) { fonts.receive(...args); return state(); },
      greet() { return false; },
    };
    step('mounted', {slot: fonts.state().settingsSlot});
  } catch (error) {
    report.errors.push(String((error && error.stack) || error));
  }
  return report;
})
"""

# Resolve the element that currently owns the panel controls.  On open the panel
# moves into an iframe inside the dialog's shadow root (fonts.js mountPanel); if
# the iframe was not ready it stays in the host shadow root.
PANEL_PREFIX = r"""(() => {
  const host = document.querySelector('[data-sun-fonts]');
  if (!host || !host.shadowRoot) return 'no-host';
  const dlg = host.shadowRoot.querySelector('dialog');
  const frame = dlg && dlg.querySelector('iframe');
  const doc = frame && frame.contentDocument;
  const wrapper = doc && doc.body && doc.body.firstElementChild;
  const root = (wrapper && wrapper.shadowRoot) || host.shadowRoot;
"""


def browser():
    for candidate in BROWSERS:
        if candidate and Path(candidate).is_file():
            return Path(candidate)
    return None


def stage(source: Path, target: Path) -> Path:
    """Copy the engine, transport, prefs and panel into a throwaway tree."""
    target.mkdir(parents=True)
    for name in STAGED:
        origin = source / name
        if origin.is_file():
            shutil.copy2(origin, target / name)
    missing = [name for name in ('engine.py', 'transport.py', 'fontprefs.py', 'fonts.js') if not (target / name).is_file()]
    if missing:
        raise RuntimeError(f'{source} is missing {", ".join(missing)}')
    (target / 'fixture.html').write_text(FIXTURE_HTML, encoding='utf-8')
    return target


def load_engine(folder: Path):
    """Import transport/fontprefs/engine from `folder`, isolated from any earlier copy."""
    names = ('transport', 'fontprefs', 'engine')
    for name in names:
        sys.modules.pop(name, None)
    sys.path.insert(0, str(folder))
    try:
        return {name: importlib.import_module(name) for name in names}
    finally:
        sys.path.remove(str(folder))
        for name in names:
            sys.modules.pop(name, None)


def fixture_payload(mods, folder: Path) -> str:
    prefs = mods['fontprefs']
    options = {
        'families': [],
        'originals': {},
        'defaults': prefs.DEFAULT,
        'css': (folder / 'room.css').read_text('utf-8-sig') if (folder / 'room.css').is_file() else '',
        'mascot': 'data:image/gif;base64,R0lGODlhAQABAAAAACw=',
        'sample': False,
        'study': False,
        'privateOutput': True,
    }
    panel = (folder / 'fonts.js').read_text('utf-8-sig').strip()
    return FIXTURE_BODY + '(' + json.dumps(options['css']) + ',' + panel + ',' + json.dumps(options) + ')'


class Harness:
    """One browser instance, one staged engine, one fixture page."""

    def __init__(self, mods, exe: Path, folder: Path, label: str):
        self.mods = mods
        self.exe = exe
        self.folder = folder
        self.label = label
        self.page = folder / 'fixture.html'
        self.settings = folder / 'fonts.v1.json'
        self.p = None
        self.room = None
        self.session = None
        self.context = None
        self.notes = []
        self.errors = []

    # -- lifecycle ---------------------------------------------------------
    def start(self):
        engine = self.mods['engine']
        self.p = self.mods['transport'].Pipes(str(self.exe), isolated=True)
        self.p.call('Browser.getVersion')
        url = self.page.as_uri()
        prefix = url.lower()
        engine.accepted = lambda candidate: candidate.lower().startswith(prefix)
        payload = fixture_payload(self.mods, self.folder)
        engine.payload = lambda *args, **kwargs: payload
        original = engine.Rooms.evaluate

        def evaluate(room, session, context, expression):
            # The shipped probe only accepts app://-; the fixture is a local file.
            expression = (expression
                          .replace("location.protocol==='app:'", "location.protocol==='file:'")
                          .replace("location.host==='-'", "location.host===''"))
            return original(room, session, context, expression)

        engine.Rooms.evaluate = evaluate
        inspect = engine.Rooms.inspect

        def inspect_logged(room, key, live_chats):
            try:
                return inspect(room, key, live_chats)
            except Exception as error:  # tick() detaches on these; keep the reason
                self.errors.append(f'{type(error).__name__}: {error}')
                raise

        engine.Rooms.inspect = inspect_logged
        self.p.call('Target.createTarget', {'url': url})
        # launch.py ticks when the pipe wakes.  The page can only wake it through the
        # binding, so restrict the wake source to that one event: ambient target/title
        # churn must not stand in for the notification under test.
        binding = self.mods['transport'].BINDING
        self.p.relevant = lambda msg: (msg.get('method') == 'Runtime.bindingCalled'
                                       and msg.get('params', {}).get('name') == binding)
        self.room = engine.Rooms(self.p)
        try:
            self.room.listen()
        except ValueError:
            self.notes.append('Target.setDiscoverTargets unavailable')
        # launch.py always ends up with event wake (listen) while the chat relay is
        # attached; that is the steady state where the 150 s idle poll applies.
        self.room.events = True

    def close(self):
        if self.p:
            try:
                self.p.endtest()
            finally:
                self.p.close()
                temp = getattr(self.p, 'temp', None)
                if temp is not None:  # the browser may still hold the profile briefly
                    shutil.rmtree(temp.name, ignore_errors=True)

    def attach(self, deadline=25.0):
        end = time.monotonic() + deadline
        while time.monotonic() < end:
            status = self.room.tick(chats=False)
            if self.room.contexts:
                key = next(iter(self.room.contexts))
                self.session = self.room.seen[key]
                self.context = self.room.contexts[key]
                self.key = key
                if isinstance(status[0] if status else None, dict) and status[0].get('css'):
                    return status[0]
            self.p.wake.wait(0.25)
            self.p.wake.clear()
        raise RuntimeError(f'{self.label}: fixture page never attached '
                           f'(seen={len(self.room.seen)}, contexts={len(self.room.contexts)})')

    def js(self, expression):
        if self.key not in self.room.seen:
            raise RuntimeError(f'{self.label}: detached from the fixture page')
        context = self.room.contexts.get(self.key)
        if context is None:
            raise RuntimeError(f'{self.label}: the isolated world is gone')
        self.session = self.room.seen[self.key]
        self.context = context
        return self.room.evaluate(self.session, self.context, expression)

    # -- panel driving -----------------------------------------------------
    def panel(self, body):
        return self.js(PANEL_PREFIX + body + '\n})()')

    def open_panel(self):
        return self.js(r"""(() => {
          const host = document.querySelector('[data-sun-fonts]');
          if (!host || !host.shadowRoot) return 'no-host';
          const entry = host.shadowRoot.querySelector('#entry');
          if (!entry) return 'no-entry';
          entry.click();
          return host.shadowRoot.querySelector('dialog')?.open ? 'open' : 'closed';
        })()""")

    def choose(self, selector, value):
        return self.panel(f"""
          const node = root.querySelector('{selector}');
          if (!node) return 'no-node';
          node.value = {json.dumps(value)};
          node.dispatchEvent(new Event('change'));
          return node.value;""")

    def click_save(self):
        return self.panel("""
          const button = root.querySelector('#save');
          if (!button) return 'no-save';
          button.click();
          return 'clicked';""")

    def dialog_open(self):
        return self.js("""(() => {
          const host = document.querySelector('[data-sun-fonts]');
          const dlg = host && host.shadowRoot && host.shadowRoot.querySelector('dialog');
          return !!(dlg && dlg.open);
        })()""")

    # -- waiting -----------------------------------------------------------
    def pump(self, until, budget):
        """Tick only when the engine's event wake fires (like launch.py)."""
        end = time.monotonic() + budget
        ticks = 0
        while time.monotonic() < end:
            if until():
                return True, ticks
            if self.p.wake.wait(0.2):
                self.p.wake.clear()
                self.room.tick(chats=False)
                ticks += 1
        return until(), ticks


def run(label: str, exe: Path, workdir: Path, keep: bool):
    source = ROOT if label == 'fixed' else BASELINE
    if not source.is_dir():
        return {'label': label, 'skipped': f'{source} not found'}, None
    folder = stage(source, workdir / label)
    mods = load_engine(folder)
    harness = Harness(mods, exe, folder, label)
    result = {'label': label, 'folder': folder, 'notes': harness.notes,
              'errors': harness.errors, 'checks': []}

    def check(name, ok, detail=''):
        result['checks'].append({'name': name, 'ok': bool(ok), 'detail': str(detail)})
        return ok

    try:
        harness.start()
        harness.attach()
        result['attached'] = True
        result['binding'] = harness.js('typeof globalThis.sunroomNotifyHost === "function"')
        result['bridges'] = dict(getattr(harness.room, 'bridges', {}) or {})
        result['receipts'] = hasattr(harness.room, 'receipts')
        result['fixture'] = harness.js('globalThis.__sunroomFixture') or {}

        opened = harness.open_panel()
        check('panel opens', opened == 'open', opened)
        harness.room.tick(chats=False)          # engine observes the open dialog
        state = harness.js('globalThis.sunroom.state()') or {}
        result['state_open'] = state
        check('engine sees the panel open', state.get('editing') is True, state.get('editing'))
        result['delay_editing'] = harness.room.delay(True)

        picked = harness.choose('#background-level', 'soft')
        check('background-level control reacts', picked == 'soft', picked)
        clicked = harness.click_save()
        check('save button submits', clicked == 'clicked', clicked)
        pending = harness.js('globalThis.sunroom.state()') or {}
        result['state_pending'] = pending
        check('save publishes a pending request',
              isinstance(pending.get('saveFonts'), dict)
              and pending['saveFonts'].get('backgroundLevel') == 'soft', pending)

        started = time.monotonic()
        seen, ticks = harness.pump(harness.settings.exists, BUDGET)
        result['save_seconds'] = round(time.monotonic() - started, 3)
        result['ticks'] = ticks
        result['saved'] = seen
        if seen:
            written = json.loads(harness.settings.read_text('utf-8'))
            result['written'] = written
            check('disk has backgroundLevel=soft', written.get('backgroundLevel') == 'soft', written)
            check('unchanged defaults stay out of the file', 'characterMotion' not in written, sorted(written))
            harness.pump(lambda: not harness.dialog_open(), 2.0)
            result['state_saved'] = harness.js('globalThis.sunroom.state()') or {}
            result['dialog_open'] = harness.dialog_open()
            check('engine keeps the new value', harness.room.values.get('backgroundLevel') == 'soft',
                  harness.room.values.get('backgroundLevel'))
            harness.room.tick(chats=False)
            result['delay_idle'] = harness.room.delay(True)
            check('reloaded preferences retain the selected value',
                  mods['fontprefs'].read()[0]['backgroundLevel'] == 'soft')
            check('reopened panel shows the saved value',
                  harness.open_panel() == 'open' and
                  harness.panel("return root.querySelector('#background-level')?.value;") == 'soft')
        else:
            # Nothing woke the engine, so the click is still unanswered.  Record the
            # stall first, then poll once by hand to show the save is merely queued.
            result['state_stalled'] = harness.js('globalThis.sunroom.state()') or {}
            result['dialog_open'] = harness.dialog_open()
            harness.room.tick(chats=False)
            result['delay_idle'] = harness.room.delay(True)
            result['saved_on_poll'] = harness.settings.exists()
            if result['saved_on_poll']:
                result['written'] = json.loads(harness.settings.read_text('utf-8'))
        result['editing'] = getattr(harness.room, 'editing', None)
    except Exception as error:  # fixture or protocol failure: report, do not hide
        result['error'] = f'{type(error).__name__}: {error}'
        result['fixture'] = result.get('fixture') or {}
    finally:
        harness.close()
        if not keep:
            shutil.rmtree(folder, ignore_errors=True)
    return result, folder


def verdict(results):
    """Turn measurements into pass/fail.

    fixed    : binding exists, save lands from the binding wake alone, the panel is
               acknowledged and closed, and the idle delay returns to 150 s.
    baseline : the binding is missing (the ordering bug) and the save cannot land
               without an unrelated poll, so the panel stays open.
    """
    failures = []
    fixed = next((r for r in results if r['label'] == 'fixed'), None)
    base = next((r for r in results if r['label'] == 'baseline'), None)

    def expect(result, name, ok, detail=''):
        if not ok:
            failures.append(f"{result['label']}: {name} ({detail})")

    if fixed is None or fixed.get('skipped'):
        failures.append('fixed engine not exercised: %s' % (fixed or {}).get('skipped', 'missing'))
    else:
        for item in fixed['checks']:
            if not item['ok']:
                failures.append(f"fixed: {item['name']} -> {item['detail']}")
        expect(fixed, 'binding visible in the isolated world', fixed.get('binding') is True,
               fixed.get('binding'))
        expect(fixed, 'engine verified the binding', bool(fixed.get('bridges'))
               and all(fixed['bridges'].values()), fixed.get('bridges'))
        expect(fixed, 'engine polls at 1.2 s while the panel is open',
               fixed.get('delay_editing') == BUSY_DELAY, fixed.get('delay_editing'))
        expect(fixed, f'save reaches disk within {BUDGET:g}s', fixed.get('saved') is True,
               fixed.get('save_seconds'))
        expect(fixed, 'panel acknowledged and closed', fixed.get('dialog_open') is False,
               fixed.get('dialog_open'))
        expect(fixed, 'saveId cleared after the reply',
               (fixed.get('state_saved') or {}).get('saveId') is None,
               (fixed.get('state_saved') or {}).get('saveId'))
        expect(fixed, 'engine revision advanced',
               (fixed.get('state_saved') or {}).get('revision', 0) >= 2,
               (fixed.get('state_saved') or {}).get('revision'))
        expect(fixed, 'idle delay back to 150 s', fixed.get('delay_idle') == IDLE_DELAY,
               fixed.get('delay_idle'))

    if base is not None and not base.get('skipped'):
        if base.get('binding') is True:
            failures.append('baseline: the binding is visible before the ordering fix, so this '
                            'browser cannot reproduce the stall and the fix premise is unproven')
        else:
            expect(base, 'save is lost without the binding',
                   base.get('saved') is not True, base.get('save_seconds'))
            expect(base, 'panel stays open (no acknowledgement)', base.get('dialog_open') is True,
                   base.get('dialog_open'))
            expect(base, 'engine has no fast poll while editing',
                   base.get('delay_editing') == IDLE_DELAY, base.get('delay_editing'))
    return failures


def main(argv):
    keep = '--keep' in argv
    labels = [a for a in argv[1:] if not a.startswith('-')] or ['fixed', 'baseline']
    exe = browser()
    if exe is None:
        print('SKIP: no Edge/Chromium found; set SUNROOM_BROWSER to a browser executable')
        return 2
    if not (ROOT / 'engine.py').is_file():
        print(f'SKIP: {ROOT} does not look like the Sunroom project')
        return 2
    print(f'browser  {exe}')
    print(f'project  {ROOT}')
    workdir = Path(tempfile.mkdtemp(prefix='sunroom-settings-'))
    print(f'workdir  {workdir}')
    results = []
    try:
        for label in labels:
            result, _ = run(label, exe, workdir, keep)
            results.append(result)
            print(f'\n[{label}] ' + ('SKIPPED: ' + result['skipped'] if result.get('skipped')
                                     else f"attached={result.get('attached')} binding={result.get('binding')!r} "
                                          f"bridges={result.get('bridges')} saved={result.get('saved')} "
                                          f"in {result.get('save_seconds')}s "
                                          f"delay(open)={result.get('delay_editing')} "
                                          f"delay(idle)={result.get('delay_idle')} "
                                          f"saved_on_poll={result.get('saved_on_poll')}"))
            for item in result.get('checks', []):
                print(f"  {'ok  ' if item['ok'] else 'FAIL'} {item['name']}"
                      + (f"  ({item['detail']})" if not item['ok'] else ''))
            if result.get('notes'):
                print('  notes:', '; '.join(result['notes']))
            if result.get('errors'):
                print('  engine errors:', ' | '.join(result['errors'][:4]))
            if result.get('fixture', {}).get('errors'):
                print('  fixture errors:', result['fixture']['errors'])
            if result.get('error'):
                print('  error:', result['error'])
    finally:
        if keep:
            print(f'kept     {workdir}')
        else:
            shutil.rmtree(workdir, ignore_errors=True)

    failures = verdict(results)
    print()
    if failures:
        for failure in failures:
            print('FAIL', failure)
        return 1
    print('PASS: settings save reaches disk through the isolated-world binding, '
          'baseline reproduces the lost notification')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
