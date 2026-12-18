# Silvia Martinez for Ward 4

Bilingual committee website for Silvia Martinez in Washington, DC.

Serve the repository root as a static website. The English homepage is at `/` and the Spanish homepage is at `/es/`. Both use directory-based URLs and root-relative asset paths. No build step is required.

For a local preview, run `python3 -m http.server 8000` from this directory and open `http://localhost:8000/`.

The Get Involved form submits to /api/get-involved, which sends a committee notification through Google Workspace.

## Homepage signup with Google Workspace

Run with Node.js 22 or later using `node server.mjs`. Enable Gmail API on a
Google Cloud OAuth app authorized by the campaign Workspace account.
Authorize offline access with the `https://www.googleapis.com/auth/gmail.send`
scope while signed in as hello@silvia4ward4.com. Store the OAuth client ID,
client secret and refresh token in the host's secret settings as
`GOOGLE_MAIL_CLIENT_ID`, `GOOGLE_MAIL_CLIENT_SECRET` and
`GOOGLE_MAIL_REFRESH_TOKEN`.

The endpoint sends a notification from and to hello@silvia4ward4.com with the
submitter's email as Reply-To. After deployment, submit a synthetic signup
and verify the notification in the campaign inbox. Serve behind HTTPS and
rate-limit POST /api/signup. The Get Involved form uses the same Gmail authorization and inbox. Rate-limit POST /api/get-involved as well.

### Temporary Google Sheets delivery

The homepage still submits to POST /api/signup. Run this release on a Node.js
22+ host behind HTTPS. Enable the Sheets API in a Google Cloud project, create
a dedicated service account, and grant its email Editor access to the existing
campaign response spreadsheet only. Keep the spreadsheet's general access
Restricted. Set GOOGLE_SHEETS_SERVICE_ACCOUNT_JSON to the credential JSON in
the host's secret settings. Rotate or revoke the credential when the temporary
integration is retired.

When the Sheets secret is present and Gmail OAuth is unconfigured, the endpoint uses Sheets.
It appends to Form Responses 1 in the order timestamp, first name, last name,
email, phone, ANC/SMD, optional SMS consent, and email marketing consent. Keep these columns in order.
Use a synthetic signup after deployment to verify a new row before launch.
