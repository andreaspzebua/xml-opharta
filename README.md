# Generator XML Daftar Harta – SPT Tahunan OP (Coretax)

Aplikasi web statis (1 file HTML, tanpa server, tanpa pustaka luar). Semua data diproses di browser pengguna.

## Isi folder
- `index.html` — aplikasi lengkap, siap diunggah ke website (mis. taxyapper). Bisa juga dibuka langsung dari komputer.
- `harta-config.json` — (opsional) konfigurasi eksternal. Jika diletakkan satu folder dengan `index.html` di server web, isinya otomatis menimpa konfigurasi bawaan. Dipakai bila Coretax mengubah kode/kolom tanpa perlu menyentuh HTML.
- `src/` — sumber untuk pengembangan (config.js, app.js, style.css, body.html, countries.json). Jalankan `python3 build.py ../index.html` di folder `src` untuk membangun ulang `index.html`. Font Satoshi dan gambar maskot (`src/assets/`) disisipkan ke dalam HTML.

## Domain & tampilan
- Rencana alamat: https://xmlhartaop.taxyapper.my.id/ (sudah dipasang sebagai canonical/og:url). Cukup unggah `index.html` ke root domain itu.
- Tampilan disamakan dengan Generator XML PPh 21 (xmlpph21.taxyapper.my.id): kertas bergaris krem, tinta teal #0E5E5A, koral #FF8A65, stabilo #FFB59C, tab map folder, panel berbayangan tegas. Judul Satoshi (disisipkan), teks Atkinson Hyperlegible Next, angka Atkinson Hyperlegible Mono (Google Fonts).
- Menu: Generator, Update Template, Panduan, Hubungi saya. Unduh Excel versi DJP / versi taxyapper dan impornya ada di kotak Excel pada tab Generator (tautan `#excel` menggulir ke kotak itu). Tautan lain: `#update`, `#panduan`, `#kontak`.
- Tab Hubungi saya memakai formulir Tally yang sama dengan Pemandu SPT OP (q5ba1O) dengan parameter `aplikasi=xmlharta`.

## Excel versi taxyapper (satu file, banyak tab)
Tombol di kotak Excel (tab Generator) membuat file .xlsx berisi tab MULAI (NPWP, tahun pajak, nama, versi template), tab RINGKASAN (rumus jumlah harta dan total nilai per jenis; dilewati saat impor), tab `1. Kas` sampai `6. Lainnya` (judul kolom berbahasa Indonesia, baris petunjuk, dropdown kode/negara/pilihan), dan tab REF tersembunyi. Saat diunggah, setiap tab yang terisi menjadi satu kelompok harta, sehingga menghasilkan satu XML per jenis. Tab dikenali dari namanya (hanya bila tab MULAI, atau IDENTITAS di versi 1, ada). Isian kosong: negara = Indonesia; kendaraan tanpa kepemilikan = atas nama sendiri, NIK/nama pemilik dari tab MULAI.

### Versi template & Update Template
- Nomor versi ada di `TPL_VERSI` dan riwayatnya di `TPL_LOG` (app.js), ditulis sebagai teks ke sel B7 tab MULAI. Rilis pertama = 1.0. File uji coba sebelum rilis (tab IDENTITAS tanpa nomor, atau nomor "2") ditampilkan sebagai "uji coba (sebelum v1.0)" dan tetap bisa diperbarui.
- Bila tata letak Excel diubah: naikkan `TPL_VERSI`, tambah catatan di `TPL_LOG`. Tab Update Template membaca file versi lama (atau Excel versi DJP / ekspor Coretax) lalu menulis ulang ke versi terbaru tanpa mengubah data di aplikasi.
- Catatan versi aplikasi ada di `APP_LOG` (tombol kecil di bawah judul). Rilis pertama di situs = v1.0 (31-12-2026).

### Simpan data
Tombol Simpan data menawarkan Excel versi taxyapper, Excel versi DJP (tata letak template Coretax, satu file per jenis, .zip bila lebih dari satu), atau cadangan .json., judul kolom dari `label` di konfigurasi.

## Impor hasil Ekspor Coretax
File `data_export_….xlsx` dari tombol Ekspor di tabel daftar harta Coretax bisa diimpor langsung (judul kolom dikenali lewat `aliases`). File ini tidak memuat NPWP/tahun, jadi diisi di langkah 1. Bila Coretax mengganti judul kolom ekspor, tambahkan judul baru ke `aliases` field terkait.

## Bila Coretax mengubah template
Ubah salah satu:
1. `harta-config.json` di server (paling mudah, tanpa ubah HTML), atau
2. blok `<script id="harta-config">` di `index.html` / `src/config.js`.

Yang bisa diubah: daftar kode harta (`codes`), urutan & nama tag XML (`fields[].key`), judul kolom Excel (`fields[].excel`, `aliases`), elemen akar/daftar (`root`, `list`), kode Keterangan PPS (`remarks`), dan daftar negara (`countries`).

## Format XML yang dihasilkan
Persis seperti contoh XML resmi: header UTF-8 standalone, akar `...Bulk` dengan `xmlns:xsi`, indentasi tab, baris CRLF, tag `Remarks` tidak ditulis bila kosong. Uji: mengimpor 6 contoh XML resmi lalu membangkitkan ulang menghasilkan file yang identik byte-per-byte.

## Keamanan data
- index.html memasang Content-Security-Policy: hanya boleh memuat font (Google Fonts), formulir Tally, dan penghitung kunjungan GoatCounter (`img-src https://taxyapper.goatcounter.com/count`); `connect-src 'self'` (hanya untuk harta-config.json di domain yang sama), `form-action 'none'`. Alamat lain diblokir browser.
- Penghitung kunjungan: `hitungKunjungan()` di `src/app.js` mengirim satu gambar 1x1 ke taxyapper.goatcounter.com dengan path tetap `/xmlhartaop`, tanpa cookie, isian, nama file, query, hash, atau referrer. Hanya aktif di domain xmlhartaop.taxyapper.my.id, jadi pratinjau dan file lokal tidak terhitung. Bila domain berganti, ubah juga nama domain di fungsi itu.
- Isian disimpan di localStorage browser (kunci `generator-xml-harta-v1`); tombol "Hapus data dari perangkat ini" di bagian 3 menghapusnya.
- Pratinjau Artifact Claude dibangun dengan `python3 build.py <keluaran> --tanpa-csp` karena runtime pratinjau menyisipkan skripnya sendiri. File untuk situs selalu dibangun tanpa flag itu.

## Font Satoshi untuk membangun ulang
Berkas `Satoshi-Bold.woff2` dan `Satoshi-Black.woff2` tidak disimpan di repo publik ini karena alasan lisensi font. `index.html` tetap berjalan tanpa berkas itu. Sebelum menjalankan `build.py`, unduh Satoshi dari https://www.fontshare.com/fonts/satoshi lalu letakkan kedua berkas di `src/assets/`.
