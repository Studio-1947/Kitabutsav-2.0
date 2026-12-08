/**
 * Kitab Utsav's vision in the words of Rajkamal Prakashan's managing director, with a photo, on the
 * About page (after the opening paragraph). The block stays hidden while `mdQuote` is null.
 * Waiting on the client: the quote in Hindi (and English), the name, the title, and a portrait
 * photo (at least 800px wide) saved into public/about/, e.g. "/about/md.webp".
 */
import type { L10n } from "./editions";

export interface Quote { quote: L10n; name: L10n; role: L10n; photo?: string }

export const mdQuote: Quote | null = null;
