/**
 * NotifikasiWA.gs
 * -----------------------------------------------------------------------
 * Modul notifikasi WhatsApp + CRM ringan ("gas-notifikasi-wa-crm"):
 * - Mengirim pesan WA lewat API pihak ketiga (Fonnte/Wablas/sejenisnya;
 *   endpoint & token TIDAK hardcoded, diambil dari Script Properties).
 * - Setiap pengiriman dicatat ke sheet "Notifikasi" sebagai log CRM
 *   sederhana: siapa dihubungi, kapan, status terkirim/gagal — supaya
 *   Admin punya riwayat komunikasi keluarga di satu tempat.
 * - Dipicu otomatis oleh dua trigger terjadwal (lihat setupTriggers_()):
 *     1. Pengingat ulang tahun H-1, sekali sehari.
 *     2. Pengingat agenda H-1, sekali sehari.
 * -----------------------------------------------------------------------
 */

/** Kirim satu pesan WA dan catat ke log CRM. Dipanggil oleh fungsi lain. */
function sendWhatsApp_(nomorTujuan, pesan, tipe) {
  const url = getConfigOrDefault_(CONFIG_KEYS.WA_API_URL, '');
  const token = getConfigOrDefault_(CONFIG_KEYS.WA_API_TOKEN, '');
  let status = 'Gagal';

  if (!url || !token) {
    status = 'Belum Dikonfigurasi';
  } else {
    try {
      const resp = UrlFetchApp.fetch(url, {
        method: 'post',
        contentType: 'application/json',
        headers: { Authorization: 'Bearer ' + token },
        payload: JSON.stringify({ target: nomorTujuan, message: pesan }),
        muteHttpExceptions: true
      });
      status = resp.getResponseCode() < 300 ? 'Terkirim' : 'Gagal (' + resp.getResponseCode() + ')';
    } catch (e) {
      status = 'Gagal (' + e.message + ')';
    }
  }

  insertRow_('Notifikasi', {
    Tipe: tipe || 'Umum',
    Tujuan: nomorTujuan,
    Pesan: pesan,
    Status: status,
    Timestamp: new Date()
  });
  return status;
}

/** Cek anggota yang ulang tahun besok, kirim ucapan ke grup/kontak terkait. */
function kirimPengingatUlangTahun_() {
  const besok = addDays_(new Date(), 1);
  getRows_('Anggota').forEach(function (a) {
    if (!a.TglLahir) return;
    const tgl = new Date(a.TglLahir);
    if (tgl.getMonth() === besok.getMonth() && tgl.getDate() === besok.getDate() && a.Kontak) {
      sendWhatsApp_(
        a.Kontak,
        'Pengingat: besok adalah ulang tahun ' + a.Nama + ' 🎉. Jangan lupa ucapkan!',
        'Ulang Tahun'
      );
    }
  });
}

/** Cek agenda besok, kirim pengingat ke koordinator cabang terkait. */
function kirimPengingatAgenda_() {
  const besok = addDays_(new Date(), 1);
  const cabangList = getRows_('Cabang');
  getRows_('Agenda').forEach(function (ag) {
    if (!ag.Tanggal) return;
    const tgl = new Date(ag.Tanggal);
    if (tgl.toDateString() !== besok.toDateString()) return;

    const cabang = cabangList.find(function (c) { return String(c.ID) === String(ag.CabangId); });
    if (!cabang || !cabang.KoordinatorId) return;
    const koordinator = getRows_('Anggota').find(function (a) { return String(a.ID) === String(cabang.KoordinatorId); });
    if (koordinator && koordinator.Kontak) {
      sendWhatsApp_(
        koordinator.Kontak,
        'Pengingat agenda besok: "' + ag.Judul + '" di ' + ag.Lokasi + ' jam ' + ag.Jam,
        'Agenda'
      );
    }
  });
}

function addDays_(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

/** Jalankan SEKALI dari editor untuk memasang trigger harian otomatis. */
function setupTriggers_() {
  ScriptTriggerUtil_removeByName_('kirimPengingatUlangTahun_');
  ScriptTriggerUtil_removeByName_('kirimPengingatAgenda_');
  ScriptApp.newTrigger('kirimPengingatUlangTahun_').timeBased().everyDays(1).atHour(7).create();
  ScriptApp.newTrigger('kirimPengingatAgenda_').timeBased().everyDays(1).atHour(18).create();
}

function ScriptTriggerUtil_removeByName_(fnName) {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === fnName) ScriptApp.deleteTrigger(t);
  });
}

/** Dipanggil Admin panel untuk melihat riwayat notifikasi (CRM log). */
function getNotifikasiLog() {
  requireAdmin_();
  return getRows_('Notifikasi').slice(-100).reverse();
}
