/**
 * "Which city next?" poll (About page, #invite).
 *
 * DRAFT LIST, for the festival team to check: large Hindi-reading cities Kitab Utsav has not
 * visited yet. Prayagraj and Thiruvananthapuram are left out because they are being added as
 * editions. Keep it to about a dozen. Visitors can also type in any other city.
 * `key` is what the Google Sheet records: keep it stable once votes come in.
 */
import type { L10n } from "./editions";

export interface PollCity { key: string; name: L10n }

export const pollCities: PollCity[] = [
  { key: "jaipur", name: { hi: "जयपुर", en: "Jaipur" } },
  { key: "delhi", name: { hi: "दिल्ली", en: "Delhi" } },
  { key: "ranchi", name: { hi: "राँची", en: "Ranchi" } },
  { key: "raipur", name: { hi: "रायपुर", en: "Raipur" } },
  { key: "dehradun", name: { hi: "देहरादून", en: "Dehradun" } },
  { key: "kolkata", name: { hi: "कोलकाता", en: "Kolkata" } },
  { key: "gwalior", name: { hi: "ग्वालियर", en: "Gwalior" } },
  { key: "kanpur", name: { hi: "कानपुर", en: "Kanpur" } },
  { key: "jodhpur", name: { hi: "जोधपुर", en: "Jodhpur" } },
  { key: "nagpur", name: { hi: "नागपुर", en: "Nagpur" } },
  { key: "agra", name: { hi: "आगरा", en: "Agra" } },
  { key: "hyderabad", name: { hi: "हैदराबाद", en: "Hyderabad" } },
];
