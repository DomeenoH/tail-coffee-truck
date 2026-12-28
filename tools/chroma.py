"""抠掉纯洋红或纯绿背景：按背景色反解透明度和前景色，边缘不留色溢。"""
import numpy as np
from PIL import Image
from scipy.ndimage import binary_dilation, distance_transform_edt, label


def spill(a, green):
    """像素里背景色的成分，0 到 255。"""
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    return np.clip(g - np.maximum(r, b) if green else np.minimum(r, b) - g, 0, 255)


def cutout(path):
    a = np.array(Image.open(path).convert("RGB")).astype(float)
    back = np.median(a[:12].reshape(-1, 3), axis=0)
    green = back[1] > 200
    key = spill(a, green) / spill(back[None], green)[0]
    # 只处理和背景连着的像素，以及颜色几乎就是背景的洞；紫色眼睛之类留着不动。
    parts, _ = label(key > 0.12)
    hit = np.unique(parts[key > 0.6])
    near = binary_dilation(np.isin(parts, hit[hit > 0]), iterations=3)
    alpha = np.where(near, 1 - np.clip((key - 0.04) / 0.5, 0, 1), 1.0)
    # 半透明边缘的颜色取最近的实心像素，描边不发粉也不发绿。
    solid = alpha > 0.97
    index = distance_transform_edt(~solid, return_distances=False, return_indices=True)
    rgb = np.where(solid[..., None], a, a[tuple(index)])
    over = np.where(near, spill(rgb, green), 0)
    for c in (1,) if green else (0, 2):
        rgb[..., c] -= over
    return Image.fromarray(np.dstack([rgb, alpha * 255]).round().astype("uint8"), "RGBA")
