"use client";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { HOME, type HomeTexts } from "@/lib/content/home";

/** A walk into the shop, under Comic of the month (Marc, 12 Dec).
 *  Street → the door swings open and the real room shows through the doorway → we move through the door into
 *  the room, where an invitation to come by appears (Marc, 14 Dec: no shelf close-up any more).
 *  The doorway is a hole cut in the street picture, with the room picture behind it, so going in is one
 *  continuous move and not a jump between photos. Every picture sits on a stage the size of the picture,
 *  so the door and the shelf (given in % of their picture) stay where they are on any screen. */

type Img = { src: string; w: number; h: number; fx: number; fy: number };
const FRONT: Img = { src: "/img/shop-front.jpg", w: 1672, h: 941, fx: 0.6, fy: 0.45 };
const ROOM: Img = { src: "/img/shop-room.jpg", w: 2000, h: 1500, fx: 0.8, fy: 0.3 };
// In % of the picture: the door leaf in the street picture.
const DOOR = { l: 56.25, t: 26.7, w: 8.6, h: 52.1 };

type Scene = "front" | "opening" | "room";
type Box = { w: number; h: number };
type Fit = { w: number; h: number; left: number; top: number };

/** Where a picture lands when it covers the box (object-fit: cover, with its own object-position). */
function fit(img: Img, box: Box): Fit {
  const s = Math.max(box.w / img.w, box.h / img.h) || 1;
  const w = img.w * s, h = img.h * s;
  return { w, h, left: (box.w - w) * img.fx, top: (box.h - h) * img.fy };
}
const px = (f: Fit): CSSProperties => ({ width: f.w, height: f.h, left: f.left, top: f.top });
/** Background (or mask) size and position that show exactly the rect r (in % of the picture) inside an element of that rect. */
const crop = (r: { l: number; t: number; w: number; h: number }) => ({
  size: `${(100 / r.w) * 100}% ${(100 / r.h) * 100}%`,
  pos: `${(r.l / (100 - r.w)) * 100}% ${(r.t / (100 - r.h)) * 100}%`,
});

/** frame: inside the Visit page, in place of the photo (Marc, 18 Dec): framed like the photo, and "Hours" points down the page. */
export function ShopTour({ lang, texts, frame, hoursHref }: { lang: string; texts?: HomeTexts; frame?: boolean; hoursHref?: string }) {
  const x = texts ?? HOME[lang === "sl" ? "sl" : "en"];
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<Box>({ w: 0, h: 0 });
  const [scene, setScene] = useState<Scene>("front");
  const [round, setRound] = useState(0); // a new round puts everything back on the street, without animating backwards
  const [ready, setReady] = useState(false);
  const timers = useRef<number[]>([]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setBox({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // Decode the room picture before the door can open, so it never opens onto a blank.
  useEffect(() => {
    let live = true;
    const i = new Image(); i.src = ROOM.src;
    i.decode().catch(() => {}).then(() => live && setReady(true));
    return () => { live = false; };
  }, []);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const at = (ms: number, s: Scene) => timers.current.push(window.setTimeout(() => setScene(s), ms));
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const open = () => { if (scene !== "front") return; if (calm()) return setScene("room"); setScene("opening"); at(2100, "room"); };
  const back = () => { timers.current.forEach(clearTimeout); timers.current = []; setScene("front"); setRound(r => r + 1); };

  // Geometry, in pixels of the box.
  const f = fit(FRONT, box), r = fit(ROOM, box);
  const door = { x: f.left + f.w * (DOOR.l + DOOR.w / 2) / 100, y: f.top + f.h * (DOOR.t + DOOR.h / 2) / 100, w: f.w * DOOR.w / 100, h: f.h * DOOR.h / 100 };
  // Far enough through the doorway that its edges have left the screen.
  const through = Math.max(box.w / Math.max(door.w, 1), box.h / Math.max(door.h, 1)) * 1.35;

  const doorCrop = crop(DOOR);
  const outside = scene === "front" || scene === "opening";
  const inside = scene !== "front";

  return (
    <section className={`space tour${frame ? " tour-frame" : ""}`} aria-label={x.tourLabel}>
      <div className="tour-box" ref={ref} data-scene={scene} style={{ ["--door-x" as string]: `${door.x}px`, ["--door-y" as string]: `${door.y}px` }}>
        {box.w > 0 && (<div className="tour-layers" key={round}>
          {/* The room: behind the street picture from the start, seen through the doorway, then all around us. */}
          <div className="tour-layer tour-room" style={{ transformOrigin: `${door.x}px ${door.y}px` }}>
            <div className="tour-stage" style={px(r)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ROOM.src} alt={x.tourRoomAlt} />
            </div>
          </div>

          {/* The street, with the doorway cut out of it. */}
          <div className="tour-layer tour-front" aria-hidden={!outside} style={{ transformOrigin: `${door.x}px ${door.y}px`, ["--through" as string]: through }}>
            <div className="tour-stage" style={px(f)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={FRONT.src} alt={x.tourFrontAlt}
                style={{ WebkitMaskImage: "linear-gradient(#000,#000), linear-gradient(#000,#000)", maskImage: "linear-gradient(#000,#000), linear-gradient(#000,#000)",
                  WebkitMaskSize: `100% 100%, ${DOOR.w}% ${DOOR.h}%`, maskSize: `100% 100%, ${DOOR.w}% ${DOOR.h}%`,
                  WebkitMaskPosition: `0 0, ${(DOOR.l / (100 - DOOR.w)) * 100}% ${(DOOR.t / (100 - DOOR.h)) * 100}%`, maskPosition: `0 0, ${(DOOR.l / (100 - DOOR.w)) * 100}% ${(DOOR.t / (100 - DOOR.h)) * 100}%`,
                  WebkitMaskRepeat: "no-repeat", maskRepeat: "no-repeat", WebkitMaskComposite: "xor", maskComposite: "exclude" } as CSSProperties} />
              <button className="tour-doorway" onClick={open} disabled={!ready} tabIndex={scene === "front" ? 0 : -1} aria-label={x.tourOpen}
                style={{ left: `${DOOR.l}%`, top: `${DOOR.t}%`, width: `${DOOR.w}%`, height: `${DOOR.h}%` }}>
                <span className="tour-leaf" style={{ backgroundImage: `url(${FRONT.src})`, backgroundSize: doorCrop.size, backgroundPosition: doorCrop.pos }}>
                  <span className="tour-leaf-edge" />
                </span>
              </button>
              <span className="tour-glow" style={{ left: `${DOOR.l + DOOR.w / 2}%`, top: `${DOOR.t + DOOR.h}%` }} />
            </div>
            <button className="tour-tag door" onClick={open} disabled={!ready} tabIndex={-1} aria-hidden="true"
              style={{ left: door.x, top: Math.min(door.y + door.h * 0.18, box.h - 40) }}>
              {x.tourOpen}
            </button>
          </div>

        </div>)}

        {/* Inside, an invitation to come by (Marc, 13–14 Dec). */}
        <div className="tour-invite" role="note">
          <h3>{x.tourInviteTitle}</h3>
          <p>{x.tourInviteBefore} <b>{x.tourInviteAddress}</b>{/^[,.]/.test(x.tourInviteAfter) ? "" : " "}{x.tourInviteAfter}</p>
          <div className="tour-invite-ctas">
            <a className="btn" href="https://maps.google.com/?q=Poljanska+cesta+11,+Ljubljana" target="_blank" rel="noreferrer" tabIndex={scene === "room" ? 0 : -1}>{x.tourDirections} →</a>
            <a className="btn ghost" href={hoursHref || `/${lang}/visit`} tabIndex={scene === "room" ? 0 : -1}>{x.tourHours}</a>
          </div>
        </div>

        <div className={`tour-cap${frame ? "" : " wrap"}`}>
          <span className="eyebrow">{x.tourEyebrow}{scene === "room" ? x.tourInside : ""}</span>
          {scene !== "room" && <b>Poljanska 11, Ljubljana</b>}
          {inside && scene !== "opening" && <button className="tour-back" onClick={back}>↺ {x.tourBack}</button>}
        </div>
      </div>
    </section>
  );
}
