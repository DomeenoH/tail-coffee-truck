"""离线合成全部音效和背景音乐，输出 44.1 kHz MP3 到 project/assets/sfx。

平台禁止运行时合成声音，所以声音都在这里做好。原创合成，无采样素材。
用法：pip install numpy scipy lameenc && python3 tools/build_audio.py
"""
from pathlib import Path

import lameenc
import numpy as np
from scipy.signal import butter, sosfilt

SR = 44100
OUT = Path(__file__).resolve().parent.parent / "project/assets/sfx"
rng = np.random.default_rng(7)


def t(sec):
    return np.arange(int(SR * sec)) / SR


def noise(sec):
    return rng.standard_normal(int(SR * sec))


def band(x, lo, hi):
    return sosfilt(butter(2, [lo, hi], "band", fs=SR, output="sos"), x)


def low(x, hz):
    return sosfilt(butter(2, hz, "low", fs=SR, output="sos"), x)


def env(n, attack, release):
    e = np.ones(n)
    a, r = int(SR * attack), int(SR * release)
    e[:a] = np.linspace(0, 1, a)
    e[-r:] *= np.linspace(1, 0, r) ** 1.5
    return e


def decay(sec, k):
    return np.exp(-t(sec) * k)


def bell(freq, sec, k=7.0):
    x = t(sec)
    tone = np.sin(2 * np.pi * freq * x) + 0.45 * np.sin(2 * np.pi * freq * 2.76 * x) * np.exp(-x * 9)
    tone += 0.2 * np.sin(2 * np.pi * freq * 5.4 * x) * np.exp(-x * 18)
    return tone * decay(sec, k)


def sweep(f0, f1, sec):
    freq = f0 * (f1 / f0) ** (t(sec) / sec)
    return np.sin(2 * np.pi * np.cumsum(freq) / SR)


def mix(total, *parts):
    out = np.zeros(int(SR * total))
    for start, sig, gain in parts:
        i = int(SR * start)
        seg = sig[: len(out) - i]
        out[i : i + len(seg)] += seg * gain
    return out


def save(name, x, peak=0.7, kbps=64, stereo=None):
    y = np.stack([x, x if stereo is None else stereo], 1) if stereo is not None else x[:, None]
    y = y / np.max(np.abs(y)) * peak
    enc = lameenc.Encoder()
    enc.set_bit_rate(kbps)
    enc.set_in_sample_rate(SR)
    enc.set_channels(y.shape[1])
    enc.set_quality(2)
    data = enc.encode((y * 32767).astype(np.int16).tobytes()) + enc.flush()
    (OUT / f"{name}.mp3").write_bytes(data)
    print(f"{name:8s} {len(data) / 1024:6.1f} KB  {len(x) / SR:.2f}s")


def effects():
    # 萃取：滋滋的蒸汽 + 细流 + 低沉的泵
    s = 1.0
    hiss = band(noise(s), 2600, 7800) * (0.55 + 0.45 * np.sin(2 * np.pi * 27 * t(s)) ** 2)
    pump = np.sin(2 * np.pi * 58 * t(s)) * 0.5 + low(noise(s), 240) * 0.8
    drip = band(noise(s), 700, 1500) * np.linspace(0.2, 1, int(SR * s))
    save("brew", (hiss * 0.55 + pump * 0.35 + drip * 0.5) * env(int(SR * s), 0.05, 0.22), 0.5)

    # 奶泡：噗噗噗的小气泡
    s = 0.85
    x = band(noise(s), 900, 3600) * 0.16 * env(int(SR * s), 0.04, 0.2)
    for i in range(15):
        f = rng.uniform(210, 420)
        x += mix(s, (0.02 + i * 0.052, sweep(f, f * 1.9, 0.055) * env(int(SR * 0.055), 0.004, 0.04), rng.uniform(0.5, 1)))
    save("froth", x, 0.55)

    # 倒奶：咕嘟咕嘟，越倒音越高
    s = 0.8
    x = band(noise(s), 380, 1500) * 0.4 * env(int(SR * s), 0.08, 0.2)
    for i in range(9):
        f = 300 + i * 38 + rng.uniform(-20, 20)
        x += mix(s, (0.04 + i * 0.075, sweep(f, f * 1.5, 0.08) * env(int(SR * 0.08), 0.01, 0.05), 0.55))
    save("pour", x, 0.55)

    click = band(noise(0.03), 1200, 6000) * decay(0.03, 160)
    save("lid", mix(0.3, (0, click, 0.9), (0, np.sin(2 * np.pi * 190 * t(0.12)) * decay(0.12, 34), 0.9), (0.07, click, 0.5), (0.07, bell(1250, 0.15, 30), 0.25)), 0.65)
    save("paw", mix(0.32, (0, sweep(300, 90, 0.14) * decay(0.14, 24), 1), (0.01, low(noise(0.06), 900) * decay(0.06, 60), 0.7), (0.09, bell(880, 0.2, 18), 0.28)), 0.65)
    save("serve", mix(0.5, (0, band(noise(0.3), 700, 2600) * env(int(SR * 0.3), 0.12, 0.16), 0.5), (0.05, sweep(420, 980, 0.26) * env(int(SR * 0.26), 0.03, 0.15), 0.35)), 0.5)
    save("coin", mix(0.95, (0, bell(1568, 0.8, 7), 0.8), (0.075, bell(2093, 0.85, 6), 1), (0.15, bell(2637, 0.7, 8), 0.45)), 0.6)
    save("yay", mix(0.8, *[(i * 0.075, bell(f, 0.5, 8), 0.8) for i, f in enumerate([784, 988, 1175, 1568])]), 0.5)
    save("tap", mix(0.12, (0, sweep(520, 760, 0.07) * env(int(SR * 0.07), 0.004, 0.05), 1)), 0.4)
    save("wrong", mix(0.34, (0, sweep(330, 262, 0.13) * env(int(SR * 0.13), 0.01, 0.07), 1), (0.14, sweep(262, 220, 0.16) * env(int(SR * 0.16), 0.01, 0.1), 0.9)), 0.4)
    # 门铃：有客人来了
    save("ring", mix(0.9, (0, bell(1319, 0.7, 7), 0.8), (0.13, bell(1047, 0.75, 6), 0.8)), 0.38)
    # 乌鸦：嘎嘎
    x = t(0.17)
    caw = np.tanh(3 * np.sin(2 * np.pi * np.cumsum(np.linspace(620, 430, len(x))) / SR) * (1 + 0.8 * np.sin(2 * np.pi * 74 * x)))
    caw = band(caw, 500, 3000) * env(len(x), 0.012, 0.08)
    save("crow", mix(0.5, (0, caw, 1), (0.23, caw, 0.8)), 0.42)
    save("poof", mix(0.42, (0, sweep(260, 900, 0.12) * decay(0.12, 14), 0.8), (0.03, band(noise(0.35), 600, 4200) * decay(0.35, 13), 0.6)), 0.5)
    save("sad", mix(0.75, (0, sweep(440, 392, 0.22) * env(int(SR * 0.22), 0.02, 0.1), 0.8), (0.24, sweep(370, 262, 0.42) * env(int(SR * 0.42), 0.02, 0.25), 0.8)), 0.42)
    save("done", mix(2.3, *[(d, bell(f, 1.3, 4), 0.7) for d, f in [(0, 523), (0.13, 659), (0.26, 784), (0.42, 1047), (0.62, 784), (0.76, 1047), (0.9, 1319)]]), 0.55)


def music():
    """慵懒的午后：C 大调七和弦，摇摆拨弦、软贝斯、沙锤，末尾留尾音叠回开头，循环无缝。"""
    beat = 60 / 92
    chords = [
        (48, [64, 67, 71, 76]), (45, [64, 67, 72, 76]), (50, [65, 69, 72, 77]), (43, [65, 69, 71, 74]),
        (48, [64, 67, 71, 74]), (52, [62, 67, 71, 76]), (53, [64, 69, 72, 77]), (43, [62, 65, 69, 74]),
    ]
    melody = {
        0: [(0, 79), (1.5, 76), (2, 79)], 1: [(0, 84), (1.5, 83), (2.5, 79)], 2: [(0.5, 77), (1.5, 81), (2.5, 84)],
        3: [(0, 83), (2, 79)], 4: [(0, 79), (1, 81), (1.5, 83), (2.5, 88)], 5: [(0, 86), (1.5, 83)],
        6: [(0.5, 84), (1.5, 81), (2.5, 77)], 7: [(0, 79), (1.5, 74), (2.5, 77)],
    }
    total = len(chords) * 4 * beat
    n = int(SR * total)
    left, right = np.zeros(n + SR * 3), np.zeros(n + SR * 3)

    def put(at, sig, gain, pan):
        i = int(SR * at)
        left[i : i + len(sig)] += sig * gain * (1 - pan)
        right[i : i + len(sig)] += sig * gain * pan

    def hz(m):
        return 440 * 2 ** ((m - 69) / 12)

    def pluck(m, sec=1.1):
        x = t(sec)
        f = hz(m)
        tone = sum(np.sin(2 * np.pi * f * k * x) * np.exp(-x * (3.2 + 2.4 * k)) / k**1.4 for k in range(1, 6))
        return tone * np.minimum(1, x / 0.004)

    def swing(pos):
        return pos * beat + (beat * 0.12 if pos % 1 else 0)

    for bar, (root, notes) in enumerate(chords):
        base = bar * 4 * beat
        for pos, m in [(0, root), (2.5, root + 7)]:
            x = t(0.75)
            put(base + swing(pos), (np.sin(2 * np.pi * hz(m) * x) + 0.25 * np.sin(4 * np.pi * hz(m) * x)) * np.exp(-x * 3.5) * np.minimum(1, x / 0.01), 0.42, 0.5)
        for k, pos in enumerate([0.5, 1, 1.5, 2.5, 3, 3.5]):
            put(base + swing(pos), pluck(notes[k % 4]), 0.17, 0.32)
        for pos, m in melody[bar]:
            put(base + swing(pos), bell(hz(m), 1.5, 3.6), 0.17, 0.66)
        for pos in np.arange(0, 4, 0.5):
            put(base + swing(pos), band(noise(0.05), 5000, 11000) * decay(0.05, 80), 0.07 if pos % 1 else 0.035, 0.6)
        for pos in (1, 3):
            put(base + swing(pos), band(noise(0.09), 1400, 4200) * decay(0.09, 55), 0.1, 0.45)
    for ch in (left, right):
        ch[: SR * 3] += ch[n:]
    save("bgm", left[:n], 0.5, 96, right[:n])


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    effects()
    music()
