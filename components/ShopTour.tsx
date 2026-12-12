"use client";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";

/** A little walk into the shop, under Comic of the month (Marc, 12 Dec): the street front → open the door →
 *  the room with the armchairs → click the shelf → a close-up of the shelf.
 *  Each picture sits on a "stage" the size of the picture itself, so the clickable spots (in % of the
 *  picture) stay on the door and on the shelf whatever the screen shape. */

type Img = { src: string; w: number; h: number; fx: number; fy: number };
const FRONT: Img = { src: "/img/shop-front.jpg", w: 1672, h: 941, fx: 0.6, fy: 0.5 };
const ROOM: Img = { src: "/img/shop-room.jpg", w: 2000, h: 1500, fx: 0.8, fy: 0.3 };
const SHELF: Img = { src: "/img/shelf-ladies.jpg", w: 2400, h: 1800, fx: 0.5, fy: 0.55 };
// Where things are, in % of the picture: the door in the front picture, the right-hand shelf in the room.
const DOOR = { l: 56.2, t: 26.6, w: 8.7, h: 52.3 };
const SPOT = { x: 72, y: 40 };

type Scene = "front" | "opening" | "entering" | "room" | "zooming" | "shelf";

/** Size and place a picture so it covers the box, like object-fit: cover with an object-position. */
function cover(img: Img, box: { w: number; h: number }): CSSProperties {
  if (!box.w || !box.h) return { width: "100%", aspectRatio: `${img.w} / ${img.h}` };
  const s = Math.max(box.w / img.w, box.h / img.h);
  const w = img.w * s, h = img.h * s;
  return { width: w, height: h, left: (box.w - w) * img.fx, top: (box.h - h) * img.fy };
}

export function ShopTour({ lang }: { lang: string }) {
  const sl = lang === "sl";
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [scene, setScene] = useState<Scene>("front");
  const timers = useRef<number[]>([]);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // Load the inside pictures early, so the door opens onto a room and not onto a blank.
  useEffect(() => { [ROOM.src, SHELF.src].forEach(s => { const i = new Image(); i.src = s; }); }, []);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const later = (ms: number, s: Scene) => timers.current.push(window.setTimeout(() => setScene(s), ms));
  const calm = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const open = () => {
    if (calm()) return setScene("room");
    setScene("opening"); later(850, "entering"); later(1650, "room");
  };
  const look = () => {
    if (calm()) return setScene("shelf");
    setScene("zooming"); later(900, "shelf");
  };
  const back = () => { timers.current.forEach(clearTimeout); setScene("front"); };

  const outside = scene === "front" || scene === "opening" || scene === "entering";
  const inRoom = scene === "room" || scene === "zooming";
  const doorOrigin = `${DOOR.l + DOOR.w / 2}% ${DOOR.t + DOOR.h / 2}%`;

  return (
    <section className="space tour" aria-label={sl ? "Sprehod po striparni" : "A walk into the shop"}>
      <div className="tour-box" ref={box} data-scene={scene}>
        {/* 1 · the street */}
        <div className={`tour-layer ${outside ? "on" : ""}`} aria-hidden={!outside}>
          <div className="tour-stage" style={{ ...cover(FRONT, size), transformOrigin: doorOrigin }} data-zoom={scene === "entering" ? "door" : undefined}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={FRONT.src} alt={sl ? "Pročelje Striparne Stripolis na Poljanski 11" : "The front of Striparna Stripolis at Poljanska 11"} />
            <div className="tour-doorway" style={{ left: `${DOOR.l}%`, top: `${DOOR.t}%`, width: `${DOOR.w}%`, height: `${DOOR.h}%` }}>
              <span className="tour-door" style={{
                backgroundImage: `url(${FRONT.src})`,
                backgroundSize: `${(100 / DOOR.w) * 100}% ${(100 / DOOR.h) * 100}%`,
                backgroundPosition: `${(DOOR.l / (100 - DOOR.w)) * 100}% ${(DOOR.t / (100 - DOOR.h)) * 100}%`,
              }} />
            </div>
            <button className="tour-spot door" style={{ left: `${DOOR.l + DOOR.w / 2}%`, top: `${DOOR.t + DOOR.h * 0.55}%` }}
              onClick={open} disabled={scene !== "front"} tabIndex={scene === "front" ? 0 : -1}>
              {sl ? "Odpri vrata" : "Open the door"}
            </button>
          </div>
        </div>

        {/* 2 · the room with the armchairs */}
        <div className={`tour-layer ${inRoom ? "on" : ""}`} aria-hidden={!inRoom}>
          <div className="tour-stage" style={{ ...cover(ROOM, size), transformOrigin: `${SPOT.x}% ${SPOT.y}%` }} data-zoom={scene === "zooming" ? "shelf" : undefined}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={ROOM.src} alt={sl ? "Notranjost striparne: police s stripi in fotelji" : "Inside the shop: shelves of comics and armchairs"} loading="lazy" />
            <button className="tour-spot shelf" style={{ left: `${SPOT.x}%`, top: `${SPOT.y}%` }}
              onClick={look} disabled={scene !== "room"} tabIndex={scene === "room" ? 0 : -1}>
              {sl ? "Poglej polico" : "Look at the shelf"}
            </button>
          </div>
        </div>

        {/* 3 · the shelf, close up */}
        <div className={`tour-layer ${scene === "shelf" ? "on" : ""}`} aria-hidden={scene !== "shelf"}>
          <div className="tour-stage" style={cover(SHELF, size)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={SHELF.src} alt={sl ? "Polica s stripi v Striparni Stripolis" : "A shelf of comics at Striparna Stripolis"} loading="lazy" />
          </div>
        </div>

        <div className="tour-cap wrap">
          <span className="eyebrow">{sl ? "Striparna" : "The shop"}{scene === "room" ? (sl ? " · notri" : " · inside") : scene === "shelf" ? (sl ? " · na polici" : " · on the shelf") : ""}</span>
          <b>Poljanska 11, Ljubljana</b>
          {scene !== "front" && scene !== "opening" && scene !== "entering" && (
            <button className="tour-back" onClick={back}>↺ {sl ? "Nazaj na ulico" : "Back to the street"}</button>
          )}
        </div>
      </div>
    </section>
  );
}
