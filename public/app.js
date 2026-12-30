import { startMonitor, trackError } from "./monitor.js";
import { shareLink } from "./share-link.js";

/** Older shared links choose artists with /music?a=<id>,<id>. */
function filterArtists() {
  const cards = [...document.querySelectorAll("[data-artist]")];
  const params = new URLSearchParams(location.search);
  const wanted = (params.get("a") ?? params.get("artist") ?? params.get("artists") ?? "").toLowerCase().split(/[|,]/);
  const chosen = cards.filter((card) => wanted.includes(card.dataset.artist));
  if (!chosen.length || cards.length === 1) return;
  if (chosen.length === 1) {
    location.replace(`/${chosen[0].dataset.artist}`);
    return;
  }
  for (const card of cards) card.hidden = !chosen.includes(card);
}

async function openImagePicker(id) {
  const artists = JSON.parse(document.querySelector("#artists").textContent);
  const { pickImage } = await import("./share-image.js");
  await pickImage(artists.find((artist) => artist.id === id));
}

/** Without connection, a cover that was never seen leaves no broken picture. */
function hideBrokenCovers() {
  for (const cover of document.querySelectorAll(".cover")) {
    const hide = () => (cover.hidden = true);
    if (cover.complete && cover.currentSrc && !cover.naturalWidth) hide();
    else cover.addEventListener("error", hide);
  }
}

startMonitor();
filterArtists();
hideBrokenCovers();

document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-share-link], [data-share-image]");
  if (!button) return;
  const id = button.dataset.shareImage;
  (id ? openImagePicker(id) : shareLink()).catch(trackError);
});

navigator.serviceWorker?.register("/sw.js").catch(trackError);
