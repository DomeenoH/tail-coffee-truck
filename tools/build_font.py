"""按源码里实际用到的字裁剪字体，输出 project/fonts/TailRounded.ttf。改了文案后要重跑。

字体源：Resource Han Rounded CN Bold（SIL OFL 1.1）
https://github.com/CyanoHao/Resource-Han-Rounded/releases/tag/v0.990
用法：pip install fonttools && python3 tools/build_font.py <ResourceHanRoundedCN-Bold.ttf>
"""
import sys
from pathlib import Path

from fontTools import subset

ROOT = Path(__file__).resolve().parent.parent / "project"
sources = [ROOT / "main.js", *sorted((ROOT / "src").glob("*.js")), *sorted((ROOT / "scenes").glob("*.js")), *sorted((ROOT.parent / "bili").glob("*.js"))]
chars = {chr(c) for c in range(0x20, 0x7F)}
for path in sources:
    chars |= {c for c in path.read_text("utf8") if ord(c) > 0x7F}

options = subset.Options()
options.layout_features = ["kern"]
options.hinting = False
font = subset.load_font(sys.argv[1], options)
missing = sorted(c for c in chars if ord(c) not in font.getBestCmap())
sub = subset.Subsetter(options)
sub.populate(text="".join(chars))
sub.subset(font)
out = ROOT / "fonts/TailRounded.ttf"
subset.save_font(font, str(out), options)
print(f"{len(chars)} 字，{out.stat().st_size / 1024:.0f} KB，字体里没有的字：{missing}")
