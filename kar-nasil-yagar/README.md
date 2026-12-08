# Kar nasıl yağar? — 3D müzikli çocuk animasyonu (0–9 yaş)

Yaklaşık 69 saniyelik, 1920×1080, 30 fps, Türkçe şarkılı 3D animasyon. Her kare ve her ses kodla üretilir;
tek zaman çizelgesi (`score.js`) hem müziği hem görüntüyü yönetir, bu yüzden dudak hareketleri ve olaylar
şarkıyla senkron kalır.

## Dosyalar
| dosya | görevi |
|---|---|
| `score.js` | tempo (128 BPM), akorlar, her dizenin heceleri, melodisi ve ritmi, sahne bölümleri |
| `vocals.py` | Türkçe şarkı vokali: piper TTS (tr_TR-dfki-medium) + WORLD vokoderi ile hece hece melodiye oturtma, karakter başına ses rengi, koro katmanları → `out/vox_*.wav`, `out/mouth.json` |
| `song.js` | ukulele, piyano, zil (glockenspiel), el çırpma, hafif davul + vokallerin miksi → `out/music.wav` (−14 LUFS) |
| `film3d.html`, `film3d.js` | three.js ile 3D sahne: 9 karakter, göl, tepeler, buhar, damlacıklar, buz kristalleri, kar taneleri, yağmur, dere, ışık huzmeleri |
| `render3d.js` | başsız Chromium'da kareleri çizer, ffmpeg ile videoya çevirir ve sesi ekler |
| `engine/` | animation-studio ses motoru (enstrümanlar, miks, mastering) |

## Yeniden üretmek
```bash
npm install                      # three.js
pip install piper-tts pyworld soundfile numpy scipy
# Türkçe ses modeli (voices/ klasörüne):
curl -L -o voices/tr_TR-dfki-medium.onnx      https://huggingface.co/rhasspy/piper-voices/resolve/main/tr/tr_TR/dfki/medium/tr_TR-dfki-medium.onnx
curl -L -o voices/tr_TR-dfki-medium.onnx.json https://huggingface.co/rhasspy/piper-voices/resolve/main/tr/tr_TR/dfki/medium/tr_TR-dfki-medium.onnx.json
node -e "const S=require('./score');require('fs').mkdirSync('out',{recursive:true});require('fs').writeFileSync('out/score.json',JSON.stringify({lines:S.lines,speech:S.speech,DURATION:S.DURATION,SLOT:S.SLOT,BEAT:S.BEAT}))"
python3 vocals.py                # vokaller
node song.js                     # müzik + miks
node render3d.js stills 8 24 62  # kontrol kareleri -> out/stills/
node render3d.js video 4         # tüm kareler -> out/video3d.mp4
node render3d.js mux             # -> out/kar-nasil-yagar.mp4
```

## Sahne akışı (çubuk = 1,875 sn)
| zaman | dize | görüntü |
|---|---|---|
| 0–4 sn | Güneş: "Merhaba çocuklar! Kar, nasıl yağar?" | göl, tepeler, doğan Güneş, ışık huzmeleri |
| 4–8 | Güneş | gölden buhar yükselir |
| 8–11 | Su | kamera su yüzeyinden buharı yukarı izler |
| 11–19 | Nakarat | Rüzgâr buharı taşır, buhar damlacıklara dönüşüp Bulut'ta toplanır |
| 19–23 | Bulut | bulutun içinde buz kristalleri parıldar |
| 23–26 | Kar | Kar belirir, kristaller üç farklı kar tanesine birleşir |
| 26–34 | Nakarat | kar taneleri süzülür, kamera Kar'la birlikte iner |
| 34–38 | Rüzgâr | Rüzgâr taneleri nazikçe savurur |
| 38–41 | Toprak | Toprak'ın üstünde ve zeminde kar birikir |
| 41–45 | Güneş | sağdaki sıcak havada kar yağmura döner, solda kar kalır; Toprak'ın karı erir |
| 45–49 | Su | eriyen su dereden göle akar, buhar yeniden yükselir |
| 49–51 | Ateş | uzakta taş çemberinde, "geri dur" el hareketi |
| 51–55 | Şimşek | minicik zararsız parıltı, ardından "her seferinde değil" kafa sallaması |
| 55–58 | Gökkuşağı | gölün üstünde açılır; Güneş ve Su gülümser |
| 58–69 | Final nakarat | herkes kameraya döner; kar taneleri önden ve arkadan geçer; Kar: "Yaşasın, kar yağdı!" |
