/**
 * /data/editions.json: edition facts for the registration script (integrations/google-sheet/Code.gs),
 * which reads it to check which edition is open, to write confirmation and reminder messages, and
 * to know when reminders fall due. Built from src/data/editions.ts, so the site stays the one
 * source: publish new dates on the site and the reminders follow.
 */
import type { APIRoute } from "astro";
import { editions } from "../../data/editions";
import { registerEdition } from "../../lib/seat";
import { formatRange, formatTime, localePath } from "../../i18n";

export const GET: APIRoute = ({ site }) => {
  const out = editions.map((e) => ({
    slug: e.slug,
    open: registerEdition?.slug === e.slug,
    city: e.city,
    year: e.year,
    start: e.start,
    end: e.end,
    when: { hi: formatRange(e, "hi"), en: formatRange(e, "en") },
    time: e.startTime && e.endTime
      ? { hi: `${formatTime(e.startTime, "hi")} से ${formatTime(e.endTime, "hi")} तक`, en: `${formatTime(e.startTime, "en")} to ${formatTime(e.endTime, "en")}` }
      : null,
    venue: e.venue ?? null,
    url: { hi: new URL(localePath("hi", `/editions/${e.slug}/`), site).href, en: new URL(localePath("en", `/editions/${e.slug}/`), site).href },
    ics: e.start && e.end ? new URL(`/ics/${e.slug}.ics`, site).href : null,
  }));
  return new Response(JSON.stringify({ editions: out }), { headers: { "Content-Type": "application/json; charset=utf-8" } });
};
