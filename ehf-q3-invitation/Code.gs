/**
 * Everight Healthcare Foundation (EHF)
 * Q3 2026 Management Review invitation backend.
 *
 * Keep this project bound to a private Google Spreadsheet. Do not put real
 * invitee names or tokens in source control.
 */

const EHF_CONFIG = {
  organisation: 'Everight Healthcare Foundation',
  shortName: 'EHF',
  eventTitle: 'Third Quarter Management Review',
  reportingPeriod: 'July - September 2026',
  eventDate: 'Wednesday, 30 September 2026',
  eventTime: '10:00 AM',
  venue: 'Conference Hall',
  timezone: 'Africa/Lagos',
  inviteesSheet: 'Invitees',
  rsvpsSheet: 'Q3 Management Review RSVPs',
  spreadsheetIdProperty: 'EHF_SPREADSHEET_ID',
  webAppUrlProperty: 'EHF_WEB_APP_URL',
  maxNameLength: 120,
  tokenBytes: 24
};

const INVITEE_HEADERS = ['Full Name', 'Invitation Token', 'Invitation Status'];
const RSVP_HEADERS = [
  'Serial Number', 'Full Name', 'Event', 'Reporting Period', 'Event Date',
  'Event Time', 'Venue', 'RSVP Status', 'Acceptance Timestamp'
];

function doGet() {
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('EHF Q3 2026 Management Review')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** Run once from the Apps Script editor. Safe to run again. */
function setupSpreadsheet() {
  const spreadsheet = getSpreadsheet_();
  const invitees = getOrCreateSheet_(spreadsheet, EHF_CONFIG.inviteesSheet, INVITEE_HEADERS);
  const rsvps = getOrCreateSheet_(spreadsheet, EHF_CONFIG.rsvpsSheet, RSVP_HEADERS);
  formatSheet_(invitees, INVITEE_HEADERS.length);
  formatSheet_(rsvps, RSVP_HEADERS.length);
  ensureInviteeTokens_(invitees);
  return 'Setup complete. Existing data was preserved.';
}

/**
 * Add a name manually to Invitees, then run this function to generate missing
 * tokens and URLs. It returns private admin-only data; never call this from UI.
 */
function generateInvitationLinks() {
  const sheet = getRequiredSheet_(EHF_CONFIG.inviteesSheet);
  ensureInviteeTokens_(sheet);
  const values = sheet.getDataRange().getValues();
  const baseUrl = PropertiesService.getScriptProperties().getProperty(EHF_CONFIG.webAppUrlProperty) || ScriptApp.getService().getUrl();
  if (!baseUrl) throw new Error('Deploy the web app first, or set EHF_WEB_APP_URL in Script Properties.');
  return values.slice(1).filter(row => row[0] && row[1]).map(row => ({
    fullName: String(row[0]),
    status: String(row[2] || 'Pending'),
    url: baseUrl + '?token=' + encodeURIComponent(String(row[1]))
  }));
}

/** Generate one token for each invitee that does not already have one. */
function ensureInviteeTokens_(sheet) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return;
  const range = sheet.getRange(2, 1, lastRow - 1, 3);
  const values = range.getValues();
  const seen = {};
  values.forEach(row => { if (row[1]) seen[String(row[1])] = true; });
  values.forEach(row => {
    if (row[0] && !row[1]) row[1] = createUniqueToken_(seen);
    if (row[0] && !row[2]) row[2] = 'Pending';
  });
  range.setValues(values);
}

/** Public-safe token check: does not disclose the registered name. */
function validateInvitation(token) {
  const invitee = findInviteeByToken_(token);
  if (!invitee || invitee.status.toLowerCase() === 'revoked') {
    return { valid: false, message: 'This invitation link is missing, invalid, or no longer active.' };
  }
  if (invitee.status.toLowerCase() === 'accepted') {
    const existing = findRsvpByToken_(token);
    return {
      valid: true,
      alreadyAccepted: true,
      event: publicEventConfig_(),
      acceptedName: existing ? existing.name : '',
      message: 'This invitation has already been accepted.'
    };
  }
  return { valid: true, alreadyAccepted: false, event: publicEventConfig_() };
}

/** Validate, lock, and record an acceptance. */
function acceptInvitation(token, submittedName) {
  const cleanToken = normalizeToken_(token);
  const cleanName = normalizeName_(submittedName);
  if (!cleanToken) throw new Error('Your invitation token is missing.');
  if (!cleanName || cleanName.length > EHF_CONFIG.maxNameLength) throw new Error('Enter your full name using 1 to ' + EHF_CONFIG.maxNameLength + ' characters.');

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const invitee = findInviteeByToken_(cleanToken);
    if (!invitee || invitee.status.toLowerCase() === 'revoked') throw new Error('This invitation link is invalid or has been revoked.');
    if (normalizeName_(invitee.name).toLowerCase() !== cleanName.toLowerCase()) throw new Error('The name entered does not match this individual invitation. Check spelling and try again.');

    const existing = findRsvpByToken_(cleanToken);
    if (existing) {
      return { ok: true, alreadyAccepted: true, name: existing.name, event: publicEventConfig_(), message: 'This invitation was already accepted. Your existing reservation remains active.' };
    }

    const sheet = getRequiredSheet_(EHF_CONFIG.rsvpsSheet);
    const timestamp = new Date();
    const nextSerial = Math.max(1, sheet.getLastRow());
    sheet.appendRow([nextSerial, invitee.name, EHF_CONFIG.eventTitle, EHF_CONFIG.reportingPeriod, EHF_CONFIG.eventDate, EHF_CONFIG.eventTime, EHF_CONFIG.venue, 'Accepted', timestamp]);
    // Keep the token as a private cell note rather than adding a public column.
    // This preserves the requested nine-column register while making the token
    // the true idempotency key, even when two invitees share a name.
    sheet.getRange(sheet.getLastRow(), 2).setNote('Invitation token: ' + cleanToken);
    sheet.getRange(sheet.getLastRow(), 9).setNumberFormat('yyyy-mm-dd hh:mm:ss');
    updateInviteeStatus_(invitee.row, 'Accepted');
    return { ok: true, alreadyAccepted: false, name: invitee.name, event: publicEventConfig_(), message: 'Your acceptance has been recorded.' };
  } finally {
    lock.releaseLock();
  }
}

/** Administrative test-only reset. Never run in production without intention. */
function resetTestData() {
  const sheet = getRequiredSheet_(EHF_CONFIG.rsvpsSheet);
  if (sheet.getLastRow() > 1) sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).clearContent();
  const invitees = getRequiredSheet_(EHF_CONFIG.inviteesSheet);
  if (invitees.getLastRow() > 1) invitees.getRange(2, 3, invitees.getLastRow() - 1, 1).setValue('Pending');
  return 'Test RSVP rows removed and invitee statuses reset. Tokens were preserved.';
}

function publicEventConfig_() {
  return { organisation: EHF_CONFIG.organisation, shortName: EHF_CONFIG.shortName, eventTitle: EHF_CONFIG.eventTitle, reportingPeriod: EHF_CONFIG.reportingPeriod, eventDate: EHF_CONFIG.eventDate, eventTime: EHF_CONFIG.eventTime, venue: EHF_CONFIG.venue, timezone: EHF_CONFIG.timezone };
}

function getSpreadsheet_() {
  const id = PropertiesService.getScriptProperties().getProperty(EHF_CONFIG.spreadsheetIdProperty);
  if (id) return SpreadsheetApp.openById(id);
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (!active) throw new Error('Set EHF_SPREADSHEET_ID in Project Settings > Script Properties.');
  return active;
}

function getOrCreateSheet_(spreadsheet, name, headers) {
  const sheet = spreadsheet.getSheetByName(name) || spreadsheet.insertSheet(name);
  if (sheet.getLastRow() === 0) sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  else if (sheet.getRange(1, 1, 1, headers.length).getValues()[0].every(value => value === '')) sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  return sheet;
}

function formatSheet_(sheet, columnCount) {
  sheet.setFrozenRows(1);
  sheet.getRange(1, 1, 1, columnCount).setFontWeight('bold').setBackground('#0d5c63').setFontColor('#ffffff');
  if (sheet.getLastRow() > 1 && !sheet.getFilter()) sheet.getRange(1, 1, sheet.getLastRow(), columnCount).createFilter();
  sheet.autoResizeColumns(1, columnCount);
}

function getRequiredSheet_(name) {
  const sheet = getSpreadsheet_().getSheetByName(name);
  if (!sheet) throw new Error('Missing worksheet: ' + name + '. Run setupSpreadsheet first.');
  return sheet;
}

function findInviteeByToken_(token) {
  const clean = normalizeToken_(token);
  if (!clean) return null;
  const sheet = getRequiredSheet_(EHF_CONFIG.inviteesSheet);
  const values = sheet.getDataRange().getValues();
  for (let i = 1; i < values.length; i++) if (String(values[i][1]).trim() === clean) return { row: i + 1, name: String(values[i][0]).trim(), token: clean, status: String(values[i][2] || 'Pending').trim() };
  return null;
}

function findRsvpByToken_(token) {
  // Token is intentionally not a public RSVP column. It is stored as a note
  // on the Full Name cell and is never exposed by the invitation interface.
  const sheet = getRequiredSheet_(EHF_CONFIG.rsvpsSheet);
  const clean = normalizeToken_(token);
  if (!clean || sheet.getLastRow() < 2) return null;
  const values = sheet.getDataRange().getValues();
  const notes = sheet.getRange(2, 2, sheet.getLastRow() - 1, 1).getNotes();
  for (let i = 0; i < values.length - 1; i++) {
    if (notes[i][0] === 'Invitation token: ' + clean && String(values[i + 1][7]).toLowerCase() === 'accepted') return { row: i + 2, name: String(values[i + 1][1]) };
  }
  return null;
}

function updateInviteeStatus_(row, status) { getRequiredSheet_(EHF_CONFIG.inviteesSheet).getRange(row, 3).setValue(status); }
function normalizeName_(name) { return String(name || '').replace(/\s+/g, ' ').trim(); }
function normalizeToken_(token) { return String(token || '').trim(); }
function createUniqueToken_(seen) {
  let token;
  do { token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 16); } while (seen[token]);
  seen[token] = true;
  return token;
}
