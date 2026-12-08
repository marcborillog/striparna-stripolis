import { redirect } from "next/navigation";

// Folded into the Money page (simplified admin, Dec 2026).
export default function Gone() {
  redirect("/admin#settings");
}
