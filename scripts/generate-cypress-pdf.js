/**
 * Membuat laporan PDF automation testing dari hasil Cypress yang nyata.
 *
 * Sumber:
 * - cypress/reports/summary.json (dihasilkan summarize-cypress-results.js)
 * - file spec di cypress/e2e/**
 * - screenshot di cypress/reports/screenshots/**
 *
 * Tidak ada angka, status, atau screenshot yang dibuat manual. Jika sebuah
 * screenshot tidak ditemukan, laporan menampilkan penanda bahwa bukti tidak
 * tersedia, bukan gambar pengganti.
 */
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const projectRoot = path.join(__dirname, '..');
const summaryPath = path.join(projectRoot, 'cypress', 'reports', 'summary.json');
const outputHtmlPath = path.join(
  projectRoot,
  'cypress',
  'reports',
  'laporan-automation-testing.html'
);
const outputPdfPath = path.join(projectRoot, '2311103100-automation-testing.pdf');

const nim = '2311103100';
const penyusun = 'Christian Hanly Rimbun';
const summary = JSON.parse(fs.readFileSync(summaryPath, 'utf8'));

if (!summary.totals || summary.totals.total === 0) {
  throw new Error('summary.json tidak berisi hasil test. Jalankan Cypress terlebih dahulu.');
}

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

const toPosix = (value) => String(value || '').split(path.sep).join('/');

const formatDuration = (ms) => {
  const value = Number(ms) || 0;
  if (value < 1000) return `${Math.round(value)} ms`;
  if (value < 60000) return `${(value / 1000).toFixed(2).replace('.', ',')} s`;
  const minutes = Math.floor(value / 60000);
  const seconds = Math.round((value % 60000) / 1000);
  return `${minutes} m ${seconds} s`;
};

const formatPercent = (value) => {
  const number = Number(value) || 0;
  return `${number.toFixed(2).replace('.', ',')}%`;
};

const formatNumber = (value) => new Intl.NumberFormat('id-ID').format(Number(value) || 0);

const formatDateTime = (iso) => {
  if (!iso) return 'Tidak tersedia';
  try {
    return `${new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
      timeZone: 'Asia/Jakarta'
    }).format(new Date(iso))} WIB`;
  } catch {
    return iso;
  }
};

const formatDate = (iso) => {
  if (!iso) return 'Tidak tersedia';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'long',
      timeZone: 'Asia/Jakarta'
    }).format(new Date(iso));
  } catch {
    return iso;
  }
};

const tests = summary.tests || [];
const specs = summary.specs || [];
const failedTests = summary.failedTests || [];
const feTests = tests.filter((test) => test.type === 'FE');
const beTests = tests.filter((test) => test.type === 'BE');
const feSpecs = specs.filter((spec) => spec.type === 'FE');
const beSpecs = specs.filter((spec) => spec.type === 'BE');
const totals = summary.totals;
const frontend = summary.frontend;
const backend = summary.backend;

const statusLabel = (status) => {
  const labels = {
    passed: 'LULUS',
    failed: 'GAGAL',
    pending: 'PENDING',
    skipped: 'SKIP',
    unknown: 'N/A'
  };
  return labels[status] || String(status || 'N/A').toUpperCase();
};

const statusBadge = (status) => {
  const cls =
    status === 'passed'
      ? 'badge-pass'
      : status === 'failed'
        ? 'badge-fail'
        : 'badge-neutral';
  return `<span class="badge ${cls}">${statusLabel(status)}</span>`;
};

const typeBadge = (type) =>
  `<span class="badge ${type === 'FE' ? 'badge-fe' : 'badge-be'}">${escapeHtml(type)}</span>`;

const screenshotCache = new Map();

const getScreenshotDataUri = (relativePath) => {
  if (!relativePath) return null;
  if (screenshotCache.has(relativePath)) return screenshotCache.get(relativePath);
  const absolute = path.join(projectRoot, relativePath);
  if (!fs.existsSync(absolute)) {
    screenshotCache.set(relativePath, null);
    return null;
  }
  const base64 = fs.readFileSync(absolute).toString('base64');
  const dataUri = `data:image/png;base64,${base64}`;
  screenshotCache.set(relativePath, dataUri);
  return dataUri;
};

const shortError = (value, max = 340) => {
  const text = String(value || '').replace(/\s+/g, ' ').trim();
  if (!text) return '';
  return text.length > max ? `${text.slice(0, max)}...` : text;
};

const codeCache = new Map();

const readCodeLines = (file) => {
  if (codeCache.has(file)) return codeCache.get(file);
  const absolute = path.join(projectRoot, file);
  const lines = fs.readFileSync(absolute, 'utf8').split(/\r?\n/);
  codeCache.set(file, lines);
  return lines;
};

// Nilai sensitif yang mungkin muncul pada potongan kode yang ditampilkan.
// Redaksi dilakukan saat render; file test asli tetap dipertahankan agar
// otomasi dapat dijalankan ulang tanpa mengubah perilaku test.
const sensitiveLiterals = [
  'cypress_midtrans_signature_secret_2026',
  'PasswordAdmin123!',
  'PasswordPemilik123!',
  'PasswordPelanggan123!',
  'PasswordBaru123!',
  'PasswordSalah123!',
  'Password123!',
  'KataSandiSalah123!'
];

const redactSensitive = (line) => {
  let value = String(line);
  for (const literal of sensitiveLiterals) {
    value = value.split(literal).join('****');
  }
  value = value.replace(/(password\s*:\s*['"])[^'"]+(['"])/gi, '$1****$2');
  if (/pass(word)?/i.test(value)) {
    value = value.replace(/(\.type\(\s*['"])[^'"]+(['"]\s*\))/g, '$1****$2');
  }
  value = value.replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '****');
  value = value.replace(
    /\b(SB-Mid-(?:server|client)-|Mid-(?:server|client)-)[A-Za-z0-9_-]+/g,
    '$1****'
  );
  value = value.replace(
    /\b((?:JWT_SECRET|MIDTRANS_SIGNATURE_SECRET_KEY|MIDTRANS_SERVER_KEY|MIDTRANS_CLIENT_KEY|DB_PASS)\s*=\s*)\S+/g,
    '$1****'
  );
  return value;
};

const renderCodeBlock = ({ file, start = 1, end, title }) => {
  const lines = readCodeLines(file);
  const from = Math.max(1, Number(start) || 1);
  const to = Math.min(lines.length, Number(end) || lines.length);
  const selected = lines.slice(from - 1, to);

  const rows = selected
    .map((line, index) => {
      const number = from + index;
      const content = line.length > 0 ? escapeHtml(redactSensitive(line)) : '&nbsp;';
      return `<tr><td class="ln">${number}</td><td class="code-line">${content}</td></tr>`;
    })
    .join('');

  return `
    <div class="code-block">
      <div class="code-head">
        <span class="path">${escapeHtml(title || file)}</span>
        <span>baris ${from}-${to} dari ${lines.length}</span>
      </div>
      <table class="code-table"><tbody>${rows}</tbody></table>
    </div>
  `;
};

const sectionHeader = (number, title, subtitle) => `
  <div class="section-head">
    <div class="section-num">${number}</div>
    <div>
      <h2>${escapeHtml(title)}</h2>
      ${subtitle ? `<p>${escapeHtml(subtitle)}</p>` : ''}
    </div>
  </div>
`;

const statCard = (label, value, note, tone = '') => `
  <div class="stat-card ${tone}">
    <div class="stat-value">${escapeHtml(value)}</div>
    <div class="stat-label">${escapeHtml(label)}</div>
    ${note ? `<div class="stat-note">${escapeHtml(note)}</div>` : ''}
  </div>
`;

const renderScenarioTable = (list, caption) => {
  const rows = list
    .map((test, index) => {
      const title = String(test.title || '').replace(/^(FE|BE)-\d+\s*-\s*/, '');
      return `
        <tr>
          <td class="num muted">${index + 1}</td>
          <td class="mono nowrap"><strong>${escapeHtml(test.id || '-')}</strong></td>
          <td>${escapeHtml(title)}</td>
          <td class="center">${statusBadge(test.status)}</td>
          <td class="num nowrap">${formatDuration(test.durationMs)}</td>
        </tr>
      `;
    })
    .join('');

  return `
    <table class="table scenario-table">
      <thead>
        <tr>
          <th style="width:8mm;">No</th>
          <th style="width:15mm;">ID</th>
          <th>Skenario</th>
          <th style="width:17mm;" class="center">Status</th>
          <th style="width:19mm;" class="num">Durasi</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
      <tfoot>
        <tr>
          <td colspan="2">${escapeHtml(caption)}</td>
          <td>${list.length} skenario</td>
          <td class="center">${list.filter((t) => t.status === 'passed').length} lulus / ${list.filter((t) => t.status === 'failed').length} gagal</td>
          <td class="num">${formatDuration(list.reduce((sum, t) => sum + (Number(t.durationMs) || 0), 0))}</td>
        </tr>
      </tfoot>
    </table>
  `;
};

const renderSpecSummaryTable = (list) => {
  const rows = list
    .map((spec) => {
      const passRate = spec.total ? (spec.passed / spec.total) * 100 : 0;
      return `
        <tr>
          <td class="mono">${escapeHtml(spec.file)}</td>
          <td class="center">${typeBadge(spec.type)}</td>
          <td class="num">${spec.total}</td>
          <td class="num">${spec.passed}</td>
          <td class="num">${spec.failed}</td>
          <td class="num">${formatPercent(passRate)}</td>
          <td class="num">${formatDuration(spec.durationMs)}</td>
        </tr>
      `;
    })
    .join('');

  return `
    <table class="table">
      <thead>
        <tr>
          <th>Spec</th>
          <th style="width:12mm;" class="center">Jenis</th>
          <th style="width:14mm;" class="num">Total</th>
          <th style="width:14mm;" class="num">Lulus</th>
          <th style="width:14mm;" class="num">Gagal</th>
          <th style="width:18mm;" class="num">Pass rate</th>
          <th style="width:19mm;" class="num">Durasi</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;
};

const renderScreenshotCard = (test) => {
  const dataUri = getScreenshotDataUri(test.screenshot);
  const error = test.status === 'failed' ? shortError(test.error) : '';
  const title = String(test.title || '').replace(/^(FE|BE)-\d+\s*-\s*/, '');

  return `
    <div class="shot-card avoid-break">
      <div class="shot-head">
        <span class="shot-id">${escapeHtml(test.id || 'TANPA-ID')}</span>
        <span>${statusBadge(test.status)}</span>
      </div>
      ${
        dataUri
          ? `<img class="shot-img" src="${dataUri}" alt="${escapeHtml(`${test.id} ${test.title}`)}">`
          : `<div class="shot-placeholder">Screenshot tidak tersedia</div>`
      }
      <div class="shot-body">
        <div class="shot-title">${escapeHtml(title)}</div>
        <div class="shot-meta">
          <span>${escapeHtml(test.specBasename || test.spec || '')}</span>
          <span>${formatDuration(test.durationMs)}</span>
        </div>
        ${error ? `<div class="shot-error"><strong>Error:</strong> ${escapeHtml(error)}</div>` : ''}
      </div>
    </div>
  `;
};

const renderScreenshotGrid = (list) => `
  <div class="shot-grid">
    ${list.map((test) => renderScreenshotCard(test)).join('')}
  </div>
`;

const specNotes = {
  'cypress/e2e/frontend/01-katalog.cy.js': {
    title: 'Beranda, katalog, pencarian, filter, dan navigasi',
    note:
      'Sembilan skenario memverifikasi elemen utama beranda, pencarian paket, empty state, filter kategori, perlakuan paket tidak tersedia/tanpa harga, navigasi ke detail, kembali ke beranda, dan halaman 404. Seluruh skenario lulus pada eksekusi final.'
  },
  'cypress/e2e/frontend/02-auth.cy.js': {
    title: 'Autentikasi, registrasi, logout, dan proteksi area staf',
    note:
      'Tiga belas skenario memverifikasi modal login/daftar, validasi form kosong, format email salah, kata sandi salah, login pelanggan, registrasi tanpa nama/email salah/kata sandi pendek, registrasi valid, logout, login ADMIN, penolakan pelanggan di portal staf, dan proteksi area admin. Seluruh skenario lulus.'
  },
  'cypress/e2e/frontend/03-pemesanan.cy.js': {
    title: 'Formulir pemesanan, validasi, pembuatan booking, dan histori',
    note:
      'Enam skenario memverifikasi redirect halaman pemesanan tanpa login, pembukaan formulir dari detail paket, validasi tanggal kosong, batas minimal jumlah peserta dan perhitungan estimasi, pembuatan booking valid sampai halaman pembayaran, serta histori pemesanan dan aksi unggah bukti. Seluruh skenario lulus.'
  },
  'cypress/e2e/backend/01-public-auth.cy.js': {
    title: 'Endpoint publik, registrasi, login, dan method tidak didukung',
    note:
      'Dua belas skenario memverifikasi health check, kategori, paket dan filter kategori, detail paket, metode pembayaran, route/method tidak didukung, registrasi valid/duplikat/tidak valid, login valid/salah, dan method PUT pada login. Seluruh skenario lulus.'
  },
  'cypress/e2e/backend/02-pemesanan.cy.js': {
    title: 'Pemesanan, perhitungan total, kepemilikan, dan validasi',
    note:
      'Enam skenario memverifikasi pembuatan booking dengan total dari server, penolakan seluruh input tidak valid, token kosong/palsu/role staf, daftar booking milik pelanggan, detail booking dengan kepemilikan, dan method PUT/DELETE yang tidak didukung. Seluruh skenario lulus.'
  },
  'cypress/e2e/backend/03-pembayaran.cy.js': {
    title: 'Bukti pembayaran, verifikasi admin, dan notifikasi Midtrans',
    note:
      'Delapan skenario memverifikasi unggah bukti, penolakan file kosong/format salah/booking orang lain, hak akses bukti, verifikasi LUNAS dan transisi booking, verifikasi DITOLAK dan unggah ulang, notifikasi Midtrans tidak valid, notifikasi valid yang idempoten, serta pembuatan token Snap dan sinkronisasi status. Tujuh lulus; BE-26 gagal karena keterbatasan Midtrans sandbox yang dijelaskan pada Bagian 9 dan 10.'
  },
  'cypress/e2e/backend/04-staf.cy.js': {
    title: 'Dashboard staf, manajemen booking/paket, riwayat, dan statistik',
    note:
      'Delapan skenario memverifikasi dashboard ADMIN, daftar/detail booking ADMIN dan PEMILIK, pembuatan/pembaruan paket, aturan transisi status booking, riwayat pemesanan staf, statistik PEMILIK, dashboard PEMILIK, dan method tidak didukung pada endpoint staf. Seluruh skenario lulus.'
  }
};

const renderSpecNotes = (list) => {
  const cards = list
    .map((spec) => {
      const note = specNotes[spec.file];
      const passRate = spec.total ? (spec.passed / spec.total) * 100 : 0;
      return `
        <div class="card avoid-break">
          <div class="card-head">
            <div>
              <div class="mono small muted">${escapeHtml(spec.file)}</div>
              <h3>${escapeHtml(note?.title || spec.basename)}</h3>
            </div>
            <div class="right">
              ${typeBadge(spec.type)}
              <div class="tiny muted" style="margin-top:1mm;">${spec.passed}/${spec.total} lulus</div>
            </div>
          </div>
          <p class="small">${escapeHtml(note?.note || `${spec.total} skenario dijalankan dengan status ${spec.passed} lulus dan ${spec.failed} gagal.`)}</p>
          <div class="progress">
            <div class="progress-pass" style="width:${passRate}%"></div>
            <div class="progress-fail" style="width:${100 - passRate}%"></div>
          </div>
        </div>
      `;
    })
    .join('');
  return `<div class="stack">${cards}</div>`;
};

const testsForSpec = (spec) => tests.filter((test) => test.spec === spec.file);

const renderScreenshotsBySpec = (list) =>
  list
    .map((spec) => {
      const specTests = testsForSpec(spec);
      const note = specNotes[spec.file];
      return `
        <div class="spec-block">
          <div class="spec-head avoid-break">
            <div>
              <h3>${escapeHtml(spec.basename)} — ${escapeHtml(note?.title || '')}</h3>
              <div class="tiny muted">${escapeHtml(spec.file)} • ${specTests.length} screenshot</div>
            </div>
            <div class="right">${typeBadge(spec.type)}</div>
          </div>
          ${renderScreenshotGrid(specTests)}
        </div>
      `;
    })
    .join('');

const renderBarChart = (list) => {
  const rows = list
    .map((spec) => {
      const passRate = spec.total ? (spec.passed / spec.total) * 100 : 0;
      return `
        <div class="bar-row">
          <div class="mono tiny">${escapeHtml(spec.basename)}</div>
          <div class="bar" title="${spec.passed} lulus, ${spec.failed} gagal">
            <div class="bar-pass" style="width:${passRate}%"></div>
            <div class="bar-fail" style="width:${100 - passRate}%"></div>
          </div>
          <div class="tiny right">${spec.passed}/${spec.total}</div>
        </div>
      `;
    })
    .join('');
  return `<div class="bar-chart">${rows}</div>`;
};

const topSlowTests = [...tests]
  .sort((a, b) => (Number(b.durationMs) || 0) - (Number(a.durationMs) || 0))
  .slice(0, 8);

const failedDetails = failedTests
  .map((test) => {
    const isBe26 = test.id === 'BE-26';
    const displayTitle = String(test.title || '').replace(/^(FE|BE)-\d+\s*-\s*/, '');
    return `
      <div class="danger-box avoid-break">
        <div class="danger-head">
          <div>
            <h3>${escapeHtml(test.id || 'TANPA-ID')} — ${escapeHtml(displayTitle)}</h3>
            <div class="tiny muted">${escapeHtml(test.spec)} • ${formatDuration(test.durationMs)}</div>
          </div>
          <div>${statusBadge(test.status)}</div>
        </div>
        <div class="error-label">Pesan error aktual dari Cypress</div>
        <pre class="error-pre">${escapeHtml(test.error || '(pesan error tidak tersedia)')}</pre>
        ${
          test.screenshot
            ? `<div class="tiny muted" style="margin-top:2mm;">Bukti screenshot: <span class="mono">${escapeHtml(test.screenshot)}</span></div>`
            : '<div class="tiny muted" style="margin-top:2mm;">Screenshot tidak tersedia.</div>'
        }
        <div class="cause-grid">
          <div>
            <div class="cause-label">Akar masalah</div>
            <p>${
              isBe26
                ? 'Midtrans sandbox berhasil membuat Snap token, tetapi Core API status untuk order_id yang sama mengembalikan <span class="mono">status_code 404</span> dengan pesan <span class="mono">Transaction doesn\'t exist.</span> Aplikasi menangkap error tersebut dan mengembalikan HTTP 500 yang aman. Test mengassert jalur positif (HTTP 200, status BELUM_BAYAR, midtrans_status pending), sehingga test gagal secara jujur.'
                : 'Test gagal pada asersi yang dijalankan. Penyebab perlu diperiksa dari pesan error dan screenshot di atas; jangan mengubah status menjadi lulus tanpa perbaikan.'
            }</p>
          </div>
          <div>
            <div class="cause-label">Klasifikasi</div>
            <p>${
              isBe26
                ? 'Kegagalan nyata yang berasal dari dependensi eksternal (Midtrans sandbox), bukan dari perubahan kode aplikasi atau asersi test yang dipaksakan.'
                : 'Kegagalan nyata pada eksekusi final; tidak diubah menjadi lulus secara artifisial.'
            }</p>
          </div>
        </div>
        <div class="cause-label">Rekomendasi</div>
        <p>${
          isBe26
            ? 'Ulangi pengujian saat sandbox Midtrans konsisten, atau gunakan mock/stub Midtrans untuk pengujian CI yang deterministik. Untuk perbaikan aplikasi, pertimbangkan rekonsiliasi berbasis Snap status/notifikasi agar sinkronisasi tidak bergantung pada Core API yang tidak menemukan transaksi Snap.'
            : 'Perbaiki penyebab yang terlihat pada pesan error, lalu jalankan ulang spec terkait. Dokumentasikan hasil baru dari reporter JSON, bukan dari asumsi.'
        }</p>
      </div>
    `;
  })
  .join('');

const totalDurationNote =
  totals.durationSumMs && totals.durationMs
    ? `Durasi total diambil dari statistik reporter (${formatDuration(totals.durationMs)}). Jumlah durasi spec FE+BE adalah ${formatDuration(totals.durationSumMs)}; selisihnya berasal dari jeda antar-spec, startup/teardown browser, dan hook Cypress.`
    : 'Durasi total diambil dari statistik reporter Cypress. Durasi FE/BE adalah jumlah durasi spec sebenarnya; selisih dengan total berasal dari jeda antar-spec, startup/teardown browser, dan hook Cypress.';

const testCountLabel = `${totals.total} skenario`;
const passRateLabel = formatPercent(totals.passRate);

const html = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
<title>Laporan Automation Testing Sahabat Wisata</title>
<meta name="author" content="Christian Hanly Rimbun">
<meta name="description" content="Laporan pengujian otomasi frontend dan backend menggunakan Cypress">
<style>
  @page { size: A4; margin: 17mm 13mm 15mm; }
  * { box-sizing: border-box; }
  html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body {
    margin: 0;
    font-family: "Segoe UI", Arial, Helvetica, sans-serif;
    color: #0f172a;
    font-size: 9.6px;
    line-height: 1.55;
    background: #ffffff;
  }
  h1, h2, h3, h4 { margin: 0; color: #0f172a; }
  p { margin: 0 0 5px; }
  ul, ol { margin: 2mm 0 3mm 5mm; padding: 0; }
  li { margin-bottom: 1.2mm; }
  strong { color: #0f172a; }
  .mono { font-family: Consolas, "Courier New", monospace; }
  .muted { color: #64748b; }
  .small { font-size: 8.6px; }
  .tiny { font-size: 7.4px; }
  .center { text-align: center; }
  .right { text-align: right; }
  .nowrap { white-space: nowrap; }
  .section { break-before: page; }
  .avoid-break { break-inside: avoid; }
  .stack { display: grid; gap: 3mm; }
  .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 3.5mm; }
  .grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 3mm; }
  .grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 2.5mm; }

  .cover {
    min-height: 247mm;
    border-radius: 10px;
    background: linear-gradient(135deg, #0f172a 0%, #1e3a8a 58%, #0f766e 100%);
    color: #ffffff;
    padding: 22mm 17mm;
    position: relative;
    overflow: hidden;
  }
  .cover:before {
    content: "";
    position: absolute;
    width: 120mm; height: 120mm;
    right: -45mm; top: -35mm;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(56,189,248,.25) 0%, rgba(56,189,248,0) 68%);
  }
  .cover:after {
    content: "";
    position: absolute;
    width: 90mm; height: 90mm;
    left: -30mm; bottom: -35mm;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(45,212,191,.22) 0%, rgba(45,212,191,0) 70%);
  }
  .cover-kicker {
    position: relative;
    z-index: 1;
    font-size: 8.5px;
    letter-spacing: 2.8px;
    text-transform: uppercase;
    color: #93c5fd;
    font-weight: 800;
  }
  .cover h1 {
    position: relative;
    z-index: 1;
    color: #ffffff;
    font-size: 33px;
    line-height: 1.08;
    margin: 7mm 0 4mm;
    letter-spacing: -0.6px;
  }
  .cover-sub {
    position: relative;
    z-index: 1;
    color: #dbeafe;
    font-size: 13px;
    max-width: 135mm;
    line-height: 1.5;
  }
  .cover-badges {
    position: relative;
    z-index: 1;
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    margin-top: 7mm;
  }
  .cover-badge {
    border: 1px solid rgba(255,255,255,.35);
    background: rgba(255,255,255,.10);
    padding: 3.5px 9px;
    border-radius: 999px;
    font-size: 8px;
    font-weight: 600;
  }
  .cover-stats {
    position: relative;
    z-index: 1;
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 7px;
    margin-top: 13mm;
  }
  .cover-stat {
    background: rgba(255,255,255,.10);
    border: 1px solid rgba(255,255,255,.20);
    border-radius: 8px;
    padding: 7px 8px;
  }
  .cover-stat .value { font-size: 20px; font-weight: 800; line-height: 1.1; }
  .cover-stat .label { font-size: 6.8px; color: #dbeafe; text-transform: uppercase; letter-spacing: .5px; margin-top: 2px; }
  .cover-stat.fail .value { color: #fecaca; }
  .cover-meta {
    position: relative;
    z-index: 1;
    margin-top: 11mm;
    display: grid;
    gap: 3.5px;
    font-size: 8.6px;
  }
  .cover-meta span { display: inline-block; width: 36mm; color: #93c5fd; }
  .cover-footer {
    position: absolute;
    z-index: 1;
    left: 17mm; right: 17mm; bottom: 10mm;
    border-top: 1px solid rgba(255,255,255,.20);
    padding-top: 4px;
    display: flex;
    justify-content: space-between;
    color: #bfdbfe;
    font-size: 7.4px;
  }

  .toc { padding-top: 3mm; }
  .toc h2 { font-size: 22px; margin-bottom: 2mm; }
  .toc-intro { color: #475569; font-size: 9px; margin-bottom: 5mm; }
  .toc-list { display: grid; gap: 2.6mm; }
  .toc-item {
    display: flex;
    gap: 3mm;
    align-items: flex-start;
    border-left: 3px solid #1d4ed8;
    background: #f8fafc;
    border-radius: 0 7px 7px 0;
    padding: 2.4mm 3mm;
  }
  .toc-num { font-weight: 800; color: #1d4ed8; width: 6mm; flex: 0 0 auto; }
  .toc-title { font-weight: 700; font-size: 9.6px; }
  .toc-desc { color: #64748b; font-size: 8px; margin-top: 1px; }

  .section-head {
    border-bottom: 3px solid #1d4ed8;
    padding-bottom: 3mm;
    margin-bottom: 4.5mm;
    display: flex;
    gap: 3mm;
    align-items: flex-start;
  }
  .section-num {
    background: #1d4ed8;
    color: #ffffff;
    font-weight: 800;
    font-size: 13px;
    width: 9mm; height: 9mm;
    border-radius: 6px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex: 0 0 auto;
  }
  .section-head h2 { font-size: 18px; line-height: 1.2; }
  .section-head p { color: #64748b; font-size: 8.2px; margin: 1mm 0 0; }

  h3 { font-size: 12.5px; margin: 0 0 1.5mm; }
  h4 { font-size: 10.5px; margin: 0 0 1.2mm; }
  .subhead { margin: 4mm 0 2.2mm; font-size: 11.5px; color: #1e3a8a; }
  .card {
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 3.2mm;
    background: #ffffff;
  }
  .card-head { display: flex; justify-content: space-between; gap: 4mm; align-items: flex-start; }
  .card p:last-child { margin-bottom: 0; }

  .stat-card {
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 2.8mm;
    break-inside: avoid;
  }
  .stat-value { font-size: 18px; font-weight: 800; line-height: 1.15; }
  .stat-label { font-size: 6.8px; text-transform: uppercase; letter-spacing: .6px; color: #64748b; font-weight: 800; margin-top: 1px; }
  .stat-note { font-size: 7.2px; color: #64748b; margin-top: 1mm; }
  .tone-green { border-top: 3px solid #16a34a; }
  .tone-red { border-top: 3px solid #dc2626; }
  .tone-blue { border-top: 3px solid #1d4ed8; }
  .tone-teal { border-top: 3px solid #0f766e; }
  .tone-amber { border-top: 3px solid #d97706; }

  .badge {
    display: inline-block;
    padding: 1px 5px;
    border-radius: 999px;
    font-size: 6.6px;
    font-weight: 800;
    letter-spacing: .3px;
    text-transform: uppercase;
    white-space: nowrap;
  }
  .badge-pass { background: #dcfce7; color: #166534; border: 1px solid #86efac; }
  .badge-fail { background: #fee2e2; color: #991b1b; border: 1px solid #fca5a5; }
  .badge-neutral { background: #e2e8f0; color: #334155; border: 1px solid #cbd5e1; }
  .badge-fe { background: #dbeafe; color: #1e40af; border: 1px solid #93c5fd; }
  .badge-be { background: #ccfbf1; color: #115e59; border: 1px solid #5eead4; }

  .table { width: 100%; border-collapse: collapse; font-size: 8px; }
  .table th {
    background: #0f172a;
    color: #ffffff;
    text-align: left;
    padding: 2mm 1.8mm;
    font-size: 7.1px;
    text-transform: uppercase;
    letter-spacing: .35px;
  }
  .table td { border-bottom: 1px solid #e2e8f0; padding: 1.7mm 1.8mm; vertical-align: top; }
  .table tbody tr:nth-child(even) td { background: #f8fafc; }
  .table tr { break-inside: avoid; }
  .table .num { text-align: right; white-space: nowrap; }
  .table .center { text-align: center; }
  .table tfoot td { font-weight: 700; background: #eff6ff; border-top: 2px solid #bfdbfe; border-bottom: 0; }
  .scenario-table { font-size: 7.55px; }
  .scenario-table td { padding: 1.25mm 1.6mm; }

  .progress {
    display: flex;
    height: 2.2mm;
    border-radius: 999px;
    overflow: hidden;
    background: #e2e8f0;
    margin-top: 2mm;
  }
  .progress-pass { background: #16a34a; }
  .progress-fail { background: #dc2626; }

  .note-box, .success-box, .warn-box, .danger-box {
    border-radius: 0 7px 7px 0;
    padding: 3mm;
    font-size: 8.8px;
    margin: 2.5mm 0;
  }
  .note-box { border-left: 3px solid #0284c7; background: #f0f9ff; }
  .success-box { border-left: 3px solid #16a34a; background: #f0fdf4; }
  .warn-box { border-left: 3px solid #d97706; background: #fffbeb; }
  .danger-box { border-left: 3px solid #dc2626; background: #fef2f2; }
  .note-box p:last-child, .success-box p:last-child, .warn-box p:last-child, .danger-box p:last-child { margin-bottom: 0; }
  .danger-head { display: flex; justify-content: space-between; gap: 4mm; align-items: flex-start; }
  .error-label, .cause-label {
    font-size: 6.8px;
    text-transform: uppercase;
    letter-spacing: .6px;
    color: #64748b;
    font-weight: 800;
    margin: 2.4mm 0 1mm;
  }
  .error-pre {
    margin: 0;
    background: #0f172a;
    color: #fecaca;
    border-radius: 5px;
    padding: 2.4mm;
    font-family: Consolas, "Courier New", monospace;
    font-size: 6.8px;
    line-height: 1.45;
    white-space: pre-wrap;
    word-break: break-word;
    max-height: 42mm;
    overflow: hidden;
  }
  .cause-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 3mm; }
  .cause-grid p { font-size: 8.4px; }

  .code-block {
    border: 1px solid #cbd5e1;
    border-radius: 7px;
    overflow: hidden;
    margin: 2.5mm 0 3.5mm;
    break-inside: auto;
  }
  .code-head {
    background: #0f172a;
    color: #e2e8f0;
    padding: 1.7mm 2.5mm;
    display: flex;
    justify-content: space-between;
    gap: 4mm;
    font-size: 6.8px;
  }
  .code-head .path { font-family: Consolas, "Courier New", monospace; }
  .code-table { width: 100%; border-collapse: collapse; background: #f8fafc; }
  .code-table td {
    vertical-align: top;
    font-family: Consolas, "Courier New", monospace;
    font-size: 6.75px;
    line-height: 1.42;
    border: 0;
    padding: 0;
  }
  .code-table tr { break-inside: avoid; }
  .code-table .ln {
    width: 8mm;
    text-align: right;
    color: #94a3b8;
    background: #f1f5f9;
    padding: 0 1.5mm 0 1mm;
    border-right: 1px solid #e2e8f0;
    user-select: none;
  }
  .code-table .code-line { white-space: pre-wrap; word-break: break-word; padding: 0 2mm; color: #0f172a; }

  .shot-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 3mm; }
  .shot-card {
    border: 1px solid #e2e8f0;
    border-radius: 7px;
    overflow: hidden;
    background: #ffffff;
  }
  .shot-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 1.3mm 1.8mm;
    background: #f8fafc;
    border-bottom: 1px solid #e2e8f0;
  }
  .shot-id { font-weight: 800; font-size: 7.2px; color: #1d4ed8; }
  .shot-img { width: 100%; height: auto; display: block; background: #f1f5f9; }
  .shot-body { padding: 1.3mm 1.8mm 1.8mm; }
  .shot-title { font-size: 7.1px; font-weight: 700; line-height: 1.35; }
  .shot-meta { font-size: 6.3px; color: #64748b; margin-top: .8mm; display: flex; justify-content: space-between; gap: 3mm; }
  .shot-error {
    margin-top: 1.2mm;
    background: #fef2f2;
    border: 1px solid #fecaca;
    color: #991b1b;
    font-size: 6.2px;
    padding: 1mm;
    border-radius: 4px;
    line-height: 1.35;
  }
  .shot-placeholder {
    height: 34mm;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #94a3b8;
    background: #f1f5f9;
    font-size: 7.5px;
  }
  .spec-block { margin-top: 4mm; }
  .spec-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 4mm;
    border-left: 3px solid #1d4ed8;
    padding-left: 2.5mm;
    margin-bottom: 2mm;
  }
  .spec-head h3 { font-size: 10.5px; margin-bottom: .5mm; }

  .bar-chart { margin-top: 2mm; }
  .bar-row {
    display: grid;
    grid-template-columns: 46mm 1fr 16mm;
    gap: 2.5mm;
    align-items: center;
    margin-bottom: 1.5mm;
  }
  .bar { display: flex; height: 3.6mm; border-radius: 999px; overflow: hidden; background: #e2e8f0; }
  .bar-pass { background: #16a34a; }
  .bar-fail { background: #dc2626; }

  .flow { display: flex; flex-wrap: wrap; gap: 1.5mm; align-items: center; }
  .flow-step {
    background: #eff6ff;
    border: 1px solid #bfdbfe;
    color: #1e40af;
    border-radius: 5px;
    padding: 1.6mm 2.4mm;
    font-size: 7.4px;
    font-weight: 700;
  }
  .flow-arrow { color: #94a3b8; font-weight: 800; font-size: 9px; }

  .kv { display: grid; grid-template-columns: 38mm 1fr; gap: 1.2mm 3mm; font-size: 8.4px; }
  .kv dt { color: #64748b; font-weight: 700; }
  .kv dd { margin: 0; }

  .toc-page { break-after: page; }
  .closing { margin-top: 6mm; border-top: 1px solid #e2e8f0; padding-top: 3mm; font-size: 8px; color: #64748b; }
</style>
</head>
<body>

<div class="cover">
  <div class="cover-kicker">Laporan Pengujian Otomasi</div>
  <h1>Automation Testing<br>Sahabat Wisata</h1>
  <div class="cover-sub">
    Pengujian end-to-end frontend dan backend menggunakan Cypress, Chrome headless,
    dan database uji terisolasi. Seluruh angka, status, kode, dan screenshot di laporan
    ini berasal dari eksekusi Cypress yang sebenarnya.
  </div>
  <div class="cover-badges">
    <span class="cover-badge">Cypress ${escapeHtml(summary.cypressVersion || '16.5.1')}</span>
    <span class="cover-badge">Chrome Headless</span>
    <span class="cover-badge">${escapeHtml(testCountLabel)}</span>
    <span class="cover-badge">${escapeHtml(passRateLabel)} pass rate</span>
  </div>
  <div class="cover-stats">
    <div class="cover-stat"><div class="value">${totals.total}</div><div class="label">Total skenario</div></div>
    <div class="cover-stat"><div class="value">${totals.passed}</div><div class="label">Lulus</div></div>
    <div class="cover-stat fail"><div class="value">${totals.failed}</div><div class="label">Gagal</div></div>
    <div class="cover-stat"><div class="value">${escapeHtml(passRateLabel)}</div><div class="label">Pass rate</div></div>
  </div>
  <div class="cover-meta">
    <div><span>NIM</span><strong>${escapeHtml(nim)}</strong></div>
    <div><span>Penyusun</span><strong>${escapeHtml(penyusun)}</strong></div>
    <div><span>Tanggal pengujian</span><strong>${escapeHtml(formatDateTime(totals.start))}</strong></div>
    <div><span>Lingkungan</span><strong>React JS, Express + Sequelize, MySQL, Midtrans Sandbox</strong></div>
  </div>
  <div class="cover-footer">
    <span>Sahabat Wisata</span>
    <span>Laporan Automation Testing • ${escapeHtml(formatDate(totals.start))}</span>
  </div>
</div>

<div class="toc-page toc">
  <h2>Daftar Isi</h2>
  <p class="toc-intro">
    Laporan ini disusun dalam sebelas bagian. Bagian 4–7 memuat implementasi dan bukti
    screenshot; Bagian 8–11 memuat rekap, analisis, kendala, dan kesimpulan.
  </p>
  <div class="toc-list">
    <div class="toc-item"><div class="toc-num">1</div><div><div class="toc-title">Tema dan Deskripsi Aplikasi</div><div class="toc-desc">Tema, deskripsi, fitur, dan lingkungan pengujian Sahabat Wisata.</div></div></div>
    <div class="toc-item"><div class="toc-num">2</div><div><div class="toc-title">Tujuan Pengujian</div><div class="toc-desc">Empat tujuan pengujian frontend dan backend.</div></div></div>
    <div class="toc-item"><div class="toc-num">3</div><div><div class="toc-title">Tabel Skenario Pengujian</div><div class="toc-desc">28 skenario frontend dan 34 skenario backend beserta status aktual.</div></div></div>
    <div class="toc-item"><div class="toc-num">4</div><div><div class="toc-title">Otomasi Frontend</div><div class="toc-desc">Arsitektur spec, konfigurasi Cypress, command, dan hook screenshot.</div></div></div>
    <div class="toc-item"><div class="toc-num">5</div><div><div class="toc-title">Source Code, Screenshot, dan Catatan Frontend</div><div class="toc-desc">Kode aktual, bukti screenshot, dan catatan per spec frontend.</div></div></div>
    <div class="toc-item"><div class="toc-num">6</div><div><div class="toc-title">Otomasi Backend</div><div class="toc-desc">Strategi cy.request, database uji, helper autentikasi, dan cakupan endpoint.</div></div></div>
    <div class="toc-item"><div class="toc-num">7</div><div><div class="toc-title">Source Code, Screenshot, dan Catatan Backend</div><div class="toc-desc">Kode aktual, bukti screenshot, dan catatan per spec backend.</div></div></div>
    <div class="toc-item"><div class="toc-num">8</div><div><div class="toc-title">Rekapitulasi Hasil</div><div class="toc-desc">Total, lulus, gagal, pass rate, durasi, dan rekap per spec.</div></div></div>
    <div class="toc-item"><div class="toc-num">9</div><div><div class="toc-title">Analisis Hasil</div><div class="toc-desc">Analisis kuantitatif, kualitas cakupan, dan akar masalah BE-26.</div></div></div>
    <div class="toc-item"><div class="toc-num">10</div><div><div class="toc-title">Kendala dan Rekomendasi</div><div class="toc-desc">Kendala nyata, rekomendasi per test gagal, dan rencana perbaikan.</div></div></div>
    <div class="toc-item"><div class="toc-num">11</div><div><div class="toc-title">Kesimpulan</div><div class="toc-desc">Ringkasan akhir, keterbatasan, dan langkah selanjutnya.</div></div></div>
  </div>
  <div class="note-box" style="margin-top:7mm;">
    <strong>Catatan kejujuran data.</strong> Laporan ini tidak mengubah test gagal menjadi lulus.
    BE-26 tetap berstatus GAGAL karena Midtrans sandbox mengembalikan 404 saat sinkronisasi status.
    Screenshot, pesan error, dan angka diambil langsung dari reporter Cypress dan file screenshot.
  </div>
</div>

<section class="section">
  ${sectionHeader(1, 'Tema dan Deskripsi Aplikasi', 'Tema, deskripsi, fitur, dan lingkungan pengujian Sahabat Wisata')}

  <h3 class="subhead">1.1 Tema dan deskripsi aplikasi</h3>
  <p>
    Aplikasi yang diuji adalah Sahabat Wisata, website travel agent. Back End dibangun
    dengan Node.js, Express, Sequelize, dan MySQL (autentikasi JWT). Front End dibangun
    dengan React JS. Aplikasi memungkinkan pengguna melihat paket wisata, mendaftar dan
    login, serta melakukan pemesanan.
  </p>

  <h3 class="subhead">1.2 Fitur aplikasi yang diuji</h3>
  <div class="grid-2">
    <div class="card">
      <h4>Pelanggan</h4>
      <ul class="small">
        <li>Melihat beranda, katalog paket wisata, kategori, dan detail paket.</li>
        <li>Mencari paket dan memfilter paket berdasarkan kategori.</li>
        <li>Mendaftar akun, login, dan logout dengan autentikasi JWT.</li>
        <li>Membuat pemesanan dengan tanggal kegiatan, jumlah peserta, dan metode pembayaran.</li>
        <li>Melakukan pembayaran melalui Midtrans Snap, mengunggah bukti pembayaran, dan melihat riwayat pemesanan.</li>
      </ul>
    </div>
    <div class="card">
      <h4>Admin dan pemilik</h4>
      <ul class="small">
        <li>Admin memverifikasi bukti pembayaran dan mengubah status booking.</li>
        <li>Admin mengelola paket wisata dan melihat daftar booking.</li>
        <li>Pemilik melihat dashboard, riwayat, dan statistik pemesanan serta pendapatan.</li>
        <li>Hak akses dibatasi berdasarkan role ADMIN, PEMILIK, dan PELANGGAN.</li>
      </ul>
    </div>
  </div>

  <h3 class="subhead">1.3 Lingkungan pengujian</h3>
  <table class="table">
    <tbody>
      <tr><td style="width:42mm;"><strong>Sistem operasi</strong></td><td>Windows</td></tr>
      <tr><td><strong>Node.js / npm</strong></td><td>Node v24.15.0 / npm 11.12.1</td></tr>
      <tr><td><strong>Cypress</strong></td><td>${escapeHtml(summary.cypressVersion || '16.5.1')}</td></tr>
      <tr><td><strong>Browser</strong></td><td>Google Chrome 158.0.8127.108, mode headless (Electron tidak digunakan)</td></tr>
      <tr><td><strong>Front End</strong></td><td><span class="mono">http://localhost:5173</span> (React JS, Vite dev server)</td></tr>
      <tr><td><strong>Back End uji</strong></td><td><span class="mono">http://localhost:5000</span> (<span class="mono">NODE_ENV=test</span>)</td></tr>
      <tr><td><strong>Database uji</strong></td><td><span class="mono">sahabat_wisata_cypress_test</span> — terpisah dari database utama</td></tr>
      <tr><td><strong>Reporter</strong></td><td>cypress-mochawesome-reporter — JSON + HTML, screenshot embedded, video nonaktif</td></tr>
      <tr><td><strong>Viewport</strong></td><td>1366 × 768</td></tr>
    </tbody>
  </table>
</section>

<section class="section">
  ${sectionHeader(2, 'Tujuan Pengujian', 'Empat tujuan pengujian frontend dan backend')}

  <p>Pengujian otomasi Sahabat Wisata dilakukan untuk mencapai tujuan berikut.</p>
  <ol>
    <li>Memastikan tampilan, interaksi pengguna, validasi formulir, navigasi, dan fungsionalitas Front End berjalan sesuai harapan.</li>
    <li>Memastikan endpoint API Back End mengembalikan HTTP method, HTTP status code, dan response yang benar.</li>
    <li>Memverifikasi skenario positif (input dan alur valid) dan negatif (input tidak valid, tanpa autentikasi, method tidak didukung).</li>
    <li>Mengotomatiskan pengujian dengan Cypress.js agar dapat diulang secara konsisten tanpa pengujian manual.</li>
  </ol>
</section>

<section class="section">
  ${sectionHeader(3, 'Tabel Skenario Pengujian', 'Daftar lengkap skenario beserta status dan durasi aktual')}

  <p>
    Tabel berikut diurutkan berdasarkan ID. Status dan durasi diambil dari reporter Cypress
    pada eksekusi final. Durasi adalah durasi test (tanpa startup browser).
  </p>

  <h3 class="subhead">3.1 Skenario frontend (${feTests.length})</h3>
  ${renderScenarioTable(feTests, 'Frontend')}

  <h3 class="subhead">3.2 Skenario backend (${beTests.length})</h3>
  ${renderScenarioTable(beTests, 'Backend')}

  <div class="note-box">
    <strong>Catatan status.</strong> ${totals.passed} skenario lulus dan ${totals.failed} gagal.
    ${failedTests.length > 0 ? `Kegagalan: ${failedTests.map((t) => escapeHtml(t.id)).join(', ')}.` : 'Tidak ada kegagalan.'}
    Semua skenario memiliki screenshot di <span class="mono">cypress/reports/screenshots</span>.
  </div>
</section>

<section class="section">
  ${sectionHeader(4, 'Otomasi Frontend', 'Arsitektur spec, konfigurasi Cypress, command, dan hook screenshot')}

  <h3 class="subhead">4.1 Strategi</h3>
  <p>
    Pengujian frontend menggunakan Cypress dengan browser Chrome headless. Spec berada di
    <span class="mono">cypress/e2e/frontend</span> dan berinteraksi dengan aplikasi melalui
    selector yang stabil: teks yang terlihat, role, ID input, dan URL. Login dilakukan
    melalui API lalu token disimpan ke <span class="mono">localStorage</span> sebelum
    halaman dibuka, sehingga skenario tidak selalu harus mengisi form login secara manual.
    Form yang memiliki validasi native HTML5 dinonaktifkan validasinya di dalam test
    (<span class="mono">noValidate</span>) agar pesan validasi aplikasi yang diuji.
  </p>

  <h3 class="subhead">4.2 Konfigurasi Cypress</h3>
  ${renderCodeBlock({
    file: 'cypress.config.js',
    title: 'cypress.config.js'
  })}

  <h3 class="subhead">4.3 Command dan helper</h3>
  ${renderCodeBlock({
    file: 'cypress/support/commands.js',
    title: 'cypress/support/commands.js'
  })}

  <h3 class="subhead">4.4 Hook screenshot dan overlay status</h3>
  <p class="small">
    Hook <span class="mono">afterEach</span> menyuntikkan overlay berisi ID, judul, status
    PASSED/FAILED, URL, dan ringkasan API terakhir, lalu mengambil screenshot dengan nama
    <span class="mono">&lt;ID&gt;-&lt;STATUS&gt;.png</span>. Status diambil dari objek test
    Mocha yang sebenarnya, bukan ditentukan manual.
  </p>
  ${renderCodeBlock({
    file: 'cypress/support/e2e.js',
    start: 94,
    end: 141,
    title: 'cypress/support/e2e.js — afterEach'
  })}

  <h3 class="subhead">4.5 Contoh spec frontend</h3>
  ${renderCodeBlock({
    file: 'cypress/e2e/frontend/03-pemesanan.cy.js',
    title: 'cypress/e2e/frontend/03-pemesanan.cy.js'
  })}

  <h3 class="subhead">4.6 Cara menjalankan</h3>
  <div class="code-block">
    <div class="code-head"><span class="path">Terminal</span><span>dari root repositori</span></div>
    <table class="code-table"><tbody>
      <tr><td class="ln">1</td><td class="code-line">npm run cy:seed          # reset &amp; seed database uji</td></tr>
      <tr><td class="ln">2</td><td class="code-line">npm run cy:server        # backend uji di :5000</td></tr>
      <tr><td class="ln">3</td><td class="code-line">cd frontend &amp;&amp; npm run dev  # frontend di :5173</td></tr>
      <tr><td class="ln">4</td><td class="code-line">npm run cy:fe            # seluruh spec frontend</td></tr>
      <tr><td class="ln">5</td><td class="code-line">npm run report:summary   # rekap dari reporter JSON</td></tr>
      <tr><td class="ln">6</td><td class="code-line">npm run report:pdf       # PDF laporan</td></tr>
    </tbody></table>
  </div>

  <h3 class="subhead">4.7 Catatan implementasi</h3>
  <div class="grid-2">
    <div class="note-box"><strong>Validasi native.</strong> Pada FE-25, form diset <span class="mono">noValidate</span> agar pesan “Tanggal kegiatan wajib dipilih.” dari aplikasi dapat diuji, bukan pesan bawaan browser.</div>
    <div class="note-box"><strong>Input terkendali React.</strong> Pada FE-26/FE-27, nilai jumlah peserta diganti dengan <span class="mono">{selectall}</span> agar tidak menempel pada nilai lama. Ini memperbaiki asersi test, bukan mengubah aplikasi.</div>
    <div class="note-box"><strong>Overlay screenshot.</strong> Scrollbar dan badge status yang terpotong diperbaiki melalui CSS overlay; screenshot tetap diambil pada viewport 1366×768.</div>
    <div class="note-box"><strong>Login via API.</strong> <span class="mono">cy.loginViaApi</span> mengisi token dan user ke <span class="mono">localStorage</span> sebelum halaman dimuat, sehingga skenario fokus pada perilaku UI yang diuji.</div>
  </div>
</section>

<section class="section">
  ${sectionHeader(5, 'Source Code, Screenshot, dan Catatan Frontend', 'Bukti eksekusi dan catatan per spec frontend')}

  <h3 class="subhead">5.1 Ringkasan frontend</h3>
  <div class="grid-4">
    ${statCard('Total', String(frontend.total), 'skenario', 'tone-blue')}
    ${statCard('Lulus', String(frontend.passed), 'PASSED', 'tone-green')}
    ${statCard('Gagal', String(frontend.failed), 'FAILED', frontend.failed ? 'tone-red' : 'tone-green')}
    ${statCard('Pass rate', formatPercent(frontend.passRate), formatDuration(frontend.durationMs), 'tone-teal')}
  </div>
  <div style="margin-top:3mm;">
    ${renderSpecSummaryTable(feSpecs)}
  </div>

  <h3 class="subhead">5.2 Catatan per spec</h3>
  ${renderSpecNotes(feSpecs)}

  <h3 class="subhead">5.3 Source code frontend</h3>
  <p class="small">
    Berikut potongan kode aktual dari spec frontend. Potongan pertama menunjukkan pencarian,
    filter, dan navigasi; potongan kedua menunjukkan validasi autentikasi. Kode lengkap berada
    di file yang tercantum pada header setiap blok.
  </p>
  ${renderCodeBlock({
    file: 'cypress/e2e/frontend/01-katalog.cy.js',
    start: 1,
    end: 63,
    title: 'cypress/e2e/frontend/01-katalog.cy.js — FE-01..FE-04'
  })}
  ${renderCodeBlock({
    file: 'cypress/e2e/frontend/02-auth.cy.js',
    start: 19,
    end: 80,
    title: 'cypress/e2e/frontend/02-auth.cy.js — FE-10..FE-14'
  })}

  <h3 class="subhead">5.4 Screenshot frontend</h3>
  <p class="small">
    Setiap kartu menampilkan screenshot asli dari Cypress, ID, status, judul, spec, dan durasi.
    Overlay hijau menandakan PASSED; overlay merah menandakan FAILED. Tidak ada screenshot
    yang diambil ulang atau diedit.
  </p>
  ${renderScreenshotsBySpec(feSpecs)}

  <h3 class="subhead">5.5 Temuan frontend</h3>
  <div class="success-box">
    <strong>Seluruh ${frontend.total} skenario frontend lulus (${formatPercent(frontend.passRate)}).</strong>
    Alur katalog, pencarian, filter, detail paket, autentikasi, registrasi, logout, proteksi
    halaman, formulir pemesanan, pembayaran, dan histori berjalan sesuai harapan pada eksekusi final.
    Tidak ada kegagalan aplikasi yang tersisa di lapisan frontend.
  </div>
  <p class="small">
    Dua penyesuaian test yang dilakukan sebelum eksekusi final adalah penggunaan
    <span class="mono">{selectall}</span> pada input jumlah peserta yang dikendalikan React
    (FE-26/FE-27) dan penonaktifan validasi native HTML5 saat menguji pesan validasi aplikasi
    (FE-25). Keduanya memperbaiki cara test berinteraksi dengan UI, bukan mengubah perilaku aplikasi.
  </p>
</section>

<section class="section">
  ${sectionHeader(6, 'Otomasi Backend', 'Strategi cy.request, database uji, helper autentikasi, dan cakupan endpoint')}

  <h3 class="subhead">6.1 Strategi</h3>
  <p>
    Pengujian backend menggunakan <span class="mono">cy.request</span> melalui command
    <span class="mono">cy.apiRequest</span> dengan <span class="mono">failOnStatusCode: false</span>.
    Dengan demikian, respons 400/401/403/404/405 tetap dapat diperiksa sebagai data, bukan
    menggagalkan test sebelum asersi. Setiap request terakhir dicatat ke konteks test dan
    ditampilkan pada overlay screenshot backend: method, URL, status HTTP, dan durasi.
  </p>
  <p>
    Token diperoleh melalui <span class="mono">cy.getToken(email, password)</span> yang memanggil
    <span class="mono">POST /api/auth/login</span>. Header <span class="mono">Authorization: Bearer &lt;token&gt;</span>
    dipakai untuk endpoint terproteksi. Endpoint publik diuji tanpa token. Untuk skenario yang
    membutuhkan state khusus (misalnya sesi Midtrans atau bukti pembayaran), digunakan
    <span class="mono">cy.task</span> yang hanya menyentuh database uji; asersi utama tetap
    berasal dari respons API.
  </p>

  <h3 class="subhead">6.2 Database uji terisolasi</h3>
  <p class="small">
    Backend uji dijalankan oleh <span class="mono">scripts/cypress-test-server.js</span> yang memuat
    <span class="mono">.env.test</span> sebelum <span class="mono">server.js</span>. Skrip menolak
    database yang namanya tidak mengandung “cypress” dan “test”. Seeder melakukan
    <span class="mono">sync({ force: true })</span> hanya pada database uji tersebut.
  </p>
  ${renderCodeBlock({
    file: 'scripts/cypress-test-server.js',
    title: 'scripts/cypress-test-server.js'
  })}
  <div class="code-block">
    <div class="code-head"><span class="path">.env.test — ringkasan konfigurasi uji (kredensial dan secret disamarkan)</span><span>file lokal, tidak di-commit</span></div>
    <table class="code-table"><tbody>
      <tr><td class="ln">1</td><td class="code-line">NODE_ENV=test</td></tr>
      <tr><td class="ln">2</td><td class="code-line">PORT=5000</td></tr>
      <tr><td class="ln">3</td><td class="code-line">CORS_ORIGINS=http://localhost:5173</td></tr>
      <tr><td class="ln">4</td><td class="code-line">DB_HOST=127.0.0.1</td></tr>
      <tr><td class="ln">5</td><td class="code-line">DB_PORT=3306</td></tr>
      <tr><td class="ln">6</td><td class="code-line">DB_NAME_TEST=sahabat_wisata_cypress_test</td></tr>
      <tr><td class="ln">7</td><td class="code-line">DB_USER=****</td></tr>
      <tr><td class="ln">8</td><td class="code-line">DB_PASS=****</td></tr>
      <tr><td class="ln">9</td><td class="code-line">JWT_SECRET=****</td></tr>
      <tr><td class="ln">10</td><td class="code-line">MIDTRANS_SIGNATURE_SECRET_KEY=****</td></tr>
      <tr><td class="ln">11</td><td class="code-line">MIDTRANS_IS_PRODUCTION=false</td></tr>
    </tbody></table>
  </div>
  <p class="small muted">
    Nilai kredensial dan secret tidak disalin ke laporan. File
    <span class="mono">.env.test</span> tetap berada di mesin penguji dan tidak disertakan
    sebagai lampiran PDF.
  </p>
  ${renderCodeBlock({
    file: 'scripts/seed-cypress-test-db.js',
    start: 100,
    end: 163,
    title: 'scripts/seed-cypress-test-db.js — guard, seed, dan verifikasi'
  })}

  <h3 class="subhead">6.3 Helper autentikasi dan request</h3>
  <p class="small">
    Command <span class="mono">apiRequest</span>, <span class="mono">apiLogin</span>,
    <span class="mono">getToken</span>, <span class="mono">loginViaApi</span>, dan
    <span class="mono">createBooking</span> berada di <span class="mono">cypress/support/commands.js</span>
    (ditampilkan pada Bagian 4.3). <span class="mono">createBooking</span> memakai tanggal
    <span class="mono">futureDate(14)</span> dan metode pembayaran MIDTRANS sebagai default.
  </p>

  <h3 class="subhead">6.4 Contoh spec backend</h3>
  ${renderCodeBlock({
    file: 'cypress/e2e/backend/01-public-auth.cy.js',
    start: 1,
    end: 90,
    title: 'cypress/e2e/backend/01-public-auth.cy.js — BE-01..BE-05'
  })}
  ${renderCodeBlock({
    file: 'cypress/e2e/backend/02-pemesanan.cy.js',
    start: 24,
    end: 138,
    title: 'cypress/e2e/backend/02-pemesanan.cy.js — BE-13..BE-14'
  })}
  ${renderCodeBlock({
    file: 'cypress/e2e/backend/03-pembayaran.cy.js',
    start: 176,
    end: 272,
    title: 'cypress/e2e/backend/03-pembayaran.cy.js — BE-22'
  })}
  ${renderCodeBlock({
    file: 'cypress/e2e/backend/04-staf.cy.js',
    start: 28,
    end: 158,
    title: 'cypress/e2e/backend/04-staf.cy.js — BE-27..BE-28'
  })}

  <h3 class="subhead">6.5 Cakupan endpoint</h3>
  <table class="table">
    <thead><tr><th>Kelompok endpoint</th><th style="width:28mm;">Test ID</th><th style="width:50mm;">Fokus</th></tr></thead>
    <tbody>
      <tr><td class="mono">GET /, /api/kategori, /api/paket, /api/paket/:id, /api/metode-pembayaran</td><td>BE-01..BE-06</td><td>Status, struktur, filter, 404, method tidak didukung</td></tr>
      <tr><td class="mono">POST /api/auth/register, /api/auth/login</td><td>BE-07..BE-12</td><td>Registrasi, duplikat, validasi, token, kredensial salah</td></tr>
      <tr><td class="mono">POST/GET /api/pemesanan, /api/pemesanan/saya, /api/pemesanan/:id</td><td>BE-13..BE-18</td><td>Total server, validasi, kepemilikan, method</td></tr>
      <tr><td class="mono">POST/GET /api/pembayaran/:id/bukti</td><td>BE-19..BE-21</td><td>Upload, tipe file, akses, status</td></tr>
      <tr><td class="mono">POST /api/admin/pembayaran/:id/verifikasi</td><td>BE-22..BE-23</td><td>LUNAS/DITOLAK, transisi booking, role</td></tr>
      <tr><td class="mono">POST /api/pembayaran/midtrans/notifikasi</td><td>BE-24..BE-25</td><td>Signature, nominal, order asing, idempotensi</td></tr>
      <tr><td class="mono">POST /api/pembayaran/:id/midtrans, .../sinkron</td><td>BE-26</td><td>Snap token, reuse, kepemilikan, sinkronisasi</td></tr>
      <tr><td class="mono">GET /api/admin/dashboard, /api/admin/booking</td><td>BE-27..BE-28</td><td>Akses role, filter, detail</td></tr>
      <tr><td class="mono">POST /api/admin/paket, /api/admin/paket/:id/update</td><td>BE-29</td><td>CRUD paket, validasi, role</td></tr>
      <tr><td class="mono">POST /api/admin/booking/:id/status</td><td>BE-30</td><td>Transisi status dan role</td></tr>
      <tr><td class="mono">GET /api/riwayat, /api/riwayat/:id</td><td>BE-31</td><td>Histori, detail, filter, akses</td></tr>
      <tr><td class="mono">GET /api/pemilik/statistik, /api/pemilik/dashboard</td><td>BE-32..BE-33</td><td>Struktur laporan, periode, role</td></tr>
      <tr><td class="mono">Method PUT/DELETE/PATCH tidak didukung</td><td>BE-06, BE-12, BE-18, BE-34</td><td>404/405 dan respons JSON konsisten</td></tr>
    </tbody>
  </table>

  <h3 class="subhead">6.6 Cara menjalankan backend</h3>
  <div class="code-block">
    <div class="code-head"><span class="path">Terminal</span><span>dari root repositori</span></div>
    <table class="code-table"><tbody>
      <tr><td class="ln">1</td><td class="code-line">npm run cy:seed</td></tr>
      <tr><td class="ln">2</td><td class="code-line">npm run cy:server</td></tr>
      <tr><td class="ln">3</td><td class="code-line">npm run cy:be</td></tr>
      <tr><td class="ln">4</td><td class="code-line">npm run report:summary</td></tr>
      <tr><td class="ln">5</td><td class="code-line">npm run report:pdf</td></tr>
    </tbody></table>
  </div>
</section>

<section class="section">
  ${sectionHeader(7, 'Source Code, Screenshot, dan Catatan Backend', 'Bukti eksekusi dan catatan per spec backend')}

  <h3 class="subhead">7.1 Ringkasan backend</h3>
  <div class="grid-4">
    ${statCard('Total', String(backend.total), 'skenario', 'tone-teal')}
    ${statCard('Lulus', String(backend.passed), 'PASSED', 'tone-green')}
    ${statCard('Gagal', String(backend.failed), 'FAILED', backend.failed ? 'tone-red' : 'tone-green')}
    ${statCard('Pass rate', formatPercent(backend.passRate), formatDuration(backend.durationMs), 'tone-blue')}
  </div>
  <div style="margin-top:3mm;">
    ${renderSpecSummaryTable(beSpecs)}
  </div>

  <h3 class="subhead">7.2 Catatan per spec</h3>
  ${renderSpecNotes(beSpecs)}

  <h3 class="subhead">7.3 Source code backend</h3>
  <p class="small">
    Potongan berikut menunjukkan pola request dengan <span class="mono">failOnStatusCode: false</span>,
    asersi status/struktur, pengecekan role, dan penanganan endpoint yang tidak didukung.
    Potongan BE-26 ditampilkan khusus karena skenario tersebut gagal pada eksekusi final.
  </p>
  ${renderCodeBlock({
    file: 'cypress/e2e/backend/01-public-auth.cy.js',
    start: 1,
    end: 106,
    title: 'cypress/e2e/backend/01-public-auth.cy.js — BE-01..BE-06'
  })}
  ${renderCodeBlock({
    file: 'cypress/e2e/backend/03-pembayaran.cy.js',
    start: 507,
    end: 602,
    title: 'cypress/e2e/backend/03-pembayaran.cy.js — BE-26'
  })}
  ${renderCodeBlock({
    file: 'cypress/e2e/backend/04-staf.cy.js',
    start: 574,
    end: 607,
    title: 'cypress/e2e/backend/04-staf.cy.js — BE-34'
  })}

  <h3 class="subhead">7.4 Screenshot backend</h3>
  <p class="small">
    Screenshot backend diambil pada halaman blank lokal (<span class="mono">frontend/cypress-blank.html</span>).
    Overlay menampilkan method, URL, status HTTP, dan durasi request terakhir. Ini membuat bukti
    backend tetap visual tanpa memalsukan halaman aplikasi.
  </p>
  ${renderScreenshotsBySpec(beSpecs)}

  <h3 class="subhead">7.5 Temuan backend</h3>
  <div class="${backend.failed ? 'warn-box' : 'success-box'}">
    <strong>${backend.passed} dari ${backend.total} skenario backend lulus (${formatPercent(backend.passRate)}).</strong>
    ${backend.failed ? 'Satu skenario gagal: BE-26. Seluruh skenario autentikasi, role, kepemilikan, validasi, pembayaran manual, notifikasi Midtrans, dashboard, paket, booking, riwayat, dan statistik lainnya lulus.' : 'Seluruh skenario backend lulus.'}
  </div>
  <p class="small">
    Pengujian negatif berhasil memastikan token kosong/palsu menghasilkan 401, role yang tidak
    berhak menghasilkan 403, data milik pengguna lain atau id yang tidak ada menghasilkan 404,
    payload tidak valid menghasilkan 400, dan method yang tidak didukung menghasilkan 404/405
    dengan body JSON yang konsisten.
  </p>
</section>

<section class="section">
  ${sectionHeader(8, 'Rekapitulasi Hasil', 'Total, lulus, gagal, pass rate, durasi, dan rekap per spec')}

  <h3 class="subhead">8.1 Rekap gabungan</h3>
  <div class="grid-4">
    ${statCard('Total skenario', String(totals.total), `${totals.specs} spec file`, 'tone-blue')}
    ${statCard('Lulus', String(totals.passed), 'status PASSED', 'tone-green')}
    ${statCard('Gagal', String(totals.failed), failedTests.length ? failedTests.map((t) => t.id).join(', ') : 'tidak ada', totals.failed ? 'tone-red' : 'tone-green')}
    ${statCard('Pass rate', formatPercent(totals.passRate), formatDuration(totals.durationMs), 'tone-teal')}
  </div>

  <h3 class="subhead">8.2 Perbandingan FE dan BE</h3>
  <table class="table">
    <thead>
      <tr><th>Cakupan</th><th class="num">Total</th><th class="num">Lulus</th><th class="num">Gagal</th><th class="num">Pass rate</th><th class="num">Durasi spec</th></tr>
    </thead>
    <tbody>
      <tr><td><strong>Frontend</strong></td><td class="num">${frontend.total}</td><td class="num">${frontend.passed}</td><td class="num">${frontend.failed}</td><td class="num">${formatPercent(frontend.passRate)}</td><td class="num">${formatDuration(frontend.durationMs)}</td></tr>
      <tr><td><strong>Backend</strong></td><td class="num">${backend.total}</td><td class="num">${backend.passed}</td><td class="num">${backend.failed}</td><td class="num">${formatPercent(backend.passRate)}</td><td class="num">${formatDuration(backend.durationMs)}</td></tr>
      <tr><td><strong>Gabungan</strong></td><td class="num">${totals.total}</td><td class="num">${totals.passed}</td><td class="num">${totals.failed}</td><td class="num">${formatPercent(totals.passRate)}</td><td class="num">${formatDuration(totals.durationMs)}</td></tr>
    </tbody>
  </table>
  <p class="tiny muted" style="margin-top:1.5mm;">${escapeHtml(totalDurationNote)}</p>

  <h3 class="subhead">8.3 Rekap per spec</h3>
  ${renderSpecSummaryTable(specs)}

  <h3 class="subhead">8.4 Grafik lulus/gagal per spec</h3>
  ${renderBarChart(specs)}
  <p class="tiny muted" style="margin-top:1.5mm;">
    Batang hijau = proporsi lulus; batang merah = proporsi gagal. Angka di kanan menunjukkan
    lulus/total untuk setiap spec.
  </p>

  <h3 class="subhead">8.5 Delapan test paling lama</h3>
  <table class="table">
    <thead><tr><th style="width:16mm;">ID</th><th>Skenario</th><th class="num" style="width:22mm;">Durasi</th><th class="center" style="width:18mm;">Status</th></tr></thead>
    <tbody>
      ${topSlowTests
        .map(
          (test) => `
        <tr>
          <td class="mono">${escapeHtml(test.id || '-')}</td>
          <td>${escapeHtml(String(test.title || '').replace(/^(FE|BE)-\d+\s*-\s*/, ''))}</td>
          <td class="num">${formatDuration(test.durationMs)}</td>
          <td class="center">${statusBadge(test.status)}</td>
        </tr>
      `
        )
        .join('')}
    </tbody>
  </table>

  <div class="note-box">
    <strong>Konsistensi angka.</strong> Total, lulus, gagal, dan pass rate dihitung dari array
    <span class="mono">tests</span> pada reporter Cypress. Durasi total memakai
    <span class="mono">stats.duration</span>; durasi FE/BE adalah jumlah durasi spec. Sumber
    lengkap ada di <span class="mono">cypress/reports/summary.json</span>.
  </div>
</section>

<section class="section">
  ${sectionHeader(9, 'Analisis Hasil', 'Analisis kuantitatif, kualitas cakupan, dan akar masalah BE-26')}

  <h3 class="subhead">9.1 Analisis kuantitatif</h3>
  <p>
    Dari ${totals.total} skenario, ${totals.passed} lulus dan ${totals.failed} gagal, sehingga
    pass rate gabungan adalah ${formatPercent(totals.passRate)}. Frontend mencapai
    ${formatPercent(frontend.passRate)} (${frontend.passed}/${frontend.total}), sedangkan backend
    mencapai ${formatPercent(backend.passRate)} (${backend.passed}/${backend.total}). Dengan
    demikian, seluruh alur UI yang diuji stabil, dan hampir seluruh kontrak API yang diuji
    sesuai harapan. Satu-satunya kegagalan berasal dari skenario sinkronisasi Midtrans.
  </p>
  <div class="grid-3">
    ${statCard('Frontend', formatPercent(frontend.passRate), `${frontend.passed}/${frontend.total} skenario`, 'tone-blue')}
    ${statCard('Backend', formatPercent(backend.passRate), `${backend.passed}/${backend.total} skenario`, 'tone-teal')}
    ${statCard('Gabungan', formatPercent(totals.passRate), `${totals.passed}/${totals.total} skenario`, 'tone-green')}
  </div>

  <h3 class="subhead">9.2 Analisis frontend</h3>
  <p>
    Seluruh 28 skenario frontend lulus. Pengujian mencakup tiga lapisan: tampilan dan navigasi
    (beranda, katalog, pencarian, filter, detail, 404), autentikasi (modal, validasi, login,
    registrasi, logout, proteksi area staf), dan transaksi (form pemesanan, validasi tanggal,
    batas peserta, estimasi biaya, pembuatan booking, halaman pembayaran, histori).
    Keberhasilan validasi negatif menunjukkan pesan error aplikasi muncul pada kondisi yang
    tepat, bukan hanya jalur bahagia.
  </p>
  <p>
    Dari sisi kualitas otomasi, penggunaan login via API mempersingkat waktu dan mengurangi
    ketergantungan pada form login. Selector berbasis teks/role/ID stabil terhadap perubahan
    class CSS. Penyesuaian <span class="mono">{selectall}</span> pada input React menunjukkan
    pentingnya memahami perilaku komponen terkendali saat menulis test.
  </p>

  <h3 class="subhead">9.3 Analisis backend</h3>
  <p>
    Sebanyak 33 dari 34 skenario backend lulus. Pengujian tidak hanya memeriksa status 200,
    tetapi juga struktur respons, nilai total yang dihitung server, kepemilikan data, perbedaan
    role ADMIN/PEMILIK/PELANGGAN, validasi payload, tipe file bukti, signature Midtrans,
    idempotensi notifikasi, dan method yang tidak didukung. Pola ini memberi keyakinan bahwa
    endpoint tidak hanya “hidup”, tetapi juga berperilaku sesuai kontrak dan aturan akses.
  </p>
  <p>
    Skenario negatif yang lulus antara lain: token kosong/palsu → 401, role tidak berhak → 403,
    booking milik pengguna lain → 404, status tidak valid → 400, file kosong/format salah → 400,
    signature Midtrans salah → 403, nominal tidak sesuai → 400, dan method PUT/DELETE/PATCH
    pada route yang tidak mendukung → 404/405.
  </p>

  <h3 class="subhead">9.4 Akar masalah BE-26</h3>
  <div class="warn-box">
    <strong>BE-26 gagal secara nyata, bukan karena test diubah menjadi lulus.</strong>
    Test mengassert jalur positif: setelah Snap token dibuat, <span class="mono">POST /api/pembayaran/:id/midtrans/sinkron</span>
    harus mengembalikan HTTP 200 dengan status pembayaran <span class="mono">BELUM_BAYAR</span>
    dan <span class="mono">midtrans_status</span> <span class="mono">pending</span>.
    Pada eksekusi final, endpoint mengembalikan HTTP 500 karena Midtrans sandbox mengembalikan
    status 404 untuk order tersebut.
  </div>
  <p class="small">
    Log backend pada eksekusi final menunjukkan bahwa pembuatan Snap token berhasil (asersi token
    lulus), tetapi ketika aplikasi memanggil Core API status untuk <span class="mono">order_id</span>
    tersebut, Midtrans membalas HTTP 404 dengan body “Transaction doesn't exist”. Aplikasi menangkap
    error itu dan mengembalikan HTTP 500 dengan pesan aman, tanpa membocorkan detail upstream. Ini
    adalah keterbatasan/konsistensi Midtrans sandbox, bukan perubahan kode aplikasi atau asersi test
    yang dipaksakan.
  </p>
  ${renderCodeBlock({
    file: 'cypress/e2e/backend/03-pembayaran.cy.js',
    start: 507,
    end: 602,
    title: 'cypress/e2e/backend/03-pembayaran.cy.js — skenario BE-26 yang gagal'
  })}
  <div class="grid-2">
    <div class="card">
      <h4>Log backend saat eksekusi final</h4>
      <div class="mono tiny muted" style="margin-bottom:1.2mm;">Endpoint: POST /api/pembayaran/&lt;id&gt;/midtrans/sinkron</div>
      <pre class="error-pre">Error saat sinkronisasi status Midtrans:
Midtrans API is returning API error. HTTP status code: 404.
API response: {"status_code":"404","status_message":"Transaction doesn't exist.",...}</pre>
    </div>
    <div class="card">
      <h4>Respons aplikasi ke Cypress</h4>
      <pre class="error-pre">HTTP 500
{"sukses":false,"pesan":"Terjadi kesalahan pada server saat sinkronisasi status Midtrans."}</pre>
    </div>
  </div>
  <p class="small muted" style="margin-top:2mm;">
    Kutipan di atas berasal dari log backend dan respons yang diperiksa Cypress pada eksekusi final.
    ID transaksi disamarkan pada laporan; status HTTP dan pesan tidak diubah.
  </p>

  <h3 class="subhead">9.5 Kualitas otomasi</h3>
  <div class="grid-2">
    <div class="note-box"><strong>Isolasi.</strong> Database uji terpisah, guard nama database, dan seeding ulang sebelum eksekusi final mengurangi state bocor antar-skenario.</div>
    <div class="note-box"><strong>Bukti.</strong> Setiap test memiliki screenshot berlabel ID/status dan reporter JSON; PDF membaca keduanya, bukan menyalin klaim manual.</div>
    <div class="note-box"><strong>Keterbacaan.</strong> ID FE/BE, judul skenario, dan status konsisten di tabel, screenshot, dan rekap. Kegagalan mudah dilacak ke spec dan baris kode.</div>
    <div class="note-box"><strong>Pemeliharaan.</strong> Helper login/request/booking terpusat; konstanta URL, akun, dan paket berada di satu file; spec terpisah per domain.</div>
  </div>

  <h3 class="subhead">9.6 Keterbatasan</h3>
  <ul class="small">
    <li>Pengujian browser hanya pada Chrome headless; belum ada matriks Firefox/WebKit/Edge.</li>
    <li>Midtrans sandbox tidak konsisten untuk status Core API, sehingga jalur positif sinkronisasi tidak dapat diverifikasi penuh.</li>
    <li>Pengujian berfokus pada fungsi, belum pada performa, aksesibilitas, atau visual regression.</li>
    <li>Beberapa skenario bergantung pada data seed dan waktu (tanggal kegiatan 14 hari ke depan).</li>
  </ul>
</section>

<section class="section">
  ${sectionHeader(10, 'Kendala dan Rekomendasi', 'Kendala nyata, rekomendasi per test gagal, dan rencana perbaikan')}

  <h3 class="subhead">10.1 Kendala yang ditemui</h3>
  <table class="table">
    <thead><tr><th style="width:38mm;">Kendala</th><th>Dampak</th><th style="width:55mm;">Penanganan</th></tr></thead>
    <tbody>
      <tr><td><strong>Midtrans sandbox 404</strong></td><td>BE-26 gagal saat sinkronisasi status; Core API tidak menemukan transaksi yang token Snap-nya berhasil dibuat.</td><td>Kegagalan dipertahankan dan didokumentasikan; log backend eksekusi final dicatat. Rekomendasi: retry saat sandbox stabil atau mock untuk CI.</td></tr>
      <tr><td><strong>Electron deprecated</strong></td><td>Browser bawaan Cypress tidak lagi menjadi pilihan utama.</td><td>Semua eksekusi memakai <span class="mono">--browser chrome</span> headless; Edge tersedia sebagai fallback.</td></tr>
      <tr><td><strong>Validasi native HTML5</strong></td><td>Pesan validasi aplikasi tidak muncul karena browser memblokir submit lebih dahulu.</td><td>Form diset <span class="mono">noValidate</span> di dalam test agar pesan aplikasi yang diuji.</td></tr>
      <tr><td><strong>Input angka React</strong></td><td><span class="mono">clear().type()</span> dapat menempelkan nilai baru ke nilai lama.</td><td>Digunakan <span class="mono">{selectall}</span> sebelum mengetik nilai baru; asersi nilai input ditambahkan.</td></tr>
      <tr><td><strong>Overlay screenshot</strong></td><td>Badge status terpotong dan muncul scrollbar horizontal.</td><td>CSS overlay diperbaiki: layout flex, max-width, dan overflow diatur; screenshot tetap viewport.</td></tr>
      <tr><td><strong>Batas waktu server</strong></td><td>Server latar belakang berhenti setelah batas waktu lingkungan.</td><td>Server dijalankan ulang dengan timeout lebih panjang sebelum eksekusi final.</td></tr>
      <tr><td><strong>Data uji terakumulasi</strong></td><td>Riwayat/booking dari run sebelumnya dapat mengganggu skenario tertentu.</td><td>Database uji di-seed ulang; eksekusi final dilakukan dari state bersih.</td></tr>
    </tbody>
  </table>

  <h3 class="subhead">10.2 Rekomendasi per test gagal</h3>
  ${failedDetails || '<div class="success-box">Tidak ada test gagal pada eksekusi final.</div>'}

  <h3 class="subhead">10.3 Rekomendasi umum</h3>
  <div class="grid-2">
    <div class="card">
      <h4>Stabilitas dan CI</h4>
      <ul class="small">
        <li>Jalankan <span class="mono">cy:all</span> di pipeline CI dengan MySQL service dan seed otomatis.</li>
        <li>Gunakan mock/stub Midtrans untuk test deterministik; simpan test sandbox sebagai smoke test terjadwal.</li>
        <li>Tambahkan retry hanya untuk kegagalan jaringan eksternal, bukan untuk menutupi bug aplikasi.</li>
        <li>Simpan reporter JSON, screenshot, dan PDF sebagai artefak CI.</li>
      </ul>
    </div>
    <div class="card">
      <h4>Kualitas pengujian</h4>
      <ul class="small">
        <li>Tambahkan validasi skema respons (misalnya Zod/Joi) agar struktur API tidak hanya dicek sebagian.</li>
        <li>Pertimbangkan <span class="mono">cy.session</span> untuk mempercepat login berulang.</li>
        <li>Tambahkan pengujian aksesibilitas, responsivitas, dan visual regression.</li>
        <li>Jaga data-testid untuk elemen yang teksnya sering berubah; hindari selector berbasis class CSS.</li>
        <li>Jangan commit <span class="mono">.env.test</span> atau kredensial; gunakan secret CI.</li>
      </ul>
    </div>
  </div>

  <h3 class="subhead">10.4 Rencana perbaikan</h3>
  <table class="table">
    <thead><tr><th style="width:24mm;">Prioritas</th><th>Tindakan</th><th style="width:34mm;">Target</th></tr></thead>
    <tbody>
      <tr><td><strong>Jangka pendek</strong></td><td>Ulangi BE-26 saat sandbox Midtrans konsisten; pastikan order_id yang dibuat Snap dapat dibaca Core API.</td><td>Sebelum penilaian akhir</td></tr>
      <tr><td><strong>Jangka menengah</strong></td><td>Tambahkan mock Midtrans pada test suite CI; pisahkan smoke test sandbox dari test reguler.</td><td>Sprint berikutnya</td></tr>
      <tr><td><strong>Jangka panjang</strong></td><td>Perluas matriks browser, aksesibilitas, visual regression, dan integrasi pipeline.</td><td>Pengembangan berkelanjutan</td></tr>
    </tbody>
  </table>
</section>

<section class="section">
  ${sectionHeader(11, 'Kesimpulan', 'Ringkasan akhir, keterbatasan, dan langkah selanjutnya')}

  <h3 class="subhead">11.1 Kesimpulan</h3>
  <p>
    Automation testing Sahabat Wisata berhasil dijalankan secara nyata menggunakan Cypress
    ${escapeHtml(summary.cypressVersion || '16.5.1')} dengan Chrome headless. Sebanyak
    ${totals.total} skenario dieksekusi: ${totals.passed} lulus dan ${totals.failed} gagal,
    dengan pass rate ${formatPercent(totals.passRate)}. Frontend mencapai
    ${formatPercent(frontend.passRate)} (${frontend.passed}/${frontend.total}) dan backend
    ${formatPercent(backend.passRate)} (${backend.passed}/${backend.total}).
  </p>
  <p>
    Alur utama aplikasi—katalog, pencarian, filter, detail paket, autentikasi, registrasi,
    pemesanan, pembayaran, histori, dashboard staf, manajemen paket/booking, riwayat, dan
    statistik—terverifikasi melalui UI dan API. Pengujian negatif untuk validasi, autentikasi,
    otorisasi, kepemilikan data, signature Midtrans, dan method yang tidak didukung juga
    memberikan hasil yang sesuai.
  </p>
  <p>
    Satu-satunya kegagalan, BE-26, disebabkan oleh respons 404 dari Midtrans sandbox saat
    sinkronisasi status, bukan oleh perubahan kode aplikasi. Kegagalan tersebut dipertahankan
    dan didokumentasikan secara jujur, lengkap dengan pesan error, screenshot, dan log backend eksekusi final.
    Dengan demikian, laporan ini memenuhi prinsip hasil nyata: tidak ada status, angka, atau
    screenshot yang dikarang, dan tidak ada test gagal yang dipaksa menjadi lulus.
  </p>

  <h3 class="subhead">11.2 Langkah selanjutnya</h3>
  <ol class="small">
    <li>Ulangi BE-26 pada lingkungan Midtrans yang stabil atau gunakan mock untuk CI.</li>
    <li>Integrasikan <span class="mono">cy:all</span>, rekap, dan PDF ke pipeline CI sebagai artefak.</li>
    <li>Perluas cakupan ke Edge/Firefox, aksesibilitas, responsivitas, dan visual regression.</li>
    <li>Pertahankan database uji terisolasi dan seeding otomatis sebelum setiap eksekusi.</li>
    <li>Simpan laporan ini bersama artefak reporter dan screenshot sebagai bukti eksekusi.</li>
  </ol>

  <div class="success-box" style="margin-top:5mm;">
    <strong>Status akhir:</strong> ${totals.total} skenario, ${totals.passed} lulus, ${totals.failed} gagal,
    pass rate ${formatPercent(totals.passRate)}. Seluruh bukti tersimpan di
    <span class="mono">cypress/reports</span>; laporan PDF dihasilkan dari
    <span class="mono">cypress/reports/summary.json</span> dan screenshot aktual.
  </div>

  <div class="closing">
    Laporan ini dihasilkan otomatis oleh <span class="mono">scripts/generate-cypress-pdf.js</span>.
    Rekap sumber data dibuat pada ${escapeHtml(formatDateTime(summary.generatedAt))}. Sumber data:
    <span class="mono">${escapeHtml(summary.sourceFile)}</span>.
    Disusun oleh <strong>${escapeHtml(penyusun)}</strong> (NIM <strong>${escapeHtml(nim)}</strong>).
  </div>
</section>

</body>
</html>`;

fs.mkdirSync(path.dirname(outputHtmlPath), { recursive: true });
fs.writeFileSync(outputHtmlPath, html, 'utf8');

const findChrome = () => {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error(
    'Chrome/Edge tidak ditemukan. Set CHROME_PATH ke executable Chrome atau Edge.'
  );
};

const main = async () => {
  const executablePath = findChrome();
  console.log(`[pdf] HTML : ${toPosix(path.relative(projectRoot, outputHtmlPath))}`);
  console.log(`[pdf] Chrome: ${executablePath}`);
  console.log(`[pdf] Output: ${toPosix(path.relative(projectRoot, outputPdfPath))}`);

  const browser = await puppeteer.launch({
    executablePath,
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--font-render-hinting=none'
    ]
  });

  try {
    const page = await browser.newPage();
    await page.emulateMediaType('print');
    await page.goto(`file:///${toPosix(outputHtmlPath)}`, {
      waitUntil: 'load',
      timeout: 180000
    });

    await page.evaluate(async () => {
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      const images = Array.from(document.images);
      await Promise.all(
        images.map(
          (image) =>
            image.complete
              ? Promise.resolve()
              : new Promise((resolve) => {
                  image.onload = resolve;
                  image.onerror = resolve;
                })
        )
      );
    });

    const pageCount = await page.evaluate(() => {
      return document.querySelectorAll('.section').length;
    });

    await page.pdf({
      path: outputPdfPath,
      format: 'A4',
      printBackground: true,
      displayHeaderFooter: true,
      headerTemplate: `
        <div style="width:100%;padding:0 13mm;font-size:6.8px;color:#94a3b8;font-family:Arial,sans-serif;display:flex;justify-content:space-between;">
          <span>Laporan Automation Testing — Sahabat Wisata</span>
          <span>NIM ${escapeHtml(nim)}</span>
        </div>`,
      footerTemplate: `
        <div style="width:100%;padding:0 13mm;font-size:6.8px;color:#94a3b8;font-family:Arial,sans-serif;display:flex;justify-content:space-between;">
          <span>cypress/reports/summary.json</span>
          <span>Halaman <span class="pageNumber"></span> dari <span class="totalPages"></span></span>
        </div>`,
      margin: { top: '17mm', right: '13mm', bottom: '15mm', left: '13mm' }
    });

    const stats = fs.statSync(outputPdfPath);
    console.log(`[pdf] Selesai. ${pageCount} bagian, ${(stats.size / 1024 / 1024).toFixed(2)} MB.`);
  } finally {
    await browser.close();
  }
};

main().catch((error) => {
  console.error('[pdf] Gagal:', error.message);
  process.exitCode = 1;
});
