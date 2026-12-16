import type { Highlight } from "@/lib/events";

/**
 * The highlighted event on the home page (Marc, 16 Dec 2026): the event starred in Admin → Events, shown under the
 * comic of the month. Logo-red band with white text (never red on black), the event's picture pinned up whole like a
 * flyer (event pictures are often posters with text, so it is never cropped), the date in Post on an ink tag.
 * Title, short text, picture, date and time come from the event; it always happens in the shop, so no place is asked for.
 */
export function HighlightEvent({ e, lang, photo }: { e: Highlight; lang: "sl" | "en"; photo?: string }) {
  const en = lang === "en";
  const title = (en ? e.title_en || e.title_sl : e.title_sl || e.title_en).trim();
  // The short text, as paragraphs; a "📍 address" line is left out (it is always the shop, the address sits under the button).
  const paras = (en ? e.body_en || e.body_sl : e.body_sl || e.body_en).replace(/\r/g, "")
    .split(/\n\s*\n/).map(p => p.trim()).filter(p => p && !/^📍/.test(p));
  const img = photo ?? (e.has_image ? `/img/e/${e.id}?v=${e.image_v}` : "");
  const d = new Date(e.date + "T12:00:00Z");
  const loc = en ? "en-GB" : "sl-SI";
  const weekday = d.toLocaleDateString(loc, { weekday: "long", timeZone: "UTC" });
  const month = d.toLocaleDateString(loc, { month: "long", timeZone: "UTC" });
  const day = d.getUTCDate();
  const when = en ? `${weekday} ${day} ${month}` : `${weekday}, ${day}. ${month}`;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Ljubljana" }) === e.date;
  const label = today ? (en ? "Today at the shop!" : "Danes v štacuni!") : (en ? "Next at the shop" : "Naslednji dogodek v štacuni");
  // Add to Google Calendar: just a link, nothing leaves the site. Two hours long when a time is given, else all day.
  const tm = e.time.match(/^(\d{1,2})[:.](\d{2})/);
  const stamp = e.date.replace(/-/g, "");
  const next = new Date(d.getTime() + 864e5).toISOString().slice(0, 10).replace(/-/g, "");
  const dates = tm
    ? `${stamp}T${tm[1].padStart(2, "0")}${tm[2]}00/${stamp}T${String(Math.min(23, Number(tm[1]) + 2)).padStart(2, "0")}${tm[2]}00`
    : `${stamp}/${next}`;
  const cal = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${dates}&ctz=Europe/Ljubljana`
    + `&location=${encodeURIComponent("Striparna Stripolis, Poljanska cesta 11, 1000 Ljubljana")}&details=${encodeURIComponent(paras.join("\n\n"))}`;

  return (
    <section className={`hl${img ? "" : " noimg"}`} aria-label={label}>
      <div className="wrap">
        {img && <figure className="hl-flyer"><img src={img} alt={title} loading="lazy" /></figure>}
        <div className="hl-copy">
          <span className="hl-label">{label}</span>
          <h2>{title}</h2>
          <p className="hl-when">{when}{e.time && <> · {e.time}</>}</p>
          <div className="hl-text">{paras.map((p, i) => <p key={i}>{p}</p>)}</div>
          <div className="hl-foot">
            <a className="hl-cal" href={cal} target="_blank" rel="noopener">{en ? "Add to calendar" : "Dodaj v koledar"} +</a>
            <span className="hl-where">Poljanska 11 · Ljubljana</span>
          </div>
        </div>
      </div>
    </section>
  );
}
