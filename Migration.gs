/**
 * Migration.gs
 * -----------------------------------------------------------------------
 * Modul migrasi database ("gas-migrasi-database"):
 * - Setiap perubahan skema (kolom baru, sheet baru, perbaikan data) ditulis
 *   sebagai satu fungsi migrasi bernomor urut di MIGRATIONS[].
 * - Sheet "_Migrations" mencatat versi yang sudah dijalankan, supaya
 *   migrasi yang sama tidak pernah dijalankan dua kali.
 * - runMigrations_() dipanggil otomatis oleh Setup.gs, dan aman dipanggil
 *   ulang kapan saja (idempotent) setelah menambah skrip Apps Script baru.
 * -----------------------------------------------------------------------
 */

/**
 * Tambahkan migrasi baru dengan menambah elemen baru di array ini.
 * JANGAN mengubah urutan atau menghapus migrasi lama yang sudah berjalan
 * di produksi — tambahkan migrasi baru di akhir.
 */
const MIGRATIONS = [
  {
    version: 1,
    description: 'Skema awal: pastikan semua sheet & header sesuai PRD',
    run: function (ss) { ensureSheetsExist_(ss); }
  },
  {
    version: 2,
    description: 'Tambah kolom Cabang di sheet Anggota (dukungan keluarga besar)',
    run: function (ss) {
      addColumnIfMissing_(ss.getSheetByName('Anggota'), 'Cabang', 5);
    }
  }
  // Tambahkan migrasi versi 3, 4, ... di sini saat skema berkembang.
];

/** Jalankan semua migrasi yang belum pernah dijalankan, berurutan. */
function runMigrations_() {
  const ss = getDb_();
  const migSheet = ss.getSheetByName('_Migrations') || ss.insertSheet('_Migrations');
  if (migSheet.getLastRow() === 0) {
    migSheet.getRange(1, 1, 1, 2).setValues([['Versi', 'DijalankanPada']]);
  }

  const done = migSheet.getRange(2, 1, Math.max(migSheet.getLastRow() - 1, 0), 1)
    .getValues().flat().map(Number);

  MIGRATIONS.forEach(function (m) {
    if (done.indexOf(m.version) === -1) {
      m.run(ss);
      migSheet.appendRow([m.version, new Date()]);
      Logger.log('Migrasi v' + m.version + ' selesai: ' + m.description);
    }
  });

  setConfig_(CONFIG_KEYS.SCHEMA_VERSION, String(getLatestMigrationVersion_()));
}

function getLatestMigrationVersion_() {
  return MIGRATIONS.reduce(function (max, m) { return Math.max(max, m.version); }, 0);
}

/** Util: tambah kolom baru ke sheet jika header belum ada, geser kolom lain. */
function addColumnIfMissing_(sheet, headerName, atIndex) {
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  if (headers.indexOf(headerName) !== -1) return; // sudah ada, aman dipanggil ulang
  sheet.insertColumnBefore(atIndex);
  sheet.getRange(1, atIndex).setValue(headerName).setFontWeight('bold');
}

/** Dipanggil manual dari Admin panel untuk cek status migrasi di UI. */
function getMigrationStatus() {
  return {
    schemaVersion: getConfigOrDefault_(CONFIG_KEYS.SCHEMA_VERSION, '0'),
    latestAvailable: getLatestMigrationVersion_()
  };
}
