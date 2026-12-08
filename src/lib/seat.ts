/**
 * "Book my seat": where every such button goes (header, home, footer, edition pages).
 * `bookSeatUrl` (outside ticketing) wins when set; otherwise the site's own registration page
 * while an edition is coming up, else the featured edition's page.
 */
import { bookSeatUrl } from "../site.config";
import { nextEdition, featuredEdition, type Edition } from "../data/editions";
import { localePath, type Lang } from "../i18n";

/** The edition people can register for right now: the next one, if any. */
export const registerEdition: Edition | null = nextEdition;

export const seatIsExternal = !!bookSeatUrl;

export function seatHref(lang: Lang): string {
  if (bookSeatUrl) return bookSeatUrl;
  return registerEdition ? localePath(lang, "/register/") : localePath(lang, `/editions/${featuredEdition.slug}/`);
}

/** Link attributes for a "Book my seat" anchor (outside ticketing opens in a new tab). */
export const seatAttrs = seatIsExternal ? { target: "_blank", rel: "noopener" } : {};
