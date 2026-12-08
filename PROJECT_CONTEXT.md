# NOVA-07 — Proje hafızası

Güncel sürüm: **1.1**. Statik HTML/CSS/JavaScript, GitHub Pages üzerinde çevrimdışı kullanılabilir PWA. Sunucu, harici hizmet, harici grafik kütüphanesi veya hesap gerektirmez. Soru paketleri ve kullanıcı kayıtları depoya konmaz.

## Dosyalar ve dağıtım

- index.html: sürüm, sabit gezinme ve uygulama kabuğu.
- app.js: şifreli depo, PIN, soru motoru, profil/XP, yanlış defteri, analiz, çalışma seçimi, yedek, taslaklar.
- style.css: duyarlı 4/6 şık ekranı, çalışma alanı, analizler, görsel büyütme.
- sw.js: sürüm numaralı PWA çevrimdışı önbelleği.
- Mevcut manifest.webmanifest ile icon-192.png ve icon-512.png değişmez.
- Sürüm yükseltmesi: dört çalışma dosyasını aynı depoda birlikte değiştir. Uygulamayı kaldırma, tarayıcı verisini silme veya site adresini değiştirme. Varsa şifreli yedek al. Uygulamadaki Güncelle düğmesini internet bağlantısıyla kullan.
- Her sürümde CHANGELOG ve bu belge güncellenir. Bu belgelerde öğrenci bilgisi, soru görselleri, gerçek PIN, yedek parola veya cevap geçmişi bulunmaz.

## Veri ve güvenlik

- IndexedDB: nova07-private / vault; kayıt anahtarı nova07.v1, cihaz anahtarı nova07.device-key. v0.8+ AES-GCM non-extractable cihaz anahtarı. Eski parolalı kayıtlar tek seferlik geçişle açılır.
- Öğrenci mevcut 24 simgeden PIN gerekmeksizin seçim yapabilir; yalnızca avatar alanı değişir. Profil adı, sıfırlama ve diğer yönetim işlemleri veli panelinde kalır. Fotoğraf yükleme yoktur.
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
