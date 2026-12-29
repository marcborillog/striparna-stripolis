export async function register() {}
// Server errors in full in the host's logs (the browser only gets a digest).
export async function onRequestError(err: unknown, request: { path: string }) {
  const e = err as Error & { digest?: string };
  console.error("[request error]", request.path, e?.digest, e?.message, e?.stack?.split("\n").slice(0, 8).join(" | "));
}
