/**
 * Config.gs
 * -----------------------------------------------------------------------
 * PRINSIP KEAMANAN ("gas-rahasia-script-properties"):
 * - TIDAK ADA kredensial, token, atau ID rahasia yang ditulis langsung di
 *   kode (hardcoded). Semua rahasia disimpan di Script Properties, yang
 *   tidak ikut ter-commit ke Git/GitHub dan tidak terlihat oleh pengguna.
 * - Akses ke Script Properties hanya lewat fungsi di file ini, supaya ada
 *   satu titik kontrol dan mudah diaudit.
 * - Jalankan runSetupWizard() sekali di editor Apps Script untuk mengisi
 *   nilai-nilai ini secara interaktif (lihat Setup.gs).
 * -----------------------------------------------------------------------
 */

const CONFIG_KEYS = {
  SPREADSHEET_ID: 'SPREADSHEET_ID',
  DRIVE_FOLDER_ID: 'DRIVE_FOLDER_ID',
  DOC_TEMPLATE_FOLDER_ID: 'DOC_TEMPLATE_FOLDER_ID',
  WA_API_URL: 'WA_API_URL',
  WA_API_TOKEN: 'WA_API_TOKEN',
  ADMIN_EMAILS: 'ADMIN_EMAILS',
  APP_NAME: 'APP_NAME',
  SCHEMA_VERSION: 'SCHEMA_VERSION'
};

/** Ambil satu nilai konfigurasi. Melempar error jelas jika belum di-setup. */
function getConfig_(key) {
  const value = PropertiesService.getScriptProperties().getProperty(key);
  if (value === null || value === '') {
    throw new Error(
      'Konfigurasi "' + key + '" belum diisi. Jalankan runSetupWizard() ' +
      'dari editor Apps Script (file Setup.gs) terlebih dahulu.'
    );
  }
  return value;
}

/** Ambil nilai konfigurasi dengan fallback, tidak melempar error. */
function getConfigOrDefault_(key, fallback) {
  const value = PropertiesService.getScriptProperties().getProperty(key);
  return (value === null || value === '') ? fallback : value;
}

/** Simpan satu nilai konfigurasi (dipakai oleh Setup.gs). */
function setConfig_(key, value) {
  PropertiesService.getScriptProperties().setProperty(key, value);
}

/** Simpan banyak nilai sekaligus. */
function setConfigBulk_(map) {
  PropertiesService.getScriptProperties().setProperties(map, false);
}

/** Daftar email admin, dipisah koma di Script Properties. */
function getAdminEmails_() {
  const raw = getConfigOrDefault_(CONFIG_KEYS.ADMIN_EMAILS, '');
  return raw.split(',').map(function (e) { return e.trim().toLowerCase(); })
    .filter(function (e) { return e.length > 0; });
}

/** Buka spreadsheet database utama. */
function getDb_() {
  return SpreadsheetApp.openById(getConfig_(CONFIG_KEYS.SPREADSHEET_ID));
}
