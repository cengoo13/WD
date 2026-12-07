# Damla ile Değerlerimizi Öğreniyoruz

5–9 yaş için 3 bölümlük dikey (9:16, 1080×1920) animasyon serisi. Her kare ve her ses kodla üretilir.

| Klasör | Bölüm | Süre |
|---|---|---|
| `damla-01-adalet` | Adalet — Herkesin Hakkı Var | ~79 sn |
| `damla-02-ozgurluk` | Özgürlük — Kendi Yolumu Seçiyorum | ~78 sn |
| `damla-03-aile` | Aile Bütünlüğü — Birlikte Daha Güçlüyüz | ~83 sn |

`damla-shared/` ortak karakter çizimi (`damla.js`), hikâye zamanlayıcı (`story.js`) ve müzik (`songlib.js`) içerir;
`damla-shared/sync.sh` bunları bölüm klasörlerine kopyalar.

Bir bölümü üretmek için (Node 22+, ffmpeg, Chrome):

```
cd damla-01-adalet
node song.js                 # müzik + efektler + konuşma sesleri -> out/music.wav
node engine/render.js video  # kareler -> out/video.mp4
node engine/render.js mux    # -> out/damla-01-adalet.mp4
node engine/render.js srt    # altyazı dosyası
```

Diyaloglar her bölümün `score.js` dosyasındadır. Bir repliği değiştirdikten sonra seslendirmeyi yeniden üretin:

```
pip install piper-tts pyworld soundfile
# model: https://huggingface.co/rhasspy/piper-voices (tr/tr_TR/dfki/medium)
python3 voice_tts.py . /yol/tr_TR-dfki-medium.onnx   # voice/*.wav + voices.js
node song.js && node engine/render.js video && node engine/render.js mux
```

## Seslendirme

Tüm replikler Piper'ın Türkçe `tr_TR-dfki-medium` sesiyle okunur ve her karakter için WORLD vocoder ile
perde ve ses rengi değiştirilir (`voice_tts.py` içindeki `CAST` tablosu). Balon süreleri gerçek ses uzunluğuna göre
ayarlanır; ağızlar kaydın ses şiddetini izler. Damla açılışta seri adını, kapanışta değer cümlesini ve soruyu okur.

**Lisans uyarısı:** dfki ses modeli CC BY-NC-SA 4.0 lisanslıdır (ticari olmayan kullanım). Para kazanılan bir
kanalda yayın için replikleri bir seslendirme sanatçısına okutup `voice/` klasöründeki aynı adlı dosyalarla değiştirin.
