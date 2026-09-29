# EHF Q3 2026 Management Review Invitation

A lightweight Google Apps Script + Google Sheets digital invitation for Everight Healthcare Foundation's Third Quarter Management Review.

**Event:** Wednesday, 30 September 2026 at 10:00 AM  
**Venue:** Conference Hall  
**Timezone:** Africa/Lagos

The project contains no real invitee names, tokens, credentials, or official logo. The circular `EHF` mark in `Index.html` is an explicitly replaceable placeholder, not a representation of the official logo.

## Project files

- `Code.gs` — Apps Script web-app backend, spreadsheet setup, token generation, validation, RSVP recording, locking, and admin helpers.
- `Index.html` — responsive landing screen, invitation card, form, error states, and acceptance confirmation.
- `README.md` — setup, deployment, security, maintenance, and test guidance.
- `.gitignore` — excludes local secrets and editor files.

## 1. Create the private spreadsheet

1. In Google Drive, create a new Google Spreadsheet, for example `EHF Q3 2026 RSVP Register`.
2. Share it only with authorised EHF personnel. Do **not** publish it and do not use “Anyone with the link”.
3. Open **Extensions → Apps Script**.
4. Replace the default script with `Code.gs` and add an HTML file named exactly `Index` containing `Index.html`.
5. In **Project Settings → Script Properties**, add:
   - `EHF_SPREADSHEET_ID` = the spreadsheet ID from the URL (recommended when the script is standalone).
   - `EHF_WEB_APP_URL` = the deployed web-app URL after the first deployment (optional but useful for stable URL generation).
6. Set the Apps Script project timezone to **Africa/Lagos** under **Project Settings**.

If the script is spreadsheet-bound and `EHF_SPREADSHEET_ID` is omitted, the active spreadsheet is used. The explicit property is safer and recommended.

## 2. Initialise safely

1. From the Apps Script editor, select `setupSpreadsheet` and click **Run**.
2. Approve the requested Google permissions while signed in as the authorised spreadsheet owner.
3. The function creates (or preserves) these sheets:
   - `Invitees`: `Full Name`, `Invitation Token`, `Invitation Status`
   - `Q3 Management Review RSVPs`: nine requested register columns
4. It adds headers only where needed, freezes row 1, styles headers, adds filters, and generates tokens only for rows that do not already have one.
5. Enter invited managers into `Invitees`, one per row. Leave token blank and set status to `Pending` (or leave it blank).
6. Run `generateInvitationLinks`. The execution result contains each private URL. Copy each URL to the matching recipient using your organisation's private distribution method. Do not paste URLs into a public channel.

Tokens are generated with UUID randomness and are not based on names or row numbers. The RSVP register keeps the token as a private cell note on the Full Name cell, not as an extra public column, so the token remains the idempotency key without changing the requested nine-column layout.

## 3. Deploy the web app

1. Click **Deploy → New deployment**.
2. Select **Web app**.
3. Execute as: **Me** (the spreadsheet owner/service owner).
4. Who has access: choose the least-open setting that still works for your invited recipients. If recipients are not signed in to Google, this generally needs **Anyone** / **Anyone with the link**, depending on the current Apps Script options.
5. Deploy, copy the web-app URL, and save it as the `EHF_WEB_APP_URL` Script Property.
6. Run `generateInvitationLinks` again to generate URLs using the saved deployment URL.

### Important Apps Script security implication

A web app accessible to people who are not signed in cannot strongly verify a person's identity. The unguessable individual link and server-side name match reduce casual misuse, but a recipient can share their URL and name. This is **not identity verification or enterprise-grade access control**. Keep the spreadsheet private, distribute each link privately, revoke a row when needed, and use the narrowest deployment access compatible with the event.

## 4. Configure the event and branding

All event details are in the `EHF_CONFIG` object at the top of `Code.gs`. Update that single object for a future event, then redeploy if required.

To replace the placeholder logo, update the `.logo` markup in `Index.html` with an approved, properly licensed image or inline SVG supplied by EHF. Keep meaningful alt text or an accessible label. Do not invent brand colours or alter the official mark without approval.

## 5. Administration

### Add invitees and generate URLs

1. Add or edit names only in the private `Invitees` sheet.
2. Do not manually reuse tokens. Leave new token cells blank.
3. Run `setupSpreadsheet` (safe to repeat), then `generateInvitationLinks`.
4. Distribute each returned URL only to its matching recipient.

### Revoke an invitation

Change the invitee's `Invitation Status` to exactly `Revoked`. The next token check and any acceptance attempt will be rejected. Revoke before redistributing or if a link is exposed.

### Already accepted

An accepted invitation is idempotent. Reopening or retrying the same token returns the existing reservation instead of creating another row. `LockService` protects concurrent submissions.

### Test reset

`resetTestData` is an explicitly labelled administrative function. It clears RSVP rows and resets invitee statuses while preserving tokens. **Never run it against production data unless the reset is intentional and authorised.**

## 6. Export RSVPs to Excel

In the private spreadsheet, open the `Q3 Management Review RSVPs` sheet and choose **File → Download → Microsoft Excel (.xlsx)**. Handle the downloaded file as confidential management data.

## 7. Testing checklist

The following are deployment tests for an authorised administrator to execute; they were not run in this sandbox because Apps Script and the private spreadsheet are not connected here.

- [ ] Approved EHF logo/branding appears after replacing the placeholder.
- [ ] Logo and button open the invitation card.
- [ ] Event title, period, date, time, venue, and timezone are correct.
- [ ] Layout works on desktop, tablet, and a 375px-wide mobile viewport.
- [ ] Missing token is rejected.
- [ ] Invalid token is rejected.
- [ ] Revoked token is rejected.
- [ ] Empty name is rejected client- and server-side.
- [ ] Mismatched name is rejected.
- [ ] Valid invitee can accept.
- [ ] Confirmation appears only after the Apps Script success callback.
- [ ] Correct RSVP row is written with a server-generated timestamp.
- [ ] Timestamp displays in Africa/Lagos project timezone.
- [ ] Repeated submission returns the existing result and adds no row.
- [ ] Two simultaneous submissions produce one RSVP row.
- [ ] Failed backend request shows a retryable error.
- [ ] Running `setupSpreadsheet` again preserves rows and does not duplicate headers.
- [ ] Spreadsheet remains inaccessible to an unauthorised Google account.
- [ ] Repository contains no real names, tokens, spreadsheet IDs, or credentials.
- [ ] RSVP sheet downloads as `.xlsx`.

For a concurrent test, submit the same invitation from two separate browser windows at nearly the same time and confirm there is exactly one row. For a privacy test, verify the deployed public interface never displays the invitee list or spreadsheet URL.

## 8. GitHub maintenance

Create a private repository and upload this directory only after confirming no confidential data is present:

```bash
git init
git add Code.gs Index.html README.md .gitignore
git commit -m "Add EHF Q3 2026 digital invitation"
gh repo create ehf-q3-invitation --private --source=. --remote=origin --push
```

If maintaining this folder inside an existing repository, commit the folder without changing unrelated files. Never commit Script Properties, exported RSVP workbooks, real invitation URLs, or test data.

## 9. Free service notes

Google Apps Script and Google Sheets can support a small internal invitation without paid hosting, subject to Google's current Apps Script quotas, execution limits, spreadsheet limits, and web-app access policies. Quotas and deployment options can change; review Google's current Apps Script quota documentation before a large distribution. No email notification service is implemented.

## 10. Troubleshooting

- **Missing worksheet:** run `setupSpreadsheet` in the same spreadsheet or check `EHF_SPREADSHEET_ID`.
- **No URL returned:** deploy the web app first or set `EHF_WEB_APP_URL`.
- **Permission error:** run setup and deployment while signed in as the spreadsheet owner, then confirm the deployment's execution identity.
- **Name mismatch:** the server collapses repeated whitespace, trims edges, and compares case-insensitively, but the substantive spelling must match the registered name.
- **Old UI after an update:** create a new deployment version or update the existing deployment, then test a fresh browser session.
- **Unexpected duplicate concern:** inspect the RSVP sheet's private Full Name cell notes; a token note is used as the idempotency key.
