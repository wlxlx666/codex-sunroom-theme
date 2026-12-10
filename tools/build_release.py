"""Build the Windows install ZIP from a strict, public-file allowlist."""
import hashlib
import json
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
EXTRAS = (
    '.gitignore', 'README.md', 'third-party.md', 'runtime.json', 'manage.py',
    'docs/guide.md', 'docs/gallery/cover.webp', 'docs/gallery/day.webp', 'docs/gallery/night.webp',
    'tests/install_check.py', 'tests/make_assets.py', 'tests/performance_check.py',
    'tests/runtime_check.py', 'tests/settings_check.py', 'tests/smoke.py', 'tests/whisper_check.py',
    'tools/build_release.py',
)


def release_files():
    manifest = json.loads((ROOT / 'runtime.json').read_bytes())
    if not re.fullmatch(r'[\w.-]+', manifest['version'], re.ASCII):
        raise ValueError('Invalid release version')
    files = {}
    for name, checksum in manifest['files'].items():
        if (not re.fullmatch(r'[a-z0-9][a-z0-9_.-]*', name, re.I | re.ASCII)
                or name.lower() in {'fonts.v1.json', 'state.txt', 'local-art.png', 'fontpack.json'}):
            raise ValueError(f'Unsafe runtime path: {name}')
        files[name] = (ROOT / name).read_bytes()
        if hashlib.sha256(files[name]).hexdigest() != checksum:
            raise ValueError(f'Runtime checksum mismatch: {name}')
    for name in EXTRAS:
        files[name] = (ROOT / name).read_bytes()
    return manifest['version'], files


def main():
    version, files = release_files()
    destination = ROOT / 'dist'
    destination.mkdir(exist_ok=True)
    prefix = f'Sunroom-{version}'
    archive = destination / f'{prefix}-win64.zip'
    with ZipFile(archive, 'w') as out:
        for name, data in sorted(files.items()):
            out.writestr(ZipInfo(f'{prefix}/{name}'), data, compress_type=ZIP_DEFLATED, compresslevel=9)
    with ZipFile(archive) as built:
        if built.testzip() is not None or any(built.read(f'{prefix}/{n}') != b for n, b in files.items()):
            raise ValueError('ZIP verification failed')
    checksum = hashlib.sha256(archive.read_bytes()).hexdigest()
    archive.with_suffix('.zip.sha256').write_text(f'{checksum}  {archive.name}\n', encoding='ascii')
    print(f'{archive.name}: {len(files)} files, SHA-256 {checksum}')


if __name__ == '__main__':
    main()
