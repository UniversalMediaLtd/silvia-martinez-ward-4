import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createSheetsWriter } from './sheets-signup.mjs';

const { SENDGRID_API_KEY, SENDGRID_FROM_EMAIL, SIGNUP_TO_EMAIL, GOOGLE_SHEETS_SERVICE_ACCOUNT_JSON, PORT = 8080 } = process.env;
const appendSignup = GOOGLE_SHEETS_SERVICE_ACCOUNT_JSON
  ? createSheetsWriter(GOOGLE_SHEETS_SERVICE_ACCOUNT_JSON)
  : null;
const mime = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', svg: 'image/svg+xml' };
const scriptFiles = new Set(['/header.js', '/signup.js', '/home-signup.js', '/sms-policy-modals.js']);
const emailFormat = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const smsDisclosure = 'Recurring campaign updates, events, and volunteer opportunities from Silvia Martinez for Ward 4. Frequency varies. Message and data rates may apply. Reply STOP to opt out or HELP for help. Consent is optional.';

async function signup(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!appendSignup && (!SENDGRID_API_KEY || !emailFormat.test(SIGNUP_TO_EMAIL ?? '') || !/^[^\s@]+@silviamartinez\.org$/i.test(SENDGRID_FROM_EMAIL ?? ''))) {
    return res.writeHead(503).end();
  }
  if (req.headers['content-type']?.split(';')[0] !== 'application/json' ||
      (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host)) {
    return res.writeHead(400).end();
  }
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (Buffer.byteLength(raw) > 8192) return res.writeHead(413).end();
  }
  let data;
  try { data = JSON.parse(raw); } catch { return res.writeHead(400).end(); }
  const field = key => typeof data?.[key] === 'string' ? data[key].trim() : '';
  const first = field('first');
  const last = field('last');
  const phone = field('phone');
  const email = field('email');
  const district = field('district');
  const sms = field('sms') === 'yes';
  if ([first, last, phone, email, district].some(value => value.length > 254 || /[\r\n]/.test(value)) ||
      !first || !last || !emailFormat.test(email) || !/^\+?1?\d{10}$/.test(phone.replace(/[\s().-]/g, ''))) {
    return res.writeHead(422).end();
  }
  const timestamp = new Date().toISOString();
  if (appendSignup) {
    await appendSignup([timestamp, first, last, email, phone, district, sms ? smsDisclosure : '']);
    return res.writeHead(204).end();
  }
  const lines = ['First Name: ' + first, 'Last Name: ' + last, 'Mobile Phone: ' + phone, 'Email: ' + email];
  if (district) lines.push('ANC/SMD: ' + district);
  lines.push('SMS consent: ' + (sms ? 'Yes' : 'No'), 'Submitted at (UTC): ' + timestamp);
  if (sms) lines.push('SMS disclosure v1: ' + smsDisclosure);
  const response = await fetch('https://api.sendgrid.com/v3/mail/send', {
    method: 'POST',
    signal: AbortSignal.timeout(10000),
    headers: { Authorization: 'Bearer ' + SENDGRID_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      personalizations: [{ to: [{ email: SIGNUP_TO_EMAIL }] }],
      from: { email: SENDGRID_FROM_EMAIL, name: 'Silvia Martinez for Ward 4' },
      reply_to: { email },
      subject: 'New campaign website signup',
      content: [{ type: 'text/plain', value: lines.join('\n') }]
    })
  });
  return res.writeHead(response.status === 202 ? 204 : 502).end();
}

createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (req.method === 'POST' && path === '/api/signup') return await signup(req, res);
    if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end();
    if (path === '/dc-service/' || path === '/dc-service') return res.writeHead(301, { Location: '/meet-silvia/#c4' }).end();
    if (path === '/es/servicio-en-dc/' || path === '/es/servicio-en-dc') return res.writeHead(301, { Location: '/es/conoce-a-silvia/#c4' }).end();
    if (path === '/es/howard/' || path === '/es/howard') return res.writeHead(301, { Location: '/es/conoce-a-silvia/#c2' }).end();
    if (path === '/es/petworth/' || path === '/es/petworth') return res.writeHead(301, { Location: '/es/conoce-a-silvia/#c3' }).end();
    if (path === '/howard/' || path === '/howard') return res.writeHead(301, { Location: '/meet-silvia/#c2' }).end();
    if (path === '/petworth/' || path === '/petworth') return res.writeHead(301, { Location: '/meet-silvia/#c3' }).end();
    const relative = path.endsWith('/') ? path + 'index.html' : path;
    const extension = relative.split('.').at(-1);
    if (!/^\/[a-z0-9/_.-]+$/i.test(relative) || relative.includes('..') ||
        !(extension === 'html' || path === '/site.css' || scriptFiles.has(path) || (path.startsWith('/assets/') && ['jpg','png','webp','svg'].includes(extension)))) {
      return res.writeHead(404).end();
    }
    const file = await readFile(new URL('.' + relative, import.meta.url));
    return res.writeHead(200, { 'Content-Type': mime[extension], 'X-Content-Type-Options': 'nosniff' }).end(req.method === 'HEAD' ? undefined : file);
  } catch (error) {
    return res.writeHead(error.code === 'ENOENT' ? 404 : 502).end();
  }
}).listen(Number(PORT), '0.0.0.0');
