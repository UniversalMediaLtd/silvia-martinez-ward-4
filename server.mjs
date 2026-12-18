import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createSheetsWriter } from './sheets-signup.mjs';

const { GOOGLE_MAIL_CLIENT_ID, GOOGLE_MAIL_CLIENT_SECRET, GOOGLE_MAIL_REFRESH_TOKEN,
  GOOGLE_SHEETS_SERVICE_ACCOUNT_JSON, PORT = 8080 } = process.env;
const googleMailReady = Boolean(GOOGLE_MAIL_CLIENT_ID && GOOGLE_MAIL_CLIENT_SECRET && GOOGLE_MAIL_REFRESH_TOKEN);
const appendSignup = GOOGLE_SHEETS_SERVICE_ACCOUNT_JSON
  ? createSheetsWriter(GOOGLE_SHEETS_SERVICE_ACCOUNT_JSON)
  : null;
const mime = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', pdf: 'application/pdf', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', svg: 'image/svg+xml' };
const scriptFiles = new Set(['/header.js', '/signup.js', '/home-signup.js', '/sms-policy-modals.js']);
const signupInbox = 'hello@silvia4ward4.com';
const emailFormat = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const smsDisclosure = 'Recurring campaign updates, events, and volunteer opportunities from Silvia Martinez for Ward 4. Frequency varies. Message and data rates may apply. Reply STOP to opt out or HELP for help. Consent is optional.';

async function signup(req, res, involved) {
  res.setHeader('Cache-Control', 'no-store');
  if (!googleMailReady && (involved || !appendSignup)) {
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
  if (involved) return sendInvolvement(data, field, res);
  const first = field('first');
  const last = field('last');
  const phone = field('phone');
  const email = field('email');
  const district = field('district');
  const sms = field('sms') === 'yes';
  const emailConsent = field('emailConsent') === 'yes';
  if ([first, last, phone, email, district].some(value => value.length > 254 || /[\r\n]/.test(value)) ||
      !first || !last || !emailConsent || !emailFormat.test(email) || !/^\+?1?\d{10}$/.test(phone.replace(/[\s().-]/g, ''))) {
    return res.writeHead(422).end();
  }
  const timestamp = new Date().toISOString();
  if (!googleMailReady && appendSignup) {
    await appendSignup([timestamp, first, last, email, phone, district, sms ? smsDisclosure : '', 'Yes (homepage email disclosure v1)']);
    return res.writeHead(204).end();
  }
  const lines = ['First Name: ' + first, 'Last Name: ' + last, 'Mobile Phone: ' + phone, 'Email: ' + email];
  if (district) lines.push('ANC/SMD: ' + district);
  lines.push('Email marketing consent: Yes (homepage email disclosure v1)', 'SMS consent: ' + (sms ? 'Yes' : 'No'), 'Submitted at (UTC): ' + timestamp);
  if (sms) lines.push('SMS disclosure v1: ' + smsDisclosure);
  return sendNotification(email, 'New campaign website signup', lines, res);
}

async function sendInvolvement(data, field, res) {
  const choices = new Set([
    'Volunteer', 'Host a meet and greet', 'Request an interview',
    'Request a meeting', 'Offer vendor services',
    'Hacer voluntariado', 'Organizar un encuentro con Silvia', 'Solicitar una entrevista',
    'Solicitar una reunión', 'Ofrecer servicios como proveedor'
  ]);
  const interests = data?.interest;
  const email = field('email');
  const name = field('name');
  if (!name || name.length > 200 || email.length > 200 || !emailFormat.test(email) ||
      /[\r\n]/.test(email) || !Array.isArray(interests) || !interests.length ||
      interests.length > 5 || !interests.every(value => choices.has(value))) {
    return res.writeHead(422).end();
  }
  const lines = [
    'Interests: ' + [...new Set(interests)].join(', '),
    'Name: ' + name,
    'Email: ' + email,
    'Phone: ' + field('phone').slice(0, 200),
    'Organization: ' + field('organization').slice(0, 200),
    'Details: ' + field('details').slice(0, 900),
    'Submitted at (UTC): ' + new Date().toISOString()
  ];
  return sendNotification(email, 'New Get Involved request', lines, res);
}

async function sendNotification(email, subject, lines, res) {
  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    signal: AbortSignal.timeout(8000),
    body: new URLSearchParams({
      client_id: GOOGLE_MAIL_CLIENT_ID,
      client_secret: GOOGLE_MAIL_CLIENT_SECRET,
      refresh_token: GOOGLE_MAIL_REFRESH_TOKEN,
      grant_type: 'refresh_token'
    })
  });
  if (!tokenResponse.ok) return res.writeHead(502).end();
  const { access_token: accessToken } = await tokenResponse.json();
  if (!accessToken) return res.writeHead(502).end();

  const message = [
    'From: Silvia Martinez for Ward 4 <' + signupInbox + '>',
    'To: ' + signupInbox,
    'Reply-To: ' + email,
    'Subject: ' + subject,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(lines.join('\r\n'), 'utf8').toString('base64').match(/.{1,76}/g).join('\r\n')
  ].join('\r\n');
  const mailbox = encodeURIComponent(signupInbox);
  const response = await fetch(`https://gmail.googleapis.com/gmail/v1/users/${mailbox}/messages/send`, {
    method: 'POST',
    signal: AbortSignal.timeout(10000),
    headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw: Buffer.from(message, 'utf8').toString('base64url') })
  });
  return res.writeHead(response.ok ? 204 : 502).end();
}

createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (req.method === 'POST' && (path === '/api/signup' || path === '/api/get-involved')) {
      return await signup(req, res, path === '/api/get-involved');
    }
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
        !(extension === 'html' || path === '/site.css' || scriptFiles.has(path) || (path.startsWith('/assets/') && (['jpg','png','webp','svg'].includes(extension) || ['/assets/Silvia-Martinez-Vitae.pdf', '/assets/Silvia-Martinez-Vitae-ES.pdf'].includes(path))))) {
      return res.writeHead(404).end();
    }
    const file = await readFile(new URL('.' + relative, import.meta.url));
    return res.writeHead(200, { 'Content-Type': mime[extension], 'X-Content-Type-Options': 'nosniff' }).end(req.method === 'HEAD' ? undefined : file);
  } catch (error) {
    return res.writeHead(error.code === 'ENOENT' ? 404 : 502).end();
  }
}).listen(Number(PORT), '0.0.0.0');
