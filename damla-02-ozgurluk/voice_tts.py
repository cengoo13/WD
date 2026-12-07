#!/usr/bin/env python3
"""Seslendirme: bir bölümün tüm repliklerini Piper (Türkçe) ile okur, her karakterin sesine
WORLD vocoder ile dönüştürür (perde + ses rengi), out'a değil episode/voice/ klasörüne yazar ve
voices.js dosyasını üretir (süreler + ağız hareketi zarfı). score.js bu dosyayı okuyarak
balon sürelerini gerçek ses uzunluğuna göre ayarlar.

kullanım:  python3 voice_tts.py <bölüm-klasörü> <piper-model.onnx>
"""
import json, os, subprocess, sys, wave, re
import numpy as np
import pyworld as pw
import soundfile as sf
from piper import PiperVoice, SynthesisConfig

EP, MODEL = sys.argv[1], sys.argv[2]
FPS = 30

# karakter sesleri: f0 çarpanı (perde), warp (ses rengi / gırtlak boyu), expr (tonlama canlılığı), hız
CAST = {
    'damla':  dict(k=2.45, warp=1.24, expr=1.5, speed=1.0),
    'kucuk':  dict(k=2.9,  warp=1.32, expr=1.6, speed=0.95),
    'buyuk':  dict(k=1.55, warp=1.08, expr=1.5, speed=1.0),
    'pitir':  dict(k=2.75, warp=1.30, expr=1.6, speed=0.95),
    'sipsip': dict(k=2.15, warp=1.20, expr=1.5, speed=1.0),
    'ruzgar': dict(k=0.82, warp=0.94, expr=1.3, speed=1.12),
    'anne':   dict(k=1.95, warp=1.16, expr=1.35, speed=1.04),
    'baba':   dict(k=0.98, warp=1.0,  expr=1.3, speed=1.08),
    'komsu':  dict(k=2.0,  warp=1.18, expr=1.4, speed=1.0),
}

def lines_of(ep):
    js = "const S=require('./score');console.log(JSON.stringify([...S.lines,...(S.NARR||[])].map(l=>({who:l.who,text:l.text,tts:l.tts||l.text}))))"
    out = subprocess.check_output(['node', '-e', js], cwd=ep, env={**os.environ, 'NO_VOICES': '1'})
    return json.loads(out)

def warp_env(sp, warp):
    n = sp.shape[1]
    src = np.clip(np.arange(n) / warp, 0, n - 1)
    i0 = np.floor(src).astype(int); i1 = np.minimum(i0 + 1, n - 1); f = src - i0
    return sp[:, i0] * (1 - f) + sp[:, i1] * f

def transform(x, fs, c):
    x = x.astype(np.float64)
    f0, t = pw.harvest(x, fs, f0_floor=60, f0_ceil=400, frame_period=5.0)
    sp = pw.cheaptrick(x, f0, t, fs)
    ap = pw.d4c(x, f0, t, fs)
    v = f0 > 0
    if v.any():
        m = np.median(f0[v])
        f0n = np.where(v, (m + (f0 - m) * c['expr']) * c['k'], 0)
        f0n = np.where(v, np.clip(f0n, 50, 900), 0)
    else:
        f0n = f0
    spn = warp_env(sp, c['warp'])
    apn = warp_env(ap, c['warp'])
    y = pw.synthesize(np.ascontiguousarray(f0n), np.ascontiguousarray(spn), np.ascontiguousarray(apn), fs, frame_period=5.0)
    return y

def main():
    voice = PiperVoice.load(MODEL)
    fs = voice.config.sample_rate
    os.makedirs(os.path.join(EP, 'voice'), exist_ok=True)
    tmp = os.path.join(EP, 'voice', '_tmp.wav')
    table = {}
    for i, ln in enumerate(lines_of(EP)):
        who, text, tts = ln['who'], ln['text'], ln['tts']
        c = CAST.get(who, CAST['damla'])
        with wave.open(tmp, 'wb') as wf:
            voice.synthesize_wav(tts, wf, syn_config=SynthesisConfig(length_scale=c['speed'], noise_scale=0.6, noise_w_scale=0.7))
        x, _ = sf.read(tmp)
        if x.ndim > 1: x = x.mean(axis=1)
        y = transform(x, fs, c)
        # trim silence
        thr = 0.02 * np.max(np.abs(y))
        idx = np.where(np.abs(y) > thr)[0]
        y = y[max(0, idx[0] - int(0.03 * fs)): idx[-1] + int(0.08 * fs)]
        y = y / (np.sqrt(np.mean(y ** 2)) + 1e-9) * 0.12  # same loudness for every line
        y = np.clip(y, -0.98, 0.98)
        name = f'voice/{i:02d}-{who}.wav'
        sf.write(tmp, y, fs)
        subprocess.check_call(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-ar', '48000', '-ac', '1', '-af', 'highpass=f=90,acompressor=threshold=0.1:ratio=3:attack=5:release=80', os.path.join(EP, name)])
        z, sr = sf.read(os.path.join(EP, name))
        # mouth envelope at 30 fps
        hop = sr // FPS
        env = np.array([np.sqrt(np.mean(z[k:k + hop] ** 2)) for k in range(0, len(z), hop)])
        ref = np.percentile(env, 92) + 1e-9
        env = np.clip(env / ref, 0, 1)
        env = np.where(env < 0.12, 0, env)
        table[who + '|' + text] = {'file': name, 'dur': round(len(z) / sr, 3), 'env': [round(float(e), 2) for e in env]}
        print(f'{name}  {len(z)/sr:5.2f}s  {text}')
    os.remove(tmp)
    with open(os.path.join(EP, 'voices.js'), 'w') as f:
        f.write('// ÜRETİLDİ: python3 voice_tts.py — her replik için ses dosyası, süre ve ağız zarfı\n')
        f.write('(function () {\n  const VOICES = ' + json.dumps(table, ensure_ascii=False) + ';\n')
        f.write("  if (typeof module !== 'undefined' && typeof require !== 'undefined') module.exports = VOICES; else globalThis.VOICES = VOICES;\n})();\n")

main()
