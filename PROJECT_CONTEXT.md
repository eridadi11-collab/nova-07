# NOVA-07 — Proje hafızası

Güncel sürüm: **1.4.1**. Statik HTML/CSS/JavaScript, GitHub Pages üzerinde çevrimdışı kullanılabilir PWA. Sunucu, harici hizmet, harici grafik kütüphanesi veya hesap gerektirmez. Soru paketleri ve kullanıcı kayıtları depoya konmaz.

## Dosyalar ve dağıtım

- index.html: sürüm, sabit gezinme ve uygulama kabuğu.
- app.js: şifreli depo, PIN, soru motoru, profil/XP, yanlış defteri, analiz, çalışma seçimi, yedek, taslaklar.
- style.css: duyarlı 4/6 şık ekranı, çalışma alanı, analizler, görsel büyütme.
- sw.js: sürüm numaralı PWA çevrimdışı önbelleği.
- Mevcut manifest.webmanifest ile icon-192.png ve icon-512.png değişmez.
- Sürüm yükseltmesi: beş çalışma dosyasını (index.html, app.js, style.css, sw.js, tangram.js) aynı depoda birlikte değiştir. Uygulamayı kaldırma, tarayıcı verisini silme veya site adresini değiştirme. Varsa şifreli yedek al. Uygulamadaki Güncelle düğmesini internet bağlantısıyla kullan.
- Her sürümde CHANGELOG ve bu belge güncellenir. Bu belgelerde öğrenci bilgisi, soru görselleri, gerçek PIN, yedek parola veya cevap geçmişi bulunmaz.

## Veri ve güvenlik

- IndexedDB: nova07-private / vault; kayıt anahtarı nova07.v1, cihaz anahtarı nova07.device-key. v0.8+ AES-GCM non-extractable cihaz anahtarı. Eski parolalı kayıtlar tek seferlik geçişle açılır.
- Öğrenci mevcut 48 simgeden PIN gerekmeksizin seçim yapabilir; yalnızca avatar alanı değişir. Profil adı, sıfırlama ve diğer yönetim işlemleri veli panelinde kalır. Fotoğraf yükleme yoktur.
- Veli paneli 6 rakamlı PIN (PBKDF2 600000). PIN, genel uygulama girişi değildir; teknik erişime karşı ayrı bir güvenlik sınırı değildir.
- Taşınabilir yedek: ayrı en az 8 karakter parola, rastgele salt/IV, PBKDF2-SHA-256 600000, AES-256-GCM. Yedek şeması v:1, salt, iv, cipher. Geri yükleme mevcut kayıtları onay sonrası atomik değiştirir; cihazın PIN'i ve cihaz anahtarı korunur. Yedek parola kaybolursa şifre çözülemez. Yedek dosyasını halka açık depoya yükleme.
- Yerel verinin silinmesi/kaybı ancak alınmış yedekle geri döndürülebilir. Süre işaretleyicisi localStorage'da sadece opak oturum kimliği, soru sıra numarası ve geçen süreyi içerir; soru/cevap/kişisel veri içermez.

## Soru paketi sözleşmesi

Eski v0.4+ paketleri çalışır. Örnek v1.1 yapı (tamamen temsili):

```json
{
  "id": "unique-pack-id",
  "title": "Örüntü · Test 1",
  "topic": "Seri Tamamlama",
  "questions": [
    {
      "prompt": "2, 4, 6, ? dizisinde sırada hangi sayı var?",
      "options": ["6", "8", "10", "12"],
      "answer": 1,
      "explanation": "2, 4, 6 dizisinde her adımda 2 eklenir; sonuç 8 olur.",
      "seconds": 35,
      "topic": "Seri Tamamlama",
      "subtype": "Sayı örüntüsü",
      "difficulty": 2,
      "shuffleOptions": true
    }
  ]
}
```

- answer: sıfır tabanlı, 4 veya 6 şık. options: metin ya da görsel dizi. visual isteğe bağlı.
- Raster öğe: {shape:"image", x:160, y:60, width:<px>, height:<px>, src:"data:image/png;base64,..."}; png, jpeg/jpg, webp. SVG benzeri circle/square/triangle/diamond/line şekil dizileri önceki formatta.
- topic ve subtype isteğe bağlı, 100 karaktere kadar; difficulty isteğe bağlı 1–5 tamsayı. Paket topic/category yoksa başlıktan konu türetilir. Alt tür yoksa Belirtilmemiş; doğrulanmış eski testlerde parmak izi eşleşirse alt tür belirlenir.
- shuffleOptions: true sadece şık sırası anlam taşımıyor ve açıklama A/B/C gibi şık harflerine dayanmıyorsa. false veya tanınmayan eski soru karıştırılmaz. Tekrar ve karma çalışmalarda karıştırma varsayılan olarak açık; veli panelindeki açık/kapalı tercih korunur. Normal testler her zaman kaynak sırayı kullanır.
- Aynı ID ve aynı soru içeriği korunursa eski soru geçmişi yeniden bağlanır. Soru içeriği değişirse parmak izi değişir; süre, açıklama veya konu etiketi değişikliği içeriği değiştirmez. Yüklenmiş soru görselleri kaynak kod içinde yer almaz.

## Pedagojik davranış

- Yanlış defteri: ilk doğru yakalama +5 XP, farklı oturumda >=24 saat sonra ikinci doğru +10 XP, soru başına bir kez. Yeni yanlış tekrar açar. 1/3/7 günlük ek takvim yok.
- Normal test: ilk tamamlanma 20 XP, en iyi sonuca her ek doğru 10 XP, ilk tam doğru +30 XP. Tekrar/karma çalışma normal test tamamlanma veya temel XP'sini değiştirmez; düzeltme XP'si geçerlidir.
- Yetenek haritası: seçilen dönemde her farklı soru içeriğinin ilk bağımsız cevabı. Yanlış tekrar moduna ait cevaplar tür puanını şişirmez. 3 farklı sorudan az veri ön değerlendirme. v1.0 geçmişinin ayrıntısı yoksa tüm zamanlar için eski aggregate tahmini gösterilir, dönem filtrelerinde kullanılmaz. Günlük grafikler v1.1 cevap olaylarından oluşur, tüm tekrarlar dahil. BİLSEM tanısı veya kazanma tahmini değildir.
- Akıllı seçim: yeterli veri varsa %50 zayıf, %30 orta, %20 güçlü gruplar; mümkünse görülmemiş ve içerik olarak benzersiz sorular. Eksik gruplar kalan bankadan doldurulur. Veri yoksa keşif seçimi. Alt tür boşsa benzer çalışma ana konu eşleşmesine düşer; etiketli alt türde farklı mantığa sahip soru seçilmez.
- Taslaklar birden çok çalışma için şifreli depoda tutulur. Bir cevap ve onun taslak durumu aynı IndexedDB işleminde kaydedilir. Kaydedilen cevap yeniden açılışta tekrar puanlanmaz. Süre aktif görünür çalışma esnasında ilerler; son yerel süre işareti ani kapanmada yaklaşık yarım saniyeye kadar hassasiyet sağlar. Kaynak soru silinirse taslak devam edemez, aynı içerik geri yüklenirse devam eder.
- Tekrarlanan hata analizi: aynı içerik tek soru olarak sayılır; iki veya daha çok yanlış tekrar, üç veya daha çok yanlış öncelikli tekil tekrar (öğrenildiyse aktif değil). En az üç farklı soru ve en az iki aktif yanlış, aktif yanlış oranı en az %40 ise soru türü akıllı testte zayıf gruba alınır; görülmemiş sorular önceliklidir. Süre dolması ayrı sayılır. Tarihli sıralı olaylar varsa doğru sonrası yanlış gösterilir.
- Çalışma takvimi: answerEvents günlük denemeleri, normal results ve practiceResults tamamlanan çalışmaları gösterir. Yanıtlar oturum kimliğiyle sonuçlardan ayrılarak çift sayılmaz. Eski normal test toplamı bitiş gününe yazılır; tarihli olmayan eski tekrarlar için gün tahmin edilmez. XP olayları ve normal sonuç baseXp günlük kazanımı gösterir; eski veri eksikse açıkça belirtilir. Puan sıfırlama geçmiş kazanım kayıtlarını değiştirmez; tam profil sıfırlama takvimi de sıfırlar. Takvim ve hata verileri şifreli yedekte bulunur.
- Görsel büyütme yalnız inceleme amaçlı; seçenekler bu görünümde tıklanarak cevaplanmaz. Soru süresi devam eder.

## Sürüm doğrulaması

- Node sözdizimi, v0.9/v1.0 verisi ile göç, gerçek Test 1–5 JSON paket doğrulaması, 24 rozet/simge, 24 saat kuralı, XP, soru tipi analizi, 50/30/20 seçim, tarih filtreleri, cevap/taslak atomik kayıt, yeniden açılış, çoklu taslak, şık eşleme, gerçek WebCrypto yedek parola ve başarısız kayıt geri alma senaryoları otomatik test edildi.
- Fiziksel Android tablette görünüm ve PWA yeniden yükleme davranışı ayrıca gözle kontrol edilmelidir.

## v1.2 ek sözleşme ve davranış

- Ayrıntılı yeni şema: V12_JSON_STANDARD.md. Beş alan kodları: visual, spatial, memory, numeric, verbal. Önce soru, sonra paket etiketi; eski paketlerde konu/alt türden belirli anahtar sözcüklerle tahmin; belirsizler sınıflandırılmamış kalır. Bu alanlar çalışma organizasyonu içindir, MEB'in resmî sınıflandırması değildir.
- `usage: exam` paketleri normal test listesi/akıllı seçim/mixed bank dışında tutulur. Sınav geçmişinden yanlış ve boş soruların tekrar çözülmesi mümkündür. Normal paketler karma veya tekil sınavda kullanılabilir.
- Karma deneme: 20/30/40/60 benzersiz soru, hedef %30/30/20/15/5; eksik alanlarda diğer alanlardan seçilir, gerçek dağılım önceden gösterilir, toplam benzersiz soru eksikse başlatılmaz. Görülmemişlere öncelik. Özel paket kaynak soru sırasını korur. Uygun ve işaretli şıklar ayar açıkken karışabilir.
- Sınav yanıtları `data.examActive` (soru referansları, sıra, cevap, kesin süre sonu) olarak her cevapta şifreli kayda alınır. Ekran arka plana alınırsa açık sorunun duvar saati devam eder. Tarayıcı tamamen kapatılırsa yeniden açılışta açık soru süresi dolmuşsa boş işlenir, sonra sıradaki soru başlar. Duraklatma yok; iptal onaylıdır ve bitmemiş denemenin yanıtları analizlere eklenmez.
- Sınav sonunda sonuç `data.examResults` ve tüm cevap olayları/yanlış geçmişi tek şifreli kayıt işleminde işlenir. Yeniden açılış ve başarısız kayıt tekrarında çift puanlama yapılmaz. Normal test tamamlanma statüsü ve temel XP değişmez; eski yanlış düzelirse öğrenme XP'si sınav bitiminde geçerli olabilir. Sınav geçmişi takvimde ve genel yetenek analizinde yer alır. Fiziksel kaynak silinirse sonuç özeti kalır, ayrıntı tekrar çözümü kaynak yeniden yüklenince çalışır.
- `memory.studySeconds` ve `memory.stimulus` ayrı gösterim evresi. Sonra uyaran kaldırılır; soru ve seçenekler açılır. Gerçek Sınavda cevap süresi yalnız cevap evresini içerir. Normal çalışma süre kayıtları gösterim süresini de kapsar; var olan duraklatma/taslak davranışı korunur. İşitsel motor bu sürümde yok.
- Radar: ilk bağımsız soru yanıtı, v1.0 eski toplamı tüm zamanlar için tahmin; ölçülmeyen alan sıfır kabul edilmez. Bilişsel alan N değeri ve düşük veri uyarısı. Zekâ ölçümü veya tanılama değildir.
- Mevcut IndexedDB, PIN, profil, XP, 24 rozet ve 24 avatar, eski geçmiş kayıtları korunur. Sınav sonuçları ve oturumları şifreli yedek şemasına eklenir; tam profil sıfırlama bunları da siler. Yedekler önceki v1.1'e geri dönmek için kullanılmamalıdır.
- Doğrulama: Node sözdizimi, dört eski otomatik regresyon grubu (Test 1–10 paketleri dahil), yeni sınav/karma/özel paket/hatırlama/finalizasyon/yeniden açılış/PIN-yedek doğrulama senaryoları. Fiziksel Android/PWA görsel doğrulaması kurulum sonrası yapılmalıdır; bu ortamda tarayıcı ikilisi mevcut değildi.


## v1.3 ek sözleşme ve davranış

- V13_JSON_STANDARD.md güncel şemadır. Eski paket kimlikleri ve legacy memory.stimulus imzaları değişmez. memory.frames yeni sıralı görsel formatıdır; ses yoktur.
- Görsel hazırlık: mevcut soru ve hafıza karelerinin ön-decode işlemi, montajlı img decode, iki requestAnimationFrame bekleme. Süre ilk çizim sonrasında açılır. Sonraki soru boş zaman fırsatında hazırlanır; görsel önbelleği 24 öğe / 12 milyon piksel sınırına tabidir. Hazırlık başarısızsa yeniden deneme mümkündür.
- Yeni gerçek sınav sorusu opened/deadline sıfır olarak şifreli kaydedilir, açılış saati çizimden sonra başlar. localStorage'da yalnız opak oturum kimliği/sıra/zaman işareti; yeniden yükleme açık sorunun kesin bitişini korur. Yanıt süresi hafıza gösterimi hariçtir. Normal çalışmada da cevap süresi ayrı ölçülür; taslak gösterim ilerlemesi korunur.
- 48 kategorili avatar, 48 rozet. İlk 24'ün kimliği ve kazanımları korunur; tarihi bilinmeyen eski kazanımlara tarih uydurulmaz. Üç favori, ilerleme, kademe, kazanım tarihi. Aynı soru/deneme ile yapay rozet ilerlemesi engellenir. Kazanılmış rozetler XP sıfırlamayla silinmez, tam profil sıfırlamada silinir. Fotoğraf yükleme yok.
- Deneme grafikleri son 12 tamamlanan çalışmanın başarı ve cevap süresini gösterir. Aynı içerik karşılaştırması içerik parmak izine dayanır; farklı soru güçlükleri eşdeğer varsayılmaz. Rapor doğru/yanlış/boş, ortalama süre, tür ve tekil soru analizi, uygun tekrar ve çalışma önerisi içerir. Öneriler bağımsız soru yanıtları ve yeterli veri üzerinden şekillenir; resmî tanı veya sınav kazanma tahmini değildir.
- Otomatik testler eski kayıt ve paket göçü, gerçek PNG paketleri, şifreli yedek, eski ve yeni rozetler, favoriler, zamanlama, sıralı gösterim, sınav raporu ve geri alma senaryoları. Fiziksel Android/PWA kontrolü kullanıcı cihazında yapılmalıdır.


## v1.4 ek sözleşme ve davranış

- tangram.js: bağımsız motor; index.html içinde app.js'den önce yüklenir ve service worker çevrimdışı önbelleğine girer. V14_TANGRAM_JSON_STANDARD.md ayrı görev paketi biçimini açıklar, eski normal soru şeması değişmemiştir.
- Matematiksel yedi parça ve alan 16; konveks poligon kesişimi, kenar bağlantısı ve hedef birleşimle kapsama kontrolü. Sürükle/dokun/klavye, 45 derece dönüş, yansıma, geri alma ve ipucu. Alternatif geçerli çözümler kabul edilir. 20 görevlik ayrı başlangıç paketi, her görev geçerli bir yerleşimden oluşturulup doğrulandı.
- data.tangram (limit, packs, records) mevcut şifreli vault içinde saklanır. Yerel günlük 1 yeni görev, 1–5 veli ayarı, geçmiş günler birikmez. Önce yarım görev tamamlanır. Günlük hak açılışta sayılır. İlk tamamlamada 15 XP; tekrar kazanım yok. Kayıt hatasında tangram ve profil değişikliği geri alınır. Puan sıfırlama tamamlandı durumunu korur, tam profil sıfırlama tangram ilerlemesini sıfırlar ama paketleri korur.
- Tangram takvime ayrı çalışma türü olarak girer, normal test ve sınav istatistiklerini değiştirmez. Veli raporunda tamamlanan, ipucusuz görevler, kayıtlı aktif süre, zorluk ve çalışma günü sayıları.
- Veli raporu varsayılan son 30 gün; 7/30/90 gün ve tüm zamanlar. Güncel ve önceki eş uzunluktaki dönemler, en az 3 farklı bağımsız soru (ilk döneme ait yanıt), veri yoksa eksen noktası çizilmez. Tüm zamanlarda eski toplamlar tahmin olarak alınır, önceki dönem çizilmez. Zekâ puanı veya sınav kazanma tahmini yok.
- Testler: v1.3 regresyon grupları, geometrik paket doğrulaması, eş parçalı alternatif çözüm, kaydedilen günlük görev, sürükle-bırak simüle pointer olayları, otomatik hizalama, XP bir kez, kayıt başarısızlığı geri alma, günlük geçiş, profil sıfırlama, takvim ve yedek. Fiziksel Android/tablet görsel ve dokunma testi henüz yapılmadı.


## v1.4.1 düzeltmesi

- Tangramın eski kenar/köşe mıknatısı doğru yönlendirilmiş parçayı yanlış yakındaki kenara çekebiliyordu. Yeni motor aynı ölçü, yön ve biçimde yakın hedef yuvayı (0.52 geometrik birim) önceliklendirir. Tamamlanmış alternatif çözüm aynen kabul edilir; mevcut tüm parçalar birer farklı uyumlu hedefe yakınsa kesin çözüm kontrolü ile birlikte hizalanabilir. Yanlış yön, eksik parça veya çakışan iki parça otomatik doğru sayılmaz.
- Kaydedilmiş yarım görev açıldığında da tamamlanmaya yakın geçerli yerleşim denetlenir. Yeşil çizgi tam yerleşimi gösterir; ayrıca Kontrol et düğmesi ile kontrol ve kayıt tekrar denenebilir.
- İlk tangram paketinin JSON'u değişmez. Şifreli kayıt, ilerleme, günlük hak ve XP korunur. Fiziksel cihaz kontrolü kullanıcı tarafından yapılmalıdır.

## v1.5 — SEZGİ
- Mevcut app.js içindeki yerel SEZGİ motoru: son 30 gün, soru içerik imzası bazında ilk bağımsız yanıt, review hariç. 3 soru altı keşif; %80 altı ya da tekrarlanan hata pekiştirme; diğerleri kazanımı koruma. 5/3/2 hedefi, mevcut soru yetmezse tamamlayıcı seçim, en çok 10 eşsiz normal çalışma sorusu. Bilinmeyen zorluk tahmin edilmez.
- Yeni veri şeması yok. Günlük kimlik `SEZGİ · Günlük çalışma · YYYY-MM-DD` başlığı ve smart çalışma/taslak türünden türetilir; tamamlanma mevcut practiceResults ile belirlenir. Eski günün yarım çalışması sürdürülebilir. Tam profil sıfırlama doğal olarak SEZGİ geçmişini de sıfırlar. XP ve paket statüleri mevcut kurallara tabidir. Sınav ve tangram motorları değişmedi (v1.4.1 hizalama dahil).
- Sabit header ana sayfasında Veli Paneli düğmesi gate() üzerinden PIN kurulumu/doğrulamasına gider. Aktif çalışma sırasında gizlidir. Veli analizi admin ekranından açılır; mevcut şifreli vault ve backup doğrulaması değişmez.
- Öğrenci ekranı süresiz çalışma, gerçek görev sayısı, anlaşılır kategori kartları, tangram hatırlatıcısı ve devam/tamamlandı göstergesi. Veli ekranı N, doğruluk, ortalama yanıt zamanı, yanlış/süre dolumu, düşük veri uyarısı, öneri gerekçesi ve mevcut radar raporuna bağlantı içerir. Zekâ/tanı/sınav sonucu tahmini değildir.
- Node regresyon: önceki 11 test grubu ve yeni SEZGİ seçimi, PIN, yarım çalışma, yeniden açılış, günlük geçiş, reset, yedek uyumu. Tarayıcı ikilisi bu ortamda eksik; fiziksel Android kontrolü gerekir.
