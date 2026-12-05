/**
 * Setup.gs
 * -----------------------------------------------------------------------
 * Jalankan SEKALI dari editor Apps Script (pilih fungsi runSetupWizard,
 * klik Run). Ini akan:
 *   1. Membuat Google Spreadsheet database + semua sheet sesuai PRD.
 *   2. Membuat folder Drive untuk foto & template dokumen.
 *   3. Menyimpan ID-ID tersebut ke Script Properties (bukan ke kode!).
 *   4. Menjalankan migrasi skema awal (lihat Migration.gs).
 * -----------------------------------------------------------------------
 */

function runSetupWizard() {
  const ui = tryGetUi_();

  // 1. Buat spreadsheet baru jika belum ada ID tersimpan
  let ssId = PropertiesService.getScriptProperties().getProperty(CONFIG_KEYS.SPREADSHEET_ID);
  let ss;
  if (!ssId) {
    ss = SpreadsheetApp.create('Database - Jejak Keluarga');
    ssId = ss.getId();
    Logger.log('Spreadsheet baru dibuat: ' + ss.getUrl());
  } else {
    ss = SpreadsheetApp.openById(ssId);
  }

  // 2. Buat folder Drive untuk foto & dokumen
  let folderId = PropertiesService.getScriptProperties().getProperty(CONFIG_KEYS.DRIVE_FOLDER_ID);
  let folder;
  if (!folderId) {
    folder = DriveApp.createFolder('Jejak Keluarga - Memori & Dokumen');
    folderId = folder.getId();
  }

  let tplFolderId = PropertiesService.getScriptProperties().getProperty(CONFIG_KEYS.DOC_TEMPLATE_FOLDER_ID);
  if (!tplFolderId) {
    const tplFolder = (folder || DriveApp.getFolderById(folderId)).createFolder('Template Dokumen');
    tplFolderId = tplFolder.getId();
  }

  // 3. Simpan ke Script Properties (TIDAK ke kode sumber)
  setConfigBulk_({
    SPREADSHEET_ID: ssId,
    DRIVE_FOLDER_ID: folderId,
    DOC_TEMPLATE_FOLDER_ID: tplFolderId,
    APP_NAME: getConfigOrDefault_(CONFIG_KEYS.APP_NAME, 'Jejak Keluarga'),
    ADMIN_EMAILS: getConfigOrDefault_(
      CONFIG_KEYS.ADMIN_EMAILS,
      Session.getActiveUser().getEmail()
    )
  });

  // 4. Buat sheet-sheet sesuai PRD, lalu jalankan migrasi skema
  ensureSheetsExist_(ss);
  runMigrations_(); // lihat Migration.gs

  Logger.log('Setup selesai. Spreadsheet: ' + ss.getUrl());
  Logger.log(
    'Langkah tambahan manual (karena berisi rahasia, sengaja tidak otomatis):\n' +
    '  setConfig_(CONFIG_KEYS.WA_API_URL, "https://api.penyedia-wa-anda.com/send")\n' +
    '  setConfig_(CONFIG_KEYS.WA_API_TOKEN, "token-rahasia-anda")\n' +
    'Jalankan dua baris itu sekali lewat editor Apps Script (Execute function > ' +
    'tempel di "Run" sementara, atau lewat file terpisah), JANGAN commit ke GitHub.'
  );
}

function tryGetUi_() {
  try { return SpreadsheetApp.getUi(); } catch (e) { return null; }
}

/** Membuat seluruh sheet database kosong dengan header sesuai PRD, jika belum ada. */
function ensureSheetsExist_(ss) {
  const schema = {
    'Anggota': ['ID', 'Nama', 'Email', 'Peran', 'Cabang', 'TglLahir', 'Kontak', 'Alamat', 'FotoId', 'StatusAktif'],
    'Relasi': ['ID', 'AnggotaId', 'OrangTuaId', 'PasanganId'],
    'Cabang': ['ID', 'NamaCabang', 'KoordinatorId'],
    'Agenda': ['ID', 'Judul', 'Tanggal', 'Jam', 'Lokasi', 'Keterangan', 'CabangId', 'DibuatOleh'],
    'Album': ['ID', 'NamaKategori'],
    'Memori': ['ID', 'Judul', 'Cerita', 'AlbumId', 'FileId', 'Pengunggah', 'Tanggal'],
    'Notifikasi': ['ID', 'Tipe', 'Tujuan', 'Pesan', 'Status', 'Timestamp'],
    '_Migrations': ['Versi', 'DijalankanPada']
  };

  Object.keys(schema).forEach(function (name) {
    let sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
      sheet.getRange(1, 1, 1, schema[name].length).setValues([schema[name]]);
      sheet.setFrozenRows(1);
      sheet.getRange(1, 1, 1, schema[name].length).setFontWeight('bold');
    }
  });

  // Hapus sheet default kosong "Sheet1" jika masih ada dan tidak dipakai
  const def = ss.getSheetByName('Sheet1');
  if (def && ss.getSheets().length > 1) ss.deleteSheet(def);
}
