"""在临时目录验证可选补图，不覆盖工程内的图集。"""
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import build_art as art


class Icons(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)

    def test_sheets_and_override(self):
        self.assertEqual(art.extra_icons(self.root), {})
        for group, part, cols, names in art.EXTRA:
            keys = names.split()
            sheet = Image.new("RGBA", (cols * 80, len(keys) // cols * 80))
            for i in range(len(keys)):
                x, y = i % cols * 80, i // cols * 80
                sheet.paste((100 + i, 40, 20, 255), (x + 12, y + 12, x + 68, y + 68))
            sheet.save(self.root / f"icons-{group}-{part}.png")
        single = self.root / "icons/card/tray.png"
        single.parent.mkdir(parents=True)
        tile = Image.new("RGB", (80, 80), "magenta")
        tile.paste((20, 40, 80), (12, 20, 68, 60))
        tile.save(single)
        extra = art.extra_icons(self.root)
        self.assertEqual(extra["card/tray"].size, (144, 103))
        self.assertEqual(extra["upgrade/tray"].size, (144, 144))
        self.assertEqual(extra["weather/feast"].getpixel((72, 72))[0], 104)
        self.assertEqual(extra["card/dice"].getpixel((72, 72))[0], 105)

        # 跨语言核对实际键名与分组，支持后续分批补图。
        script = """
          import { CARDS, EVENTS, UPGRADES } from './project/src/rogue.js';
          import { FRAMES } from './project/src/frames.js';
          import { iconKey } from './project/src/glyphs.js';
          const all = [CARDS, UPGRADES, EVENTS].flatMap((group, i) =>
            Object.keys(group).map(key => iconKey(key, i === 1 ? 'upgrade' : undefined)));
          console.log(JSON.stringify([all, Object.keys(FRAMES).filter(k => FRAMES[k][0] === 'icons')]));
        """
        all_keys, current = json.loads(subprocess.check_output(
            ["node", "--input-type=module", "-e", script], cwd=ROOT))
        self.assertCountEqual(set(current) | extra.keys(), all_keys)
        self.assertEqual(len(extra), 32)
        cells = {key: Image.new("RGBA", (144, 144)) for key in current}
        with patch.object(art, "OUT", self.root), patch.object(art, "frames", {}):
            art.pack_icons({**cells, **extra})
            with Image.open(self.root / "icons.png") as atlas:
                self.assertLessEqual(max(atlas.size), 2048)
                self.assertCountEqual(art.frames, all_keys)
                for _, x, y, w, h in art.frames.values():
                    self.assertLessEqual(x + w, atlas.width)
                    self.assertLessEqual(y + h, atlas.height)

    def test_reject_empty_or_opaque(self):
        single = self.root / "icons/weather/rain.png"
        single.parent.mkdir(parents=True)
        for color, error in [("white", "背景"), ((0, 0, 0, 0), "weather/rain")]:
            Image.new("RGBA", (80, 80), color).save(single)
            with self.assertRaisesRegex(ValueError, error):
                art.extra_icons(self.root)


if __name__ == "__main__":
    unittest.main()
