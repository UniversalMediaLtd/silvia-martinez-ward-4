import { createSign } from 'node:crypto';

const tokenUrl = 'https://oauth2.googleapis.com/token';
const scope = 'https://www.googleapis.com/auth/spreadsheets';
const spreadsheetId = '1h1Q8EuJ4qZ3YKhyv8XIfPvGy1g82ypUx104w7N-IRRw';
const range = encodeURIComponent("'Form Responses 1'!A:G");

export function createSheetsWriter(credentialJson, fetchRequest = fetch) {
  const { client_email: issuer, private_key: key } = JSON.parse(credentialJson);
  if (!issuer || !key) throw new Error('Invalid Google Sheets service account configuration');
  let tokenPromise;
  let expiresAt = 0;

  async function requestToken() {
    const now = Math.floor(Date.now() / 1000);
    const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
    const assertion = [
      encode({ alg: 'RS256', typ: 'JWT' }),
      encode({ iss: issuer, scope, aud: tokenUrl, iat: now, exp: now + 3600 })
    ].join('.');
    const signature = createSign('RSA-SHA256').update(assertion).sign(key, 'base64url');
    const response = await fetchRequest(tokenUrl, {
      method: 'POST',
      signal: AbortSignal.timeout(8000),
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion: assertion + '.' + signature
      })
    });
    if (!response.ok) throw new Error('Google Sheets authentication failed');
    const { access_token: token, expires_in: lifetime } = await response.json();
    if (!token || !Number.isFinite(lifetime)) throw new Error('Invalid Google OAuth response');
    expiresAt = Date.now() + (lifetime - 60) * 1000;
    return token;
  }

  return async function appendSignup(row) {
    if (!tokenPromise || (expiresAt && Date.now() >= expiresAt)) {
      expiresAt = 0;
      tokenPromise = requestToken().catch(error => {
        tokenPromise = undefined;
        throw error;
      });
    }
    const token = await tokenPromise;
    const response = await fetchRequest(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${range}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      {
        method: 'POST',
        signal: AbortSignal.timeout(8000),
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ values: [row] })
      }
    );
    if (!response.ok) throw new Error('Google Sheets write failed');
  };
}
