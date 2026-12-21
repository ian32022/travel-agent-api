/**
 * Membaca hasil Cypress yang benar-benar dijalankan, lalu menulis rekap
 * gabungan FE/BE ke cypress/reports/summary.json dan summary.md.
 *
 * Sumber utama: laporan merge cypress-mochawesome-reporter
 * (cypress/reports/mochawesome/index.json). Jika merge belum lengkap,
 * skrip membaca JSON mentah di cypress/reports/mochawesome/.jsons.
 */
const fs = require('fs');
const path = require('path');

const projectRoot = path.join(__dirname, '..');
const reportsDir = path.join(projectRoot, 'cypress', 'reports');
const e2eDir = path.join(projectRoot, 'cypress', 'e2e');
const mergedReportPath = path.join(reportsDir, 'mochawesome', 'index.json');
const rawJsonDir = path.join(reportsDir, 'mochawesome', '.jsons');
const screenshotsDir = path.join(reportsDir, 'screenshots');
const outputJsonPath = path.join(reportsDir, 'summary.json');
const outputMdPath = path.join(reportsDir, 'summary.md');

const toPosix = (value) => String(value || '').split(path.sep).join('/');

const walkFiles = (dir, extension) => {
  if (!fs.existsSync(dir)) return [];
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const absolute = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walkFiles(absolute, extension));
    else if (entry.name.endsWith(extension)) files.push(absolute);
  }
  return files;
};

const expectedSpecs = walkFiles(path.join(projectRoot, 'cypress', 'e2e'), '.cy.js');

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

// Laporan merge menghapus duration/start/end per spec, tetapi JSON mentah
// reporter menyimpan statistik spec yang sebenarnya. Peta ini dipakai agar
// durasi FE/BE tidak hanya menjumlahkan durasi test.
const loadRawSpecStats = () => {
  const map = new Map();
  if (!fs.existsSync(rawJsonDir)) return map;
  const rawFiles = fs
    .readdirSync(rawJsonDir)
    .filter((file) => file.toLowerCase().endsWith('.json'));

  for (const file of rawFiles) {
    let json;
    try {
      json = readJson(path.join(rawJsonDir, file));
    } catch {
      continue;
    }
    if (!Array.isArray(json.results) || !json.stats) continue;
    for (const result of json.results) {
      const key = toPosix(result.fullFile || result.file || '');
      if (key) map.set(key, json.stats);
    }
  }
  return map;
};

const loadReport = () => {
  if (fs.existsSync(mergedReportPath)) {
    const merged = readJson(mergedReportPath);
    if (Array.isArray(merged.results) && merged.results.length >= expectedSpecs.length) {
      return { data: merged, source: mergedReportPath, merged: true };
    }
  }

  if (!fs.existsSync(rawJsonDir)) {
    throw new Error(
      `Laporan Cypress tidak ditemukan. Jalankan pengujian terlebih dahulu.\n` +
        `Dicari di: ${mergedReportPath} atau ${rawJsonDir}`
    );
  }

  const rawFiles = fs
    .readdirSync(rawJsonDir)
    .filter((file) => file.toLowerCase().endsWith('.json'))
    .map((file) => path.join(rawJsonDir, file));

  const resultsByFile = new Map();
  let stats = null;

  for (const file of rawFiles) {
    const json = readJson(file);
    if (Array.isArray(json.results)) {
      for (const result of json.results) {
        const key = result.fullFile || result.file || result.uuid;
        if (key) resultsByFile.set(key, result);
      }
      if (!stats && json.stats) stats = json.stats;
    } else if (json.fullFile || json.file) {
      const key = json.fullFile || json.file || json.uuid;
      resultsByFile.set(key, json);
    }
  }

  if (resultsByFile.size === 0) {
    throw new Error(`Tidak ada hasil test yang dapat dibaca dari ${rawJsonDir}.`);
  }

  return {
    data: { stats: stats || {}, results: [...resultsByFile.values()] },
    source: rawJsonDir,
    merged: false
  };
};

const normalizeStatus = (test) => {
  const state = String(test.state || '').toLowerCase();
  if (state === 'passed' || test.pass === true) return 'passed';
  if (state === 'failed' || test.fail === true) return 'failed';
  if (state === 'pending' || test.pending === true) return 'pending';
  if (state === 'skipped' || test.skipped === true) return 'skipped';
  return state || 'unknown';
};

const stripAnsi = (value) =>
  String(value || '').replace(
    // eslint-disable-next-line no-control-regex
    /[\u001b\u009b][[()#;?]*(?:[0-9]{1,4}(?:;[0-9]{0,4})*)?[0-9A-ORZcf-nqry=><]/g,
    ''
  );

const getErrorText = (test) => {
  if (!test.err) return '';
  const raw = test.err.message || test.err.stack || '';
  return stripAnsi(raw).trim();
};

const flattenTests = (result) => {
  const output = [];
  const seen = new Set();

  const add = (test, specFile) => {
    const key =
      test.uuid || `${specFile}|${test.title}|${test.duration || 0}|${normalizeStatus(test)}`;
    if (seen.has(key)) return;
    seen.add(key);
    output.push({ test, specFile });
  };

  const walk = (suite) => {
    const specFile = suite.fullFile || result.fullFile || result.file || '';
    for (const test of suite.tests || []) add(test, specFile);
    for (const child of suite.suites || []) walk(child);
  };

  for (const suite of result.suites || []) walk(suite);
  for (const test of result.tests || []) {
    add(test, result.fullFile || result.file || '');
  }

  return output;
};

const formatDuration = (ms) => {
  const value = Number(ms) || 0;
  if (value < 1000) return `${Math.round(value)} ms`;
  if (value < 60000) return `${(value / 1000).toFixed(2).replace('.', ',')} s`;
  const minutes = Math.floor(value / 60000);
  const seconds = Math.round((value % 60000) / 1000);
  return `${minutes} m ${seconds} s`;
};

const round = (value) => Math.round((Number(value) || 0) * 100) / 100;

const main = () => {
  const report = loadReport();
  const mergedStats = report.data.stats || {};
  const results = report.data.results || [];
  const rawSpecStats = loadRawSpecStats();

  const specs = [];
  const tests = [];
  const seenTestIds = new Map();
  const warnings = [];

  for (const result of results) {
    const specFile = result.fullFile || result.file || '';
    const normalizedSpec = toPosix(specFile);
    const type = normalizedSpec.includes('/frontend/')
      ? 'FE'
      : normalizedSpec.includes('/backend/')
        ? 'BE'
        : 'OTHER';

    const specTests = flattenTests(result);
    const specTestDurations = specTests.reduce(
      (sum, item) => sum + (Number(item.test.duration) || 0),
      0
    );
    const rawStats = rawSpecStats.get(normalizedSpec) || null;
    const specWallDuration =
      Number(result.duration) || Number(rawStats?.duration) || specTestDurations;

    const spec = {
      file: normalizedSpec,
      basename: path.basename(specFile),
      type,
      durationMs: specWallDuration,
      durationSumMs: specTestDurations,
      start: result.start || rawStats?.start || null,
      end: result.end || rawStats?.end || null,
      total: specTests.length,
      passed: 0,
      failed: 0,
      pending: 0,
      skipped: 0
    };

    for (const { test, specFile: testSpecFile } of specTests) {
      const fullTitle = test.fullTitle || test.title || '';
      const idMatch = String(fullTitle).match(/\b(?:FE|BE)-\d{2,3}\b/);
      const id = idMatch ? idMatch[0] : null;
      const status = normalizeStatus(test);
      const testSpec = toPosix(testSpecFile || specFile);
      const specBase = path.basename(testSpec);
      // Cypress menyimpan screenshot dengan subfolder relatif terhadap cypress/e2e,
      // misalnya screenshots/backend/03-pembayaran.cy.js/BE-26-FAILED.png.
      const specAbsolute = path.isAbsolute(testSpec)
        ? testSpec
        : path.join(projectRoot, testSpec);
      const screenshotFolder = toPosix(path.relative(e2eDir, specAbsolute));
      const screenshotRelative = id
        ? `cypress/reports/screenshots/${screenshotFolder}/${id}-${status.toUpperCase()}.png`
        : null;
      const screenshotAbsolute = screenshotRelative
        ? path.join(projectRoot, screenshotRelative)
        : null;
      const screenshotExists = screenshotAbsolute ? fs.existsSync(screenshotAbsolute) : false;

      if (!id) {
        warnings.push(`Test tanpa ID FE/BE: "${fullTitle}" (${testSpec})`);
      } else if (seenTestIds.has(id)) {
        warnings.push(`ID duplikat ${id}: "${fullTitle}" dan "${seenTestIds.get(id)}"`);
      } else {
        seenTestIds.set(id, fullTitle);
      }

      if (id && !screenshotExists) {
        warnings.push(`Screenshot ${id}-${status.toUpperCase()}.png tidak ditemukan (${testSpec}).`);
      }

      if (status === 'passed') spec.passed += 1;
      else if (status === 'failed') spec.failed += 1;
      else if (status === 'pending') spec.pending += 1;
      else if (status === 'skipped') spec.skipped += 1;

      tests.push({
        id,
        title: test.title || fullTitle,
        fullTitle,
        type,
        spec: testSpec,
        specBasename: specBase,
        status,
        durationMs: Number(test.duration) || 0,
        error: getErrorText(test),
        screenshot: screenshotExists ? screenshotRelative : null,
        screenshotFile: screenshotExists ? screenshotAbsolute : null
      });
    }

    specs.push(spec);
  }

  // Urutkan untuk laporan: FE lebih dahulu, lalu BE, masing-masing berdasarkan ID.
  const typeOrder = { FE: 0, BE: 1, OTHER: 2 };
  const idNumber = (id) => {
    const match = String(id || '').match(/(\d+)/);
    return match ? Number(match[1]) : 9999;
  };

  tests.sort((a, b) => {
    const typeDiff = (typeOrder[a.type] ?? 9) - (typeOrder[b.type] ?? 9);
    if (typeDiff !== 0) return typeDiff;
    return idNumber(a.id) - idNumber(b.id);
  });

  specs.sort((a, b) => {
    const typeDiff = (typeOrder[a.type] ?? 9) - (typeOrder[b.type] ?? 9);
    if (typeDiff !== 0) return typeDiff;
    return a.basename.localeCompare(b.basename);
  });

  const makeTotals = (list, durationMs, extra = {}) => {
    const total = list.length;
    const passed = list.filter((item) => item.status === 'passed').length;
    const failed = list.filter((item) => item.status === 'failed').length;
    const pending = list.filter((item) => item.status === 'pending').length;
    const skipped = list.filter((item) => item.status === 'skipped').length;
    return {
      total,
      passed,
      failed,
      pending,
      skipped,
      passRate: total === 0 ? 0 : round((passed / total) * 100),
      durationMs: Number(durationMs) || 0,
      durationText: formatDuration(durationMs),
      ...extra
    };
  };

  const feTests = tests.filter((test) => test.type === 'FE');
  const beTests = tests.filter((test) => test.type === 'BE');
  const otherTests = tests.filter((test) => test.type === 'OTHER');
  const feSpecs = specs.filter((spec) => spec.type === 'FE');
  const beSpecs = specs.filter((spec) => spec.type === 'BE');
  const otherSpecs = specs.filter((spec) => spec.type === 'OTHER');

  const sumSpecDurations = (list) =>
    list.reduce((sum, spec) => sum + (Number(spec.durationMs) || 0), 0);

  const durationSumMs = sumSpecDurations(specs);
  const mergedDuration = Number(mergedStats.duration) || 0;
  const totalDurationMs = mergedDuration > 0 ? mergedDuration : durationSumMs;

  const totals = makeTotals(tests, totalDurationMs, {
    durationSumMs,
    durationSumText: formatDuration(durationSumMs),
    specs: specs.length,
    specsFe: feSpecs.length,
    specsBe: beSpecs.length,
    specsOther: otherSpecs.length,
    start: mergedStats.start || null,
    end: mergedStats.end || null
  });

  const frontend = makeTotals(feTests, sumSpecDurations(feSpecs), {
    specs: feSpecs.length,
    specsTotal: feSpecs.length
  });
  const backend = makeTotals(beTests, sumSpecDurations(beSpecs), {
    specs: beSpecs.length,
    specsTotal: beSpecs.length
  });

  if (otherTests.length > 0) {
    warnings.push(`${otherTests.length} test tidak berada di folder frontend/backend.`);
  }

  if (feTests.length + beTests.length + otherTests.length !== tests.length) {
    warnings.push('Jumlah test FE + BE tidak sama dengan total test.');
  }

  const failedTests = tests.filter((test) => test.status === 'failed');

  const summary = {
    generatedAt: new Date().toISOString(),
    source: report.merged ? 'mochawesome-merged' : 'mochawesome-raw-jsons',
    sourceFile: toPosix(path.relative(projectRoot, report.source)),
    projectRoot,
    browser: 'Chrome (headless)',
    cypressVersion: (() => {
      try {
        return require(path.join(projectRoot, 'node_modules', 'cypress', 'package.json')).version;
      } catch {
        return null;
      }
    })(),
    totals,
    frontend,
    backend,
    specs,
    tests,
    failedTests,
    warnings
  };

  fs.mkdirSync(reportsDir, { recursive: true });
  fs.writeFileSync(outputJsonPath, `${JSON.stringify(summary, null, 2)}\n`, 'utf8');

  const md = [];
  md.push('# Rekap Hasil Automation Testing Cypress');
  md.push('');
  md.push(`Sumber data: \`${summary.sourceFile}\``);
  md.push(`Dibuat: ${summary.generatedAt}`);
  md.push('');
  md.push('## Ringkasan');
  md.push('');
  md.push('| Cakupan | Total | Lulus | Gagal | Pass rate | Durasi |');
  md.push('| --- | ---: | ---: | ---: | ---: | ---: |');
  md.push(
    `| Gabungan | ${totals.total} | ${totals.passed} | ${totals.failed} | ${totals.passRate}% | ${totals.durationText} |`
  );
  md.push(
    `| Frontend | ${frontend.total} | ${frontend.passed} | ${frontend.failed} | ${frontend.passRate}% | ${frontend.durationText} |`
  );
  md.push(
    `| Backend | ${backend.total} | ${backend.passed} | ${backend.failed} | ${backend.passRate}% | ${backend.durationText} |`
  );
  md.push('');
  md.push('## Per Spec');
  md.push('');
  md.push('| Spec | Jenis | Total | Lulus | Gagal | Durasi | Pass rate |');
  md.push('| --- | --- | ---: | ---: | ---: | ---: | ---: |');
  for (const spec of specs) {
    md.push(
      `| \`${spec.file}\` | ${spec.type} | ${spec.total} | ${spec.passed} | ${spec.failed} | ${formatDuration(spec.durationMs)} | ${
        spec.total ? round((spec.passed / spec.total) * 100) : 0
      }% |`
    );
  }
  md.push('');
  md.push('## Test Gagal');
  md.push('');
  if (failedTests.length === 0) {
    md.push('Tidak ada test gagal.');
  } else {
    for (const test of failedTests) {
      const displayTitle = String(test.title || '').replace(/^(FE|BE)-\d+\s*-\s*/, '');
      md.push(`### ${test.id || 'TANPA-ID'} - ${displayTitle}`);
      md.push('');
      md.push(`- Spec: \`${test.spec}\``);
      md.push(`- Durasi: ${formatDuration(test.durationMs)}`);
      md.push(`- Screenshot: ${test.screenshot ? `\`${test.screenshot}\`` : 'tidak tersedia'}`);
      md.push('- Penyebab:');
      md.push('');
      md.push('```text');
      md.push(test.error || '(pesan error tidak tersedia)');
      md.push('```');
      md.push('');
    }
  }
  md.push('');
  md.push('## Catatan');
  md.push('');
  if (warnings.length === 0) md.push('Tidak ada peringatan data hasil.');
  else for (const warning of warnings) md.push(`- ${warning}`);
  md.push('');

  fs.writeFileSync(outputMdPath, md.join('\n'), 'utf8');

  console.log('');
  console.log('=== REKAP HASIL CYPRESS ===');
  console.log(`Sumber data : ${summary.sourceFile}`);
  console.log(
    `Gabungan    : ${totals.total} test | ${totals.passed} lulus | ${totals.failed} gagal | ${totals.passRate}% | ${totals.durationText}`
  );
  console.log(
    `Frontend    : ${frontend.total} test | ${frontend.passed} lulus | ${frontend.failed} gagal | ${frontend.passRate}% | ${frontend.durationText}`
  );
  console.log(
    `Backend     : ${backend.total} test | ${backend.passed} lulus | ${backend.failed} gagal | ${backend.passRate}% | ${backend.durationText}`
  );

  if (failedTests.length > 0) {
    console.log('');
    console.log('Test gagal:');
    for (const test of failedTests) {
      console.log(`- ${test.id || 'TANPA-ID'} | ${test.spec}`);
      console.log(`  ${(test.error || '').split('\n')[0]}`);
    }
  }

  if (warnings.length > 0) {
    console.log('');
    console.log('Peringatan:');
    for (const warning of warnings) console.log(`- ${warning}`);
  }

  console.log('');
  console.log(`JSON : ${toPosix(path.relative(projectRoot, outputJsonPath))}`);
  console.log(`MD   : ${toPosix(path.relative(projectRoot, outputMdPath))}`);
};

try {
  main();
} catch (error) {
  console.error('');
  console.error('Gagal membuat rekap Cypress:');
  console.error(error.message);
  process.exitCode = 1;
}
