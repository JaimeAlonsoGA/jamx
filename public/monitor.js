/**
 * Anonymous counts and browser errors, sent to GoatCounter without cookies,
 * storage or third-party scripts. README.md lists everything that is measured.
 */
const MAX_ERRORS = 5;
const site = document.body.dataset.goatcounter;
const isEnabled = site && location.hostname !== "localhost" && !navigator.webdriver;
let errorsSent = 0;

function send(params) {
  if (!isEnabled) return;
  const query = new URLSearchParams({ ...params, rnd: Math.random().toString(36).slice(2, 7) });
  navigator.sendBeacon(`https://${site}.goatcounter.com/count?${query}`);
}

export function trackEvent(name) {
  send({ p: name, e: "true" });
}

export function trackError(error, place = location.pathname) {
  if (errorsSent >= MAX_ERRORS) return;
  errorsSent += 1;
  const message = String(error?.message ?? error).slice(0, 200);
  send({ p: `error: ${message}`, t: place, e: "true" });
}

function fileOf(url) {
  return URL.canParse(url) ? new URL(url).pathname : location.pathname;
}

export function startMonitor() {
  send({ p: location.pathname, t: document.title, r: document.referrer, s: screen.width });

  // Capture also hears images, styles and scripts that do not load.
  addEventListener(
    "error",
    (event) => {
      const source = event.target?.src ?? event.target?.href;
      if (source) trackError(`Did not load ${fileOf(source)}`);
      else trackError(event.message, `${fileOf(event.filename)}:${event.lineno}`);
    },
    true
  );
  addEventListener("unhandledrejection", (event) => trackError(event.reason));

  document.addEventListener("click", (event) => {
    const link = event.target.closest("[data-track]");
    if (link) trackEvent(`open/${link.dataset.track}`);
  });
}
