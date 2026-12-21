# Outfit finder app: spec

Personal details (body shape, color palette, city, API key) are never written in this repo. The user enters them in the app's Settings screen and they are stored only on the device.

## Summary

A personal closet app on the iPhone Home Screen that catalogs 150 to 300 items as clean cutouts and builds outfits from the user's own clothes, using the body-shape guidelines, color palette, and city saved in Settings, plus the weather and the occasion. Target running cost: under $1 per month, paid per use with no subscription.

| Decision | Choice | Why |
| --- | --- | --- |
| App type | PWA (progressive web app: a website that installs to the Home Screen and opens full screen like an app) | No App Store, no Apple developer fee |
| Code and hosting | Public GitHub repo served by GitHub Pages | Free for public repos |
| How it is built | Prompting Claude Code connected to this repo | The builder is a beginner; explain jargon in one sentence |
| AI | Claude API with the Haiku model, paid per use | Tags photos and writes outfits for cents |
| Storage | On this iPhone only, in IndexedDB (the browser's built-in database) | No extra account and no sign-in; a backup file protects the closet |
| Cutouts | Background removal that runs inside the browser | Free; photos are processed on the device |
| Weather | Open-Meteo | Free, no account, no key |

## User flows

**Add an item**

1. Tap the + button and take or choose a photo.
2. The app removes the background and shows the cutout.
3. Claude suggests tags: category, color, pattern, season, formality.
4. Fix any wrong tag with a tap, then save.

**Dress me (on demand)**

1. Open Today. The weather for the user's city is already showing.
2. Pick an occasion: Work, Friends, Running errands, or Experimental.
3. Tap Dress me. Three outfits appear, each with a one-line reason.
4. Swipe between them, then Save, Wear today, or Shuffle for a new set.

**Build a board by hand**

1. Open Outfits and tap New board.
2. Tap items from the closet to drop them on the canvas.
3. Drag to arrange, then save.

**Plan the week**

1. Open Plan. Seven days show with each day's forecast.
2. Tap a day, then pick a saved outfit or ask for a suggestion for that day's weather.
3. On the day, tap Worn to log it.

## Screens

Five screens, reached from a bottom tab bar with a center + button, sized for one-thumb use.

| Screen | What is on it | Inspired by |
| --- | --- | --- |
| Today | Weather strip, occasion chips, Dress me button, three outfit cards to swipe | Alta daily outfits, Whering "dress me" |
| Closet | Grid of cutouts on a neutral background, category filter chips, tap an item to edit tags | Indyx catalog |
| Add item | Camera or photo picker, cutout preview, suggested tags to confirm | Indyx item upload |
| Outfits | Saved outfits and boards; a board is a blank canvas where items are dragged | Indyx outfit boards |
| Plan | Seven-day strip with forecast and one outfit slot per day | Whering planner |

Settings sits behind a profile icon on Today: body-shape guidelines, palette, city, Claude API key, and a Back up closet button.

## Data model

Three record types, each one list saved on the iPhone.

| Record | Fields | Notes |
| --- | --- | --- |
| Item | id, photo (cutout), category, subcategory, colors, pattern, seasons, formality (1 casual to 5 dressy), warmth (1 light to 3 heavy), fit (fitted, wrap, relaxed, boxy), palette fit (in palette, neutral, off palette), status (active, in laundry, archived), last worn, wear count | AI fills the tags; the user can overwrite any of them |
| Outfit | id, item ids, occasion, source (AI, shuffle, manual), reason, board layout, planned date, worn date, rating (love, fine, no) | One record serves AI outfits, hand-built boards, and the week plan |
| Profile | body shape, body-shape guidelines (free text), palette name, colors to favor and avoid, city, occasion notes, Claude API key | One record, stored only on the phone. Never hard-code any of these values |

## AI prompt design

Two prompts: one tags a photo when an item is added, one picks outfits from tags only. Photos are never sent at outfit time, which keeps each request small and cheap.

**Prompt 1: tag an item.** Send the cutout and ask for JSON using only allowed values, for example category must be one of top, bottom, dress, outerwear, shoes, bag, accessory.

**Prompt 2: generate outfits.** Before calling the AI, the app's own code removes items that are in the laundry, too warm or too light for the forecast, or outside the occasion's formality range. The remaining 40 to 80 items go into this template, with every {placeholder} filled from Settings or live data:

```text
ROLE: You are my personal stylist. Use only items from CLOSET. Never invent items.
PROFILE: Body shape: {body_shape}. My rules: {body_guidelines}
PALETTE: {palette_name}. Favor: {favor_colors}. Keep off-palette colors away from my face.
WEATHER: {city}, now {temp}F, high {high}F, low {low}F, rain {rain_pct}%, humidity {humidity}%.
OCCASION: {occasion}. What that means for me: {occasion_notes}
CLOSET: one line per item: id | category | colors | pattern | formality | warmth | fit
RECENTLY WORN: {item ids from the last 7 days} (avoid repeating these)
TASK: Give 3 clearly different outfits. Each needs a top and bottom, or a dress,
plus shoes. A layer, bag, and accessory are optional.
OUTPUT: JSON only:
[{"item_ids": [], "reason": "one sentence", "body_rule_used": "", "palette_note": ""}]
```

Design rules around the prompt:

- **Check the answer in code.** Drop any outfit that names an id not in the closet or that lacks shoes or a bottom, then ask again once.
- **Experimental occasion** swaps the task line for "break one of my usual rules on purpose and say which" and raises temperature.
- **Shuffle uses no AI.** It picks randomly within the same weather and formality filters, so it is instant and costs nothing.
- **Ratings feed back in later.** Outfits marked "love" or "no" can be added to the prompt as examples.

## Tech stack

| Layer | Tool | Cost |
| --- | --- | --- |
| App code | Plain HTML, CSS, and JavaScript with no build step | Free |
| Hosting | GitHub Pages | Free for public repos |
| Data and photos | IndexedDB on the iPhone | Free, no account |
| Backup | One export file saved to iCloud Drive through the Files app | Free |
| AI | Claude API (Haiku model), key entered in Settings and stored on the device | Paid per use, cents per month |
| Cutouts | @imgly/background-removal, running in the browser | Free |
| Weather | Open-Meteo | Free, no key |

Photos are shrunk to about 100 KB each before saving.

## Features

| Feature | Tier |
| --- | --- |
| Add item from camera or photo library | MVP |
| Automatic background removal (cutouts) | MVP |
| AI auto-tagging with tap-to-fix tags | MVP |
| Closet grid with category filters | MVP |
| Profile in Settings: body guidelines, palette, city | MVP |
| Weather strip with current temperature and forecast | MVP |
| AI outfits by occasion, three options with reasons | MVP |
| "Dress me" shuffle without AI | MVP |
| Save outfit and mark as worn | MVP |
| Drag-and-drop outfit boards | MVP |
| Seven-day planner with forecast | MVP |
| Back up and restore the closet as a file | MVP |
| Sync with a laptop | Later |
| Love or no ratings that teach the AI | Later |
| Wear stats: most worn, never worn, last worn | Later |
| Laundry toggle and packing lists | Later |
| Resize and layer items on boards | Later |
| Morning outfit waiting on open | Later |
| Offline use without a connection | Later |
| Virtual try-on | Skip |
| Social features | Skip |
| Shopping databases and product recommendations | Skip |
| Native App Store app, multiple users | Skip |

## Build plan

Five milestones, each small enough to build and test in one sitting. Build one at a time.

| # | Milestone | Build | Done when |
| --- | --- | --- | --- |
| 1 | App on the Home Screen | Empty app with the five tabs, web manifest, app icon and name, GitHub Pages turned on | It installs from Safari's Share menu and opens full screen from the icon |
| 2 | Closet with cutouts | On-phone storage, add photo, background removal, closet grid, Back up closet button | Five items are still there after closing and reopening the app, and the backup file shows up in the Files app |
| 3 | AI tagging and profile | Settings screen for the API key, body guidelines, palette, city; auto-tag on add; edit tags; filters | Ten new items get sensible tags and a wrong one can be corrected in two taps |
| 4 | Dress me | Weather strip, occasion chips, AI outfits, shuffle, save, mark worn | Each of the four occasions returns three wearable outfits from real items, and shuffle works with the AI turned off |
| 5 | Boards and week plan | Drag-and-drop board canvas, seven-day planner with forecast | A Monday to Friday plan and one hand-built board both save |

## Rules for this repo

- Never commit an API key, photos, or any personal profile values.
- All personal settings live in IndexedDB on the device and are entered through the Settings screen.
- The Claude API is called directly from the browser using the key stored on the device.
