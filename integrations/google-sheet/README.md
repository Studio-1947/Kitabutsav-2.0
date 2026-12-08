# Website forms → Google Sheet

The city invite form (About page, "अगला पड़ाव: आपका शहर"), the partnership form (Partners page) and the city poll send their entries to a Google Apps Script. The script writes each entry into a Google Sheet that the team owns. There is no server and no cost.

Until this is set up, `formsEndpoint` in `src/site.config.ts` is `null`. In that state:
- the forms open the visitor's mail app with a filled-in email to `org.email`;
- the poll records nothing; it tells the visitor that voting opens soon and gives the email address.

## Setup (about 5 minutes, once)

1. Sign in with the Google account that should own the entries, such as the Rajkamal or Kitab Utsav account.
2. Create a new Google Sheet, named for example "Kitab Utsav website entries".
3. In the sheet, open **Extensions → Apps Script**. Delete the sample code and paste in the whole of [`Code.gs`](./Code.gs).
4. Optional: to get an email for every city invite and partnership enquiry, set `NOTIFY_EMAIL` at the top of the script to an address.
5. Save, then **Deploy → New deployment**:
   - Type: **Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**

   Click **Deploy**, allow the permissions it asks for, and copy the **Web app URL**. It ends in `/exec`.
6. Paste that URL into `src/site.config.ts`:
   ```ts
   export const formsEndpoint: string | null = "https://script.google.com/macros/s/…/exec";
   ```
   Then rebuild and deploy the site.

The tabs **City invites**, **Partnerships** and **Poll** are created automatically, each with a header row, the first time an entry arrives.

## Changing the script later

After editing `Code.gs`, use **Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy**. That keeps the same URL. A *new* deployment would give a new URL, which would then need to go into `site.config.ts` again.

## Good to know

- **Spam.** Every form has a hidden field that people never see. Entries that fill it in are dropped.
- **Formulas and numbers.** Every entry is stored as the text typed. Something that starts with `=`, `+`, `-` or `@` never becomes a formula, and a phone number keeps its leading 0.
- **Poll counts.** The counts on the site are cached for a minute.
- **Before setup.** Until the script is deployed, the poll tells visitors that voting opens soon and gives the email address, and nothing is stored.
- **One vote per browser.** The site allows one vote per browser, but a determined person can vote again from another browser. Treat the poll as a signal of interest, not a ballot.
- **Privacy.** The sheet holds names and phone numbers or emails. Share it only with the people who follow up on invites.
