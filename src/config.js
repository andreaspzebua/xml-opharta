/* =====================================================================
   KONFIGURASI GENERATOR XML DAFTAR HARTA (Lampiran L-1 SPT Tahunan OP)
   ---------------------------------------------------------------------
   Bila Coretax mengubah template, CUKUP ubah bagian ini:
   - codes      : daftar kode harta (kode & uraian)
   - fields     : urutan kolom = urutan kolom Excel = urutan tag XML
       key      : nama tag XML persis seperti di skema Coretax
       excel    : judul kolom di template Excel Coretax (untuk impor/ekspor)
       aliases  : judul kolom lain yang juga dikenali saat impor
       type     : code | text | tin | year | money | country | select | remarks
       required : wajib diisi
       omitIfEmpty : tag tidak ditulis bila kosong (perilaku ekspor Excel Coretax)
   - root/list  : nama elemen akar & elemen daftar di XML
   Jika aplikasi di-hosting, file "harta-config.json" (format sama, JSON)
   yang diletakkan satu folder dengan HTML akan otomatis menimpa konfigurasi ini.
   ===================================================================== */
window.HARTA_CONFIG = {
  versi: "Template Coretax Lampiran SPT OP - Daftar Harta (06-03-2026) + format ekspor tabel Coretax",
  remarks: [
    { code: "", label: "Bukan harta PPS (kosongkan)" },
    { code: "01", label: "01 – Harta PPS" },
    { code: "02", label: "02 – Harta Investasi PPS" }
  ],
  categories: [
    {
      id: "kas", label: "Kas & Setara Kas", short: "Kas", icon: "💰",
      intro: "Uang tunai, tabungan, giro, deposito, e-wallet, dan sejenisnya. Isi saldo per 31 Desember tahun pajak.",
      root: "CashAndCashEquivalentBulk", list: "CashAndCashEquivalentList",
      fileName: "PIT L1 Harta Kas Setara Kas",
      display: ["BankName", "AccountNumber"], valueKey: "Balance",
      codes: [
        { code: "0101", label: "Uang Tunai/Bank Note/Koin" },
        { code: "0102", label: "Tabungan (Bank/Lembaga Keuangan)" },
        { code: "0103", label: "Giro" },
        { code: "0104", label: "Deposito" },
        { code: "0105", label: "Uang elektronik" },
        { code: "0106", label: "Cek" },
        { code: "0107", label: "Wessel" },
        { code: "0108", label: "Commercial Paper" },
        { code: "0109", label: "Setara Kas Lainnya" }
      ],
      fields: [
        { key: "Code", excel: "KODE*", aliases: ["Kode", "Kode Harta"], type: "code", required: true, label: "Jenis harta" },
        { key: "AccountNumber", excel: "NOMOR AKUN*", aliases: ["Nomor Rekening", "No Rekening", "Nomor Akun/Rekening", "No. Rekening", "Nomor Rekening/Akun"], type: "text", required: true, label: "Nomor rekening / akun", help: "Nomor rekening bank, nomor bilyet deposito, atau nomor akun e-wallet. Untuk uang tunai, isi misalnya: TUNAI.", example: "1234567890" },
        { key: "AccountOnBehalfOf", excel: "ATAS NAMA*", aliases: ["Nama Pemilik Rekening", "Atas Nama Rekening"], type: "text", required: true, label: "Atas nama", help: "Nama pemilik rekening sesuai buku tabungan.", example: "BUDI SANTOSO", autofill: "name" },
        { key: "BankName", excel: "NAMA BANK/ INSTITUSI*", aliases: ["Nama Bank", "Bank", "Institusi", "Nama Bank/Institusi", "Nama Institusi"], type: "text", required: true, label: "Nama bank / institusi", example: "BANK MANDIRI" },
        { key: "Country", excel: "LOKASI HARTA*", aliases: ["Negara", "Lokasi"], type: "country", required: true, label: "Negara lokasi harta", default: "Indonesia" },
        { key: "Year", excel: "TAHUN PEROLEHAN*", aliases: ["Tahun"], type: "year", required: true, label: "Tahun perolehan", help: "Tahun rekening dibuka / harta diperoleh." },
        { key: "Balance", excel: "SALDO*", aliases: ["Nilai", "Saldo per 31 Desember", "Nilai Saat Ini", "Jumlah"], type: "money", required: true, label: "Saldo per 31 Desember (Rp)", help: "Untuk rekening valuta asing, konversikan ke rupiah dengan kurs per 31 Desember." },
        { key: "Remarks", excel: "KETERANGAN", aliases: ["Remarks"], type: "remarks", omitIfEmpty: true, label: "Keterangan PPS" }
      ]
    },
    {
      id: "piutang", label: "Piutang", short: "Piutang", icon: "🤝",
      intro: "Uang yang Anda pinjamkan ke orang/pihak lain dan belum dikembalikan per 31 Desember.",
      root: "AccountReceivablesBulk", list: "AccountReceivablesList",
      fileName: "PIT L1 Harta Piutang",
      display: ["RecipientOfReceivable", "TinNikRecipient"], valueKey: "CurrentBalance",
      codes: [
        { code: "0201", label: "Piutang Usaha" },
        { code: "0202", label: "Piutang Afiliasi" },
        { code: "0209", label: "Piutang Lainnya" }
      ],
      fields: [
        { key: "Code", excel: "Kode Harta", aliases: ["Kode"], type: "code", required: true, label: "Jenis piutang" },
        { key: "Country", excel: "Negara Lokasi", aliases: ["Lokasi Harta", "Negara", "Lokasi"], type: "country", required: true, label: "Negara lokasi peminjam", default: "Indonesia" },
        { key: "TinNikRecipient", excel: "Nomor Identitas", aliases: ["NIK/NPWP Peminjam", "TIN", "NIK/NPWP", "NPWP/NIK", "NIK/NPWP Penerima", "NIK/NPWP/TIN", "Nomor Identitas Penerima"], type: "tin", soft: true, required: true, label: "NIK/NPWP peminjam", help: "NIK/NPWP 16 digit pihak yang berutang kepada Anda. Bila di luar negeri, isi TIN negara tersebut." },
        { key: "RecipientOfReceivable", excel: "Nama Penerima Piutang", aliases: ["Nama Penerima", "Nama Peminjam", "Nama Debitur", "Nama"], type: "text", required: true, label: "Nama peminjam", help: "Nama orang/badan yang meminjam uang dari Anda." },
        { key: "ReceivableValue", excel: "Nilai Piutang", aliases: ["Nilai Piutang Awal", "Jumlah Piutang", "Nilai Awal"], type: "money", required: true, label: "Nilai piutang awal (Rp)", help: "Jumlah uang saat dipinjamkan." },
        { key: "Year", excel: "Tahun", aliases: ["Tahun Perolehan", "Tahun Pemberian", "Tahun Piutang"], type: "year", required: true, label: "Tahun piutang diberikan" },
        { key: "CurrentBalance", excel: "Saldo Piutang", aliases: ["Nilai Saat Ini", "Saldo", "Saldo Saat Ini", "Sisa Piutang"], type: "money", required: true, label: "Sisa piutang per 31 Desember (Rp)" },
        { key: "Remarks", excel: "Keterangan", aliases: ["Remarks"], type: "remarks", omitIfEmpty: true, label: "Keterangan PPS" }
      ]
    },
    {
      id: "investasi", label: "Investasi / Surat Berharga", short: "Investasi", icon: "📈",
      intro: "Saham, obligasi, SBN, reksa dana, asuransi, unit link, kripto, dan investasi lainnya.",
      root: "InvesmentSecuritiesBulk", list: "InvesmentSecuritiesList",
      fileName: "PIT L1 Harta Investasi",
      display: ["BankName", "AccountNumber"], valueKey: "CurrentBalance",
      codes: [
        { code: "0301", label: "Saham yang dibeli untuk dijual kembali" },
        { code: "0302", label: "Saham non bursa" },
        { code: "0303", label: "Saham bursa" },
        { code: "0304", label: "Obligasi perusahaan" },
        { code: "0305", label: "Obligasi pemerintah Indonesia (ORI, SBSN, dll)" },
        { code: "0306", label: "Surat Utang lainnya" },
        { code: "0307", label: "Kontrak Investasi Kolektif (KIK) termasuk Reksadana" },
        { code: "0308", label: "Instrumen derivatif (right, waran, kontrak berjangka, opsi, dll)" },
        { code: "0309", label: "Penyertaan modal non-saham (CV, Firma, dan sejenisnya)" },
        { code: "0310", label: "Asuransi" },
        { code: "0311", label: "Unit Link di Asuransi" },
        { code: "0399", label: "Investasi lainnya (Cryptocurrency, Trust Fund, dll)" }
      ],
      fields: [
        { key: "Code", excel: "Kode *", aliases: ["Kode Harta"], type: "code", required: true, label: "Jenis investasi" },
        { key: "Country", excel: "Lokasi Harta *", aliases: ["Negara", "Negara Lokasi", "Lokasi"], type: "country", required: true, label: "Negara lokasi harta", default: "Indonesia" },
        { key: "BankTIN", excel: "Nomor Identitas *", aliases: ["NPWP Institusi", "TIN Recipient", "TINRecipient", "NPWP/TIN", "NPWP", "NIK/NPWP", "NPWP/NIK", "Nomor Identitas Penerima Investasi"], type: "tin", soft: true, required: true, label: "NPWP bank / institusi / penerbit", help: "NPWP 16 digit perusahaan sekuritas, manajer investasi, asuransi, atau penerbit. Bila di luar negeri, isi TIN-nya." },
        { key: "BankName", excel: "Nama Bank/Institusi/Penerima Investasi *", aliases: ["Nama Bank/Institusi", "Nama Institusi", "NameRecipient", "Nama Penerima Investasi", "Nama Bank/Institusi/Penerbit"], type: "text", required: true, label: "Nama bank / institusi / penerbit", example: "PT ABC SEKURITAS" },
        { key: "AccountNumber", excel: "Bukti Kepemilikan/Nomor Akun *", aliases: ["Nomor Akun", "Nomor Polis", "SID", "Bukti Kepemilikan", "Nomor Rekening"], type: "text", required: true, label: "Nomor akun / polis / bukti kepemilikan", example: "SID / nomor polis / nomor rekening efek" },
        { key: "CostOfAcquisition", excel: "Biaya Perolehan *", aliases: ["Harga Perolehan"], type: "money", required: true, label: "Biaya perolehan (Rp)", help: "Total uang yang Anda keluarkan untuk memperoleh investasi ini." },
        { key: "Year", excel: "Tahun Perolehan *", aliases: ["Tahun"], type: "year", required: true, label: "Tahun perolehan" },
        { key: "CurrentBalance", excel: "Nilai Saat Ini *", aliases: ["Saldo", "Nilai Pasar", "Nilai per 31 Desember"], type: "money", required: true, label: "Nilai per 31 Desember (Rp)", help: "Nilai investasi per 31 Desember tahun pajak." },
        { key: "Remarks", excel: "Keterangan", aliases: ["Remarks"], type: "remarks", omitIfEmpty: true, label: "Keterangan PPS" }
      ]
    },
    {
      id: "bergerak", label: "Harta Bergerak", short: "Bergerak", icon: "🚗",
      intro: "Kendaraan (sepeda, motor, mobil), kapal, pesawat, mesin, dan harta bergerak lainnya.",
      root: "MovableAssetsBulk", list: "MovableAssetsList",
      fileName: "PIT L1 Harta Bergerak",
      display: ["AssetModel", "PoliceRegistrationNumber"], valueKey: "FairMarketValue",
      codes: [
        { code: "0401", label: "Sepeda" },
        { code: "0402", label: "Sepeda Motor" },
        { code: "0403", label: "Mobil Penumpang" },
        { code: "0404", label: "Bis" },
        { code: "0405", label: "Kendaraan Angkutan Jalan" },
        { code: "0406", label: "Kendaraan Tujuan Khusus" },
        { code: "0407", label: "Kereta" },
        { code: "0408", label: "Pesawat Terbang" },
        { code: "0409", label: "Kapal" },
        { code: "0410", label: "Mesin" },
        { code: "0411", label: "Gerobak" },
        { code: "0412", label: "Kapal Pesiar" },
        { code: "0499", label: "Harta bergerak lainnya" }
      ],
      fields: [
        { key: "Code", excel: "Kode *", aliases: ["Kode Harta"], type: "code", required: true, label: "Jenis harta" },
        { key: "AssetModel", excel: "Merk/Model *", aliases: ["Merek/Model", "Merk", "Model", "Tipe", "Merek", "Merk/Tipe"], type: "text", required: true, label: "Merek / model", example: "TOYOTA AVANZA 1.3 G" },
        { key: "PoliceRegistrationNumber", excel: "Nomor Polisi/Registrasi *", aliases: ["Nomor Polisi", "Nopol", "Nomor Registrasi", "No. Polisi/Registrasi", "Nomor Polisi/Nomor Registrasi"], type: "text", required: true, label: "Nomor polisi / registrasi", help: "Untuk harta tanpa nomor polisi (mis. sepeda, mesin), isi nomor seri/registrasi atau tanda -.", example: "B 1234 XYZ" },
        { key: "OwnershipType", excel: "Kepemilikan*", aliases: ["Kepemilikan", "Jenis Kepemilikan"], type: "select", required: true, label: "Atas nama siapa?", default: "TAXPAYER",
          options: [ { code: "TAXPAYER", label: "Atas nama sendiri" }, { code: "OTHER", label: "Atas nama pihak lain" } ] },
        { key: "OwnershipTIN", excel: "NPWP Pemilik*", aliases: ["NPWP Pemilik", "NIK Pemilik", "NIK/NPWP Pemilik", "NPWP/NIK Pemilik", "Nomor Identitas Pemilik"], type: "tin", soft: true, required: true, label: "NIK/NPWP pemilik (sesuai BPKB/STNK)", autofill: "tin", autofillWhen: { field: "OwnershipType", equals: "TAXPAYER" } },
        { key: "OwnershipName", excel: "Nama Pemilik *", aliases: ["Nama Pemotong Pajak", "Nama Pemilik"], type: "text", required: true, label: "Nama pemilik (sesuai BPKB/STNK)", autofill: "name", autofillWhen: { field: "OwnershipType", equals: "TAXPAYER" } },
        { key: "Year", excel: "Tahun Perolehan *", aliases: ["Tahun"], type: "year", required: true, label: "Tahun perolehan" },
        { key: "CostOfAcquisition", excel: "Biaya Perolehan *", aliases: ["Harga Perolehan"], type: "money", required: true, label: "Harga perolehan (Rp)", help: "Harga beli saat memperoleh harta." },
        { key: "FairMarketValue", excel: "Nilai Saat Ini *", aliases: ["Nilai Pasar"], type: "money", required: true, label: "Nilai saat ini per 31 Desember (Rp)" },
        { key: "Remarks", excel: "Keterangan", aliases: ["Remarks"], type: "remarks", omitIfEmpty: true, label: "Keterangan PPS" }
      ]
    },
    {
      id: "tidakbergerak", label: "Harta Tidak Bergerak", short: "Tidak Bergerak", icon: "🏠",
      intro: "Tanah, rumah, apartemen, ruko, lahan usaha, bangunan yang disewakan, dan sejenisnya.",
      root: "NonMovableAssetsBulk", list: "NonMovableAssetsList",
      fileName: "PIT L1 Harta Tidak Bergerak",
      display: ["LocationOfAsset", "CertificateNumber"], valueKey: "FairMarketValue",
      codes: [
        { code: "0501", label: "Tanah Kosong" },
        { code: "0502", label: "Tanah dan/atau Bangunan untuk Tempat Tinggal" },
        { code: "0503", label: "Apartemen" },
        { code: "0504", label: "Kapal" },
        { code: "0505", label: "Tanah atau Lahan untuk Usaha (pertanian, perkebunan, perikanan darat, dll)" },
        { code: "0506", label: "Tanah dan/atau Bangunan untuk Usaha (toko, pabrik, gudang, dll)" },
        { code: "0507", label: "Tanah dan/atau Bangunan yang Disewakan" },
        { code: "0509", label: "Harta Tidak Bergerak Lainnya" }
      ],
      fields: [
        { key: "Code", excel: "Kode *", aliases: ["Kode Harta"], type: "code", required: true, label: "Jenis harta" },
        { key: "LocationOfAsset", excel: "Lokasi Harta *", aliases: ["Alamat", "Lokasi", "Alamat Harta"], type: "text", required: true, label: "Alamat / lokasi harta", example: "Jl. Merdeka No. 10, Bandung" },
        { key: "PropertySizeLand", excel: "Ukuran Properti - Tanah *", aliases: ["Luas Tanah", "Ukuran Tanah"], type: "text", required: true, label: "Luas tanah", help: "Tulis angka beserta satuannya. Untuk apartemen tanpa tanah, isi 0.", example: "120 m2" },
        { key: "PropertySizeBuilding", excel: "Ukuran Properti - Bangunan *", aliases: ["Luas Bangunan", "Ukuran Bangunan"], type: "text", required: true, label: "Luas bangunan", help: "Untuk tanah kosong, isi 0.", example: "90 m2" },
        { key: "SourceOfOwnership", excel: "Sumber Kepemilikan *", aliases: ["Asal Perolehan", "Sumber Perolehan"], type: "select", required: true, label: "Asal perolehan", default: "Own Income",
          options: [
            { code: "Own Income", label: "Hasil sendiri" },
            { code: "Debt", label: "Utang / kredit (KPR, dll)" },
            { code: "Inheritance", label: "Warisan" },
            { code: "Grant", label: "Hibah" },
            { code: "Gift", label: "Hadiah" },
            { code: "Other sources", label: "Sumber lainnya" }
          ] },
        { key: "CertificateNumber", excel: "Nomor Sertifikat *", aliases: ["No Sertifikat", "Sertifikat"], type: "text", required: true, label: "Nomor sertifikat / bukti kepemilikan", example: "SHM No. 1234" },
        { key: "Year", excel: "Tahun Perolehan *", aliases: ["Tahun"], type: "year", required: true, label: "Tahun perolehan" },
        { key: "CostOfAcquisition", excel: "Biaya Perolehan *", aliases: ["Harga Perolehan"], type: "money", required: true, label: "Harga perolehan (Rp)" },
        { key: "FairMarketValue", excel: "Nilai Saat Ini *", aliases: ["Nilai Pasar"], type: "money", required: true, label: "Nilai saat ini per 31 Desember (Rp)", help: "Boleh diisi sama dengan harga perolehan, atau nilai pasar/NJOP." },
        { key: "Remarks", excel: "Keterangan", aliases: ["Remarks"], type: "remarks", omitIfEmpty: true, label: "Keterangan PPS" }
      ]
    },
    {
      id: "lainnya", label: "Harta Lainnya", short: "Lainnya", icon: "💎",
      intro: "Harta tidak berwujud (paten, royalti, merek), emas, perhiasan, barang seni, elektronik, perabot, persediaan usaha, dll.",
      root: "OtherAssetsBulk", list: "OtherAssetsList",
      fileName: "PIT L1 Harta Lainnya",
      display: ["AdditionalInformation", "ProofOfOwnership"], valueKey: "FairMarketValue",
      codes: [
        { code: "0601", label: "Paten", group: "Harta tidak berwujud" },
        { code: "0602", label: "Royalti", group: "Harta tidak berwujud" },
        { code: "0603", label: "Merek dagang", group: "Harta tidak berwujud" },
        { code: "0699", label: "Harta Tidak Berwujud Lainnya", group: "Harta tidak berwujud" },
        { code: "0701", label: "Emas Batangan", group: "Harta lainnya" },
        { code: "0702", label: "Emas Perhiasan", group: "Harta lainnya" },
        { code: "0703", label: "Batangan Non-Emas", group: "Harta lainnya" },
        { code: "0704", label: "Perhiasan Non-Emas", group: "Harta lainnya" },
        { code: "0705", label: "Permata (intan, berlian, batu mulia lainnya)", group: "Harta lainnya" },
        { code: "0706", label: "Barang-barang seni dan antik", group: "Harta lainnya" },
        { code: "0707", label: "Peralatan olahraga khusus", group: "Harta lainnya" },
        { code: "0708", label: "Peralatan elektronik", group: "Harta lainnya" },
        { code: "0709", label: "Perabot Rumah Tangga", group: "Harta lainnya" },
        { code: "0710", label: "Peralatan Kantor", group: "Harta lainnya" },
        { code: "0711", label: "Jet Ski", group: "Harta lainnya" },
        { code: "0712", label: "Persediaan usaha", group: "Harta lainnya" },
        { code: "0799", label: "Harta lainnya", group: "Harta lainnya" }
      ],
      fields: [
        { key: "Code", excel: "Kode *", aliases: ["Kode Harta"], type: "code", required: true, label: "Jenis harta" },
        { key: "Year", excel: "Tahun Perolehan *", aliases: ["Tahun"], type: "year", required: true, label: "Tahun perolehan" },
        { key: "ProofOfOwnership", excel: "Bukti Kepemilikan/Nomor Akun *", aliases: ["Bukti Kepemilikan", "Nomor Akun", "Nomor Bukti Kepemilikan"], type: "text", required: true, label: "Bukti kepemilikan / nomor akun", help: "Mis. nomor sertifikat emas, nomor nota/kuitansi pembelian. Bila tidak ada, isi tanda -.", example: "Nota No. 123/2024" },
        { key: "AdditionalInformation", excel: "Informasi Tambahan *", aliases: ["Uraian", "Keterangan Harta", "Informasi"], type: "text", required: true, label: "Uraian / informasi tambahan", example: "Emas Antam 10 gram" },
        { key: "CostOfAcquisition", excel: "Biaya Perolehan *", aliases: ["Harga Perolehan"], type: "money", required: true, label: "Harga perolehan (Rp)" },
        { key: "FairMarketValue", excel: "Nilai Saat Ini *", aliases: ["Nilai Pasar"], type: "money", required: true, label: "Nilai saat ini per 31 Desember (Rp)" },
        { key: "Remarks", excel: "Keterangan", aliases: ["Remarks"], type: "remarks", omitIfEmpty: true, label: "Keterangan PPS" }
      ]
    }
  ]
};
