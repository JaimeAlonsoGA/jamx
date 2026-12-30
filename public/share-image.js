/** Images of an artist to share: cover, story and tracklist. */
import { trackError, trackEvent } from "./monitor.js";
import { toast } from "./toast.js";

const WIDTH = 1080;
const STORY_HEIGHT = 1920;
const FOREGROUND = "#f5f5f5";
const MUTED = "rgba(245, 245, 245, 0.55)";
const MAX_TRACKS = 12;

const font = (weight, size) => `${weight} ${size}px Inter, system-ui, sans-serif`;
const rgb = ([r, g, b], scale = 1) => `rgb(${r * scale} ${g * scale} ${b * scale})`;

async function loadImage(src) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

function createCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return { canvas, ctx: canvas.getContext("2d") };
}

/** Draws the image so that it fills the box, cropping what does not fit. */
function drawFilled(ctx, image, x, y, width, height) {
  const scale = Math.max(width / image.width, height / image.height);
  const w = width / scale;
  const h = height / scale;
  ctx.drawImage(image, (image.width - w) / 2, (image.height - h) / 2, w, h, x, y, width, height);
}

function averageColor(image) {
  const { ctx } = createCanvas(8, 8);
  ctx.drawImage(image, 0, 0, 8, 8);
  const { data } = ctx.getImageData(0, 0, 8, 8);
  return [0, 1, 2].map((channel) => {
    let sum = 0;
    for (let i = channel; i < data.length; i += 4) sum += data[i];
    return Math.round(sum / (data.length / 4));
  });
}

function truncate(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let end = text.length;
  while (end > 1 && ctx.measureText(`${text.slice(0, end)}…`).width > maxWidth) end -= 1;
  return `${text.slice(0, end)}…`;
}

function drawCover(_artist, cover) {
  const { canvas, ctx } = createCanvas(WIDTH, WIDTH);
  drawFilled(ctx, cover, 0, 0, WIDTH, WIDTH);
  return canvas;
}

function drawStory(_artist, cover) {
  const { canvas, ctx } = createCanvas(WIDTH, STORY_HEIGHT);
  // Enlarging a tiny copy blurs it. Safari does not have ctx.filter.
  const tiny = createCanvas(9, 16);
  drawFilled(tiny.ctx, cover, 0, 0, 9, 16);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(tiny.canvas, 0, 0, WIDTH, STORY_HEIGHT);
  ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
  ctx.fillRect(0, 0, WIDTH, STORY_HEIGHT);
  drawFilled(ctx, cover, 0, (STORY_HEIGHT - WIDTH) / 2, WIDTH, WIDTH);
  return canvas;
}

function drawTracklist(artist, cover) {
  const { canvas, ctx } = createCanvas(WIDTH, STORY_HEIGHT);
  const tint = averageColor(cover);
  const margin = 88;
  const coverY = 128;
  const coverSize = 280;
  const textX = margin + coverSize + 48;
  const textWidth = WIDTH - textX - margin;

  const background = ctx.createLinearGradient(0, 0, 0, STORY_HEIGHT);
  background.addColorStop(0, rgb(tint, 0.24));
  background.addColorStop(0.5, "#0a0a0a");
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, WIDTH, STORY_HEIGHT);

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(margin, coverY, coverSize, coverSize, 28);
  ctx.clip();
  drawFilled(ctx, cover, margin, coverY, coverSize, coverSize);
  ctx.restore();

  ctx.textBaseline = "top";
  ctx.fillStyle = FOREGROUND;
  ctx.font = font(700, 56);
  ctx.fillText(truncate(ctx, artist.name, textWidth), textX, coverY + 88);
  ctx.fillStyle = MUTED;
  ctx.font = font(600, 32);
  ctx.fillText(truncate(ctx, artist.album, textWidth), textX, coverY + 168);

  ctx.fillStyle = rgb(tint);
  ctx.fillRect(margin, coverY + coverSize + 72, 64, 6);

  const tracks = artist.tracks.slice(0, MAX_TRACKS);
  tracks.forEach((track, i) => {
    const y = coverY + coverSize + 128 + i * 88;
    ctx.fillStyle = MUTED;
    ctx.font = font(600, 28);
    ctx.fillText(String(i + 1).padStart(2, "0"), margin, y + 4);
    ctx.fillStyle = FOREGROUND;
    ctx.font = font(600, 36);
    ctx.fillText(truncate(ctx, track, WIDTH - margin * 2 - 80), margin + 80, y);
  });
  return canvas;
}

const FORMATS = [
  { id: "cover", label: "Cover", draw: drawCover },
  { id: "story", label: "Story", draw: drawStory },
  { id: "tracklist", label: "Tracklist", draw: drawTracklist },
];

function download(file) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  toast("Image saved");
}

async function shareCanvas(canvas, artist, format) {
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
  if (!blob) throw new Error("The image could not be made");
  const file = new File([blob], `${artist.id}-${format.id}.jpg`, { type: "image/jpeg" });

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      if (error.name === "AbortError") return;
      download(file);
    }
  } else {
    download(file);
  }
  trackEvent(`share-image/${artist.id}/${format.id}`);
}

function createDialog() {
  const dialog = document.createElement("dialog");
  dialog.className = "sheet";
  dialog.setAttribute("aria-labelledby", "sheet-title");
  dialog.innerHTML = `
    <div class="sheet-head">
      <h2 id="sheet-title">Share image</h2>
      <button type="button" class="icon-button" aria-label="Close">
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
      </button>
    </div>
    <div class="formats"></div>`;
  dialog.querySelector(".icon-button").addEventListener("click", () => dialog.close());
  // The dialog has no padding of its own, so only the backdrop hits it directly.
  dialog.addEventListener("click", (event) => event.target === dialog && dialog.close());
  dialog.addEventListener("close", () => dialog.remove());
  document.body.append(dialog);
  return dialog;
}

/** Shows the images of an artist; the chosen one is shared, or saved where that is not possible. */
export async function pickImage(artist) {
  let cover;
  try {
    [cover] = await Promise.all([loadImage(artist.image), document.fonts.load(font(700, 56))]);
  } catch (error) {
    toast("The image did not load. Try again.");
    trackError(error);
    return;
  }

  const dialog = createDialog();
  const buttons = FORMATS.map((format) => {
    const canvas = format.draw(artist, cover);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "format";
    button.append(canvas, format.label);
    button.addEventListener("click", async () => {
      dialog.close();
      try {
        await shareCanvas(canvas, artist, format);
      } catch (error) {
        toast("The image could not be shared");
        trackError(error);
      }
    });
    return button;
  });
  dialog.querySelector(".formats").append(...buttons);
  dialog.showModal();
}
