/**
 * Kitab Utsav: website forms -> Google Sheet.
 *
 * A Google Apps Script web app, bound to the team's Google Sheet. The website's city form,
 * partnership form and city poll POST to it; each entry becomes a row in that form's tab
 * ("City invites", "Partnerships", "Poll"), which the script creates with a header row on first use.
 * The poll also GETs `?action=poll` for the vote counts it shows.
 *
 * Setup steps: integrations/google-sheet/README.md.
 */

/** Optional: an address that gets an email for every city invite and partnership enquiry. */
const NOTIFY_EMAIL = "";

const FORMS = {
  city: {
    tab: "City invites",
    fields: ["name", "contact", "city", "organisation", "role", "message"],
    required: ["name", "contact", "city"],
  },
  partner: {
    tab: "Partnerships",
    fields: ["name", "organisation", "contact", "city", "tier", "message"],
    required: ["name", "organisation", "contact"],
  },
  poll: {
    tab: "Poll",
    fields: ["city", "other"],
    required: ["city"],
  },
};

const MAX_LEN = 1000;

function doPost(e) {
  const p = (e && e.parameter) || {};
  // Bots fill every field; people never see this one.
  if (p.website) return json({ ok: true });
  const form = FORMS[p.form];
  if (!form) return json({ ok: false, error: "unknown form" });
  for (const f of form.required) {
    if (!clean(p[f])) return json({ ok: false, error: "missing " + f });
  }

  const row = [new Date(), clean(p.lang), clean(p.page)].concat(form.fields.map((f) => clean(p[f])));
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    tab(form.tab, ["Time", "Language", "Page"].concat(form.fields)).appendRow(row);
  } finally {
    lock.releaseLock();
  }
  if (p.form === "poll") CacheService.getScriptCache().remove("poll");

  // The row is saved by now: a failed notification (quota, bad address) must not report a failure,
  // or the visitor would send it again and the row would be duplicated.
  if (NOTIFY_EMAIL && p.form !== "poll") {
    try {
      const body = form.fields.map((f) => f + ": " + String(p[f] || "").trim()).join("\n");
      MailApp.sendEmail(NOTIFY_EMAIL, "Kitab Utsav website: " + form.tab, body);
    } catch (err) {
      console.error(err);
    }
  }
  return json({ ok: true });
}

function doGet(e) {
  const action = e && e.parameter && e.parameter.action;
  if (action !== "poll") return json({ ok: false, error: "unknown action" });
  const cache = CacheService.getScriptCache();
  const hit = cache.get("poll");
  if (hit) return ContentService.createTextOutput(hit).setMimeType(ContentService.MimeType.JSON);

  const counts = {};
  let total = 0;
  const sheet = SpreadsheetApp.getActive().getSheetByName(FORMS.poll.tab);
  if (sheet && sheet.getLastRow() > 1) {
    // column 4 is "city" (after Time, Language, Page)
    const values = sheet.getRange(2, 4, sheet.getLastRow() - 1, 1).getValues();
    for (const [city] of values) {
      const key = String(city).trim().toLowerCase();
      if (!key) continue;
      counts[key] = (counts[key] || 0) + 1;
      total++;
    }
  }
  const out = JSON.stringify({ ok: true, total: total, counts: counts });
  cache.put("poll", out, 60);
  return ContentService.createTextOutput(out).setMimeType(ContentService.MimeType.JSON);
}

/** The named tab, created with a header row the first time. */
function tab(name, header) {
  const book = SpreadsheetApp.getActive();
  let sheet = book.getSheetByName(name);
  if (!sheet) {
    sheet = book.insertSheet(name);
    sheet.appendRow(header);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/**
 * Trimmed, capped, and always stored as the text typed: a leading apostrophe stops the sheet
 * reading a formula (=, +, -, @) or turning a phone number into a number (which would drop
 * its leading 0 or show it in exponent form).
 */
function clean(v) {
  let s = String(v == null ? "" : v).trim().slice(0, MAX_LEN);
  if (/^[=+\-@0-9]/.test(s)) s = "'" + s;
  return s;
}

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
