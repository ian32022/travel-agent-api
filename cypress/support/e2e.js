import './commands';
import 'cypress-mochawesome-reporter/register';
import { getLastApiSummary, resetTestContext } from './testContext';

beforeEach(() => {
  resetTestContext();
});

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

const truncate = (value, max = 320) => {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim();
  return text.length > max ? `${text.slice(0, max)}...` : text;
};

const injectStatusOverlay = (doc, { id, title, status, color, error, api }) => {
  if (!doc || !doc.body) return;

  const previous = doc.getElementById('__cypress-status-overlay');
  if (previous) previous.remove();

  const location = doc.defaultView?.location;
  const currentUrl = location ? `${location.pathname}${location.search}` : '-';

  const apiLine = api
    ? `<div style="margin-top:8px;font-size:14px;line-height:1.45;background:rgba(0,0,0,0.22);padding:8px 12px;border-radius:8px;">
         <strong>${escapeHtml(api.method)}</strong> ${escapeHtml(api.url)}
         &nbsp;|&nbsp; HTTP <strong>${escapeHtml(api.status)}</strong>
         ${api.duration ? `&nbsp;|&nbsp; ${Math.round(api.duration)} ms` : ''}
       </div>`
    : '';

  const errorLine = error
    ? `<div style="margin-top:8px;font-size:12px;line-height:1.4;background:rgba(0,0,0,0.22);padding:8px 12px;border-radius:8px;white-space:normal;">
         <strong>Penyebab:</strong> ${escapeHtml(truncate(error))}
       </div>`
    : '';

  const overlay = doc.createElement('div');
  overlay.id = '__cypress-status-overlay';
  overlay.setAttribute('data-cypress-overlay', 'true');
  overlay.style.cssText = [
    'position:fixed',
    'inset:0',
    'z-index:2147483647',
    'pointer-events:none',
    `border:8px solid ${color}`,
    'box-sizing:border-box',
    'font-family:Arial,Helvetica,sans-serif'
  ].join(';');

  overlay.innerHTML = `
    <div style="position:absolute;top:0;left:0;right:0;background:${color};color:#ffffff;padding:14px 18px 12px;box-shadow:0 6px 18px rgba(15,23,42,0.28);">
      <div style="max-width:1160px;margin:0 auto;box-sizing:border-box;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:16px;width:100%;box-sizing:border-box;overflow:hidden;">
          <div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1;overflow:hidden;">
            <span style="background:#ffffff;color:${color};font-weight:800;font-size:15px;padding:5px 10px;border-radius:7px;letter-spacing:0.4px;white-space:nowrap;flex:0 0 auto;">${escapeHtml(id)}</span>
            <span style="font-size:20px;font-weight:800;line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:1;">${escapeHtml(title)}</span>
          </div>
          <span style="font-size:16px;font-weight:800;letter-spacing:1.2px;border:2px solid #ffffff;padding:5px 12px;border-radius:999px;white-space:nowrap;flex:0 0 auto;">${status}</span>
        </div>
        <div style="margin-top:7px;font-size:12px;font-weight:600;opacity:0.95;">
          Cypress E2E &bull; ${escapeHtml(currentUrl)}
        </div>
        ${apiLine}
        ${errorLine}
      </div>
    </div>
  `;

  const previousStyle = doc.getElementById('__cypress-status-style');
  if (!previousStyle) {
    const style = doc.createElement('style');
    style.id = '__cypress-status-style';
    style.textContent = 'html, body { overflow: hidden !important; }';
    (doc.head || doc.documentElement).appendChild(style);
  }

  doc.body.appendChild(overlay);

  try {
    doc.defaultView?.scrollTo(0, 0);
  } catch {
    // Halaman mungkin tidak dapat di-scroll; screenshot tetap diambil.
  }
};

afterEach(function () {
  const mochaTest = this.currentTest || {};
  let runtimeTest = null;
  try {
    runtimeTest = cy.state ? cy.state('test') : null;
  } catch {
    runtimeTest = null;
  }
  const runtimeError = runtimeTest && runtimeTest.err ? runtimeTest.err : null;
  const error = mochaTest.err || runtimeError;
  const failed = mochaTest.state === 'failed' || Boolean(error);
  const status = failed ? 'FAILED' : 'PASSED';
  const color = failed ? '#dc2626' : '#16a34a';
  const title = mochaTest.title || runtimeTest?.title || 'Skenario tanpa judul';
  const match = String(title).match(/\b(?:FE|BE)-\d{2,3}\b/);
  const id = match ? match[0] : 'TEST-TANPA-ID';
  const api = getLastApiSummary();
  const errorMessage = error
    ? error.message || error.stack || String(error)
    : '';

  cy.document({ log: false }).then(
    (doc) => {
      injectStatusOverlay(doc, {
        id,
        title,
        status,
        color,
        error: errorMessage,
        api
      });
    },
    () => {
      // Jika dokumen tidak tersedia, screenshot tetap dicoba.
    }
  );

  cy.screenshot(`${id}-${status}`, {
    capture: 'viewport',
    overwrite: true,
    log: false
  }).then(
    () => null,
    (screenshotError) => {
      cy.log(`Screenshot ${id} gagal: ${screenshotError.message}`);
    }
  );
});
