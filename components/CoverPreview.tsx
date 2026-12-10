"use client";
import { useEffect, useState } from "react";
import { Cover } from "./Cover";

/** The cover on the left of the product form, following the image URL field as it's typed or filled. */
export function CoverPreview({ src, title, author }: { src: string; title: string; author: string }) {
  const [v, setV] = useState({ src, title, author });
  useEffect(() => {
    const form = document.querySelector<HTMLFormElement>("form.frm");
    if (!form) return;
    const read = () => {
      const g = (n: string) => (form.elements.namedItem(n) as HTMLInputElement | null)?.value.trim() || "";
      setV({ src: g("image_url"), title: g("title") || "?", author: g("author") });
    };
    form.addEventListener("input", read);
    form.addEventListener("change", read);
    return () => { form.removeEventListener("input", read); form.removeEventListener("change", read); };
  }, []);
  return <Cover key={v.src} src={v.src} title={v.title} author={v.author} />;
}
