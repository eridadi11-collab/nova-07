# NOVA-07 v1.4 — Tangram görev paketi standardı

Normal soru paketleri için V13_JSON_STANDARD.md geçerlidir. Tangram paketi veli panelindeki **Tangram Atölyesi · yönetim** dosya alanından yüklenir; normal soru bankasına veya Gerçek Sınav Modu'na eklenmez.

## Paket

- kind: "nova07-tangram"
- version: 1
- id: 1–80 karakter; ASCII harf, rakam, alt çizgi, kısa çizgi. Paket kimliği benzersiz ve kalıcı olmalı.
- title: 1–100 karakter.
- tasks: 1–100 görev; her görev id, title, level (1/2/3) ve solution alanlarından oluşur.
- solution: 7 parçanın yerleşim dizisi. Her eleman {x,y,rot,flip}; x/y geometrik birimlerde parçanın köşe ortalaması, rot 0–7 (45° adımlar), flip boolean (yerel x ekseni yansıması, döndürmeden önce). Dizi sırası: büyük üçgen 1, büyük üçgen 2, orta üçgen, küçük üçgen 1, kare, küçük üçgen 2, paralelkenar. Parçalar birim ölçeğinde tanımlıdır, toplam alan 16.
- Koordinatlar hedef alanında 0–12 aralığında; hedef şekil sınırları 0.2–11.8, yatay ve düşey boyut en fazla 9.6 birim. Üst üste gelmeyen, kenarlar üzerinden bağlantılı yedi parça gereklidir. Geometrik sınırlar motor tarafından kontrol edilir.
- level 1: rehberli, parça sınırları görünür. 2/3: yalnız dış silüet (3 daha karmaşık şekiller için).
- Paket dosya sınırı 1 MB. Bir sorunun PNG seçeneklerine benzer raster görseller gerekli değildir.
- Bir hedef çözüm formu tanımlanır ancak motor hedef alanla tam örtüşen diğer geçerli yerleşimleri de kabul eder. İki eş büyük ve iki eş küçük üçgen birbirinin yerini alabilir.
- Aynı paket/görev kimliğiyle değiştirilmiş hedefler geçmişiyle uyuşmazsa yükleme reddedilir. Yeni içerik için yeni kimlik kullanın.

Örnek tek görev (kare):
```json
{
  "kind": "nova07-tangram",
  "version": 1,
  "id": "ornek-kare",
  "title": "Tangram örneği",
  "tasks": [
    {
      "id": "g01",
      "title": "İlk kare",
      "level": 1,
      "solution": [
        {
          "x": 6,
          "y": 4.666666666666667,
          "rot": 0,
          "flip": false
        },
        {
          "x": 4.666666666666667,
          "y": 6,
          "rot": 0,
          "flip": false
        },
        {
          "x": 7.333333333333334,
          "y": 7.333333333333334,
          "rot": 0,
          "flip": false
        },
        {
          "x": 7.666666666666666,
          "y": 5,
          "rot": 0,
          "flip": false
        },
        {
          "x": 7,
          "y": 6,
          "rot": 0,
          "flip": false
        },
        {
          "x": 6,
          "y": 6.666666666666666,
          "rot": 0,
          "flip": false
        },
        {
          "x": 5.5,
          "y": 7.5,
          "rot": 0,
          "flip": false
        }
      ]
    }
  ]
}
```

## Günlük davranış

Varsayılan 1 yeni görev; veli 1–5 arası ayarlayabilir. Cihazın yerel günü esas alınır, kaçırılan günler birikmez. Yarım kalan görev sıradaki yeni görevden önce devam eder. Yeni göreve başlama o günün hakkını kullanır; başarısız hareket veya ipucu ek hak kullanmaz. Tamamlananlar tekrar çalışılabilir, ikinci kez XP kazanmaz. İlk çözüm 15 XP; hız ve ipucu kullanımı puanı değiştirmez. Profil XP sıfırlama görev kazanım haklarını sıfırlamaz; tam profil sıfırlama tangram ilerlemesini temizler, paketleri ve ayarları korur.

Tangram kayıtları mevcut şifreli cihaz verisinde ayrı alan olarak tutulur; şifreli yedeğe dahil edilir. Tangram tamamlamaları takvimde ayrı çalışmadır, normal soru/doğru/yanlış sayısına dahil edilmez.
