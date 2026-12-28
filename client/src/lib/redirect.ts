export function callbackDestination(origin: string, next: string | null) {
  const fallback = new URL("/lessons", origin);
  if (!next?.startsWith("/") || next.startsWith("//")) return fallback;
  try {
    const url = new URL(next, origin);
    return url.origin === origin ? url : fallback;
  } catch {
    return fallback;
  }
}
