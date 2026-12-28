"""把 assets/art 的原图抠图、切片、对齐、压缩，输出到 project/assets/art，并生成 project/src/frames.js。

原图不改动。平台打包可能剔除 .webp，所以只出 PNG 和 JPG。
用法：pip install pillow numpy scipy imagequant && python3 tools/build_art.py
"""
from pathlib import Path

import imagequant
from PIL import Image

from chroma import cutout

ROOT = Path(__file__).resolve().parent.parent
GEN = ROOT / "assets/art/gen"
OUT = ROOT / "project/assets/art"
frames = {}

# 店长和小车是店主给的透明底原图：名字: (原图, 输出高度)
KEEPER = {"calm": ("tail-normal", 400), "happy": ("tail-victory", 400), "sad": ("tail-sad", 400), "side": ("tail-truck-side", 300)}
GUESTS = ["guest-cat", "guest-cat-cow", "guest-cat-blue", "guest-dog-shiba", "guest-dog-collie", "guest-dog-corgi",
          "guest-dragon-teal", "guest-dragon-red", "guest-dragon-cream", "npc-shixian", "npc-xingsui", "npc-xuebicheng", "npc-ruilin"]
# 四格的中轴和底边（原图像素）。13 位顾客同一个模板，腰部切口都对到同一条线。
POSES = {"calm": (527, 935), "tired": (1524, 953), "angry": (527, 1935), "happy": (1524, 1935)}
COFFEE = {"idle": (533, 967), "down": (1515, 967), "up": (533, 1955), "fever": (1515, 1955)}
MILK = {"idle": (564, 909), "down": (1541, 909), "up": (564, 1931), "fever": (1541, 1931)}


def box_of(im):
    return im.getchannel("A").point(lambda a: 255 if a > 24 else 0).getbbox()


def save(name, im):
    path = OUT / f"{name}.png"
    imagequant.quantize_pil_image(im, dithering_level=0.6, max_colors=256).save(path, optimize=True)
    print(f"{name:20s} {im.width}x{im.height} {path.stat().st_size / 1024:.0f} KB")


def pack(sheet, cells):
    """横着拼成一张，格子之间留 2 像素，避免缩放时串色。"""
    out = Image.new("RGBA", (sum(im.width + 2 for im in cells.values()), max(im.height for im in cells.values())))
    x = 0
    for name, im in cells.items():
        out.paste(im, (x, 0))
        frames[name] = [sheet, x, 0, im.width, im.height]
        x += im.width + 2
    save(sheet, out)


def poses(sheet, marks, half, tall, scale):
    im = cutout(GEN / f"{sheet}.jpeg")
    size = (round(half * 2 * scale), round(tall * scale))
    pack(sheet, {f"{sheet}/{key}": im.crop((x - half, y - tall, x + half, y)).resize(size, Image.LANCZOS) for key, (x, y) in marks.items()})


def grid(sheet, cols, rows, names, fit):
    """按网格切开、裁掉空白，再用 fit(名字, 图) 定大小。"""
    im = cutout(GEN / f"{sheet}.jpeg")
    w, h = im.width / cols, im.height / rows
    for i, name in enumerate(names):
        c, r = i % cols, i // cols
        cell = im.crop((round(c * w), round(r * h), round((c + 1) * w), round((r + 1) * h)))
        yield name, fit(name, cell.crop(box_of(cell)))


def by_width(width):
    return lambda name, im: im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)


def by_side(side):
    return lambda name, im: im.resize([max(1, round(v * side / max(im.size))) for v in im.size], Image.LANCZOS)


def scaled(k):
    return lambda name, im: im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)


# 可选补图。按行从左到右；单图与整版同时存在时单图优先。
EXTRA = [
    ("card", "a", 3, "chain opener latteart black spark dice"),
    ("card", "b", 3, "tray candy overheat vip twin frost"),
    ("card", "c", 3, "auto interest allin"),
    ("upgrade", "a", 3, "grinder jug shelf stool purse fan"),
    ("upgrade", "b", 3, "tray charm belt shuffle clover gift"),
    ("weather", "a", 5, "rain snow bloom night feast"),
]


def extra_icons(root):
    result = {}
    for group, part, cols, keys in EXTRA:
        names = keys.split()
        rows = len(names) // cols
        source = root / f"icons-{group}-{part}"
        sheet = None
        for ext in (".png", ".jpeg", ".jpg"):
            file = source.with_suffix(ext)
            if file.exists():
                sheet = read_icon(file)
                break
        for i, key in enumerate(names):
            single = root / "icons" / group / f"{key}.png"
            if single.exists():
                cell = read_icon(single)
            elif sheet is not None:
                x, y = i % cols, i // cols
                w, h = sheet.width / cols, sheet.height / rows
                cell = sheet.crop((round(x*w), round(y*h), round((x+1)*w), round((y+1)*h)))
            else:
                continue
            box = box_of(cell)
            if not box:
                raise ValueError(f"{single.name if single.exists() else source.name} 空格 {group}/{key}")
            name = f"{group}/{key}"
            result[name] = by_side(144)(name, cell.crop(box))
    return result


def read_icon(path):
    im = Image.open(path).convert("RGBA")
    if im.getchannel("A").getextrema()[0] < 255:
        return im
    r, g, b, _ = im.getpixel((0, 0))
    if max(g - max(r, b), min(r, b) - g) < 100:
        raise ValueError(f"{path.name} 请使用透明、纯洋红或纯绿背景")
    return cutout(path)


def pack_icons(icons):
    # 仍然使用 art.js 已有的 icons.png 路径。没有补图时保持原图集布局。
    if sum(im.width + 2 for im in icons.values()) <= 2048:
        return pack("icons", icons)
    stride, cols = 146, 12
    out = Image.new("RGBA", (stride * cols, stride * ((len(icons) + cols - 1) // cols)))
    for i, (name, im) in enumerate(icons.items()):
        x, y = i % cols * stride, i // cols * stride
        out.paste(im, (x, y))
        frames[name] = ["icons", x, y, im.width, im.height]
    save("icons", out)


def main():
    extras = extra_icons(GEN)  # 换图不合规时，先报错，不覆盖既有产物。
    OUT.mkdir(parents=True, exist_ok=True)
    for name, (file, height) in KEEPER.items():
        im = Image.open(GEN / f"{file}.png").convert("RGBA")
        im = im.crop(box_of(im))
        save(name, im.resize((round(im.width * height / im.height), height), Image.LANCZOS))
    truck = cutout(GEN / "truck.jpeg")
    save("truck", by_width(760)("truck", truck.crop(box_of(truck))))
    for name, width in (("bg-park", 860), ("counter", 800)):
        im = Image.open(GEN / f"{name}.jpeg").convert("RGB")
        im.resize((width, round(im.height * width / im.width)), Image.LANCZOS).save(OUT / f"{name}.jpg", quality=82, optimize=True, progressive=False)
    for name in GUESTS:
        poses(name, POSES, 450, 860, 0.3)
    poses("machine-coffee", COFFEE, 480, 920, 0.36)
    poses("machine-milk", MILK, 440, 940, 0.36)
    cups = ["americano", "latte", "cocoa", "strong", "beans", "foam"]
    pack("drinks", dict(grid("drinks", 3, 2, cups, by_width(96))))
    panels = ["slot", "slot-hot", "key", "key-off", "red", "blue"]
    pack("panels", dict(grid("ui-panels", 3, 2, panels, scaled(0.3))))
    pack("fx", dict(grid("fx", 3, 2, ["coin", "coins", "splash-coffee", "splash-milk", "heart", "star"], by_side(96))))
    # 金卡外面有闪光，按普通卡的框裁，拉伸时四角才对得上。
    boards = cutout(GEN / "ui-boards.jpeg")
    at = {"bubble": (80, 208, 752, 758), "bubble-late": (912, 208, 1584, 758), "board": (1744, 227, 2415, 696),
          "card": (81, 975, 751, 1457), "card-gold": (913, 975, 1583, 1457), "button": (1744, 1012, 2416, 1419)}
    pack("boards", {name: scaled(0.4)(name, boards.crop(box)) for name, box in at.items()})
    icons = {}
    for sheet, cols, rows, names in (("cards-rub", 3, 2, ["quick", "overtime", "third", "fresh", "keep", "helper"]),
                                     ("cards-guest", 2, 2, ["extra", "calm", "sweet", "lucky"]), ("cards-gamble", 3, 1, ["bulk", "blaze", "greed"])):
        icons.update({f"card/{key}": im for key, im in grid(sheet, cols, rows, names, by_side(144))})
    icons.update(extras)
    pack_icons(icons)
    rows = "".join(f"  '{name}': ['{f[0]}', {f[1]}, {f[2]}, {f[3]}, {f[4]}],\n" for name, f in frames.items())
    (ROOT / "project/src/frames.js").write_text(f"// 由 tools/build_art.py 生成，不要手改。名字: [图, x, y, 宽, 高]\nexport const FRAMES = {{\n{rows}}};\n", "utf8")
    print(f"合计 {sum(p.stat().st_size for p in OUT.iterdir()) / 1024:.0f} KB，{len(frames)} 格")


if __name__ == "__main__":
    main()
