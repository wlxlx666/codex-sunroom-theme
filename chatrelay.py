"""One launcher-owned, current-user encrypted endpoint for the ordinary room."""
import ctypes
import hashlib
import json
import os
import queue
import sqlite3
import tempfile
import threading
import time
from collections import OrderedDict
from ctypes import wintypes
from pathlib import Path
from uuid import UUID

from chatmute import ChatMute
from whisper import Relay, clean, valid_id


class Blob(ctypes.Structure):
    _fields_ = [('size', wintypes.DWORD), ('data', ctypes.c_void_p)]


def protect(raw, decrypt=False):
    source = ctypes.create_string_buffer(raw)
    data = Blob(len(raw), ctypes.cast(source, ctypes.c_void_p))
    out = Blob()
    api = ctypes.windll.crypt32.CryptUnprotectData if decrypt else ctypes.windll.crypt32.CryptProtectData
    if not api(ctypes.byref(data), None, None, None, None, 1, ctypes.byref(out)):
        raise OSError('Current-user endpoint unavailable')
    try:
        return ctypes.string_at(out.data, out.size)
    finally:
        ctypes.windll.kernel32.LocalFree(ctypes.c_void_p(out.data))


def live_process(pid):
    if type(pid) is not int or not 0 < pid < 2**32:
        return None
    kernel=ctypes.windll.kernel32
    kernel.OpenProcess.restype=wintypes.HANDLE
    handle=kernel.OpenProcess(0x1000 | 0x100000,False,pid)
    if not handle:return None
    handle=wintypes.HANDLE(handle)
    try:
        stamps=[wintypes.FILETIME() for _ in range(4)]
        if kernel.WaitForSingleObject(handle,0)!=258 or not kernel.GetProcessTimes(handle,*(ctypes.byref(t) for t in stamps)):
            return None
        return stamps[0].dwHighDateTime<<32 | stamps[0].dwLowDateTime
    finally:kernel.CloseHandle(handle)


def endpoint(folder):
    path = folder / 'whisper-session.bin'
    try:
        with path.open('rb') as f:
            raw = f.read(4097)
        if len(raw) > 4096:
            return {}
        data=json.loads(protect(raw, decrypt=True))
        birth=live_process(data.get('pid'))
        return data if birth and birth==data.get('birth') else {}
    except (ValueError, OSError):
        return {}


def mute_for(folder, thread):
    return ChatMute(folder / 'daily-mute.sqlite3', thread)


class ChatRelay:
    def __init__(self, folder, mute_folder):
        self.folder = folder
        self.mute_folder = mute_folder
        self.lock = threading.RLock()
        self.views = {}
        self.started = {}
        self.pending = queue.Queue(64)
        self.recent = OrderedDict()
        self.policy = None
        self.relay = Relay(self, 'natural', True)
        self.relay.encrypted = True
        self.path = folder / 'whisper-session.bin'
        self.descriptor = protect(json.dumps({**self.relay.environment(),'pid':os.getpid(),'birth':live_process(os.getpid())}).encode())
        try:
            with tempfile.NamedTemporaryFile(dir=folder, delete=False) as f:
                temp = Path(f.name)
                f.write(self.descriptor)
            try:
                os.replace(temp, self.path)
            finally:
                temp.unlink(missing_ok=True)
        except BaseException:
            self.relay.close()
            raise

    def clear(self):
        with self.lock:
            self.views.clear()
            self.started.clear()
            self.recent.clear()
            self.policy = None
            self.drain()

    def close(self):
        try:
            if self.path.is_file() and self.path.read_bytes() == self.descriptor:
                self.path.unlink()
        finally:
            self.relay.close()

    def update(self, views, policy):
        with self.lock:
            self.views = views
            if policy[0]=='off' or not policy[1]:
                self.started.clear()
            else:
                for v in views.values():
                    chat,turn=v['chat'],v['turn']
                    if chat and turn and v['busy'] and self.started.get(chat,(None,))[0]!=turn:
                        self.started.pop(chat, None)
                        if len(self.started) >= 256:
                            self.started.pop(next(iter(self.started)))
                        self.started[chat]=(turn,v['since'])
            if self.policy != policy:
                self.drain()
            self.policy = policy

    def drain(self):
        events = []
        while True:
            try:
                events.append(self.pending.get_nowait())
            except queue.Empty:
                return events

    def receive(self, packet):
        if not isinstance(packet, dict):
            return False
        thread, turn = packet.get('thread'), packet.get('turn')
        if not valid_id(thread) or not valid_id(turn):
            return False
        try:
            UUID(thread)
            muted, version = mute_for(self.mute_folder, thread).read()
        except (ValueError, OSError, sqlite3.Error):
            return False
        with self.lock:
            if muted or not self.policy or self.policy[0] == 'off' or self.pending.full():
                return False
            key = thread, turn
            now = time.monotonic()
            if packet.get('event') == 'finished':
                if key not in self.recent:
                    return False
                self.pending.put_nowait((key, None, version, now, 'finished'))
                return True
            call, line = packet.get('call'), clean(packet.get('line'))
            if not valid_id(call) or line is None:
                return False
            working = line['phase'] == 'working'
            if not self.policy[1 if working else 2]:
                return False
            state = self.recent.setdefault(key, {'calls':set(), 'words':set(), 'last':0, 'closed':False})
            self.recent.move_to_end(key)
            if len(self.recent) > 256:
                self.recent.popitem(last=False)
            digest=hashlib.sha256(line['text'].encode()).digest()
            if state['closed'] or call in state['calls'] or digest in state['words']:
                return False
            known_turn,since=self.started.get(thread,(None,0))
            if working and (len(state['calls']) >= 2 or now - state['last'] < 45 or
                            known_turn==turn and now-since < 8):
                return False
            state['calls'].add(call)
            state['words'].add(digest)
            state['last'] = now
            state['closed'] = not working
            self.pending.put_nowait((key, call, version, now, line))
            return True
