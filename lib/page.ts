import { notFound } from "next/navigation";
import { isLang } from "./i18n";
import { getAnnouncement, shopStatus } from "./data";
import type { Lang } from "./types";

export async function pageBase(params: Promise<{ lang: string }>) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const [status, announcement] = await Promise.all([shopStatus(), getAnnouncement(lang)]);
  return { lang: lang as Lang, ...status, announcement };
}
