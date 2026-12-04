/** Full page load, used when in-app navigation stalls. Kept separate so tests can stub it. */
export function hardNavigate(url: string) {
  window.location.assign(url);
}
