# NOVA-07 v1.3 — JSON soru paketi standardı

v0.4–v1.2 paketleri değiştirilmeden yüklenebilir. Yeni alanlar isteğe bağlıdır. Paketler yalnızca cihazda saklanır; GitHub deposuna soru bankası yüklemeyin.

## Soru çeşitleri ve alanlar

| Kod | Ana bilişsel alan |
| --- | --- |
| visual | Görsel Algı ve Mantık |
| spatial | Uzamsal Düşünme |
| memory | Bellek ve Dikkat |
| numeric | Şifreleme ve Sayısal Mantık |
| verbal | Sözel Muhakeme |

Paketin `area` alanı varsayılan alandır; sorunun `area` değeri önceliklidir. Eski paketler konu ve tür etiketlerinden sınıflandırılır; belirsizler sınıflandırılmamış görünür. Yeni karma paketlerde her soruya ayrı `area` eklenmesi önerilir.

`usage`: `study` (varsayılan, normal çalışma ve sınav); `exam` (yalnızca özel sınav listesinde). Özel paketlerin soruları sınav bitene kadar çalışma alanı ve akıllı seçime girmez. Sınav bitince yanlış ve boş sorular defterden tekrar çözülebilir.

## Temsili, 2 soruluk örnek JSON
Bu örnek bir gerçek BİLSEM sorusu veya tam sınav değildir. Geçerli JSON biçimini gösterir.

```json
{
  "id": "nova07-ornek-v13",
  "title": "Örnek Sınav Paketi",
  "usage": "exam",
  "questions": [
    {
      "prompt": "2, 4, 6, ? dizisini tamamla.",
      "area": "numeric",
      "topic": "Sayı örüntüleri",
      "subtype": "Artış kuralı",
      "difficulty": 2,
      "seconds": 25,
      "options": ["7", "8", "9", "10"],
      "answer": 1,
      "explanation": "Her adımda 2 eklenir. 6 + 2 = 8.",
      "shuffleOptions": true
    },
    {
      "prompt": "Üçüncü renk hangisiydi?",
      "area": "memory",
      "topic": "Görsel hafıza",
      "subtype": "Dizi hatırlama",
      "difficulty": 2,
      "seconds": 20,
      "memory": {
        "instruction": "Dikkatlice incele ve aklında tut.",
        "studySeconds": 5,
        "stimulus": [
          {"shape":"circle","x":70,"y":60,"size":22,"color":"#3478c8"},
          {"shape":"circle","x":160,"y":60,"size":22,"color":"#edba37"},
          {"shape":"circle","x":250,"y":60,"size":22,"color":"#2fa369"}
        ]
      },
      "options": ["Mavi", "Sarı", "Yeşil", "Kırmızı"],
      "answer": 2,
      "explanation": "Dizinin üçüncü rengi yeşildi.",
      "shuffleOptions": true
    }
  ]
}
```

- `answer`: sıfır tabanlı doğru şık indexi, 4 veya 6 şık.
- `seconds`: cevap süresi; 10–300 sn aralığında sınırlandırılır. Varsayılan 35 veya 45 saniyedir.
- `memory.studySeconds`: gösterim süresi, 1–120 saniye tam sayı; görsel veya kısa metin için ayrı belirlenir. Görsel/şekil dizisi için 3–10 sn gibi makul bir değer, kısa metinlerde okuma hızına uygun süre seçilebilir.
- `memory.stimulus`: gösterilip gizlenen metin, raster veya eski vektör şekil dizisi. Şıklar ve normal soru metni bu aşamada gösterilmez. Cevap aşamasında istenirse `visual` kullanılabilir; hafıza uyaranını `visual` alanında tekrar etmeyin.
- Raster: `{"shape":"image","x":160,"y":60,"width":480,"height":270,"src":"data:image/png;base64,..."}`. Aynı format `visual`, `options` ve `memory.stimulus` için geçerli; PNG, JPG/JPEG, WebP desteklenir. Harici dosya/URL gerekmez. Mevcut circle/square/triangle/diamond/line dizileri de çalışır. Ham SVG dosyası yükleme desteklenmez.
- `difficulty`: 1–5 tamsayı. `shuffleOptions`: sıra önemsizse ve çözüm harflere bağlı değilse true. Karıştırma ayarı normal çalışma için değil, tekrar, akıllı test ve Gerçek Sınav için kullanılır.
- Aynı paket ID ve soru içeriği geçmişi korur. Hafıza uyaranı soru kimliğine dahil edilir. Süre/açıklama/alan etiketi değişikliği soru kimliğini değiştirmez.
- Dosya başına 500 soru ve 20 MB yükleme sınırı devam eder.


## v1.3 — Sıralı görsel hafıza

Tek görsel için mevcut stimulus ve studySeconds biçimi değişmez. Birden fazla gösterim için memory.frames kullanılır:

```json
{
  "prompt": "Gösterilen şekiller hangi sıradaydı?",
  "area": "memory",
  "topic": "Görsel hafıza",
  "subtype": "Sıralı gösterim",
  "seconds": 20,
  "memory": {
    "instruction": "Sırayla gösterilen şekilleri aklında tut.",
    "frames": [
      {"seconds": 3, "stimulus": [{"shape":"circle","x":160,"y":60,"size":30,"color":"#2980b9"}]},
      {"seconds": 3, "stimulus": [{"shape":"square","x":160,"y":60,"size":30,"color":"#27ae60"}]}
    ]
  },
  "options": ["Daire, kare", "Kare, daire", "Daire, daire", "Kare, kare"],
  "answer": 0,
  "explanation": "Önce daire, sonra kare gösterildi.",
  "shuffleOptions": true
}
```

- 2–12 kare; kare başına 1–60 tam saniye, toplam en fazla 120 saniye. İsteğe bağlı studySeconds verilirse toplamla eşleşmelidir. frames ve stimulus birlikte kullanılamaz.
- Her karede PNG/JPEG/WebP, metin veya vektör şekilleri kullanılabilir. Görsel hafıza, nesne eksilmesi, renk/konum değişimi ve dizi hatırlama bu yapı ile hazırlanabilir. İşitsel motor yoktur.
- Görseller yüklenip ilk kare ekrana çizildikten sonra süre başlar. Hafıza evresi bitince cevap süresi başlar. Önceden açılmış gerçek sınav sorusunun kalan süresi yeniden yüklemede korunur.
- Sıralı karelerin içeriği/sırası soru kimliğine dahildir; gösterim süresini değiştirmek kimliği değiştirmez.
