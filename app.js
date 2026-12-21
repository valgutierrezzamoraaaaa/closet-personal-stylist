// The app's screens: tab switching, Add item, Closet, item detail, and Settings.

import { getAllItems, saveItem, deleteItem, saveManyItems, newId } from "./db.js";
import { prepareSource, removeBackground, shrinkForSaving } from "./images.js";

const CATEGORIES = ["top", "bottom", "dress", "outerwear", "shoes", "bag", "accessory"];

const $ = (id) => document.getElementById(id); // short way to find an element by its id
const capitalize = (word) => word.charAt(0).toUpperCase() + word.slice(1);

// Ask the phone not to clear the closet when storage runs low.
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();

// ---------- Switching screens ----------
// Each tab button has data-target="name" and each screen has data-screen="name".

const tabs = document.querySelectorAll(".tab");
const screens = document.querySelectorAll(".screen");

function showScreen(name) {
  screens.forEach((screen) => {
    screen.hidden = screen.dataset.screen !== name;
  });

  // Settings has no tab of its own, so Today stays highlighted while it is open.
  const activeTab = name === "settings" ? "today" : name;
  tabs.forEach((tab) => {
    if (tab.dataset.target === activeTab) {
      tab.setAttribute("aria-current", "page");
    } else {
      tab.removeAttribute("aria-current");
    }
  });

  $("screens").scrollTop = 0;
  if (name === "closet") renderCloset();
  if (name === "settings") openSettings();
}

tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    showScreen(tab.dataset.target);
    // Tapping + goes straight to the camera / photo library,
    // unless a photo is already being worked on.
    if (tab.dataset.target === "add" && addStep === "start") $("photo-input").click();
  });
});

// Builds a row of chips (small rounded buttons) where one is selected at a time.
function renderChips(container, options, selected, onPick) {
  container.replaceChildren();
  options.forEach(({ value, label }) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "chip";
    chip.textContent = label;
    chip.setAttribute("aria-pressed", String(value === selected));
    chip.addEventListener("click", () => onPick(value));
    container.append(chip);
  });
}

// ---------- Add item ----------

let addStep = "start";      // "start", "working", or "review"
let pendingPhoto = null;    // the picture waiting to be saved
let pendingCategory = null;
let previewUrl = null;

function setAddStep(step) {
  addStep = step;
  $("add-start").hidden = step !== "start";
  $("add-working").hidden = step !== "working";
  $("add-review").hidden = step !== "review";
}

function showProgress(text, fraction) {
  $("working-text").textContent = text;
  const bar = $("working-progress");
  bar.hidden = fraction === null;
  if (fraction !== null) bar.value = fraction;
}

function renderCategoryPicker() {
  const options = CATEGORIES.map((c) => ({ value: c, label: capitalize(c) }));
  renderChips($("category-picker"), options, pendingCategory, (value) => {
    pendingCategory = value;
    renderCategoryPicker();
  });
  $("save-item").disabled = pendingCategory === null;
}

function showReview(photoBlob, notice) {
  pendingPhoto = photoBlob;
  pendingCategory = null;
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = URL.createObjectURL(photoBlob);
  $("preview-image").src = previewUrl;
  $("review-notice").hidden = !notice;
  $("review-notice").textContent = notice || "";
  $("save-item").textContent = "Save to closet";
  renderCategoryPicker();
  setAddStep("review");
}

function resetAdd() {
  pendingPhoto = null;
  pendingCategory = null;
  setAddStep("start");
}

$("choose-photo").addEventListener("click", () => $("photo-input").click());
$("retake").addEventListener("click", () => $("photo-input").click());

$("photo-input").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  event.target.value = ""; // so picking the same photo again still works
  if (!file) return;

  setAddStep("working");
  showProgress("Opening your photo…", null);

  let source;
  try {
    source = await prepareSource(file);
  } catch (error) {
    console.error(error);
    resetAdd();
    alert("That photo could not be opened. Please try another one.");
    return;
  }

  try {
    const cutout = await removeBackground(source, showProgress);
    showReview(cutout, null);
  } catch (error) {
    // No connection, or the phone ran out of memory: still let the photo be saved.
    console.error(error);
    showReview(source, "The background could not be removed this time. Check your connection and try the photo again, or save it as it is.");
  }
});

$("save-item").addEventListener("click", async () => {
  if (!pendingPhoto || !pendingCategory) return;
  $("save-item").disabled = true;
  $("save-item").textContent = "Saving…";
  try {
    await saveItem({
      id: newId(),
      photo: await shrinkForSaving(pendingPhoto),
      category: pendingCategory,
      createdAt: Date.now(),
    });
    resetAdd();
    closetFilter = "all";
    showScreen("closet");
  } catch (error) {
    console.error(error);
    $("save-item").disabled = false;
    $("save-item").textContent = "Save to closet";
    alert("The item could not be saved. Your phone may be low on storage.");
  }
});

// ---------- Closet ----------

let closetFilter = "all";

async function renderCloset() {
  const items = await getAllItems();
  const shown = closetFilter === "all" ? items : items.filter((item) => item.category === closetFilter);

  const options = [{ value: "all", label: "All" }]
    .concat(CATEGORIES.map((c) => ({ value: c, label: capitalize(c) })));
  renderChips($("closet-filters"), options, closetFilter, (value) => {
    closetFilter = value;
    renderCloset();
  });
  $("closet-filters").hidden = items.length === 0;

  const grid = $("closet-grid");
  grid.replaceChildren();
  shown.forEach((item) => {
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "grid-item";
    cell.setAttribute("aria-label", capitalize(item.category));
    const img = document.createElement("img");
    img.src = item.photo;
    img.alt = "";
    img.loading = "lazy";
    cell.append(img);
    cell.addEventListener("click", () => openItem(item));
    grid.append(cell);
  });

  $("closet-empty").hidden = shown.length > 0;
  if (items.length === 0) {
    $("closet-empty-title").textContent = "Your closet is empty";
    $("closet-empty-text").textContent = "Tap the + button to add your first piece.";
  } else {
    $("closet-empty-title").textContent = "Nothing in this category";
    $("closet-empty-text").textContent = "Pick another filter or add a new piece.";
  }
}

// ---------- Item detail ----------

let openItemId = null;

function openItem(item) {
  openItemId = item.id;
  $("sheet-image").src = item.photo;
  $("sheet-category").textContent = capitalize(item.category);
  $("item-sheet").hidden = false;
}

function closeItem() {
  openItemId = null;
  $("item-sheet").hidden = true;
}

$("sheet-close").addEventListener("click", closeItem);
$("item-sheet").addEventListener("click", (event) => {
  if (event.target === $("item-sheet")) closeItem(); // tap outside the panel
});

$("sheet-delete").addEventListener("click", async () => {
  if (!confirm("Delete this item from your closet?")) return;
  await deleteItem(openItemId);
  closeItem();
  renderCloset();
});

// ---------- Settings: back up and restore ----------

$("open-settings").addEventListener("click", () => showScreen("settings"));
$("close-settings").addEventListener("click", () => showScreen("today"));

function settingsMessage(text) {
  $("settings-message").hidden = !text;
  $("settings-message").textContent = text || "";
}

async function showItemCount() {
  const count = (await getAllItems()).length;
  $("item-count").textContent = `You have ${count} ${count === 1 ? "item" : "items"}.`;
}

function openSettings() {
  settingsMessage("");
  showItemCount();
}

$("backup").addEventListener("click", async () => {
  try {
    const items = await getAllItems();
    // JSON is a plain-text format for data; the whole closet becomes one text file.
    const text = JSON.stringify({ app: "closet", version: 1, exportedAt: new Date().toISOString(), items });
    const name = `closet-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const file = new File([text], name, { type: "application/json" });

    // On iPhone this opens the share sheet, which has "Save to Files".
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        settingsMessage(`Backup of ${items.length} items handed to the share sheet.`);
        return;
      } catch (error) {
        if (error.name === "AbortError") return; // the share sheet was closed
        console.error(error); // otherwise fall through to a plain download
      }
    }

    // Everywhere else: a normal file download.
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    settingsMessage(`Backup of ${items.length} items downloaded as ${name}.`);
  } catch (error) {
    console.error(error);
    settingsMessage("The backup could not be made. Please try again.");
  }
});

$("restore").addEventListener("click", () => $("restore-input").click());

$("restore-input").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  event.target.value = "";
  if (!file) return;

  try {
    const backup = JSON.parse(await file.text());
    if (backup.app !== "closet" || !Array.isArray(backup.items)) throw new Error("Not a closet backup");

    // Keep only well-formed items, so a damaged file cannot break the closet.
    const items = backup.items.filter((item) =>
      item && typeof item.id === "string" &&
      typeof item.photo === "string" && item.photo.startsWith("data:image/") &&
      CATEGORIES.includes(item.category)
    ).map((item) => ({
      id: item.id,
      photo: item.photo,
      category: item.category,
      createdAt: Number(item.createdAt) || Date.now(),
    }));

    await saveManyItems(items);
    settingsMessage(`Restored ${items.length} ${items.length === 1 ? "item" : "items"} from the backup.`);
    showItemCount();
  } catch (error) {
    console.error(error);
    settingsMessage("That file is not a closet backup, so nothing was changed.");
  }
});
