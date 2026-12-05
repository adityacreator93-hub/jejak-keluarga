/**
 * DocEngine.gs
 * -----------------------------------------------------------------------
 * Mesin dokumen ("gas-doc-engine"):
 * - Menghasilkan Google Docs otomatis dari data di spreadsheet, misalnya
 *   Kartu Biodata Anggota atau Buku Silsilah Keluarga, dalam format rapi
 *   yang bisa diunduh sebagai PDF.
 * - Memakai DocumentApp langsung (bukan copy-template manual) supaya
 *   tidak bergantung file template yang bisa terhapus/ter-rename.
 * - Dokumen hasil disimpan ke folder Drive aplikasi, bukan folder privat
 *   pembuatnya, supaya Admin lain juga bisa menemukannya.
 * -----------------------------------------------------------------------
 */

/** Buat satu dokumen "Kartu Biodata" untuk satu anggota, kembalikan URL-nya. */
function generateKartuBiodata(anggotaId) {
  requireMember_();
  const anggota = getRows_('Anggota').find(function (a) { return String(a.ID) === String(anggotaId); });
  if (!anggota) throw new Error('Anggota tidak ditemukan.');

  const doc = DocumentApp.create('Kartu Biodata - ' + anggota.Nama);
  const body = doc.getBody();
  body.setMarginTop(40).setMarginBottom(40);

  body.appendParagraph('KARTU BIODATA KELUARGA')
    .setHeading(DocumentApp.ParagraphHeading.HEADING1)
    .setAlignment(DocumentApp.HorizontalAlignment.CENTER);
  body.appendParagraph(anggota.Nama)
    .setHeading(DocumentApp.ParagraphHeading.HEADING2)
    .setAlignment(DocumentApp.HorizontalAlignment.CENTER);
  body.appendHorizontalRule();

  const table = body.appendTable([
    ['Peran', String(anggota.Peran || '-')],
    ['Cabang', String(anggota.Cabang || '-')],
    ['Tanggal Lahir', formatTanggal_(anggota.TglLahir)],
    ['Kontak', String(anggota.Kontak || '-')],
    ['Alamat', String(anggota.Alamat || '-')],
    ['Status', String(anggota.StatusAktif || '-')]
  ]);
  table.getRows().forEach(function (row) {
    row.getCell(0).setWidth(140);
  });

  body.appendParagraph('\nDicetak otomatis oleh Jejak Keluarga pada ' + formatTanggal_(new Date()))
    .setFontSize(9).setItalic(true);

  moveToAppFolder_(doc.getId());
  doc.saveAndClose();
  return DriveApp.getFileById(doc.getId()).getUrl();
}

/** Buat satu dokumen "Buku Silsilah" ringkas dari seluruh data Anggota + Relasi. */
function generateBukuSilsilah() {
  requireAdmin_();
  const anggota = getRows_('Anggota');
  const relasi = getRows_('Relasi');
  const byId = {};
  anggota.forEach(function (a) { byId[a.ID] = a; });

  const doc = DocumentApp.create('Buku Silsilah Keluarga - ' + formatTanggal_(new Date()));
  const body = doc.getBody();
  body.appendParagraph('BUKU SILSILAH KELUARGA')
    .setHeading(DocumentApp.ParagraphHeading.HEADING1)
    .setAlignment(DocumentApp.HorizontalAlignment.CENTER);
  body.appendHorizontalRule();

  relasi.forEach(function (r) {
    const anak = byId[r.AnggotaId];
    const ortu = byId[r.OrangTuaId];
    const pasangan = byId[r.PasanganId];
    if (!anak) return;
    let line = anak.Nama;
    if (ortu) line += '  —  anak dari  ' + ortu.Nama;
    if (pasangan) line += '  —  menikah dengan  ' + pasangan.Nama;
    body.appendParagraph(line).setFontSize(11);
  });

  moveToAppFolder_(doc.getId());
  doc.saveAndClose();
  return DriveApp.getFileById(doc.getId()).getUrl();
}

function moveToAppFolder_(fileId) {
  try {
    const folder = DriveApp.getFolderById(getConfig_(CONFIG_KEYS.DRIVE_FOLDER_ID));
    const file = DriveApp.getFileById(fileId);
    folder.addFile(file);
    DriveApp.getRootFolder().removeFile(file);
  } catch (e) { /* folder belum di-setup, biarkan di My Drive */ }
}

function formatTanggal_(value) {
  if (!value) return '-';
  const d = new Date(value);
  if (isNaN(d.getTime())) return String(value);
  return Utilities.formatDate(d, Session.getScriptTimeZone(), 'd MMMM yyyy');
}
