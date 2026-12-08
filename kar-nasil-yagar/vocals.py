"""Sung Turkish vocals for "Kar nasıl yağar?".

Each word is spoken by an offline Turkish TTS voice (piper, tr_TR-dfki-medium), analysed with the
WORLD vocoder, split into syllables at the energy dips between its vowels, then re-timed so every
vowel lands on its note (consonants keep their natural length, the vowel is stretched) and re-pitched
to the melody with a soft glide and vibrato. A formant shift gives each character its own colour.

  python3 vocals.py            -> out/vox_<who>.wav (48 kHz mono stems) + out/mouth.json
"""
import json, os, sys, hashlib
import numpy as np
import soundfile as sf
import pyworld as pw
from scipy.signal import resample_poly
from piper_tts import PiperVoice, SynthesisConfig

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')
CACHE = os.path.join(OUT, '.tts-cache')
os.makedirs(CACHE, exist_ok=True)
SR_TTS = 22050
SR = 48000
FP = 5.0  # WORLD frame period, ms
score = json.load(open(os.path.join(OUT, 'score.json')))
DUR = score['DURATION']
voice = PiperVoice.load(os.path.join(HERE, 'voices', 'tr_TR-dfki-medium.onnx'))

# per character: formant shift (alpha > 1 = smaller, younger), pitch shift in semitones, breathiness
VOICE = {
    'gunes': dict(alpha=1.14, st=0, breath=0.0),
    'su': dict(alpha=1.20, st=0, breath=0.0),
    'bulut': dict(alpha=1.10, st=0, breath=0.05),
    'kar': dict(alpha=1.27, st=0, breath=0.0),
    'ruzgar': dict(alpha=1.16, st=0, breath=0.18),
    'toprak': dict(alpha=1.00, st=-12, breath=0.0),
    'ates': dict(alpha=1.15, st=0, breath=0.0),
    'simsek': dict(alpha=1.22, st=0, breath=0.0),
    'gokkusagi': dict(alpha=1.25, st=0, breath=0.0),
}
CHORUS = [dict(alpha=1.16, st=0, breath=0.0, gain=1.0, delay=0.0, cents=0),
          dict(alpha=1.30, st=0, breath=0.02, gain=0.65, delay=0.014, cents=6),
          dict(alpha=1.04, st=-12, breath=0.0, gain=0.38, delay=0.008, cents=-4)]

VOWELS = set('aeıioöuüAEIİOÖUÜ')


def tts(text, length_scale=1.0):
    key = hashlib.md5(f'{text}|{length_scale}'.encode()).hexdigest()
    f = os.path.join(CACHE, key + '.npy')
    if os.path.exists(f):
        return np.load(f)
    cfg = SynthesisConfig(length_scale=length_scale, noise_scale=0.5, noise_w_scale=0.6)
    x = np.concatenate([c.audio_float_array for c in voice.synthesize(text, syn_config=cfg)]).astype(np.float64)
    np.save(f, x)
    return x


def trim(x, thr=0.02):
    env = np.convolve(np.abs(x), np.ones(220) / 220, mode='same')
    idx = np.where(env > thr * env.max())[0]
    a, b = max(0, idx[0] - 700), min(len(x), idx[-1] + 400)
    return x[a:b]


def analyse(x):
    f0, t = pw.harvest(x, SR_TTS, f0_floor=60, f0_ceil=400, frame_period=FP)
    sp = pw.cheaptrick(x, f0, t, SR_TTS)
    ap = pw.d4c(x, f0, t, SR_TTS)
    return f0, sp, ap


def nuclei(sp, f0, n):
    """split a word's frames into n syllables at the dips between vowel-energy peaks"""
    nb = sp.shape[1]
    lo, hi = int(250 / (SR_TTS / 2) * nb), int(1100 / (SR_TTS / 2) * nb)
    e = np.log(sp[:, lo:hi].sum(1) + 1e-12)
    e = e - e.min()
    e *= (f0 > 0) * 0.7 + 0.3
    k = 7
    e = np.convolve(e, np.ones(k) / k, mode='same')
    F = len(e)
    peaks = []
    order = np.argsort(-e)
    mind = max(4, int(F / (n * 2.2)))
    for i in order:
        if all(abs(i - p) >= mind for p in peaks):
            peaks.append(int(i))
        if len(peaks) == n:
            break
    while len(peaks) < n:  # degenerate: spread evenly
        peaks = list(np.linspace(F * 0.15, F * 0.85, n).astype(int))
    peaks.sort()
    bounds = [0]
    for a, b in zip(peaks[:-1], peaks[1:]):
        bounds.append(a + int(np.argmin(e[a:b + 1])))
    bounds.append(F)
    # vowel core of each syllable: frames around the peak above 55% of it (and voiced)
    cores = []
    for i, p in enumerate(peaks):
        s0, s1 = bounds[i], bounds[i + 1]
        thr = e[p] * 0.6
        a = p
        while a > s0 and e[a - 1] > thr and f0[a - 1] > 0:
            a -= 1
        b = p
        while b < s1 - 1 and e[b + 1] > thr and f0[b + 1] > 0:
            b += 1
        cores.append((a, b + 1))
    return bounds, cores


def warp_word(x, notes, cfg, t_word):
    """returns (audio at SR, start time) for one word sung on its notes"""
    f0, sp, ap = analyse(x)
    n = len(notes)
    bounds, cores = nuclei(sp, f0, n)
    fr = FP / 1000.0
    # anchors: (src frame time, dst time)
    src, dst = [], []
    for i, nt in enumerate(notes):
        s0, (c0, c1), s1 = bounds[i], cores[i], bounds[i + 1]
        on = (c0 - s0) * fr
        on = min(on, 0.12)
        tail = min((s1 - c1) * fr, 0.10)
        T0, T1 = nt['t'], nt['t'] + nt['dur']
        if i == 0:
            src.append(s0 * fr); dst.append(T0 - on)
        src.append(c0 * fr); dst.append(T0)
        if i == n - 1:
            src.append(c1 * fr); dst.append(max(T0 + 0.05, T1 - tail))
            src.append(s1 * fr); dst.append(T1 if tail > 0 else T1)
        else:
            nxt = notes[i + 1]
            on2 = min((cores[i + 1][0] - bounds[i + 1]) * fr, 0.12)
            # the vowel holds until the next syllable's consonant starts
            end = nxt['t'] - on2 - tail
            src.append(c1 * fr); dst.append(max(T0 + 0.03, end))
            src.append(s1 * fr); dst.append(max(T0 + 0.04, nxt['t'] - on2))
    src = np.array(src); dst = np.array(dst)
    dst = np.maximum.accumulate(dst + np.arange(len(dst)) * 1e-4)
    d0, d1 = dst[0], dst[-1]
    tout = np.arange(d0, d1, fr)
    s_at = np.interp(tout, dst, src) / fr
    i0 = np.clip(np.floor(s_at).astype(int), 0, len(f0) - 1)
    i1 = np.clip(i0 + 1, 0, len(f0) - 1)
    w = (s_at - i0)[:, None]
    sp2 = sp[i0] * (1 - w) + sp[i1] * w
    ap2 = ap[i0] * (1 - w) + ap[i1] * w
    voiced = f0[np.clip(np.round(s_at).astype(int), 0, len(f0) - 1)] > 0
    # target pitch
    st = cfg.get('st', 0) + cfg.get('cents', 0) / 100.0
    tgt = np.zeros(len(tout))
    for j, t in enumerate(tout):
        cur = notes[0]
        for nt in notes:
            if t >= nt['t'] - 0.02:
                cur = nt
        tgt[j] = cur['midi'] + st
    # glide (one-pole on pitch) + vibrato that fades in on long notes
    sm = np.copy(tgt)
    a = np.exp(-fr / 0.028)
    for j in range(1, len(sm)):
        sm[j] = a * sm[j - 1] + (1 - a) * tgt[j]
    vib = np.zeros(len(tout))
    for nt in notes:
        if nt['dur'] > 0.3:
            m = (tout >= nt['t'] + 0.18) & (tout < nt['t'] + nt['dur'])
            age = tout[m] - nt['t'] - 0.18
            vib[m] = 0.22 * np.minimum(1, age / 0.25) * np.sin(2 * np.pi * 5.6 * age)
    f0o = 440.0 * 2 ** ((sm + vib - 69) / 12.0)
    f0o[~voiced] = 0
    # formant shift
    alpha = cfg['alpha']
    nb = sp2.shape[1]
    bins = np.arange(nb)
    srcb = np.clip(bins / alpha, 0, nb - 1)
    sp3 = np.empty_like(sp2)
    for j in range(len(sp2)):
        sp3[j] = np.interp(srcb, bins, sp2[j])
    if cfg.get('breath', 0) > 0:
        ap2 = np.minimum(1, ap2 + cfg['breath'])
    y = pw.synthesize(np.ascontiguousarray(f0o), np.ascontiguousarray(sp3), np.ascontiguousarray(ap2), SR_TTS, FP)
    y = resample_poly(y, 160, 147)  # 22050 -> 24000
    y = resample_poly(y, 2, 1)       # -> 48000
    return y, d0


def place(bus, y, t, gain=1.0):
    i = int(round(t * SR))
    if i < 0:
        y = y[-i:]; i = 0
    j = min(len(bus), i + len(y))
    # tiny fades
    f = min(240, len(y) // 4)
    y = y.copy()
    y[:f] *= np.linspace(0, 1, f)
    y[-f:] *= np.linspace(1, 0, f)
    bus[i:j] += y[:j - i] * gain


def sing_line(line, cfg, bus, gain=1.0, delay=0.0, per_syl=False, whole=False):
    words = {}
    for k, nt in enumerate(line['notes']):
        words.setdefault(0 if whole else k if per_syl else nt['word'], []).append(nt)
    texts = line['text'].split(' ')
    for wi, notes in words.items():
        word = line['text'].replace('-', '') if whole else notes[0]['syl'] if per_syl else texts[wi].replace('-', '')
        x = trim(tts(word.lower(), 1.15))
        notes = [dict(n, t=n['t'] + delay) for n in notes]
        y, t0 = warp_word(x, notes, cfg, notes[0]['t'])
        place(bus, y, t0, gain)


def speak(item, bus, alpha, ratio):
    x = trim(tts(item['text'], 1.05))
    f0, sp, ap = analyse(x)
    f0 = f0 * ratio
    nb = sp.shape[1]; bins = np.arange(nb); srcb = np.clip(bins / alpha, 0, nb - 1)
    sp = np.array([np.interp(srcb, bins, r) for r in sp])
    y = pw.synthesize(f0, sp, ap, SR_TTS, FP)
    y = resample_poly(resample_poly(y, 160, 147), 2, 1)
    place(bus, y, item['t'])
    return len(y) / SR


def main():
    N = int(DUR * SR) + SR
    buses = {k: np.zeros(N) for k in list(VOICE) + ['chorus']}
    for line in score['lines']:
        who = line['who']
        print(f"  {line['t0']:6.2f}s {who:10s} {line['text']}", flush=True)
        if who == 'chorus':
            for c in CHORUS:
                sing_line(line, c, buses['chorus'], c['gain'], c['delay'], whole=True)
        else:
            sing_line(line, VOICE[who], buses[who], whole=True)
    spoken = []
    for it in score['speech']:
        a, r = (1.14, 1.75) if it['who'] == 'gunes' else (1.27, 2.0)
        d = speak(it, buses[it['who']], a, r)
        spoken.append(dict(who=it['who'], t0=it['t'], t1=it['t'] + d))
        print(f"  speech {it['who']} {it['t']:.2f}-{it['t'] + d:.2f}s: {it['text']}")
    # normalise all stems with one shared peak so the balance between them is kept
    peak = max(np.abs(b).max() for b in buses.values())
    fps = 30
    mouth = {}
    for k, b in buses.items():
        b = b / peak * 0.9
        sf.write(os.path.join(OUT, f'vox_{k}.wav'), b.astype(np.float32), SR, subtype='FLOAT')
        hop = SR // fps
        frames = len(b) // hop
        rms = np.sqrt(np.convolve(b ** 2, np.ones(hop) / hop, mode='same')[::hop][:frames])
        mx = np.percentile(rms[rms > 1e-4], 95) if (rms > 1e-4).any() else 1
        mouth[k] = [round(float(min(1, v / mx)), 3) for v in rms]
    json.dump({'fps': fps, 'mouth': mouth, 'speech': spoken}, open(os.path.join(OUT, 'mouth.json'), 'w'))
    print('done: out/vox_*.wav, out/mouth.json')


if __name__ == '__main__':
    main()
