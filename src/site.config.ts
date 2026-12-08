/**
 * Site-wide settings. Change `site` in astro.config.mjs (or set SITE_URL) to the real domain
 * before deploying: canonical URLs, hreflang links, the sitemap and structured data use it.
 */
export const org = {
  name: "Rajkamal Prakashan",
  legalName: "Rajkamal Prakashan Pvt. Ltd.",
  url: "https://www.rajkamalprakashan.com",
  logo: "https://www.rajkamalprakashan.com/rajkamal-prakashan-logo-512.png",
  email: "info@rajkamalprakashan.com",
  phones: [
    { label: "011 4263 8228", tel: "+911142638228" },
    { label: "+91 98102 81912", tel: "+919810281912" },
  ],
  /** WhatsApp chat for visitor questions (header button): the mobile number above, digits only. */
  whatsapp: "919810281912",
  address: {
    streetAddress: "1-B, Netaji Subhash Marg, Daryaganj",
    addressLocality: "New Delhi",
    addressRegion: "Delhi",
    postalCode: "110002",
    addressCountry: "IN",
  },
  /** The same address in Hindi, for the footer on Hindi pages (structured data keeps the English). */
  addressHi: { streetAddress: "1-बी, नेताजी सुभाष मार्ग, दरियागंज", addressLocality: "नई दिल्ली" },
  searchUrl: "https://www.rajkamalprakashan.com/search",
};

/**
 * The inbox visitors write to: every mail link, the form fallbacks and the footer. Rajkamal's main
 * inbox for now; switch it to "contact@kitabutsav.org" once that mailbox exists (and set REPLY_TO
 * in integrations/google-sheet/Code.gs to match). The organisation's structured data keeps `org.email`.
 */
export const contactEmail: string = org.email;

/**
 * Where "Book my seat" goes. While null it opens the site's own registration page (/register/)
 * for the next edition (src/lib/seat.ts). Set an absolute URL only to send people to an outside
 * ticketing page instead.
 */
export const bookSeatUrl: string | null = null;

/**
 * Google sign-in on the registration page: the OAuth web client ID from Google Cloud
 * (integrations/google-sheet/README.md, "Google sign-in"); it ends in .apps.googleusercontent.com.
 * The same ID goes into Code.gs as GOOGLE_CLIENT_ID. While null, the page has no Google button
 * and people type their name and email.
 */
export const googleClientId: string | null = null;

/**
 * The sponsorship presentation (a PDF in public/, e.g. "/files/kitab-utsav-sponsorship.pdf", or a
 * full link). While null, the Partners page shows no "presentation" button.
 */
export const sponsorDeck: string | null = null;

/**
 * Where the city form, the partnership form and the city poll send their entries: the URL of the
 * Google Apps Script web app in integrations/google-sheet/ (ends in /exec), which writes each entry
 * into the team's Google Sheet. While null, the forms open a filled-in email to `contactEmail`
 * instead, and the poll records nothing (it says voting opens soon). Set it before launch.
 */
export const formsEndpoint: string | null = null;

/** Kitab Utsav's own channels. */
export const festivalSocial = [
  { name: "Instagram", handle: "@kitab.utsav", url: "https://www.instagram.com/kitab.utsav/" },
  { name: "Facebook", handle: "@kitabutsav", url: "https://www.facebook.com/kitabutsav" },
];

/** Rajkamal group channels (same as the store footer). */
export const groupSocial = {
  rajkamal: [
    ["YouTube", "https://www.youtube.com/@RajkamalBooks"],
    ["Instagram", "https://www.instagram.com/rajkamalbooks"],
    ["Facebook", "https://www.facebook.com/RajkamalPrakashanSamooh"],
    ["X", "https://x.com/RajkamalBooks"],
    ["LinkedIn", "https://in.linkedin.com/company/rajkamalbooks"],
    ["Threads", "https://www.threads.com/@rajkamalbooks"],
  ],
  radhakrishna: [
    ["Instagram", "https://www.instagram.com/radhakrishnaprakashan"],
    ["Facebook", "https://www.facebook.com/RadhakrishnaPrakashan"],
    ["X", "https://x.com/RadhakrishnaPub"],
  ],
  lokbharti: [
    ["Instagram", "https://www.instagram.com/lokbhartiprakashan"],
    ["Facebook", "https://www.facebook.com/LokbhartiBooks"],
    ["X", "https://x.com/LokbhartiBooks"],
  ],
  urdu: [
    ["Instagram", "https://www.instagram.com/rajkamalurdu"],
    ["Facebook", "https://www.facebook.com/rajkamalurdu"],
    ["X", "https://x.com/RajkamalUrdu"],
  ],
} as const;

/**
 * Official Kitab Utsav logo. Drop the file into public/brand/ and set the path, e.g.
 * "/brand/kitab-utsav-logo.svg". While null, the site draws a typographic lockup in the
 * campaign colours instead (src/components/Wordmark.astro).
 */
export const festivalLogo: string | null = null;

/** Edition partners shown on posters ("साथ"). Add the remaining partner when confirmed. */
export const partners = {
  "bareilly-2026": ["Windermere Theatre", "Speaking Tiger"],
} as Record<string, string[]>;
