# Borsa Terminal

[![Testler](https://github.com/ibrahim1y/BIST-Terminal/actions/workflows/testler.yml/badge.svg)](https://github.com/ibrahim1y/BIST-Terminal/actions/workflows/testler.yml)

Borsa İstanbul hisselerini izlemek ve sanal alım-satım yapmak için bir web uygulaması. Gerçek emir göndermez, gerçek para kullanmaz.

**Canlı site:** [bist-terminal-pif6.onrender.com](https://bist-terminal-pif6.onrender.com)

> Site ücretsiz sunucuda çalışır. Bir süre ziyaret edilmezse uykuya geçer, ilk açılış bir dakika kadar sürebilir. Açılınca **Demo portföyü yükle** düğmesiyle son 3 ayın gerçek fiyatlarıyla kurulmuş örnek portföy görülebilir.

## Ekran Görüntüleri

**Portföy:** dönem kâr/zararı, elde kalan lotların kâr/zarar grafiği ve dağılım

![Portföy sayfası](docs/ekran-goruntuleri/portfoy.png)

**Piyasa:** hisse listesi, teknik göstergeli mum grafiği, al/sat paneli ve piyasa özeti

![Piyasa sayfası](docs/ekran-goruntuleri/piyasa.png)

**Telefon görünümü**

<img src="docs/ekran-goruntuleri/mobil.png" alt="Telefon görünümü" width="300">

## Öne Çıkan Teknik Çözümler

- **Ağırlıklı ortalama maliyet ve kâr/zarar:** Alımlar ortalama maliyeti günceller, satışlar gerçekleşen kârı ayırır. Açığa satış engellenir. Kâr/zarar grafiği yalnızca hâlâ elde olan lotları sayar ve seçilen dönemin başından sıfırdan başlar.
- **Eksik piyasa verisinin onarılması:** Yahoo'nun günlük verisi bazen bir günü atlar, saatlik verisi ise seans sonu kapanışını içermez. Günlük kapanışlar saatlik veriyle tamamlanır, böylece günlük değişim doğru güne göre hesaplanır.
- **Bölünme ve bedelsiz sermaye artırımı:** Yahoo eski fiyatları bölünme oranıyla düzeltir. Uygulama da eski işlemlerin lotunu ve fiyatını aynı oranla düzeltir, küsurat lotu nakde çevirir. Böylece portföy sahte zarar göstermez.
- **Kendini güncelleyen hisse listesi:** BIST 100 endeksinin üyeleri KAP'tan, şirket adları İş Yatırım'dan, sektörler KAP'tan günde bir alınır. Endeksten çıkan ama portföyde duran hisseler ayrıca izlenir.
- **Yavaş veri kaynağına rağmen hızlı yanıt:** 100 hissenin verisi arka planda yenilenen önbellekte tutulur. İstekler hemen yanıtlanır, kimse bakmıyorsa yenileme durur.
- **Herkese açık sunucu için koruma:** İstek gövdesi, işlem sayısı ve adres başına istek sayısı sınırlanır.
- **Testler:** Hesap kodu internete çıkmadan test edilir. Backend ve frontend testleri, lint ve derleme her push'ta GitHub Actions'ta çalışır.

## Mimari

```mermaid
flowchart LR
    Tarayici["Tarayıcı<br/>React + Lightweight Charts"] -- "/api" --> API["FastAPI<br/>önbellek, koruma,<br/>portföy analizi"]
    API -- "derlenmiş arayüz" --> Tarayici
    API --> Neon["Postgres (Neon)<br/>kişisel hesaplar"]
    API --> Yahoo["Yahoo Finance<br/>fiyatlar, bölünmeler"]
    API --> KAP["KAP<br/>endeks üyeleri, sektörler"]
    API --> ISY["İş Yatırım<br/>şirket adları"]
```

Terminal iki şekilde açılır:

- **Bankanın içinde:** Banka Simülasyonu'nun Yatırım sayfasında gömülü çalışır. Her banka müşterisinin kendi portföyü vardır ve sunucuda (Postgres) saklanır. Üyelik yoktur; banka, müşterinin anahtarından türetilmiş bir yatırım anahtarı verir, sunucu bunun yalnızca özetini tutar.
- **Tek başına:** portföy ve işlem geçmişi tarayıcının `localStorage` alanında tutulur, veritabanı gerekmez.

## Özellikler

- Hisse listesi, arama, favoriler, yükselen ve düşen sekmeleri, mini grafikler
- İzleme listeleri: birden çok adlı izleme listesi oluşturma, düzenleme ve hisse ekleme/çıkarma; kişisel hesapta da saklanır
- Mum ve çizgi hisse grafikleri, 1G'den 5Y'ye dönem seçimi, tam ekran
- Hacim ve teknik göstergeler: SMA, EMA, Bollinger, RSI, MACD
- Hisse özeti, piyasa genişliği, en çok yükselen ve düşen hisseler
- Fiyat alarmı: hisse hedef fiyata çıkınca veya inince uygulama içi bildirim; alarmlar kişisel hesapta da saklanır; bankaya bağlıyken tetiklenen alarmlar bankaya da bildirilir
- Düzenli yatırım talimatı: seçilen hisse için her ayın belirlenen gününde (1-28) belirlenen tutarla nakit bakiyeden otomatik alım; talimatlar kişisel hesapta da saklanır; çoklu sekmede çift alım Web Locks ile önlenir; banka bağlıyken nakit yetmezse eksik tutar bankadan istenir
- Endeks, döviz ve altın şeridi
- Sanal alım-satım ve ağırlıklı ortalama maliyet
- Portföy özeti, 1G'den 5Y'ye dönem kâr/zararı, dağılım grafiği
- Bölünme ve bedelsiz sermaye artırımlarında eski işlemlerin otomatik düzeltilmesi
- Endeksten çıkan ama portföyde duran hisselerin fiyatlarının güncel tutulması
- Portföy grafiği: toplam kâr/zarar ve portföy değeri görünümleri
- Nakit bakiye; banka simülasyonundan para yatırma ve bankaya çekme (satış parası T+2 takasla çekilebilir)
- Tek tıkla örnek portföy ve portföyü sıfırlama
- İşlem geçmişi ve nakit hareketleri
- Veri alınamadığında son alınan fiyatlarla çalışma

## Teknolojiler

- **Frontend:** React, Vite, Tailwind CSS, Lightweight Charts, Recharts
- **Backend:** FastAPI, yfinance, pandas

## Kurulum

Python 3.12 ve Node.js 24 ile denenmiştir.

```bash
git clone https://github.com/ibrahim1y/BIST-Terminal.git
cd BIST-Terminal
```

### Backend

```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
```

macOS ve Linux'ta sanal ortamı `source venv/bin/activate` ile etkinleştirin.

### Frontend

```bash
cd frontend
npm install
```

## Çalıştırma

İki ayrı terminal gerekir.

**Backend** (`backend` klasöründe, sanal ortam etkinken):

```bash
python -m uvicorn main:app --reload
```

**Frontend** (`frontend` klasöründe):

```bash
npm run dev
```

Uygulamayı [http://localhost:5173](http://localhost:5173) adresinden açın. Vite, `/api` isteklerini 8000 portundaki backend'e yönlendirir.

Kişisel hesapları yerelde denemek için backend'i `HESAP_VERITABANI=hesaplar.sqlite` ortam değişkeniyle başlatın.

## Yayın

Proje tek bir Docker imajıyla yayınlanır: arayüz derlenir ve backend hem API'yi hem arayüzü aynı adresten sunar. `render.yaml` dosyası [Render](https://render.com) için hazırdır, depo bağlanınca site kendiliğinden kurulur.

Kişisel hesaplar için `DATABASE_URL` ortam değişkenine bir Postgres (ör. Neon) adresi girilir. Boşsa kişisel hesaplar kapalı kalır; kayıtlar geçici bir yere yazılmaz. `GET /api/durum` hangi deponun kullanıldığını gösterir.

Herkese açık sunucuda kötüye kullanıma karşı istek gövdesi 256 KB, portföy istekleri 2000 işlem ve her adres dakikada 120 istekle sınırlıdır.

`main` dalına yapılan her push önce GitHub Actions'ta test edilir, Render da siteyi aynı commit'ten yeniden kurar.

## Testler

`frontend` klasöründe:

```bash
npm test
```

Testler al/sat, kâr/zarar, bakiye, bölünme düzeltmesi, örnek portföy ve teknik gösterge hesaplarını kapsar.

Portföy analizi, şirket listesi, endeks, önbellek ve istek sınırı testleri için `backend` klasöründe:

```bash
python -m unittest
```

## API

| Uç | Açıklama |
|---|---|
| `GET /api/hisseler` | Hisse listesi: fiyat, günlük değişim, gün özeti, hacim, mini grafik verisi, şirket adı ve sektör (30 saniye önbellekli) |
| `GET /api/hisseler/ek` | Endekste olmayan hisseler için aynı bilgiler. `semboller` parametresi virgülle ayrılır, en fazla 20 hisse |
| `GET /api/bolunmeler` | Hisselerin son 5 yıldaki bölünme ve bedelsiz sermaye artırımları: tarih, oran ve o günkü kapanış (6 saat önbellekli) |
| `GET /api/gostergeler` | BIST 100, BIST 30, BIST Banka, Dolar/TL, Euro/TL ve ons altın (30 saniye önbellekli) |
| `GET /api/grafik/{sembol}` | Hissenin mum verisi. `donem` parametresi: `1g`, `1h`, `1a`, `3a`, `1y`, `5y` (varsayılan `3a`) |
| `POST /api/portfoy-analiz` | İşlem geçmişinden ağırlıklı ortalama maliyet, açık ve gerçekleşen kâr ile günlük zaman serisi |
| `POST /api/portfoy-analiz/gun-ici` | Aynı analiz, gün içi seriyle. `donem`: `1g` (2 dakikalık), `1h`, `1a`, `3a`, `1y` (saatlik) |
| `GET /api/durum` | Kişisel hesap deposu: `postgres`, `yerel` veya `null` (kapalı) |
| `GET /api/hesap` | Kişisel hesabın kaydı ve sürümü. Anahtar `X-Yatirim-Anahtari` başlığında gönderilir |
| `PUT /api/hesap` | Hesabı kaydeder. Gönderilen sürüm eskiyse yazmaz, `409` ile güncel kaydı döner |
| `POST /api/portfoy-donem-kari` | Elde kalan lotların 1G-5Y dönem başı referansları, satılan lotlar hariç |

## Notlar

- Fiyatlar Yahoo Finance'ten alınır ve gecikmeli olabilir.
- Şirket adları ve sektörler `backend/sirketler.json` dosyasındadır. Listeye yeni hisse eklenince adı İş Yatırım'dan, sektörü KAP'tan açılışta ve günde bir otomatik tamamlanır. BIST 100 endeksinin üyeleri de KAP'tan günde bir alınıp `backend/bist100.json` dosyasına yazılır; endeks değişince liste kendiliğinden güncellenir.
- Bir hisse bölünür veya bedelsiz sermaye artırımı yaparsa bundan önceki işlemlerin lotu oranla çarpılır, fiyatı bölünür. Küsurat lot o günün kapanışından nakde çevrilir. Düzeltilen kayıtlar işlem geçmişinde işaretlenir.
- Tek başına açılan terminalde portföy, işlem geçmişi, nakit hareketleri ve son fiyatlar yalnızca tarayıcının `localStorage` alanında tutulur. Tarayıcı verileri silinirse bunlar da silinir.
- Bankanın içinde açılan terminalde kayıtlar sunucudadır. Hesaba yalnızca banka müşterisinin anahtarıyla ulaşılır; bankanın tarayıcıdaki anahtarı silinirse portföye de ulaşılamaz. Hesaplamalar tarayıcıda yapılır, sunucu kayıtları saklar ama her işlemi yeniden hesaplamaz.
- Para yatırma simülasyondur, gerçek para kullanılmaz. Para yalnızca banka uygulamasından gelir; terminali gömebilecek banka adresleri derlemede ve sunucuda `VITE_BANKA_ADRESI` ile (boşlukla ayrılarak) verilir.
- Bu proje yatırım tavsiyesi vermez.

## Yasal Uyarı

- Bu proje eğitim ve tanıtım amaçlıdır, ticari değildir. Gerçek emir göndermez, gerçek para kullanmaz ve yatırım tavsiyesi vermez.
- Fiyatlar Yahoo Finance'ten `yfinance` kütüphanesiyle gecikmeli alınır. Veriler Yahoo'nun ve veri sağlayıcılarının kullanım koşullarına tabidir. Doğrulukları garanti edilmez.
- Şirket adları İş Yatırım'dan, BIST 100 üyeleri ve sektörler Kamuyu Aydınlatma Platformu'ndan (KAP) alınır.
- Proje Borsa İstanbul, Yahoo, KAP veya İş Yatırım ile bağlantılı değildir ve onlar tarafından onaylanmamıştır. BIST ve BIST 100, Borsa İstanbul A.Ş.'nin markalarıdır, burada yalnızca hisseleri tanımlamak için kullanılır.
- Canlı site arama motorlarına kapalıdır (`robots.txt` ve `noindex`).

## Sorun Giderme

**Windows'ta `DLL load failed ... Uygulama Denetimi ilkesi bu dosyayı engelledi`:** Windows Akıllı Uygulama Denetimi, pandas gibi paketlerin dosyalarını engelleyebilir. Bu durumda backend başlamaz.
