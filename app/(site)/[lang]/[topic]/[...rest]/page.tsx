import { notFound } from "next/navigation";

/** Any deeper address that doesn't exist (old links): our own 404 page, in the right language. */
export default function Missing() { notFound(); }
