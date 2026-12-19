export function internalPath(value: string) {
  if (!value.startsWith("/") || value.startsWith("//") || /[\\\x00-\x20\x7f]|%0[ad]|%5c/i.test(value)) {
    return null;
  }
  try {
    const base = "https://droidfield.invalid";
    const url = new URL(value, base);
    if (url.origin !== base) return null;
    return url.pathname + url.search + url.hash;
  } catch {
    return null;
  }
}

export function redirectDestination(value: string) {
  const safe = internalPath(value);
  if (!safe) return null;
  const path = safe.split(/[?#]/)[0];
  if (/^\/(?:_next|api|admin)(?:\/|$)/i.test(path)) return null;
  return safe;
}
