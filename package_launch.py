"""Launch the Store executable with its package identity and private CDP pipes."""

import _winapi as win
import ctypes
from ctypes import wintypes
import json
import msvcrt
import os
from pathlib import Path
import subprocess
import sys
import time


FAMILY = 'OpenAI.Codex_2p2nqsd0c76g0'
APP_ID = 'App'
OFFICIAL_ENTRY = f'shell:AppsFolder\\{FAMILY}!{APP_ID}'
KERNEL = ctypes.WinDLL('kernel32', use_last_error=True)
KERNEL.GetPackageFamilyName.argtypes = [wintypes.HANDLE, ctypes.POINTER(wintypes.UINT), wintypes.LPWSTR]
KERNEL.GetCurrentPackagePath.argtypes = [ctypes.POINTER(wintypes.UINT), wintypes.LPWSTR]
KERNEL.ResumeThread.argtypes = [wintypes.HANDLE]
KERNEL.ResumeThread.restype = wintypes.DWORD


class PackageLaunchError(RuntimeError):
    pass


def package_string(api, *args):
    length = wintypes.UINT()
    result = api(*args, ctypes.byref(length), None)
    if result != 122 or not length.value:
        raise PackageLaunchError(f'package identity unavailable ({result})')
    buffer = ctypes.create_unicode_buffer(length.value)
    result = api(*args, ctypes.byref(length), buffer)
    if result:
        raise PackageLaunchError(f'package identity unavailable ({result})')
    return buffer.value


class PackageProcess:
    def __init__(self, handle):
        self.handle = handle

    def poll(self):
        if win.WaitForSingleObject(self.handle, 0) == win.WAIT_TIMEOUT:
            return None
        return win.GetExitCodeProcess(self.handle)

    def close(self):
        win.CloseHandle(self.handle)

    def terminate(self):
        win.TerminateProcess(self.handle, 1)

    def wait(self, timeout):
        if win.WaitForSingleObject(self.handle, int(timeout * 1000)) == win.WAIT_TIMEOUT:
            raise subprocess.TimeoutExpired('Codex', timeout)


def activate(handles, profile=None):
    """Start the short-lived package-side worker with the same user's token."""
    read_fd, write_fd = os.pipe()
    try:
        source_handles = [*handles, msvcrt.get_osfhandle(write_fd)]
        arguments = ['-I', '-B', str(Path(__file__).resolve()), str(os.getpid()), *map(str, source_handles)]
        if profile is not None:
            arguments.append(str(profile))
        script = r"""
$ErrorActionPreference='Stop'
$env:PSModulePath="$PSHOME\Modules;"+$env:PSModulePath
Invoke-CommandInDesktopPackage -PackageFamilyName 'OpenAI.Codex_2p2nqsd0c76g0' -AppId 'App' `
  -Command $env:SUNROOM_PACKAGE_PYTHON -Args $env:SUNROOM_PACKAGE_ARGS -PreventBreakaway | Out-Null
"""
        shell = Path(os.environ['SystemRoot']) / 'System32/WindowsPowerShell/v1.0/powershell.exe'
        try:
            subprocess.run([str(shell), '-NoProfile', '-NonInteractive', '-Command', script], check=True,
                           env={**os.environ, 'SUNROOM_PACKAGE_PYTHON': sys.executable,
                                'SUNROOM_PACKAGE_ARGS': subprocess.list2cmdline(arguments)},
                           creationflags=subprocess.CREATE_NO_WINDOW, timeout=18, capture_output=True)
        except (OSError, subprocess.SubprocessError) as error:
            raise PackageLaunchError('Windows could not activate the Store package') from error
        deadline = time.monotonic() + 12
        while time.monotonic() < deadline:
            count, _ = win.PeekNamedPipe(msvcrt.get_osfhandle(read_fd))
            if count:
                status = json.loads(os.read(read_fd, min(count, 4096)))
                if 'handle' in status:
                    return PackageProcess(status['handle'])
                raise PackageLaunchError(status['error'])
            time.sleep(0.05)
        raise PackageLaunchError('the package-side launcher did not respond')
    finally:
        os.close(read_fd)
        os.close(write_fd)


def start_child(exe, pipe_handles, parent, receipt, profile=None):
    args = [str(exe), '--remote-debugging-pipe',
            '--remote-debugging-io-pipes=' + ','.join(map(str, pipe_handles))]
    startup = subprocess.STARTUPINFO(lpAttributeList={'handle_list': pipe_handles})
    env = {key: value for key, value in os.environ.items() if not key.startswith('SUNROOM_PACKAGE_')}
    if profile is not None:
        env = {key: value for key, value in env.items() if not key.upper().startswith(('CODEX_', 'OPENAI_', 'ELECTRON_'))}
        env.update(CODEX_ELECTRON_USER_DATA_PATH=str(profile), CODEX_HOME=str(profile.parent / 'home'))
        args.append('--user-data-dir=' + str(profile))
        startup.dwFlags |= subprocess.STARTF_USESHOWWINDOW
        startup.wShowWindow = subprocess.SW_HIDE
    create_suspended = 0x00000004
    process, thread, _, _ = win.CreateProcess(str(exe), subprocess.list2cmdline(args), None, None,
                                             True, create_suspended, env, str(exe.parent), startup)
    try:
        if package_string(KERNEL.GetPackageFamilyName, process) != FAMILY:
            raise PackageLaunchError('the Codex process did not receive the Store package identity')
        handle = win.DuplicateHandle(win.GetCurrentProcess(), process, parent, 0, False,
                                     win.DUPLICATE_SAME_ACCESS)
        if KERNEL.ResumeThread(thread) == 0xFFFFFFFF:
            raise ctypes.WinError(ctypes.get_last_error())
        os.write(receipt, json.dumps({'handle': handle}).encode('ascii'))
    except BaseException:
        win.TerminateProcess(process, 1)
        raise
    finally:
        win.CloseHandle(thread)
        win.CloseHandle(process)


def package_worker(pid, source_read, source_write, source_receipt, profile=None):
    # Only the handshake and CDP handles cross processes. Preference writes stay in the normal launcher.
    parent = win.OpenProcess(win.PROCESS_DUP_HANDLE, False, pid)
    current = win.GetCurrentProcess()
    copied = []
    receipt = None
    try:
        receipt_handle = win.DuplicateHandle(parent, source_receipt, current, 0, False,
                                             win.DUPLICATE_SAME_ACCESS)
        receipt = msvcrt.open_osfhandle(receipt_handle, os.O_WRONLY | os.O_BINARY)
        if package_string(KERNEL.GetPackageFamilyName, current) != FAMILY:
            raise PackageLaunchError('the launcher did not receive the Store package identity')
        exe = Path(package_string(KERNEL.GetCurrentPackagePath)) / 'app' / 'ChatGPT.exe'
        for handle in (source_read, source_write):
            copied.append(win.DuplicateHandle(parent, handle, current, 0, True, win.DUPLICATE_SAME_ACCESS))
        start_child(exe, copied, parent, receipt, profile)
    except (OSError, PackageLaunchError) as error:
        if receipt is not None:
            os.write(receipt, json.dumps({'error': str(error)[:350]}, ensure_ascii=False).encode('utf-8'))
        else:
            raise
    finally:
        for handle in copied:
            win.CloseHandle(handle)
        if receipt is not None:
            os.close(receipt)
        win.CloseHandle(parent)


if __name__ == '__main__':
    profile = Path(sys.argv[5]) if len(sys.argv) == 6 else None
    package_worker(*map(int, sys.argv[1:5]), profile=profile)
