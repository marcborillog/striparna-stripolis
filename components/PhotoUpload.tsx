"use client";
import { useRef, useState } from "react";

/** Take or pick a photo, shrink it in the browser (max 1000 px), then submit it as a data URL. */
export function PhotoUpload({ id, action, label, back }: { id: number; action: (f: FormData) => void; label: string; back?: string }) {
  const form = useRef<HTMLFormElement>(null);
  const hidden = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const pick = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    const img = await createImageBitmap(file);
    const k = Math.min(1, 1000 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    hidden.current!.value = c.toDataURL("image/jpeg", 0.82);
    form.current!.requestSubmit();
  };
  return (
    <form action={action} ref={form} style={{ display: "inline" }}>
      <input type="hidden" name="id" value={id} />{back && <input type="hidden" name="back" value={back} />}
      <input type="hidden" name="photo" ref={hidden} />
      <label className="sbtn" style={{ cursor: "pointer" }}>
        {busy ? "…" : label}
        <input type="file" accept="image/*" capture="environment" hidden onChange={e => pick(e.target.files?.[0])} />
      </label>
    </form>
  );
}
