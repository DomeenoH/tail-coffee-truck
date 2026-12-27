"""把 assets/art 里的官方立绘裁边、缩小、压成游戏用的 PNG，输出到 project/assets/art。

平台打包可能剔除 .webp，所以统一转 PNG。原图不改动。
用法：pip install pillow numpy scipy && python3 tools/build_art.py
"""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import label

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "assets/art/mascot/official"
OUT = ROOT / "project/assets/art"

# 名字: (原图, 裁剪框, 输出高度)。裁剪框为 None 时按透明边自动裁。
ART = {
    "calm": ("status-pointing.webp", None, 400),
    "happy": ("status-success.webp", None, 400),
    "panic": ("status-sad.webp", None, 400),
    "angry": ("qr-gotcha-angry-dog.png", None, 460),
    "cheer": ("mascot-cheer.png", None, 460),
    "walk": ("portrait-walk.webp", None, 300),
    "machine": ("mascot-machine-paused.png", (505, 430, 1010, 880), 260),
    "truck": ("truck-open-v2.png", None, 291),
}


def largest_part(im):
    """只留面积最大的一块，去掉裁剪框里混进来的碎片。"""
    a = np.array(im)
    parts, _ = label(a[..., 3] > 8)
    sizes = np.bincount(parts.ravel())
    sizes[0] = 0
    a[parts != sizes.argmax()] = 0
    return Image.fromarray(a)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    total = 0
    for name, (file, box, height) in ART.items():
        im = Image.open(SRC / file).convert("RGBA")
        if box:
            im = largest_part(im.crop(box))
        im = im.crop(im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox())
        if im.height > height:
            im = im.resize((round(im.width * height / im.height), height), Image.LANCZOS)
        path = OUT / f"{name}.png"
        im.quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(path, optimize=True)
        total += path.stat().st_size
        print(f"{name:8s} {im.width}x{im.height} {path.stat().st_size / 1024:.0f} KB")
    print(f"合计 {total / 1024:.0f} KB")


if __name__ == "__main__":
    main()
