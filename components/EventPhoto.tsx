"use client";
import { useEffect, useRef, useState } from "react";

/** Photo field inside a form: shrinks the picked image in the browser (max 1200 px) into a hidden data URL. */
export function EventPhoto({ label, has }: { label: string; has?: boolean }) {
  const hidden = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<"" | "busy" | "ok">("");
  // After the form is saved React resets it: forget the picked photo too, so it never carries over to the next event.
  useEffect(() => {
    const form = hidden.current?.form;
    const clear = () => { if (hidden.current) hidden.current.value = ""; setState(""); };
    const later = () => setTimeout(clear, 0); // after React has read the form data
    form?.addEventListener("reset", clear);
    form?.addEventListener("submit", later);
    return () => { form?.removeEventListener("reset", clear); form?.removeEventListener("submit", later); };
  }, []);
  const pick = async (file?: File) => {
    if (!file) return;
    setState("busy");
    const img = await createImageBitmap(file);
    const k = Math.min(1, 1200 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    hidden.current!.value = c.toDataURL("image/jpeg", 0.82);
    setState("ok");
  };
  return (
    <label className="sbtn" style={{ cursor: "pointer" }}>
      <input type="hidden" name="photo" ref={hidden} />
      {state === "busy" ? "…" : state === "ok" ? `✓ ${label}` : has ? `${label} ↺` : label}
      <input type="file" accept="image/*" hidden onChange={e => pick(e.target.files?.[0])} />
    </label>
  );
}
