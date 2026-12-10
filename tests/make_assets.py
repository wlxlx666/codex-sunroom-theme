"""Build the two local neutral PNGs using only the Python standard library."""
from pathlib import Path
import struct
import zlib


def png(width, height, pixel):
    def chunk(kind, data):
        return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data))
    raw = b''.join(b'\0'+bytes(n for x in range(width) for n in pixel(x, y)) for y in range(height))
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', width, height, 8, 6, 0, 0, 0))
            + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))


def room(x, y):
    wave = 6 * (x // 16 % 2) if y > 396 else 0
    if x in range(70, 79) or x in range(458, 467) or y in range(68, 77) or y in range(542, 551):
        return 195, 186, 219, 192
    if 79 <= x < 458 and 77 <= y < 542:
        light = min(1, (y - 70) / 455)
        return round(170 + 64*light), round(208 + 20*light), 245, 214
    return 221-wave, 217-wave, 237-wave, 185


def dot(x, y):
    radius = (x-31.5)**2+(y-31.5)**2
    if radius > 27**2:
        return 0, 0, 0, 0
    if radius > 24**2:
        return 127, 105, 183, 255
    if abs(x-32)<=1 or abs(y-32)<=1:
        return 190, 175, 227, 255
    return 218, 233, 249, 255


if __name__ == '__main__':
    root = Path(__file__).resolve().parents[1]
    for name, image in (('placeholder.png', png(536, 640, room)), ('mascot.png', png(64, 64, dot))):
        (root / name).write_bytes(image)
