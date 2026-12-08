/**
 * Kitab Utsav: website forms and registrations -> Google Sheet.
 *
 * A Google Apps Script web app, bound to the team's Google Sheet.
 *  - Forms: the city form, partnership form and city poll POST here; each entry becomes a row in
 *    that form's tab ("City invites", "Partnerships", "Poll"). The poll GETs `?action=poll` for counts.
 *  - Registrations: the /register/ page POSTs here (form=register). Each registration becomes a row
 *    in "Registrations" with a code; the visitor gets a confirmation by email (and WhatsApp, if they
 *    agreed and WhatsApp is set up). `followUps` runs every hour and sends what has fallen due:
 *    dates announced, a week before, the day before, and a thank-you after.
 *    Edition facts come from the live site's /data/editions.json, so new dates on the site reach
 *    the reminders without touching this script.
 *
 * Setup steps: integrations/google-sheet/README.md. After pasting, run `setup` once.
 */

/* ───────────── Settings ───────────── */

/** Optional: an address that gets an email for every city invite and partnership enquiry. */
const NOTIFY_EMAIL = "";

/** The live website, no trailing slash. The script reads SITE_URL + "/data/editions.json". */
const SITE_URL = "https://kitabutsav.rajkamalprakashan.com";

/** This web app's own URL (the same /exec URL as `formsEndpoint` on the site), for unsubscribe links. */
const WEB_APP_URL = "";

/** Google sign-in: the same OAuth web client ID as `googleClientId` in src/site.config.ts. */
const GOOGLE_CLIENT_ID = "";

/** Registration emails: sender name and the address replies go to. */
const FROM_NAME = "किताब उत्सव · Kitab Utsav";
const REPLY_TO = "info@rajkamalprakashan.com";

/**
 * WhatsApp (Meta WhatsApp Cloud API). The access token and phone number ID are kept out of this
 * file, in Project Settings → Script properties: WA_TOKEN and WA_PHONE_ID. While they are
 * missing, only email is sent. Each kind of message uses an approved template; `params` lists the
 * values filled into its {{1}}, {{2}}, … in order. Template texts: README.md.
 */
const WHATSAPP = {
  /** Meta Graph API version. Meta retires old versions after about two years: see the README. */
  api: "v21.0",
  lang: { hi: "hi", en: "en" },
  templates: {
    registered: { name: "ku_registered", params: ["name", "edition", "when", "code"] },
    dates: { name: "ku_dates", params: ["name", "edition", "when", "place"] },
    week: { name: "ku_reminder_week", params: ["name", "edition", "when", "place"] },
    day: { name: "ku_reminder_day", params: ["name", "edition", "venue", "time"] },
    thanks: { name: "ku_thanks", params: ["name", "edition", "url"] },
  },
};

/** Follow-ups go out only between these hours, India time. */
const SEND_FROM_HOUR = 9;
const SEND_UNTIL_HOUR = 20;

/**
 * More registrations than this without Google sign-in in 10 minutes looks like a script, not
 * people. The rest are still saved, with "held" in Status, and get no email until someone on the
 * team clears that Status cell; the next hourly run then sends their confirmation.
 */
const BURST_LIMIT = 40;

/* ───────────── Forms ───────────── */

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
  if (p.action === "unsub") return unsubscribe(p, true);
  // Bots fill every field; people never see this one.
  if (p.website) return json({ ok: true });
  if (p.form === "register") return register(p);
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
  const q = (e && e.parameter) || {};
  if (q.action === "unsub") return unsubscribe(q);
  if (q.action !== "poll") return json({ ok: false, error: "unknown action" });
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

/* ───────────── Registrations ───────────── */

const REG_TAB = "Registrations";
const REG_COLS = ["Time", "Language", "Page", "Edition", "Code", "Name", "Email", "Phone", "City", "People", "WhatsApp", "Google", "Dates known", "Sent", "Status", "Last sent"];
const C = REG_COLS.reduce((o, k, i) => ((o[k] = i), o), {});

function register(p) {
  const slug = String(p.edition || "").trim();
  const ed = editionMap()[slug];
  const today = ymd(new Date());
  // `open` is fixed when the site is built, so also close once the edition is over.
  if (!ed || !ed.open || (ed.end && days(ed.end, today) > 0)) return json({ ok: false, error: "registration closed" });
  if (p.consent !== "yes") return json({ ok: false, error: "consent needed" });

  let name = String(p.name || "").replace(/\s+/g, " ").trim().slice(0, 60);
  let email = String(p.email || "").trim().toLowerCase().slice(0, 160);
  let google = "";
  if (p.credential) {
    const g = verifyGoogle(String(p.credential));
    if (g) { email = g.email.toLowerCase(); name = name || String(g.name).slice(0, 60); google = g.email.toLowerCase(); }
  }
  if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ ok: false, error: "name and email needed" });
  // The name opens every email and WhatsApp message sent from the team's account: no links in it.
  if (looksLikeLink(name)) return json({ ok: false, error: "bad name" });
  const phone = String(p.phone || "").trim().slice(0, 20);
  const whatsapp = p.whatsapp === "yes" && !!waNumber(phone);
  const people = Math.min(5, Math.max(1, parseInt(p.people, 10) || 1));
  const lang = p.lang === "en" ? "en" : "hi";

  let code, row, held = false, old = null;
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  const sheet = tab(REG_TAB, REG_COLS);
  try {
    const rows = sheet.getLastRow() > 1 ? sheet.getRange(2, 1, sheet.getLastRow() - 1, REG_COLS.length).getValues() : [];
    const found = rows.findIndex((r) => r[C.Edition] === slug && String(r[C.Email]).toLowerCase() === email);
    if (found >= 0) {
      old = { row: found + 2, r: rows[found] };
    } else {
      if (!google) held = burst();
      const taken = new Set(rows.map((r) => r[C.Code]));
      do { code = newCode(slug); } while (taken.has(code));
      sheet.appendRow([new Date(), lang, clean(p.page), slug, code, clean(name), clean(email), clean(phone), clean(p.city), people,
        whatsapp ? "yes" : "", clean(google), ed.start ? "yes" : "", "", held ? "held" : "", ""]);
      row = sheet.getLastRow();
    }
  } finally {
    lock.releaseLock();
  }

  // One registration per email per edition. Only a Google sign-in for that same email proves the
  // visitor owns it, so only then does the page get the code; anyone else just learns that the
  // code has gone to that inbox (again, at most once a day).
  if (old) {
    const r = old.r;
    if (google && google === email) {
      return json({ ok: true, existing: true, code: r[C.Code], name: String(r[C.Name]), email: email, people: Number(r[C.People]) || 1, whatsapp: r[C.WhatsApp] === "yes" && waReady() });
    }
    // Not on the day before it starts: the resend would use up that day's one message and push
    // out the day-before reminder.
    const dayBefore = ed.start && days(today, ed.start) === 1;
    let resent = false;
    if (String(r[C["Last sent"]]) !== today && !dayBefore && !stopped(r[C.Status]) && MailApp.getRemainingDailyQuota() > 0) {
      const res = send("registered", Object.assign(regOf(r), { whatsapp: false }), ed);
      if (res.mail) {
        resent = true;
        const sent = String(r[C.Sent]).split(",").filter(Boolean);
        record(sheet, old.row, r[C.Code], sent.includes("registered") ? sent : sent.concat("registered"), today, !!ed.start);
      }
    }
    return json({ ok: true, existing: true, email: email, resent: resent });
  }

  // Saved by now: a failed message must not fail the registration (the visitor would register
  // again). Whatever didn't go out, the hourly run sends later.
  // The reply says only what actually went out, so the page promises nothing more.
  let mailed = false, wa = false;
  if (!held && MailApp.getRemainingDailyQuota() > 0) {
    const res = send("registered", { code: code, name: name, email: email, phone: phone, people: people, lang: lang, whatsapp: whatsapp }, ed);
    mailed = res.mail;
    wa = res.wa;
    if (res.mail || res.wa) record(sheet, row, code, ["registered"], today);
  }
  return json({ ok: true, code: code, name: name, email: email, people: people, whatsapp: wa, mailed: mailed, held: held });
}

/** Counts registrations without Google sign-in per 10 minutes; true once past BURST_LIMIT. Call inside the lock. */
function burst() {
  const cache = CacheService.getScriptCache();
  const key = "burst-" + Math.floor(Date.now() / 600000);
  const n = Number(cache.get(key) || 0) + 1;
  cache.put(key, String(n), 900);
  return n > BURST_LIMIT;
}

/** A web address or email inside a name. Initials such as "R.K. Narayan", "S.Ramesh" or "K.Info Das" pass. */
function looksLikeLink(name) {
  const n = name.normalize("NFKC"); // a full-width "．" becomes "."
  return /:\/\/|www\.|@|[a-z0-9-]\.[a-z]{2,}\/|\.(com|net|org|in|io|xyz|biz|ly|link|online|shop|ru|cn)\b/i.test(n);
}

/** KU-MUM27-7F3K2: edition city and year, then five characters that can't be misread. */
function newCode(slug) {
  const parts = slug.split("-");
  const prefix = "KU-" + parts[0].slice(0, 3).toUpperCase() + String(parts[parts.length - 1]).slice(-2);
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let tail = "";
  for (let i = 0; i < 5; i++) tail += abc.charAt(Math.floor(Math.random() * abc.length));
  return prefix + "-" + tail;
}

/** The Google ID token's verified email and name, or null if it isn't valid for this site. */
function verifyGoogle(token) {
  if (!GOOGLE_CLIENT_ID) return null;
  try {
    const r = UrlFetchApp.fetch("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(token), { muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) return null;
    const t = JSON.parse(r.getContentText());
    const okIssuer = t.iss === "accounts.google.com" || t.iss === "https://accounts.google.com";
    if (t.aud !== GOOGLE_CLIENT_ID || !okIssuer || String(t.email_verified) !== "true" || Number(t.exp) * 1000 < Date.now()) return null;
    return { email: t.email, name: t.name || "" };
  } catch (err) {
    console.error(err);
    return null;
  }
}

/** Editions by slug, from the live site (cached for 30 minutes; `fresh` skips the cache). */
function editionMap(fresh) {
  const cache = CacheService.getScriptCache();
  const hit = !fresh && cache.get("editions");
  if (hit) return JSON.parse(hit);
  try {
    const r = UrlFetchApp.fetch(SITE_URL + "/data/editions.json", { muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) throw new Error("editions.json: HTTP " + r.getResponseCode());
    const map = {};
    for (const ed of JSON.parse(r.getContentText()).editions) map[ed.slug] = ed;
    const out = JSON.stringify(map);
    cache.put("editions", out, 1800);
    // The last good copy, for when the site doesn't answer. Script properties keep it with no
    // expiry (up to 9 KB a value); a longer list falls back to the cache, which keeps it 6 hours.
    if (out.length < 8500) PropertiesService.getScriptProperties().setProperty("EDITIONS_LAST", out);
    else cache.put("editions-last", out, 21600);
    return map;
  } catch (err) {
    // The site didn't answer: carry on with the last good copy rather than closing registration.
    console.error(err);
    const last = PropertiesService.getScriptProperties().getProperty("EDITIONS_LAST") || cache.get("editions-last");
    return last ? JSON.parse(last) : {};
  }
}

/* ───────────── Follow-ups (hourly trigger) ───────────── */

/** Run once after pasting the script: creates the hourly follow-up trigger and the Registrations tab. */
function setup() {
  ScriptApp.getProjectTriggers()
    .filter((t) => t.getHandlerFunction() === "followUps")
    .forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("followUps").timeBased().everyHours(1).create();
  secret();
  tab(REG_TAB, REG_COLS);
}

function followUps() {
  const hour = Number(Utilities.formatDate(new Date(), "Asia/Kolkata", "H"));
  if (hour < SEND_FROM_HOUR || hour >= SEND_UNTIL_HOUR) return;
  const sheet = SpreadsheetApp.getActive().getSheetByName(REG_TAB);
  if (!sheet || sheet.getLastRow() < 2) return;
  const eds = editionMap(true);
  const today = ymd(new Date());
  const startedAt = Date.now();
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, REG_COLS.length).getValues();

  for (let i = 0; i < rows.length; i++) {
    if (Date.now() - startedAt > 4.5 * 60 * 1000) break; // stay inside the 6-minute limit; the next run carries on
    const r = rows[i];
    if (!r[C.Code] || stopped(r[C.Status])) continue;
    // at most one message a day to each person, so two never land an hour apart
    if (String(r[C["Last sent"]]) === today) continue;
    const ed = eds[r[C.Edition]];
    if (!ed) continue;
    const sent = String(r[C.Sent]).split(",").filter(Boolean);
    const kind = due(ed, r, sent, today);
    if (!kind) continue;
    if (MailApp.getRemainingDailyQuota() < 1) break;
    const res = send(kind, regOf(r), ed);
    if (!res.mail && !res.wa) continue;
    // a confirmation sent after the dates were published already carries them
    record(sheet, i + 2, r[C.Code], sent.concat(kind), today, kind === "dates" || (kind === "registered" && !!ed.start));
  }
}

/** Which message, if any, this registration is due today. */
function due(ed, r, sent, today) {
  const toStart = ed.start ? days(today, ed.start) : null;
  const afterEnd = ed.end ? days(ed.end, today) : null;
  // a confirmation that didn't go out (mail quota, an error, a held row the team released), while the edition is still ahead
  if (!sent.includes("registered")) return afterEnd === null || afterEnd < 0 ? "registered" : null;
  if (toStart === null || afterEnd === null) return null;
  if (r[C["Dates known"]] !== "yes" && !sent.includes("dates") && toStart > 1) return "dates";
  // the week-before reminder only for people who registered more than a week ahead
  const t = new Date(r[C.Time]);
  const registered = isNaN(t.getTime()) ? null : ymd(t);
  if (registered && toStart >= 2 && toStart <= 7 && !sent.includes("week") && days(registered, ed.start) > 7) return "week";
  if (toStart === 1 && !sent.includes("day")) return "day";
  if (afterEnd >= 1 && afterEnd <= 3 && !sent.includes("thanks")) return "thanks";
  return null;
}

/** Status values that stop messages: unsubscribed, cancelled, held. */
function stopped(status) {
  return /^(unsub|cancel|held)/i.test(String(status).trim());
}

/** A sheet row as the person it describes. */
function regOf(r) {
  return {
    code: r[C.Code], name: String(r[C.Name]), email: String(r[C.Email]), phone: String(r[C.Phone]),
    people: Number(r[C.People]) || 1, lang: r[C.Language] === "en" ? "en" : "hi", whatsapp: r[C.WhatsApp] === "yes",
  };
}

/** Notes what was sent. Rows may have been sorted or deleted since they were read, so the code is checked first. */
function record(sheet, rowNum, code, sent, today, datesKnown) {
  if (sheet.getRange(rowNum, C.Code + 1).getValue() !== code) {
    const codes = sheet.getRange(2, C.Code + 1, Math.max(1, sheet.getLastRow() - 1), 1).getValues();
    const i = codes.findIndex((x) => x[0] === code);
    if (i < 0) return;
    rowNum = i + 2;
  }
  sheet.getRange(rowNum, C.Sent + 1).setValue(sent.join(","));
  sheet.getRange(rowNum, C["Last sent"] + 1).setValue(clean(today));
  if (datesKnown) sheet.getRange(rowNum, C["Dates known"] + 1).setValue("yes");
}

/* ───────────── Sending ───────────── */

/** Email, and WhatsApp when the person asked for it; a failed email doesn't stop the WhatsApp message. */
function send(kind, reg, ed) {
  const m = message(kind, reg, ed);
  let mail = false;
  try {
    MailApp.sendEmail({ to: reg.email, subject: m.subject, htmlBody: m.html, body: m.text, name: FROM_NAME, replyTo: REPLY_TO });
    mail = true;
  } catch (err) {
    console.error(err);
  }
  const wa = reg.whatsapp ? sendWhatsApp(kind, reg, m.values) : false;
  return { mail: mail, wa: wa };
}

/** True once WA_TOKEN and WA_PHONE_ID are in Script properties. */
function waReady() {
  const props = PropertiesService.getScriptProperties();
  return !!(props.getProperty("WA_TOKEN") && props.getProperty("WA_PHONE_ID"));
}

function sendWhatsApp(kind, reg, values) {
  const props = PropertiesService.getScriptProperties();
  const token = props.getProperty("WA_TOKEN");
  const phoneId = props.getProperty("WA_PHONE_ID");
  const tpl = WHATSAPP.templates[kind];
  const to = waNumber(reg.phone);
  if (!token || !phoneId || !tpl || !to) return false;
  try {
    const r = UrlFetchApp.fetch("https://graph.facebook.com/" + WHATSAPP.api + "/" + phoneId + "/messages", {
      method: "post",
      contentType: "application/json",
      headers: { Authorization: "Bearer " + token },
      muteHttpExceptions: true,
      payload: JSON.stringify({
        messaging_product: "whatsapp",
        to: to,
        type: "template",
        template: {
          name: tpl.name,
          language: { code: WHATSAPP.lang[reg.lang] },
          components: [{ type: "body", parameters: tpl.params.map((k) => ({ type: "text", text: String(values[k] || "-") })) }],
        },
      }),
    });
    if (r.getResponseCode() >= 300) console.error("WhatsApp " + kind + ": " + r.getContentText());
    return r.getResponseCode() < 300;
  } catch (err) {
    console.error(err);
    return false;
  }
}

/** Indian mobile numbers as WhatsApp wants them (91 and ten digits), or "" if it isn't one. */
function waNumber(phone) {
  let d = String(phone || "").replace(/\D/g, "");
  if (d.length === 11 && d.charAt(0) === "0") d = d.slice(1);
  if (d.length === 10) d = "91" + d;
  return /^91[6-9]\d{9}$/.test(d) ? d : "";
}

/** Subject, HTML and plain text for one kind of message, in the visitor's language. */
function message(kind, reg, ed) {
  const hi = reg.lang !== "en";
  const L = hi ? "hi" : "en";
  const soon = hi ? "घोषणा जल्द" : "to be announced";
  const edition = hi ? "किताब उत्सव " + ed.city.hi + " " + ed.year : "Kitab Utsav " + ed.city.en + " " + ed.year;
  const v = {
    name: reg.name, edition: edition, code: reg.code, url: ed.url[L],
    when: ed.when[L] || soon, venue: ed.venue ? ed.venue[L] : soon, time: ed.time ? ed.time[L] : soon,
    // the venue inside a sentence ("{{3}} at {{4}}"), for the WhatsApp templates
    place: ed.venue ? ed.venue[L] : hi ? "स्थान की घोषणा जल्द होगी" : "a venue to be announced",
  };
  const subject = {
    registered: hi ? "आपकी सीट पक्की: " + edition + " (कोड " + reg.code + ")" : "You're registered: " + edition + " (code " + reg.code + ")",
    dates: hi ? "तारीख़ें तय: " + edition + ", " + v.when : "Dates announced: " + edition + ", " + v.when,
    week: hi ? "एक हफ़्ता बाकी: " + edition : "One week to go: " + edition,
    day: hi ? "कल से: " + edition : "Starting tomorrow: " + edition,
    thanks: hi ? "धन्यवाद: " + edition : "Thank you: " + edition,
  }[kind];
  const intro = {
    registered: hi
      ? edition + " के लिए आपका पंजीकरण हो गया है।" + (ed.start ? "" : " तारीख़ें और स्थान तय होते ही हम आपको बताएँगे।")
      : "You're registered for " + edition + "." + (ed.start ? "" : " We'll let you know as soon as the dates and venue are set."),
    dates: hi
      ? edition + " की तारीख़ें तय हो गई हैं। आपका पंजीकरण पक्का है, बस तारीख़ें अपने कैलेंडर में जोड़ लें।"
      : "The dates for " + edition + " are set. Your registration stands; just add the dates to your calendar.",
    week: hi ? edition + " में अब एक हफ़्ता बाकी है। हम आपका इंतज़ार कर रहे हैं।" : edition + " is a week away. We look forward to seeing you.",
    day: hi ? edition + " कल से शुरू हो रहा है। प्रवेश के समय यह ईमेल या अपना कोड दिखाएँ।" : edition + " starts tomorrow. Show this email or your code at the entrance.",
    thanks: hi
      ? edition + " का हिस्सा बनने के लिए धन्यवाद। तस्वीरें और झलकियाँ जल्द वेबसाइट पर होंगी। अगले पड़ाव पर फिर मिलेंगे।"
      : "Thank you for being part of " + edition + ". Photos and highlights will be on the website soon. See you at the next stop.",
  }[kind];

  const rows = kind === "thanks" ? [] : [
    [hi ? "पंजीकरण कोड" : "Registration code", reg.code],
    [hi ? "लोग" : "People", String(reg.people)],
    [hi ? "तारीख़" : "Dates", v.when],
    [hi ? "समय" : "Time", v.time],
    [hi ? "स्थान" : "Venue", v.venue],
  ];
  const links = [[hi ? "संस्करण का पेज" : "Edition page", v.url]];
  if (ed.ics && kind !== "thanks") links.push([hi ? "कैलेंडर में जोड़ें" : "Add to calendar", ed.ics]);
  const unsub = unsubscribeUrl(reg.code);
  const hello = (hi ? "नमस्ते " : "Hello ") + reg.name + ",";
  const why = hi ? "आपको यह ईमेल इसलिए मिला क्योंकि आपने किताब उत्सव के लिए पंजीकरण किया।" : "You're getting this email because you registered for Kitab Utsav.";
  const stop = hi ? "आगे से ये ईमेल नहीं चाहिए" : "Stop these emails";

  const html =
    '<div style="max-width:560px;margin:0 auto;font-family:Arial,sans-serif;color:#0b2e63;line-height:1.6">' +
    '<div style="padding:18px 24px;border-radius:16px 16px 0 0;background:#de2026;color:#fff;font-size:20px;font-weight:bold">' + esc(hi ? "किताब उत्सव" : "Kitab Utsav") + "</div>" +
    '<div style="padding:24px;border-radius:0 0 16px 16px;background:#fbf0d9">' +
    "<p>" + esc(hello) + "</p><p>" + esc(intro) + "</p>" +
    (rows.length ? '<table style="width:100%;border-collapse:collapse;margin:16px 0;background:#fff;border-radius:12px">' +
      rows.map((x, i) => '<tr><td style="padding:10px 14px;color:#de2026;font-size:13px;font-weight:bold' + (i ? ";border-top:1px dashed #c9cfdb" : "") + '">' + esc(x[0]) +
        '</td><td style="padding:10px 14px;font-weight:bold' + (i ? ";border-top:1px dashed #c9cfdb" : "") + (i === 0 ? ";font-size:20px;letter-spacing:1px" : "") + '">' + esc(x[1]) + "</td></tr>").join("") +
      "</table>" : "") +
    "<p>" + links.map((x) => '<a href="' + esc(x[1]) + '" style="display:inline-block;margin:0 8px 8px 0;padding:10px 18px;border-radius:999px;background:#0b2e63;color:#fff;text-decoration:none;font-weight:bold">' + esc(x[0]) + "</a>").join("") + "</p>" +
    '<p style="margin-top:24px;font-size:12px;color:#55617a">' + esc(why) + (unsub ? ' <a href="' + esc(unsub) + '" style="color:#55617a">' + esc(stop) + "</a>" : "") + "</p>" +
    "</div></div>";
  const text = [hello, "", intro, ""]
    .concat(rows.length ? rows.map((x) => x[0] + ": " + x[1]).concat([""]) : [])
    .concat(links.map((x) => x[0] + ": " + x[1]), ["", why + (unsub ? " " + stop + ": " + unsub : "")])
    .join("\n");
  return { subject: subject, html: html, text: text, values: v };
}

/* ───────────── Unsubscribe ───────────── */

/** The web app's public /exec URL, or "" (then emails go out without an unsubscribe link). */
function webAppUrl() {
  if (WEB_APP_URL) return WEB_APP_URL;
  try {
    const u = ScriptApp.getService().getUrl();
    if (u && /\/exec$/.test(u)) return u; // never the /dev test URL, which recipients can't open
  } catch (err) {}
  console.warn("WEB_APP_URL is not set: emails go out without an unsubscribe link.");
  return "";
}

function unsubscribeUrl(code) {
  const base = webAppUrl();
  return base ? base + "?action=unsub&code=" + encodeURIComponent(code) + "&sig=" + sign(code) : "";
}

/**
 * The link in the email (GET) only shows a button; the button's POST unsubscribes. Mail scanners
 * that open every link in an email therefore can't unsubscribe anyone.
 */
function unsubscribe(q, confirmed) {
  const code = String(q.code || "");
  const valid = !!code && q.sig === sign(code);
  const broken = "<h2>यह लिंक काम नहीं कर रहा।</h2><p>This link didn't work. Reply to any of our emails and we'll take you off the list.</p>";
  let body = broken;
  if (valid && !confirmed) {
    body =
      "<h2>किताब उत्सव के ईमेल बंद करें?</h2><p>Stop Kitab Utsav emails about this registration? Your registration still stands.</p>" +
      '<form method="post" action="' + esc(webAppUrl()) + '" target="_top">' +
      '<input type="hidden" name="action" value="unsub"><input type="hidden" name="code" value="' + esc(code) + '"><input type="hidden" name="sig" value="' + esc(q.sig) + '">' +
      '<button type="submit" style="min-height:48px;padding:12px 24px;border:0;border-radius:999px;background:#0b2e63;color:#fff;font:bold 16px Arial,sans-serif;cursor:pointer">ईमेल बंद करें · Stop emails</button></form>';
  } else if (valid) {
    const sheet = SpreadsheetApp.getActive().getSheetByName(REG_TAB);
    if (sheet && sheet.getLastRow() > 1) {
      const codes = sheet.getRange(2, C.Code + 1, sheet.getLastRow() - 1, 1).getValues();
      const i = codes.findIndex((r) => r[0] === code);
      if (i >= 0) {
        sheet.getRange(i + 2, C.Status + 1).setValue("unsubscribed");
        body = "<h2>आगे से किताब उत्सव के ईमेल नहीं भेजे जाएँगे।</h2><p>You won't get any more Kitab Utsav emails about this registration. Your registration still stands.</p>";
      }
    }
  }
  return HtmlService.createHtmlOutput('<div style="font-family:Arial,sans-serif;color:#0b2e63;max-width:520px;margin:40px auto;padding:0 20px">' + body + "</div>")
    .setTitle("Kitab Utsav")
    .addMetaTag("viewport", "width=device-width, initial-scale=1");
}

/** A short signature, so only the link in the email can unsubscribe a code. */
function sign(code) {
  const bytes = Utilities.computeHmacSha256Signature(code, secret());
  return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, "").slice(0, 22);
}

function secret() {
  const props = PropertiesService.getScriptProperties();
  let s = props.getProperty("SECRET");
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); props.setProperty("SECRET", s); }
  return s;
}

/* ───────────── Helpers ───────────── */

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

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/** yyyy-mm-dd in India time. */
function ymd(d) {
  return Utilities.formatDate(d, "Asia/Kolkata", "yyyy-MM-dd");
}

/** Whole days from one yyyy-mm-dd to another. */
function days(from, to) {
  return Math.round((Date.parse(to + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / 864e5);
}

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
