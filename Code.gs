/**
 * Code.gs
 * -----------------------------------------------------------------------
 * Titik masuk web app. Routing halaman dilakukan lewat parameter ?page=,
 * semuanya di belakang pengecekan akses (Auth.gs). Tidak ada skill
 * "gas-pro-api" resmi yang tersedia di katalog, jadi pola doGet/API ini
 * ditulis langsung mengikuti praktik umum Apps Script web app.
 * -----------------------------------------------------------------------
 */

function doGet(e) {
  const page = (e && e.parameter && e.parameter.page) || 'beranda';
  const member = getCurrentMember_();

  if (!member) {
    return renderPage_('login', {
      email: Session.getActiveUser().getEmail(),
      scriptUrl: ScriptApp.getService().getUrl()
    });
  }
  if (page === 'admin' && !member.isAdmin) {
    return renderPage_('403', { pesan: 'Halaman ini khusus Admin.' });
  }

  const allowed = ['beranda', 'direktori', 'silsilah', 'agenda', 'memori', 'admin'];
  const target = allowed.indexOf(page) !== -1 ? page : 'beranda';
  return renderPage_(target, { member: member });
}

function renderPage_(name, data) {
  const tpl = HtmlService.createTemplateFromFile(name);
  tpl.data = data || {};
  return tpl.evaluate()
    .setTitle(getConfigOrDefault_(CONFIG_KEYS.APP_NAME, 'Jejak Keluarga'))
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** Dipakai oleh <?!= include('Stylesheet'); ?> di template HTML. */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/* ------------------------- API: dipanggil dari HTML lewat google.script.run ------------------------- */

function apiGetBerandaData() {
  const member = requireMember_();
  const anggota = getRows_('Anggota');
  const agenda = getRows_('Agenda')
    .filter(function (a) { return new Date(a.Tanggal) >= stripTime_(new Date()); })
    .sort(function (a, b) { return new Date(a.Tanggal) - new Date(b.Tanggal); })
    .slice(0, 5);
  const memori = getRows_('Memori')
    .sort(function (a, b) { return new Date(b.Tanggal) - new Date(a.Tanggal); })
    .slice(0, 6);
  const ulangTahun = getUpcomingBirthdays_(anggota, 30);

  return {
    member: { nama: member.Nama, cabang: member.Cabang },
    totalAnggota: anggota.filter(function (a) { return a.StatusAktif === 'Aktif'; }).length,
    totalCabang: getRows_('Cabang').length,
    ulangTahun: ulangTahun,
    agenda: agenda,
    memori: memori
  };
}

function apiGetDirektori(filterCabang) {
  requireMember_();
  return getRows_('Anggota')
    .filter(function (a) { return a.StatusAktif === 'Aktif'; })
    .filter(function (a) { return !filterCabang || filterCabang === 'Semua' || a.Cabang === filterCabang; });
}

function apiGetSilsilah() {
  requireMember_();
  return { anggota: getRows_('Anggota'), relasi: getRows_('Relasi') };
}

function apiGetAgenda() {
  requireMember_();
  return getRows_('Agenda').sort(function (a, b) { return new Date(a.Tanggal) - new Date(b.Tanggal); });
}

function apiTambahAgenda(form) {
  const member = requireMember_();
  return insertRow_('Agenda', {
    Judul: form.judul,
    Tanggal: form.tanggal,
    Jam: form.jam,
    Lokasi: form.lokasi,
    Keterangan: form.keterangan,
    CabangId: form.cabangId || '',
    DibuatOleh: member.ID
  });
}

function apiGetMemori(filterAlbum) {
  requireMember_();
  const memori = getRows_('Memori');
  return filterAlbum && filterAlbum !== 'Semua'
    ? memori.filter(function (m) { return String(m.AlbumId) === String(filterAlbum); })
    : memori;
}

/** Unggah foto base64 dari browser ke Drive, lalu catat sebagai Memori. */
function apiUnggahMemori(form) {
  const member = requireMember_();
  const folder = DriveApp.getFolderById(getConfig_(CONFIG_KEYS.DRIVE_FOLDER_ID));
  const blob = Utilities.newBlob(
    Utilities.base64Decode(form.base64),
    form.mimeType,
    form.namaFile
  );
  const file = folder.createFile(blob);

  return insertRow_('Memori', {
    Judul: form.judul,
    Cerita: form.cerita,
    AlbumId: form.albumId,
    FileId: file.getId(),
    Pengunggah: member.ID,
    Tanggal: new Date()
  });
}

function apiGetAlbum() {
  requireMember_();
  return getRows_('Album');
}

/* ----------------------------- Panel Admin (semua dijaga requireAdmin_) ----------------------------- */

function apiAdminGetSemua() {
  requireAdmin_();
  return {
    anggota: getRows_('Anggota'),
    cabang: getRows_('Cabang'),
    migrasi: getMigrationStatus(),
    notifikasi: getNotifikasiLog()
  };
}

function apiAdminSimpanAnggota(form) {
  requireAdmin_();
  if (form.ID) {
    updateRow_('Anggota', form.ID, form);
    return form.ID;
  }
  return insertRow_('Anggota', Object.assign({ StatusAktif: 'Aktif' }, form));
}

function apiAdminGenerateBukuSilsilah() {
  return generateBukuSilsilah(); // sudah requireAdmin_ di dalamnya
}

function apiGenerateKartuBiodata(anggotaId) {
  return generateKartuBiodata(anggotaId); // requireMember_ di dalamnya
}

/* --------------------------------------------- util --------------------------------------------- */

function getUpcomingBirthdays_(anggota, withinDays) {
  const today = stripTime_(new Date());
  return anggota
    .filter(function (a) { return a.TglLahir && a.StatusAktif === 'Aktif'; })
    .map(function (a) {
      const bday = new Date(a.TglLahir);
      let next = new Date(today.getFullYear(), bday.getMonth(), bday.getDate());
      if (next < today) next.setFullYear(today.getFullYear() + 1);
      const sisaHari = Math.round((next - today) / 86400000);
      return Object.assign({}, a, { sisaHari: sisaHari });
    })
    .filter(function (a) { return a.sisaHari <= withinDays; })
    .sort(function (a, b) { return a.sisaHari - b.sisaHari; });
}

function stripTime_(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
