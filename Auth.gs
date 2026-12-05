/**
 * Auth.gs
 * -----------------------------------------------------------------------
 * Kontrol akses: hanya email yang terdaftar di sheet "Anggota" dan
 * berstatus Aktif yang boleh membuka aplikasi. Peran (Admin / Anggota /
 * Koordinator Cabang) diambil langsung dari data anggota, bukan dari
 * parameter yang dikirim klien (tidak bisa dipalsukan dari browser).
 * -----------------------------------------------------------------------
 */

function getCurrentMember_() {
  const email = Session.getActiveUser().getEmail().toLowerCase();
  if (!email) return null;
  const anggota = getRows_('Anggota').find(function (a) {
    return String(a.Email).toLowerCase() === email && String(a.StatusAktif) === 'Aktif';
  });
  if (!anggota) return null;

  // Admin panel: peran Admin HANYA sah jika email juga ada di daftar
  // ADMIN_EMAILS (Script Properties) — dua lapis, bukan cuma kolom sheet.
  const isAdmin = anggota.Peran === 'Admin' && getAdminEmails_().indexOf(email) !== -1;
  return Object.assign({}, anggota, { isAdmin: isAdmin, email: email });
}

/** Dipanggil dari HTML lewat google.script.run untuk cek sesi. */
function whoAmI() {
  const member = getCurrentMember_();
  if (!member) {
    return { authorized: false };
  }
  return {
    authorized: true,
    nama: member.Nama,
    peran: member.Peran,
    cabang: member.Cabang,
    isAdmin: member.isAdmin,
    fotoUrl: member.FotoId ? ('https://drive.google.com/uc?id=' + member.FotoId) : null
  };
}

/** Lempar error jika pemanggil bukan admin. Panggil di awal setiap fungsi admin. */
function requireAdmin_() {
  const member = getCurrentMember_();
  if (!member || !member.isAdmin) {
    throw new Error('Akses ditolak: hanya Admin yang bisa melakukan aksi ini.');
  }
  return member;
}

/** Lempar error jika pemanggil bukan anggota terdaftar aktif. */
function requireMember_() {
  const member = getCurrentMember_();
  if (!member) {
    throw new Error('Akses ditolak: email Anda belum terdaftar sebagai anggota aktif.');
  }
  return member;
}
