"""Check package identity rejection and room lifecycle without opening the real profile."""

import _winapi as win
import json
import msvcrt
import os
from pathlib import Path
import subprocess
import sys
from unittest.mock import patch

SOURCE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(SOURCE))

import engine
import package_launch
from transport import BINDING, Pipes


class Protocol:
    def __init__(self):
        self.calls = []
        self.url = 'app://-/local/synthetic'
        self.document = 1
        self.revision = 0
        self.pending = None
        self.request_id = None
        self.receipt = None
        self.defer_receipt = False
        self.bridge = True
        self.loaded = False

    def call(self, method, params=None, session=None, timeout=10):
        self.calls.append(method)
        if method == 'Target.getTargets':
            return {'targetInfos': [{'targetId': 'a', 'type': 'page', 'url': self.url}]}
        if method == 'Target.attachToTarget':
            return {'sessionId': 'session'}
        if method == 'Runtime.addBinding':
            assert params == {'name': BINDING, 'executionContextId': self.document}
            assert self.calls.index('Page.createIsolatedWorld') < self.calls.index(method)
        if method == 'Page.getFrameTree':
            return {'frameTree': {'frame': {'id': 'frame', 'url': self.url}}}
        if method == 'Page.createIsolatedWorld':
            return {'executionContextId': self.document}
        if method != 'Runtime.evaluate':
            return {}
        if params['contextId'] != self.document:
            raise ValueError('execution context was destroyed')
        expr = params['expression']
        if expr.startswith('typeof globalThis.'):
            return {'result': {'value': self.bridge}}
        if expr == 'globalThis.sunroom?.privatePort':
            return {'result': {'objectId': 'private'}}
        if expr.startswith('PAYLOAD'):
            self.loaded = True
        if expr.startswith('globalThis.sunroom?.fonts('):
            _, _, self.revision, self.receipt = json.loads(expr.split('...', 1)[1][:-1])
            if self.receipt and not self.defer_receipt:
                self.pending = self.request_id = None
        status = {'css': True, 'revision': self.revision, 'saveFonts': self.pending, 'saveId': self.request_id}
        return {'result': {'value': status if self.loaded else 'load'}}


def check_room():
    cdp = Protocol()
    with patch.object(engine, 'payload', return_value='PAYLOAD') as build, \
         patch.object(engine.fontprefs, 'read', return_value=(engine.fontprefs.DEFAULT.copy(), False)), \
         patch.object(engine.fontprefs, 'save', return_value=True) as save:
        room = engine.Rooms(cdp)
        build.assert_not_called()
        room.listen()
        room.tick()
        build.assert_called_once()
        assert not room.chat_relay and 'Runtime.callFunctionOn' not in cdp.calls
        cdp.calls.clear()
        room.tick()
        assert cdp.calls == ['Target.getTargets', 'Runtime.evaluate']
        assert room.delay(True) >= 100 * 1.2
        assert Pipes.relevant({'method': 'Runtime.bindingCalled', 'params': {'name': BINDING}})
        assert not Pipes.relevant({'method': 'Runtime.bindingCalled', 'params': {'name': 'other'}})
        assert not Pipes.relevant({'method': 'Page.frameNavigated', 'params': {'frame': {'parentId': 'frame'}}})
        cdp.pending, cdp.request_id, cdp.defer_receipt = {'size': 18}, 1, True
        room.tick()
        assert room.values['size'] == 18 and cdp.revision == 2
        assert cdp.receipt == {'id': 1, 'result': True} and room.delay(True) == 1.2
        cdp.defer_receipt = False
        room.tick()
        assert cdp.pending is None and cdp.receipt == {'id': 1, 'result': True}
        save.assert_called_once()
        cdp.pending, cdp.request_id = {'size': 180}, 2
        room.tick()
        assert cdp.receipt == {'id': 2, 'result': 'invalid'} and room.values['size'] == 18
        save.assert_called_once()
        cdp.pending, cdp.request_id = {'size': 19}, 3
        save.return_value = False
        room.tick()
        assert cdp.receipt == {'id': 3, 'result': 'write-error'} and room.values['size'] == 18
        cdp.document = 2
        cdp.loaded = False
        cdp.revision = 0
        assert room.tick() == ['pending']
        assert room.delay(False) < 1
        assert cdp.calls.count('Target.detachFromTarget') == 1
        assert room.tick()[0]['css'] and build.call_count == 2
        cdp.url = 'app://-/browser'
        assert room.tick() == [] and not room.seen and not room.contexts
    print(f'PASS settings, navigation and default idle path. Idle watchdog {room.delay(True) / 1.2:.0f}x less frequent.')


def check_package_rejection():
    # This worker is deliberately launched outside a package. It should report failure through the receipt.
    read_fd, write_fd = os.pipe()
    try:
        handle = msvcrt.get_osfhandle(write_fd)
        worker = SOURCE / 'package_launch.py'
        subprocess.run([sys.executable, '-I', '-B', str(worker), str(os.getpid()), '0', '0', str(handle)],
                       check=True, timeout=10, capture_output=True)
        count, _ = win.PeekNamedPipe(msvcrt.get_osfhandle(read_fd))
        result = json.loads(os.read(read_fd, count))
        assert 'error' in result and 'identity' in result['error'], result
    finally:
        os.close(read_fd)
        os.close(write_fd)

    receipt_read, receipt_write = os.pipe()
    try:
        with patch.object(package_launch, 'package_string', return_value='unrelated-package'):
            try:
                package_launch.start_child(Path(sys.executable), [], win.GetCurrentProcess(), receipt_write)
            except package_launch.PackageLaunchError:
                pass
            else:
                raise AssertionError('A child without the Store identity was resumed')
        count, _ = win.PeekNamedPipe(msvcrt.get_osfhandle(receipt_read))
        assert count == 0
    finally:
        os.close(receipt_read)
        os.close(receipt_write)
    print('PASS Windows handle handoff and rejection of a worker or child without the Store identity.')


if __name__ == '__main__':
    check_room()
    check_package_rejection()
