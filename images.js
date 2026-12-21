// Photo helpers: load a photo, remove its background, and shrink it for saving.

// The background-removal library is downloaded from a CDN (a public file server)
// the first time it is needed, so the app itself stays small and opens fast.
const REMOVER_URL =
  "https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.7.0/dist/index.mjs";

const WORK_SIZE = 1024;     // longest side, in pixels, of the photo we hand to the remover
const TARGET_BYTES = 100 * 1024; // aim for about 100 KB per saved photo
const START_SIZE = 640;     // longest side we try first when saving

// ---------- small canvas helpers ----------
// A canvas is an invisible drawing surface the browser uses to resize and edit pictures.

function loadImage(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("That photo could not be opened.")); };
    img.src = url;
  });
}

function drawScaled(source, maxSide) {
  const width = source.naturalWidth || source.width;
  const height = source.naturalHeight || source.height;
  const scale = Math.min(1, maxSide / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  canvas.getContext("2d").drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

// Cuts away the empty see-through border so the clothing fills the picture.
function trimTransparentEdges(canvas) {
  const { width, height } = canvas;
  const pixels = canvas.getContext("2d").getImageData(0, 0, width, height).data;
  let top = height, left = width, right = -1, bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // Every pixel is 4 numbers (red, green, blue, alpha); alpha is how solid it is.
      if (pixels[(y * width + x) * 4 + 3] > 12) {
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }
  }
  if (right < left) return canvas; // nothing visible: leave it alone
  const out = document.createElement("canvas");
  out.width = right - left + 1;
  out.height = bottom - top + 1;
  out.getContext("2d").drawImage(canvas, left, top, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

// ---------- the three steps used by the Add item screen ----------

// Step 1: open the chosen photo and make it a sensible working size.
// Phone photos are huge; a smaller copy is faster and uses far less memory.
export async function prepareSource(file) {
  const img = await loadImage(file);
  const canvas = drawScaled(img, WORK_SIZE);
  return canvasToBlob(canvas, "image/jpeg", 0.9);
}

// Step 2: remove the background. Everything happens on this phone;
// the photo is not uploaded anywhere. onProgress gets (text, fraction 0 to 1 or null).
let removerPromise = null;

export async function removeBackground(sourceBlob, onProgress) {
  onProgress("Loading the background remover…", null);
  if (!removerPromise) {
    removerPromise = import(REMOVER_URL).catch((error) => {
      removerPromise = null; // let the next try start fresh
      throw error;
    });
  }
  const remover = await removerPromise;

  const cutout = await remover.removeBackground(sourceBlob, {
    model: "isnet_quint8", // the small model (about 40 MB), kinder to a phone
    device: "cpu",
    output: { format: "image/png" },
    progress: (key, current, total) => {
      if (key.startsWith("fetch")) {
        onProgress("Downloading the cutout model (first time only)…", total ? current / total : null);
      } else {
        onProgress("Removing the background…", null);
      }
    },
  });

  const canvas = trimTransparentEdges(drawScaled(await loadImage(cutout), WORK_SIZE));
  return canvasToBlob(canvas, "image/png");
}

// Step 3: shrink the picture to about 100 KB and return it as a data URL for saving.
// WebP is a compact picture format that keeps see-through areas; where the browser
// cannot write WebP we fall back to PNG and make the picture smaller instead.
export async function shrinkForSaving(blob) {
  const img = await loadImage(blob);
  let smallest = null;
  let canWriteWebp = true;

  // Try a big picture first, then step down in size until it fits.
  for (let size = START_SIZE; size >= 160; size = Math.round(size * 0.85)) {
    const canvas = drawScaled(img, size);

    if (canWriteWebp) {
      for (const quality of [0.85, 0.7, 0.55]) {
        const webp = await canvasToBlob(canvas, "image/webp", quality);
        if (!webp || webp.type !== "image/webp") { canWriteWebp = false; break; }
        smallest = webp;
        if (webp.size <= TARGET_BYTES) return blobToDataUrl(webp);
      }
    }

    if (!canWriteWebp) {
      const png = await canvasToBlob(canvas, "image/png");
      smallest = png;
      if (png.size <= TARGET_BYTES) return blobToDataUrl(png);
    }
  }

  return blobToDataUrl(smallest); // could not reach the target; keep the smallest try
}
