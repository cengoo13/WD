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

Diyaloglar her bölümün `score.js` dosyasındadır; bir repliği değiştirmek ses, ağız hareketi ve balonu birlikte günceller.
Seslendirme yoktur: konuşmalar ekranda balonlarla gösterilir, karakterler "mırıltı" sesleriyle konuşur.
