/** Full page load, used when in-app navigation stalls. Kept separate so tests can stub it. */
export function hardNavigate(url: string) {
  window.location.assign(url);
}

/**
 * Navigates in-app, and if the address still doesn't match `url` shortly after (navigation
 * stalled, as seen inside the editor preview), loads `url` directly so a click is never lost.
 */
export function navigateOrLoad(go: () => unknown, url: string, wait = 700, load = hardNavigate) {
  void Promise.resolve(go()).catch((e: unknown) => console.error("[nav] failed", e));
  window.setTimeout(() => {
    const target = new URL(url, window.location.href);
    const here = window.location;
    if (here.pathname === target.pathname && here.search === target.search) return;
    console.warn("[nav] stalled, loading directly", url);
    load(target.toString());
  }, wait);
}
