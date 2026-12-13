# Silvia Martinez for Ward 4

Bilingual committee website for Silvia Martinez in Washington, DC.

Serve the repository root as a static website. The English homepage is at `/` and the Spanish homepage is at `/es/`. Both use directory-based URLs and root-relative asset paths. No build step is required.

For a local preview, run `python3 -m http.server 8000` from this directory and open `http://localhost:8000/`.

The signup form opens an addressed draft in the visitor’s email app. The visitor sends the message to complete the request.

## Homepage signup and SendGrid

Run with Node.js 22 or later: `node server.mjs`. Set the hosting environment
variables `SENDGRID_API_KEY` (Mail Send permission), `SENDGRID_FROM_EMAIL`
(an address at silviamartinez.org) and `SIGNUP_TO_EMAIL` (the authorized inbox).
Set `PORT` if required by the host. Serve behind HTTPS and configure
rate limiting for POST /api/signup at the host before public launch.
A static-only host cannot run the signup endpoint.

In SendGrid, open Settings > Sender Authentication > Domain Authentication.
Add silviamartinez.org and enter the exact DNS records SendGrid generates at
your DNS provider. Verify in SendGrid, then test the deployed signup with a
campaign-controlled address. API keys belong in hosting secrets.

The endpoint sends an internal email with the submitted fields, SMS consent
choice and timestamp. SendGrid handles email only. Configure your SMS
provider, 10DLC registration, consent records and STOP/HELP handling before
sending texts. The separate Get Involved form retains its existing email flow.

### Temporary Google Sheets delivery

The homepage still submits to POST /api/signup. Run this release on a Node.js
22+ host behind HTTPS. Enable the Sheets API in a Google Cloud project, create
a dedicated service account, and grant its email Editor access to the existing
campaign response spreadsheet only. Keep the spreadsheet's general access
Restricted. Set GOOGLE_SHEETS_SERVICE_ACCOUNT_JSON to the credential JSON in
the host's secret settings. Rotate or revoke the credential when the temporary
integration is retired.

When that secret is present, the endpoint uses Sheets instead of SendGrid.
It appends to Form Responses 1 in the order timestamp, first name, last name,
email, phone, ANC/SMD, and optional SMS consent. Keep these columns in order.
Use a synthetic signup after deployment to verify a new row before launch.
