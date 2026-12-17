# TikTok File Store (Vercel + Personal GCash QR + Manual Verify + Email Delivery)

Website na pwede mong i-host sa **Vercel**, ilagay ang link sa TikTok bio/video.
Buyer magbabayad sa **personal GCash QR mo** na naka-display sa website,
mag-submit ng payment details, **i-verify mo manually sa GCash app mo**,
tapos isang pindot mo lang sa email — automatic nang ma-email sa buyer ang file.
**Walang PayMongo, walang payment gateway, walang fee per sale.**

## Paano gumagana

1. Buyer opens your Vercel link from TikTok.
2. Buyer scans your GCash QR on the website and pays the exact amount.
   (Same phone? May "Save QR" button — i-save nila, tapos sa GCash: Scan → gallery.)
3. Buyer submits: email nila, GCash reference number, at screenshot ng payment.
4. **Darating sa Gmail mo ang order** — kasama ang details, screenshot, at isang
   green **"Verified — send the file"** button.
5. Buksan mo ang GCash app mo, i-check sa transaction history na totoong pumasok
   ang bayad na may reference number na yun. **Huwag umasa sa screenshot lang —
   pwede itong i-fake.**
6. Pindutin mo ang green button sa email → automatic ma-email sa buyer ang
   **private download link** ng file (expires in 7 days). Tapos.

## Setup (one-time)

### 1. Gmail (email sender + dito darating ang orders)
1. Google Account → **Security** → i-on ang **2-Step Verification**.
2. Security → **App passwords** → gumawa ng bago ("TikTok Store").
   Bibigyan ka ng 16-character password.
3. Ilalagay mo ito sa Vercel env vars (step 3). **Hindi** ito ang normal
   Gmail password mo, at huwag i-send kahit kanino.
4. Gmail limit ~500 emails/day — sobra pa sa simula.

### 2. Private file storage (dito ilalagay ang file na binebenta)
- Sa Vercel project mo: **Storage → Create → Blob → Private**.
- I-upload ang file mo doon (hal. `products/my-file.apk`).
- **HUWAG** ilagay ang file sa `public/` folder o sa loob ng zip/repo —
  kung sino ang makakuha ng link, libre nilang mada-download.
- Malaking file (hal. 247MB APK) = hindi kasya sa email attachment
  (Gmail limit ~25MB). Kaya `DELIVERY_MODE=link` — private download link
  ang ise-send sa email, valid ng 7 days.

### 3. Deploy sa Vercel
1. I-upload ang project sa GitHub (private repo recommended) o
   i-deploy gamit ang Vercel CLI (`vercel --prod`).
2. Framework Preset: **Other**. Output Directory: `public` (naka-set na sa `vercel.json`).
3. Sa Vercel: **Settings → Environment Variables** — ilagay lahat ng nasa
   `.env.example` na may totoong values mo, kasama ang sarili mong
   `ADMIN_SECRET` (mahabang random na sikreto para sa approve link).
   **Huwag i-send ang mga sikreto kahit kanino, kahit sa chat.**
4. Redeploy pagkatapos maglagay ng env vars.
5. Ang GCash QR mo ay nasa `public/gcash-qr.png` (QR code lang ang kita,
   walang pangalan/number sa image). Palitan mo ang file na ito kung
   magbago ang QR mo. Note: pag ni-scan ng buyer, ipapakita ng GCash app
   nila ang recipient name/number mo — ganun talaga ang personal QR.

### 4. Test muna bago i-live
1. Buksan ang website mo, mag-submit ng test order gamit ang sarili mong email.
2. I-check: dumating ba ang order email sa Gmail mo kasama ang green button?
3. Pindutin ang button → dumating ba ang download link email? Gumagana ba ang link?
4. Ilagay ang link sa TikTok bio mo.

## Pagpalit ng product / presyo
Sa Vercel Environment Variables lang:
- `PRODUCT_NAME`, `PRODUCT_DESCRIPTION`, `PRODUCT_PRICE_PHP`
- `PRODUCT_BLOB_PATHNAME` (path ng file sa private Blob store)
- `PRODUCT_FILE_NAME` (pangalan ng file na makikita ng buyer)
Tapos redeploy. Hindi mo na kailangang galawin ang code.

## Importanteng paalala
- **Manual verification ito, hindi automatic.** Bawat order ay kailangan mong
  i-check sa GCash at pindutin ang approve button. Kung tulog ka, maghihintay
  ang buyer. Sabihin mo ito sa TikTok mo para hindi sila magreklamo.
- **I-verify lagi sa GCash transaction history** — amount + reference number +
  oras. Ang screenshot ay pwedeng i-edit/i-fake, at ang reference number ay
  pwedeng kopyahin ng iba. Isang reference = isang order lang dapat.
- Ang buyer na nakakuha na ng file ay pwede itong i-share sa iba — walang
  DRM ang setup na ito. Ang download link ay nag-e-expire ng 7 days, pero
  ang file mismo ay hindi.
- I-test muna nang mabuti ang binebenta mong file bago ibenta — refund at
  reklamo ang kapalit kung hindi gumagana sa phone ng buyer.
- Kung ang binebenta mo ay modified version ng app/game ng ibang company,
  may risk ng takedown at TikTok account restriction. Desisyon at
  responsibilidad mo iyon bilang seller.
