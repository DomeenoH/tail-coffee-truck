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
    # 狂点用的短促声：咖啡是「咔滋」，奶泡是「噗」，都在 0.12 秒内收住
    knock = sweep(210, 120, 0.09) * decay(0.09, 45)
    save("coffee", mix(0.12, (0, knock, 1), (0.004, band(noise(0.09), 2400, 7000) * decay(0.09, 40), 0.55)), 0.6)
    save("milk", mix(0.12, (0, sweep(340, 820, 0.08) * env(int(SR * 0.08), 0.004, 0.05), 1), (0, band(noise(0.08), 900, 3600) * decay(0.08, 50), 0.4)), 0.55)
    save("unit", mix(0.4, (0, bell(1175, 0.35, 11), 0.8), (0.05, bell(1760, 0.33, 11), 0.9)), 0.55)
    # 催单：急促的三连敲
    save("hurry", mix(0.42, *[(d, bell(988, 0.12, 24), 0.9) for d in (0, 0.11, 0.22)]), 0.5)
    save("fever", mix(1.0, (0, sweep(260, 1300, 0.45) * env(int(SR * 0.45), 0.02, 0.1), 0.5), *[(0.4 + k * 0.06, bell(f, 0.5, 8), 0.7) for k, f in enumerate([1047, 1319, 1568, 2093])]), 0.6)
    save("star", mix(0.7, (0, bell(1319, 0.6, 7), 0.7), (0.07, bell(1976, 0.6, 6), 1)), 0.6)
    save("buy", mix(0.7, (0, band(noise(0.05), 1500, 6000) * decay(0.05, 80), 0.8), (0.05, bell(1319, 0.5, 9), 0.7), (0.12, bell(1760, 0.5, 8), 0.8)), 0.6)

    # 倒奶：咕嘟咕嘟，越倒音越高
    s = 0.8
    x = band(noise(s), 380, 1500) * 0.4 * env(int(SR * s), 0.08, 0.2)
    for i in range(9):
        f = 300 + i * 38 + rng.uniform(-20, 20)
        x += mix(s, (0.04 + i * 0.075, sweep(f, f * 1.5, 0.08) * env(int(SR * 0.08), 0.01, 0.05), 0.55))
    save("pour", x, 0.55)

    save("serve", mix(0.5, (0, band(noise(0.3), 700, 2600) * env(int(SR * 0.3), 0.12, 0.16), 0.5), (0.05, sweep(420, 980, 0.26) * env(int(SR * 0.26), 0.03, 0.15), 0.35)), 0.5)
    save("coin", mix(0.95, (0, bell(1568, 0.8, 7), 0.8), (0.075, bell(2093, 0.85, 6), 1), (0.15, bell(2637, 0.7, 8), 0.45)), 0.6)
    save("yay", mix(0.8, *[(i * 0.075, bell(f, 0.5, 8), 0.8) for i, f in enumerate([784, 988, 1175, 1568])]), 0.5)
    for k, f in enumerate([523, 587, 659, 784, 880, 1047, 1175, 1319], 1):
        save(f"combo{k}", mix(0.6, (0, bell(f, 0.5, 8), 0.8), (0.07, bell(f * 1.5, 0.5, 8), 0.7), (0.14, bell(f * 2, 0.45, 8), 0.45)), 0.5)
    save("tap", mix(0.12, (0, sweep(520, 760, 0.07) * env(int(SR * 0.07), 0.004, 0.05), 1)), 0.4)
    save("wrong", mix(0.34, (0, sweep(330, 262, 0.13) * env(int(SR * 0.13), 0.01, 0.07), 1), (0.14, sweep(262, 220, 0.16) * env(int(SR * 0.16), 0.01, 0.1), 0.9)), 0.4)
    # 门铃：有客人来了
    save("ring", mix(0.9, (0, bell(1319, 0.7, 7), 0.8), (0.13, bell(1047, 0.75, 6), 0.8)), 0.38)
    save("poof", mix(0.42, (0, sweep(260, 900, 0.12) * decay(0.12, 14), 0.8), (0.03, band(noise(0.35), 600, 4200) * decay(0.35, 13), 0.6)), 0.5)
    save("sad", mix(0.75, (0, sweep(440, 392, 0.22) * env(int(SR * 0.22), 0.02, 0.1), 0.8), (0.24, sweep(370, 262, 0.42) * env(int(SR * 0.42), 0.02, 0.25), 0.8)), 0.42)
    save("done", mix(2.3, *[(d, bell(f, 1.3, 4), 0.7) for d, f in [(0, 523), (0.13, 659), (0.26, 784), (0.42, 1047), (0.62, 784), (0.76, 1047), (0.9, 1319)]]), 0.55)

    # 特殊客人登场：一记重拍加金属擦响
    hit = sweep(190, 48, 0.3) * decay(0.3, 11)
    save("clash", mix(0.9, (0, hit, 1), (0, band(noise(0.7), 2600, 9000) * decay(0.7, 7), 0.45), (0.1, bell(880, 0.6, 8), 0.3), (0.16, bell(1319, 0.6, 8), 0.35)), 0.6)
    # 小车开过：突突突，先近后远
    x = t(0.9)
    putt = low(np.sign(np.sin(2 * np.pi * 46 * x)) * (0.6 + 0.4 * np.sin(2 * np.pi * 11.5 * x)) + 0.3 * noise(0.9), 420)
    save("engine", putt * np.sin(np.pi * np.clip(x / 0.9, 0, 1)) ** 0.7, 0.5)


def music(name, bpm, shift):
    """催命小调：四拍踩点的底鼓、八分贝斯、反拍和弦。尾音叠回开头，循环无缝。"""
    beat = 60 / bpm
    chords = [(45, [60, 64, 69]), (45, [60, 64, 69]), (41, [60, 65, 69]), (43, [59, 62, 67]), (45, [60, 64, 69]), (48, [60, 64, 67]), (41, [60, 65, 69]), (40, [59, 64, 68])]
    melody = [
        [(0, 76), (0.5, 76), (1.5, 74), (2, 72), (3, 74)], [(0, 76), (1, 81), (2, 79), (3, 76)], [(0, 77), (0.5, 77), (1.5, 76), (2, 72), (3, 69)], [(0, 74), (1, 79), (2, 78), (2.5, 79)],
        [(0, 81), (0.5, 81), (1.5, 79), (2, 76), (3, 79)], [(0, 84), (1, 83), (2, 79), (3, 76)], [(0, 77), (0.5, 79), (1, 81), (2, 84), (3, 81)], [(0, 80), (1, 83), (2, 88), (3, 83)],
    ]
    n = int(SR * len(chords) * 4 * beat)
    left, right = np.zeros(n + SR * 2), np.zeros(n + SR * 2)

    def put(at, sig, gain, pan=0.5):
        i = int(SR * at)
        left[i : i + len(sig)] += sig * gain * (1 - pan)
        right[i : i + len(sig)] += sig * gain * pan

    def tone(m, sec, k):
        x = t(sec)
        f = 440 * 2 ** ((m + shift - 69) / 12)
        return sum(np.sin(2 * np.pi * f * h * x) / h**1.5 for h in range(1, 6)) * np.exp(-x * k) * np.minimum(1, x / 0.004)

    kick = sweep(150, 46, 0.16) * decay(0.16, 16)
    snare = band(noise(0.12), 1300, 5200) * decay(0.12, 30)
    hat = band(noise(0.04), 6000, 12000) * decay(0.04, 95)
    for bar, (root, notes) in enumerate(chords):
        base = bar * 4 * beat
        for b in range(4):
            put(base + b * beat, kick, 0.6)
            put(base + (b + 0.5) * beat, hat, 0.2, 0.62)
            if b % 2:
                put(base + b * beat, snare, 0.26, 0.48)
            for e in (0, 0.5):
                put(base + (b + e) * beat, tone(root + (12 if e else 0), 0.24, 9), 0.34)
            for m in notes:
                put(base + (b + 0.5) * beat, tone(m, 0.2, 14), 0.08, 0.34)
        for pos, m in melody[bar]:
            put(base + pos * beat, tone(m, 0.5, 6), 0.19, 0.6)
    for ch in (left, right):
        ch[: SR * 2] += ch[n:]
    save(name, left[:n], 0.5, 96, right[:n])


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    effects()
    music("bgm", 138, 0)
    music("rush", 170, 2)
