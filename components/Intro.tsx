"use client";
import { coverSrc } from "@/lib/covers";
import { useEffect, useRef } from "react";
import { LogoWord } from "./LogoWord";

/**
 * Opening screen (idea from Marc, adapted from a loader he liked): pink screen, a counter 000→100
 * bottom right, covers from our shelf shuffling in the middle and the Stripolis wordmark revealed
 * left to right. Then the screen slides up. Once per browser session; never with reduced motion.
 * The inline script in the layout adds `no-intro` to <html> before paint when it should not show,
 * so a returning visitor never sees a flash of it.
 */
export function Intro({ covers }: { covers: string[] }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const html = document.documentElement;
    const el = root.current;
    if (!el || html.classList.contains("no-intro")) { html.classList.add("loaded"); return; }
    let alive = true;
    const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
    const stack = el.querySelector<HTMLElement>(".ld-stack")!;
    const word = el.querySelector<HTMLElement>(".ld-word")!;
    const n = el.querySelector<HTMLElement>(".ld-n")!;
    let imgs = Array.from(stack.querySelectorAll("img"));
    (async () => {
      await Promise.race([Promise.all(imgs.map(i => i.decode().catch(() => {}))), wait(1500)]);
      if (!alive) return;
      // Leave out covers that did not load in time or are a tiny placeholder (no empty frames in the pile)
      imgs.filter(i => !i.complete || i.naturalWidth < 60).forEach(i => i.remove());
      imgs = imgs.filter(i => i.isConnected);
      const duration = 2200, t0 = performance.now();
      let k = -1;
      await new Promise<void>(done => {
        const step = (now: number) => {
          if (!alive) return done();
          const p = Math.min(1, (now - t0) / duration), e = 1 - Math.pow(1 - p, 2);
          n.textContent = String(Math.round(e * 100)).padStart(3, "0");
          word.style.clipPath = `inset(0 ${100 - e * 100}% 0 0)`;
          const j = Math.min(imgs.length - 1, Math.floor(p * imgs.length * 1.05));
          if (j !== k && imgs[j]) {
            k = j;
            imgs[j].style.transform = `rotate(${(Math.random() * 16 - 8).toFixed(1)}deg) scale(${(0.92 + Math.random() * 0.16).toFixed(2)})`;
            imgs[j].style.zIndex = String(j + 1);
            imgs[j].classList.add("on");
          }
          if (p < 1) requestAnimationFrame(step); else done();
        };
        requestAnimationFrame(step);
      });
      stack.classList.add("gone");
      await wait(600);
      el.classList.add("out");
      html.classList.add("loaded");
      try { sessionStorage.setItem("intro", "1"); } catch {}
      await wait(1300);
      el.style.display = "none";
    })();
    return () => { alive = false; html.classList.add("loaded"); };
  }, []);

  return (
    <div id="loader" ref={root} aria-hidden="true">
      <div className="ld-center">
        <div className="ld-word"><LogoWord /></div>
        <div className="ld-stack">
          {covers.map(src => <img key={src} src={coverSrc(src)} alt="" decoding="async" />)}
        </div>
      </div>
      <div className="ld-count"><span className="ld-n">000</span></div>
      {/* Credit (Marc, 15 Dec 2026). */}
      <a className="ld-credit" href="https://marcborillo.com/developer" target="_blank" rel="noopener" tabIndex={-1}>Website designed by Marc Borillo</a>
    </div>
  );
}

/** Runs in <head> before paint: skip the intro for returning visitors (this session), reduced motion and non-home pages. */
// The intro plays only the very first time someone comes to the website (Marc, 14 Dec 2026): not when changing language
// or moving between pages, not on a later visit, and not for someone logged in to the admin (the layout adds "no-intro").
// Whatever page they arrive on, it counts as "seen", so switching language later never starts it.
export const introGate = `try{var d=document.documentElement,seen=localStorage.getItem("intro-seen")||sessionStorage.getItem("intro");try{localStorage.setItem("intro-seen","1");sessionStorage.setItem("intro","1")}catch(e){}if(seen||d.classList.contains("no-intro")||!/^\\/(sl|en)?\\/?$/.test(location.pathname)||matchMedia("(prefers-reduced-motion: reduce)").matches)d.classList.add("no-intro")}catch(e){document.documentElement.classList.add("no-intro")}`;
