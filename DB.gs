/**
 * DB.gs
 * -----------------------------------------------------------------------
 * Lapisan akses data + performa ("gas-scale-turbo"):
 * - Setiap sheet dibaca HANYA SEKALI per cache window (CacheService,
 *   default 5 menit) lalu disajikan sebagai array of objects dari memori,
 *   bukan dengan memanggil Sheets berulang-ulang per request.
 * - Semua pembacaan sheet dalam satu doGet() dilakukan lewat getRows_(),
 *   jadi beban ke Google Sheets API tetap kecil walau pengunjung banyak.
 * - Penulisan (tambah/ubah/hapus baris) langsung menghapus cache sheet
 *   terkait, supaya pengguna lain langsung melihat data terbaru.
 * -----------------------------------------------------------------------
 */

const CACHE_TTL_SECONDS = 300; // 5 menit

/** Baca seluruh baris sebuah sheet sebagai array of objects, dengan cache. */
function getRows_(sheetName) {
  const cache = CacheService.getScriptCache();
  const cacheKey = 'rows_' + sheetName;
  const cached = cache.get(cacheKey);
  if (cached) return JSON.parse(cached);

  const sheet = getDb_().getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() < 2) return [];

  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];

  const rows = values
    .filter(function (r) { return r.join('') !== ''; })
    .map(function (r) {
      const obj = {};
      headers.forEach(function (h, i) { obj[h] = r[i]; });
      return obj;
    });

  // Cache maksimal 100KB per key di Apps Script; untuk keluarga besar ini cukup.
  try { cache.put(cacheKey, JSON.stringify(rows), CACHE_TTL_SECONDS); } catch (e) { /* data terlalu besar, lewati cache */ }
  return rows;
}

function invalidateCache_(sheetName) {
  CacheService.getScriptCache().remove('rows_' + sheetName);
}

/** Tambah satu baris baru ke sheet, mengembalikan ID baru yang dibuat. */
function insertRow_(sheetName, rowObject) {
  const sheet = getDb_().getSheetByName(sheetName);
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  if (!rowObject.ID) rowObject.ID = generateId_(sheetName);
  const row = headers.map(function (h) { return rowObject[h] !== undefined ? rowObject[h] : ''; });
  sheet.appendRow(row);
  invalidateCache_(sheetName);
  return rowObject.ID;
}

/** Ubah satu baris berdasarkan kolom ID. */
function updateRow_(sheetName, id, patch) {
  const sheet = getDb_().getSheetByName(sheetName);
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const idCol = headers.indexOf('ID') + 1;
  const data = sheet.getDataRange().getValues();
  for (let r = 1; r < data.length; r++) {
    if (String(data[r][idCol - 1]) === String(id)) {
      headers.forEach(function (h, i) {
        if (patch[h] !== undefined) sheet.getRange(r + 1, i + 1).setValue(patch[h]);
      });
      invalidateCache_(sheetName);
      return true;
    }
  }
  return false;
}

/** ID pendek dan berurutan per-sheet, mis. A007, G012. */
function generateId_(sheetName) {
  const prefix = sheetName.substring(0, 1).toUpperCase();
  const existing = getRows_(sheetName).map(function (r) { return String(r.ID || ''); });
  let max = 0;
  existing.forEach(function (id) {
    const n = parseInt(id.replace(/\D/g, ''), 10);
    if (!isNaN(n)) max = Math.max(max, n);
  });
  return prefix + String(max + 1).padStart(3, '0');
}
