// Storage for the closet.
// IndexedDB is the browser's built-in database; everything here stays on this phone.
// Each item looks like: { id, photo, category, createdAt }
// "photo" is a data URL: the picture itself written out as a long piece of text.

const DB_NAME = "closet";
const DB_VERSION = 1;
const STORE = "items"; // a "store" is one list inside the database

let dbPromise = null;

function openDb() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      // Runs only the first time, to create the empty list.
      request.onupgradeneeded = () => {
        request.result.createObjectStore(STORE, { keyPath: "id" });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  return dbPromise;
}

// Runs one read or write and waits until the database has really finished it.
async function run(mode, work) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = work(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(request ? request.result : undefined);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function getAllItems() {
  const items = await run("readonly", (store) => store.getAll());
  return items.sort((a, b) => b.createdAt - a.createdAt); // newest first
}

export function saveItem(item) {
  return run("readwrite", (store) => store.put(item));
}

export function deleteItem(id) {
  return run("readwrite", (store) => store.delete(id));
}

// Saves many items in one go (used by Restore). Items with the same id are replaced.
export function saveManyItems(items) {
  return run("readwrite", (store) => {
    items.forEach((item) => store.put(item));
  });
}

export function newId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}
