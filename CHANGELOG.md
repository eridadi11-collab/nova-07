# NOVA-07 — Sürüm geçmişi

## v1.4.1 — 2026-12-10

- Tangram yerleştirme düzeltmesi: tek köşe yerine tüm parçanın geometrisini eşleyen hedef yuva öncelikli mıknatıslama.
- Tamamlanmaya yakın eski yarım görevlerde yedi farklı uyumlu yuvaya toplu hizalama; yine kesin çakışma ve hedef alan kontrolü yapılır. Yanlış yön ve aynı yuvaya iki parça kabul edilmez.
- Doğru yerleşen parçalar yeşil kenarla gösterilir. Kontrol et düğmesi eklendi.
- İlk 20 görevde 2500 küçük konum farkıyla sürükleme testi, 3. görev eski taslak kurtarma, başarısız kayıt ve tekrar testleri geçti. Paket ve görev kimlikleri, normal soru ve profil verileri değişmedi.

## v1.4 — 2026-12-10

- Bağımsız Tangram Atölyesi: sürükle-bırak, dokunarak yerleştirme, 45° döndürme, yansıtma, geri alma, ipucu ve otomatik hizalama.
- Geometrik birleşim/çakışma kontrolü; doğru alternatif yerleşimler kabul edilir. Görev ilk kez bitince +15 XP, tekrar XP yok.
- Ayrı tangram JSON paketleri; günlük 1 yeni görev varsayılanı, veli panelinden 1–5 ayarı, yarım görev kaydı ve tekrar.
- Veli raporunda 7/30/90 günlük karşılaştırmalı beş alan grafiği, örnek sayıları, eksik veri, ayrı tangram analizi.
- Tangram tamamlanmaları takvime ayrı tür olarak girer, soru/sınav doğruluk oranını değiştirmez.
- v1.3 veri, PIN, soru bankası, 48 rozet ve 48 simge korunur. Tangram şifreli yedekte bulunur.

## v1.3 — 2026-12-09

- Görsel yükleme, çizim ve kayıt gecikmelerinden bağımsız hafıza zamanlaması; yeni sıralı gösterim.
- Sınırlı görsel önbelleği, sonraki soruyu boş zamanda hazırlama, çözüm görsellerini gerektiğinde açma.
- 48 hazır profil simgesi (kategorili) ve 48 başarı rozeti; ilk 24'ün kimlikleri korunur. Rozet seviyeleri, ilerleme, kazanılma tarihi, üç favori ve başarı bildirimi.
- Denemeler arası başarı/süre grafikleri, aynı içerik karşılaştırması, soru türü ve tekil soru raporu, kişiselleştirilmiş çalışma önerileri.
- Eski paketler, yerel şifreli kayıtlar, XP, yanlış defteri ve takvim korunur. XP sıfırlama kazanılmış rozetleri silmez.
- Yeni hafıza şeması ve geriye uyumluluk, gecikmeli kayıt/görsel, çok aşamalı hafıza, rozetler ve analiz otomatik testleri.

## v1.2 — 2026-12-09

- Yeni mavi/mor ana ekran, büyük çalışma ve sınav kartları, beş bilişsel alan filtresi.
- Gerçek Sınav Modu: 20/30/40/60 soruluk karma seçim, mevcut tek test veya özel sınav paketi. Son 10 saniye sayacı, otomatik ilerleme, geriye dönüş ve duraklatma yok.
- Sınav yanıtları şifreli olarak kaydedilir; sınav bitmeden doğru/yanlış, XP, rozet veya çözüm bildirimi yapılmaz. Sonuçlar ayrı tutulur, yanlış ve boş sorular bitişte deftere aktarılır.
- Görsel, metin ve şekil dizisi hafıza soruları için gösterim ve cevap süreleri ayrıldı.
- Beş bilişsel alan için radar ve bar grafikleri; soru türü analizi ve dönem filtresi korunur.
- Eski paket ve kayıtlarla uyumluluk; yeni JSON area, usage ve memory alanları.
- Sınav akışı, süre, şık karıştırma, başarısız kayıt sonrası tekrar ve eski sürüm regresyon testleri eklendi.

## v1.1 — 2026-12-08

- Soru başına ana konu, alt tür, zorluk ve şık karışabilirliği için isteğe bağlı JSON alanları.
- Önceden hazırlanmış Test 1–5 sorularına, içerik parmak izi birebir eşleştiğinde otomatik alt tür bilgisi.
- Öğrenci, 24 hazır profil simgesini veli PIN'i olmadan kendi profilinden veya çalışma alanındaki simgeye dokunarak seçebilir.
- Tekrarlanan hata analizi: aynı soruda birden fazla yanlış, farklı sorularda hata oranı, süre dolması, doğru sonrası yanlış ve akıllı testte öncelik.
- Çalışma takvimim: ay/gün seçimi, normal ve diğer çalışmalar, soru, süre, başarı ve kaydedilen günlük XP özeti; eski sonuçlar da desteklenir.
- Soru türü performansı, konu haritası, kişiselleştirilmiş 10/20/30 soruluk karma çalışma ve aynı alt türden farklı sorular.
- Dönem filtreli cevap ve süre grafikleri, öğrenme durumu, ilk/son cevap karşılaştırması, öneriler ve ayrıntılı veli görünümü.
- Otomatik kaydedilen birden fazla yarım çalışma; cevap, doğru sayısı, şık sırası ve süre korunur. Süre uygulama arka plandayken durur.
- Şık karıştırma varsayılan olarak açık; veli panelinden kapatılabilir. Güvenli olarak işaretlenmiş sorularda, yalnızca tekrar ve karma çalışmada.
- Taşınabilir şifreli yedekten geri yükleme, doğrulama ve değiştirmeden önce onay. Hedef cihazın veli PIN'i korunur.
- Sabit üst dönüş düğmesi, çalışma alanı kartları, konu grupları, arama, durum filtreleri, ilerleme çubuğu ve görsel büyütme.
- Önceki soru bankaları, şifreli yerel depo, profil, rozetler, XP ve 24 saat kuralı korunur.
- Veli PIN, dosya seçici ve yedekleme formlarının görünürlüğü düzeltilmiştir.

## v1.0
- 24 profil simgesi ve 24 rozet.
- Yanlışlar defteri, tekil tekrar, otomatik tekrar testi, 24 saat aralıklı öğrenme ve bir kez verilen düzeltme XP'si.

## v0.9
- Öğrenci profili, XP, seviye, rozet, sıfırlama seçenekleri.

## v0.8
- Parolasız çalışma alanı, PIN korumalı veli paneli, yerel cihaz anahtarı ve arayüz yenileme.

## v0.5–v0.7
- 4/6 şık, raster görsel desteği, test tamamlanma renkleri, veli test yönetimi.

## v1.5 — SEZGİ Akıllı Koç
- Ana sayfanın sabit üst bandında doğrudan mevcut PIN ekranını açan Veli Paneli düğmesi; etkin çalışma ve sınavda gizli.
- Ana sayfa SEZGİ kartı ve öğrenci ekranı: gün başına bir, en fazla 10 farklı sorudan oluşan isteğe bağlı süresiz plan; var olan taslakla kaldığı yerden devam. Tangram görevinin durumu mevcut günlük sınıra uygun olarak gösterilir.
- Son 30 günün ilk bağımsız, benzersiz içerik yanıtları; 3 farklı sorudan az veri için keşif, %80 altı için pekiştirme, diğerleri için kazanımı koruma. Tekrarlanan hata geçmişi de seçimde etkili. Yaklaşık 5/3/2 dağılımı, eksik türlerde esnek seçim, görülmemiş sorulara öncelik. En az 5 farklı soruda etiketli zorluk düzeyi sıralamaya yardımcı olur.
- Veli PIN panelinde SEZGİ analizi: günlük soru dağılımı ve gerekçeleri, 30 günlük tür bazlı doğru/yanlış/süre dolumu, ortalama cevap süresi, örneklem büyüklüğü; mevcut bilişsel gelişim haritasına bağlantı.
- Mevcut şifreli çalışma türü smart kullanılır; yeni JSON şeması gerekmez, özel sınav paketleri günlük plan dışında kalır. Kural tabanlı motor yereldir; sunucu/API/abonelik gerekmez.
- v1.4.1 tangram hizalama düzeltmesi dahil. Tüm önceki otomatik test grupları ve SEZGİ senaryoları başarılı; fiziksel tablet ve gerçek tarayıcı görsel testi yapılmadı.
