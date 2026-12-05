# Jejak Keluarga — Web App Google Apps Script

Aplikasi full-stack keluarga besar: direktori anggota, silsilah, agenda,
galeri memori, notifikasi WhatsApp otomatis, dan ekspor dokumen — berjalan
di atas Google Apps Script (backend) + Google Sheets (database) + Google
Drive (penyimpanan foto/dokumen). Tidak perlu server atau hosting berbayar.

> **Catatan jujur:** permintaan awal menyebut beberapa nama skill
> (`gas-pro-api`, `github-pages-deploy-guide`, `gas-rahasia-script-properties`,
> `gas-scale-turbo`, `gas-migrasi-database`, `gas-notifikasi-wa-crm`,
> `gas-doc-engine`) yang tidak ada di katalog skill saya. Proyek ini
> menerapkan **prinsip** yang sama (keamanan, performa, migrasi, notifikasi,
> dokumen) langsung dalam kode di bawah, tanpa skill tersebut.

## Struktur proyek

| File | Fungsi |
|---|---|
| `Code.gs` | Routing `doGet`, semua fungsi API yang dipanggil dari HTML |
| `Config.gs` | Akses rahasia/konfigurasi lewat **Script Properties** (prinsip keamanan) |
| `Setup.gs` | Wizard sekali-jalan: buat Sheets, folder Drive, isi Script Properties |
| `Migration.gs` | Runner migrasi skema database bernomor versi (prinsip migrasi) |
| `DB.gs` | Baca/tulis Sheets dengan **cache 5 menit** agar cepat & hemat kuota |
| `Auth.gs` | Validasi akun Google terhadap sheet Anggota + daftar Admin |
| `NotifikasiWA.gs` | Kirim WhatsApp via API pihak ketiga + log riwayat (CRM ringan) |
| `DocEngine.gs` | Hasilkan Google Docs (Kartu Biodata, Buku Silsilah) otomatis |
| `*.html` | Halaman: `beranda`, `direktori`, `silsilah`, `agenda`, `memori`, `admin`, `login`, `403`, plus partial `Header`, `Stylesheet`, `JavaScript` |
| `docs/index.html` | Halaman statis untuk GitHub Pages yang mengalihkan ke URL Web App |

## Langkah deploy

### 1. Siapkan proyek Apps Script
```bash
npm install -g @google/clasp
clasp login
clasp create --type webapp --title "Jejak Keluarga" --rootDir .
```
Ini membuat `.clasp.json` berisi `scriptId` asli (ada contohnya di
`.clasp.json.contoh`). **Jangan commit `.clasp.json` ke GitHub publik** kalau
Anda ingin scriptId tetap privat — tambahkan ke `.gitignore`.

### 2. Push kode
```bash
clasp push
```

### 3. Jalankan wizard setup (sekali saja)
Buka proyek di `clasp open`, pilih fungsi `runSetupWizard` di dropdown
function, klik **Run**. Ini membuat Spreadsheet database, folder Drive,
dan sheet-sheet sesuai PRD, lalu otomatis menjalankan migrasi awal.

### 4. Isi rahasia (WAJIB, manual, jangan hardcode)
Masih di editor Apps Script, buka tab **Project Settings → Script
Properties**, atau jalankan sekali dari editor:
```js
setConfig_(CONFIG_KEYS.WA_API_URL, 'https://api.penyedia-wa-anda.com/send');
setConfig_(CONFIG_KEYS.WA_API_TOKEN, 'token-rahasia-anda');
setConfig_(CONFIG_KEYS.ADMIN_EMAILS, 'anda@gmail.com,admin2@gmail.com');
```
Nilai-nilai ini tersimpan di Script Properties Google, **tidak pernah**
masuk ke file kode, sehingga aman walau proyek ini di-push ke GitHub publik.

### 5. Deploy sebagai Web App
`Deploy → New deployment → Web app`. Set **Execute as: Me**, **Who has
access**: sesuai kebutuhan privasi keluarga (disarankan "Anyone within
[domain]" jika pakai Google Workspace keluarga, atau "Anyone" + andalkan
pengecekan email di `Auth.gs` jika pakai akun Gmail biasa).

Salin URL Web App yang muncul (`https://script.google.com/macros/s/.../exec`).

### 6. (Opsional) Alamat mudah diingat lewat GitHub Pages
GitHub Pages hanya bisa menyajikan file statis — ia **tidak bisa**
menjalankan backend Apps Script. Jadi `docs/index.html` di sini hanyalah
halaman pengalih (redirect) ke URL Web App di atas, supaya keluarga cukup
mengingat `https://nama-anda.github.io/jejak-keluarga/`.

1. Buka `docs/index.html`, ganti dua kemunculan `GANTI_DENGAN_URL_WEBAPP`
   dengan URL Web App dari langkah 5.
2. Push repo ini ke GitHub.
3. Di repo GitHub: **Settings → Pages → Branch: main, folder: /docs → Save**.
4. Tunggu beberapa menit, alamat GitHub Pages Anda akan aktif.

### 7. Tambahkan anggota pertama
Buka Spreadsheet database (link muncul di log setelah `runSetupWizard`),
isi sheet **Anggota** dengan data diri Admin (kolom `Email` harus sama
persis dengan akun Google yang dipakai login), `Peran = Admin`,
`StatusAktif = Aktif`. Setelah itu, anggota lain bisa ditambahkan lewat
Panel Admin di dalam aplikasi.

### 8. Aktifkan pengingat WA otomatis
Jalankan fungsi `setupTriggers_()` sekali dari editor Apps Script untuk
memasang trigger harian: pengingat ulang tahun (jam 07:00) dan pengingat
agenda H-1 (jam 18:00).

## Menambah migrasi skema baru

Setiap kali Anda menambah kolom/sheet baru di versi berikutnya, tambahkan
satu entri baru di array `MIGRATIONS` pada `Migration.gs` (jangan ubah yang
lama), lalu jalankan `runMigrations_()` lagi — aman dijalankan berulang
kali karena setiap versi hanya dieksekusi sekali (dicatat di sheet
`_Migrations`).

## Catatan keamanan

- Semua token/URL API WhatsApp disimpan di Script Properties, bukan di
  kode — aman untuk repo publik.
- Akses halaman diperiksa di server (`Auth.gs`), bukan hanya disembunyikan
  di tampilan — pengguna tidak bisa membuka halaman Admin hanya dengan
  mengetik URL.
- Peran Admin divalidasi dua lapis: kolom `Peran` di sheet **dan** email
  harus ada di `ADMIN_EMAILS` (Script Properties) — supaya satu baris
  sheet yang salah edit tidak otomatis memberi hak Admin.
