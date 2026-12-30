import { trackEvent } from "./monitor.js";
import { toast } from "./toast.js";

/** The text to put back on undo. Only read when the browser needs no prompt for it. */
async function clipboardText() {
  try {
    const { state } = await navigator.permissions.query({ name: "clipboard-read" });
    return state === "granted" ? await navigator.clipboard.readText() : "";
  } catch {
    return "";
  }
}

async function copyLink(url) {
  const previous = await clipboardText();
  try {
    await navigator.clipboard.writeText(url);
  } catch {
    // Without permission to copy, the address can still be copied by hand.
    prompt("Copy this link", url);
    return;
  }
  toast("Link copied", { label: "Undo", run: () => navigator.clipboard.writeText(previous) });
}

/** Shares this page with the system's own menu, or copies its address. */
export async function shareLink() {
  const meta = (property) => document.querySelector(`meta[property="og:${property}"]`).content;
  const url = meta("url");
  if (navigator.share) {
    try {
      await navigator.share({ title: meta("title"), url });
      trackEvent(`share${location.pathname}`);
      return;
    } catch (error) {
      if (error.name === "AbortError") return;
    }
  }
  await copyLink(url);
  trackEvent(`share${location.pathname}`);
}
