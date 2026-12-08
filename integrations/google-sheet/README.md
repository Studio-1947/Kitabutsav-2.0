# Website forms and registrations → Google Sheet

One Google Apps Script, [`Code.gs`](./Code.gs), receives everything the website collects and writes it into a Google Sheet that the team owns. There is no server, and it costs nothing apart from WhatsApp messages, if you turn those on.

| On the site | Sheet tab | What happens |
|---|---|---|
| City invite form (About page, "अगला पड़ाव: आपका शहर") | City invites | A row is added (plus an optional email to the team) |
| Partnership form (Partners page) | Partnerships | A row is added (plus an optional email to the team) |
| City poll (About page) | Poll | A row is added; the site shows the counts |
| Registration, "मेरी सीट बुक करें" (/register/) | Registrations | A row with a code; a confirmation email (and WhatsApp), then follow-ups |

## Before setup

`formsEndpoint` in `src/site.config.ts` stays `null` until the script is deployed. While it is `null`:
- the forms and the registration page open the visitor's mail app with a filled-in email to `contactEmail` (also in `src/site.config.ts`);
- the poll records nothing; it tells the visitor that voting opens soon.

## 1. The sheet and the script (about 10 minutes, once)

1. Sign in with the Google account that should own the entries, such as the Rajkamal or Kitab Utsav account. Registration emails are sent from this account, so for a real edition use a **Google Workspace** account: a personal Gmail account can send only about 100 emails a day (see "Gmail limits" below).
2. Create a new Google Sheet, named for example "Kitab Utsav website entries".
3. In the sheet, open **Extensions → Apps Script**. Delete the sample code and paste in the whole of `Code.gs`.
4. Check the settings at the top of the script:
   - `SITE_URL`: the live website, for example `https://kitabutsav.rajkamalprakashan.com`.
   - `REPLY_TO`: where replies to registration emails go.
   - `NOTIFY_EMAIL` (optional): an address that gets an email for every city invite and partnership enquiry.
5. Save. Then, in the function menu at the top, pick **`setup`** and click **Run**, and allow the permissions it asks for. This creates the Registrations tab and an hourly timer for the follow-up messages.
6. Click **Deploy → New deployment**:
   - Type: **Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**

   Click **Deploy** and copy the **Web app URL**. It ends in `/exec`.
7. Paste that URL in two places:
   - In the script, into `WEB_APP_URL`. This is used for the unsubscribe links in emails. Save, then **Deploy → Manage deployments → Edit → Version: New version → Deploy**.
   - On the site, into `formsEndpoint` in `src/site.config.ts`. Then rebuild and deploy the site.

## 2. Google sign-in (optional, about 10 minutes)

The registration page can offer "Continue with Google", which fills in the visitor's name and a verified email.

1. Go to [Google Cloud Console](https://console.cloud.google.com/) with the same Google account and create a project, for example "Kitab Utsav website".
2. Open **Google Auth Platform** (in older consoles: APIs & Services → OAuth consent screen):
   - **Branding:** app name "Kitab Utsav", a support email, and the site's domain.
   - **Audience:** user type **External**, then **Publish app**. Only the basic name and email scopes are used, so no review is needed.
3. Go to **Clients → Create client** (older consoles: Credentials → Create credentials → OAuth client ID):
   - Application type: **Web application**
   - Authorised JavaScript origins: the live site (`https://kitabutsav.rajkamalprakashan.com`) and, for testing, both `http://localhost` and `http://localhost:4321`.
4. Copy the **Client ID**. It ends in `.apps.googleusercontent.com`. Paste it into:
   - `googleClientId` in `src/site.config.ts`, then rebuild the site;
   - `GOOGLE_CLIENT_ID` in `Code.gs`, then deploy a new version as in step 7 above.

The script checks every Google sign-in with Google before it trusts the email. A sign-in made for another site is ignored, and the email the visitor typed is used instead, without the "verified" mark.

## 3. WhatsApp (optional; paid per message)

Until this is set up, registrations get email only. The form still asks visitors whether they want WhatsApp updates, and the sheet records the answer, so you can start sending later.

1. You need a **Meta Business account** with **WhatsApp Business Platform (Cloud API)** and a verified phone number. Follow Meta's "Get started" guide for the Cloud API.
2. In WhatsApp Manager, create these **message templates** (category **Utility**), each in **Hindi (hi)** and **English (en)**. The names must match the `WHATSAPP` setting in `Code.gs`, and the `{{n}}` placeholders must stay in this order:

   | Template | Placeholders | Hindi | English |
   |---|---|---|---|
   | `ku_registered` | name, edition, dates, code | नमस्ते {{1}}, {{2}} के लिए आपका पंजीकरण हो गया है। तारीख़: {{3}}। आपका पंजीकरण कोड: {{4}}। प्रवेश के समय यह कोड दिखाएँ। | Hello {{1}}, you're registered for {{2}}. Dates: {{3}}. Your registration code: {{4}}. Show this code at the entrance. |
   | `ku_dates` | name, edition, dates, venue | नमस्ते {{1}}, {{2}} की तारीख़ें तय हो गई हैं: {{3}}, {{4}}। मिलते हैं! | Hello {{1}}, the dates for {{2}} are set: {{3}} at {{4}}. See you there! |
   | `ku_reminder_week` | name, edition, dates, venue | नमस्ते {{1}}, {{2}} में अब एक हफ़्ता बाकी है: {{3}}, {{4}}। हम आपका इंतज़ार कर रहे हैं। | Hello {{1}}, {{2}} is a week away: {{3}} at {{4}}. We look forward to seeing you. |
   | `ku_reminder_day` | name, edition, venue, time | नमस्ते {{1}}, {{2}} कल से शुरू हो रहा है, {{3}} में, {{4}}। प्रवेश के समय अपना कोड दिखाएँ। | Hello {{1}}, {{2}} starts tomorrow at {{3}}, {{4}}. Show your code at the entrance. |
   | `ku_thanks` | name, edition, page link | नमस्ते {{1}}, {{2}} का हिस्सा बनने के लिए धन्यवाद! तस्वीरें और झलकियाँ: {{3}} अगले पड़ाव पर फिर मिलेंगे। | Hello {{1}}, thank you for being part of {{2}}! Photos and highlights: {{3}} See you at the next stop. |

   Meta rejects a template that starts or ends with a placeholder, so keep the closing sentences. When an edition has dates but no venue yet, {{4}} in `ku_dates` and `ku_reminder_week` reads "स्थान की घोषणा जल्द होगी" / "a venue to be announced".

3. In the Apps Script editor, open **Project Settings → Script properties** and add:
   - `WA_TOKEN`: a permanent access token (from a System User in Meta Business Settings). Never paste it into the code.
   - `WA_PHONE_ID`: the **Phone number ID** from the WhatsApp Cloud API setup page.
4. Check `WHATSAPP.api` at the top of `Code.gs` (the Graph API version, for example `v21.0`). Meta retires each version about two years after its release; set it to a current one from Meta's Graph API changelog, then deploy a new version.

WhatsApp goes only to visitors who ticked the WhatsApp box and gave an Indian mobile number. The registration page promises a WhatsApp message only when both are true and WhatsApp is set up.

**Who can see the token.** Anyone with edit access to the Sheet can open the script and read its Script properties, `WA_TOKEN` included. Give edit access only to the people who run the registrations; others can have view access.

## What gets sent, and when

| Message | When |
|---|---|
| Confirmation (code, dates, venue) | Right after registering |
| Dates announced | When an edition gets its dates on the website, to people who registered before that |
| A week before | 7 to 2 days before, only to people who registered more than a week ahead |
| The day before | The day before it starts |
| Thank you | 1 to 3 days after it ends |

- **Sending hours.** Follow-ups go out only between 9 am and 8 pm India time, on the hourly timer, and each one is sent only once. The **Sent** column records what each person has received, and **Last sent** the day of the last message.
- **One message a day.** Nobody gets two messages on the same day. If the dates are announced six days ahead, the week-before reminder follows the next day; someone who registers the day before gets the confirmation and no separate day-before reminder.
- **A confirmation that didn't go out** (mail limit reached, an error) goes out on the next hourly run, up to the end of the edition. Rows the team adds by hand get one too; type `registered` in Sent to skip it.
- **Dates come from the site.** They are read from the live site's `/data/editions.json`, which is built from `src/data/editions.ts`. Publish the dates on the site, and the reminders follow.
- **Unsubscribe.** Every email has an "unsubscribe" link. It opens a page with a "Stop emails" button, and pressing the button writes `unsubscribed` in the **Status** column. (The button is there because some office mail systems open every link in an email to scan it.) You can also type `unsubscribed` or `cancelled` in Status yourself to stop messages to someone. Other notes in Status are fine.
- **One registration per email per edition.** Registering again with the same email doesn't show the code on the page, because anyone could type someone else's email. Instead the code is emailed to that address again (at most once a day). A visitor who signs in with Google as that same email sees their code straight away. On the day before the edition starts the code isn't re-sent (the day-before reminder carries it), and the page says the code is in the email already sent.
- **Held registrations.** If more than 40 registrations without Google sign-in arrive within 10 minutes (`BURST_LIMIT`), it is probably a script. On festival days, when a QR code at the venue can bring in many real registrations at once, raise `BURST_LIMIT` (to 200, say) and deploy a new version; lower it again afterwards. The extra rows are still saved, with `held` in Status, and get no email. Look them over: delete the junk, and clear the Status cell of real ones; their confirmation then goes out on the next hourly run.
- **Names.** A name that contains a web address or an email is refused, because the name opens every message sent from the team's account.
- **When registration closes.** When the site marks another edition as the open one, or the day after the edition ends, whichever comes first.
- **Gmail limits.** A normal Google account can send about 100 emails a day; a Google Workspace account about 1,500. Confirmations that miss the limit go out on a later run. Reminders for one particular day (the day before) are lost if the limit runs out that day, so use a Workspace account for a real edition.

## Changing the script later

After editing `Code.gs`, use **Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy**. That keeps the same URL. A *new* deployment would give a new URL, which would then need to go into `site.config.ts` and `WEB_APP_URL` again.

## Good to know

- **Spam.** Every form has a hidden field that people never see. Entries that fill it in are dropped.
- **Formulas and numbers.** Every entry is stored as the text typed. Something that starts with `=`, `+`, `-` or `@` never becomes a formula, and a phone number keeps its leading 0.
- **Poll counts.** The counts on the site are cached for a minute.
- **One vote per browser.** The site allows one vote per browser, but a determined person can vote again from another browser. Treat the poll as a signal of interest, not a ballot.
- **Privacy.** The sheet holds names, emails and phone numbers. Share it only with the people who follow up. Registration asks for consent to use the details for Kitab Utsav updates only. A privacy policy page on the site is still recommended.
