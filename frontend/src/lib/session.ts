/**
 * Called when the server rejects a request with 401 (token expired or revoked).
 * Signs the member out and sends them to the sign-in screen with a notice,
 * instead of leaving pages full of errors. Sign-in requests are ignored.
 */
let redirecting = false;
export function handleUnauthorized(url: string) {
  if (redirecting || !localStorage.getItem("plu_token")) return;
  if (/\/auth\//.test(url)) return;
  redirecting = true;
  localStorage.removeItem("plu_token");
  localStorage.removeItem("plu_member");
  navigator.serviceWorker?.controller?.postMessage({ type: "CLEAR_USER_CACHE" });
  window.location.assign("/?expired=1");
}
