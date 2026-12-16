import type { Highlight } from "@/lib/events";

/**
 * The highlighted event on the home page (Marc, 16 Dec 2026): the event starred in Admin → Events.
 * Title, short text, photo, date and time come from the event; it always happens in the shop, so no place is asked for.
 * Marc chose "ticket" (16 Dec); "poster" and "panel" were the other two options and are kept for later.
 */
export type HighlightLook = "poster" | "ticket" | "panel";

export function HighlightEvent({ e, lang, look = "ticket", photo }: { e: Highlight; lang: "sl" | "en"; look?: HighlightLook; photo?: string }) {
  const en = lang === "en";
  const title = (en ? e.title_en || e.title_sl : e.title_sl || e.title_en).trim();
  const text = (en ? e.body_en || e.body_sl : e.body_sl || e.body_en).trim();
  const img = photo ?? (e.has_image ? `/img/e/${e.id}?v=${e.image_v}` : "");
  const d = new Date(e.date + "T12:00:00Z");
  const loc = en ? "en-GB" : "sl-SI";
  const weekday = d.toLocaleDateString(loc, { weekday: "long", timeZone: "UTC" });
  const wd = d.toLocaleDateString(loc, { weekday: "short", timeZone: "UTC" }).replace(".", "");
  const month = d.toLocaleDateString(loc, { month: "long", timeZone: "UTC" });
  const mon = d.toLocaleDateString(loc, { month: "short", timeZone: "UTC" }).replace(".", "");
  const day = d.getUTCDate();
  const label = en ? "Event of the month" : "Dogodek meseca";
  const where = "Striparna Stripolis · Poljanska 11";
  const longDate = en ? `${weekday} ${day} ${month}` : `${weekday}, ${day}. ${month}`;
  // Add to Google Calendar: no data leaves the site, it's just a link. Two hours long when a time is given.
  const tm = e.time.match(/^(\d{1,2})[:.](\d{2})/);
  const stamp = e.date.replace(/-/g, "");
  const dates = tm
    ? `${stamp}T${tm[1].padStart(2, "0")}${tm[2]}00/${stamp}T${String(Math.min(23, Number(tm[1]) + 2)).padStart(2, "0")}${tm[2]}00`
    : `${stamp}/${stamp}`;
  const cal = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${dates}&ctz=Europe/Ljubljana&location=${encodeURIComponent("Striparna Stripolis, Poljanska cesta 11, 1000 Ljubljana")}&details=${encodeURIComponent(text)}`;
  const calLabel = en ? "Add to calendar" : "V koledar";
  const free = en ? "Come along, we'll be in the shop" : "Pridi, smo v štacuni";

  if (look === "ticket") return (
    <section className="hl hl-ticket band" aria-label={label}>
      <div className="wrap">
        <article className={`hl-tk${img ? "" : " nophoto"}`}>
          <div className="hl-stub">
            <span className="hl-wd">{wd}</span>
            <b className="hl-day">{day}</b>
            <span className="hl-mon">{mon}</span>
            {e.time && <span className="hl-time">{e.time}</span>}
          </div>
          {img && <div className="hl-photo"><img src={img} alt="" loading="lazy" /></div>}
          <div className="hl-copy">
            <span className="eyebrow">{label}</span>
            <h2>{title}</h2>
            {text && <p>{text}</p>}
            <div className="hl-foot"><a className="btn pink" href={cal} target="_blank" rel="noopener">{calLabel} +</a><span className="hl-where">{where}</span></div>
          </div>
        </article>
      </div>
    </section>
  );

  if (look === "panel") return (
    <section className="hl hl-panel band" aria-label={label}>
      <div className="wrap">
        <div className="hl-art">
          {img ? <img src={img} alt="" loading="lazy" /> : <div className="hl-noimg" />}
          <span className="hl-sticker"><b>{day}</b><span>{mon}</span>{e.time && <span>{e.time}</span>}</span>
        </div>
        <div className="hl-copy">
          <span className="hl-bubble">{label}!</span>
          <h2>{title}</h2>
          <p className="hl-when">{longDate}{e.time ? ` · ${e.time}` : ""}</p>
          {text && <p>{text}</p>}
          <div className="hl-foot"><a className="btn" href={cal} target="_blank" rel="noopener">{calLabel} +</a><span className="hl-where">{free}</span></div>
        </div>
      </div>
    </section>
  );

  return (
    <section className="hl hl-poster band" aria-label={label}>
      <div className="wrap">
        {img && <div className="hl-photo"><img src={img} alt="" loading="lazy" /></div>}
        <div className="hl-copy">
          <span className="eyebrow">{label}</span>
          <p className="hl-date"><span>{wd}</span> {day}. {mon}{e.time && <em>{e.time}</em>}</p>
          <h2>{title}</h2>
          {text && <p className="hl-text">{text}</p>}
          <div className="hl-foot"><a className="btn pink" href={cal} target="_blank" rel="noopener">{calLabel} +</a><span className="hl-where">{where}</span></div>
        </div>
      </div>
    </section>
  );
}
