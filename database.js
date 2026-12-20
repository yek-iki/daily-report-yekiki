/**
 * لایه ذخیره‌سازی آفلاین با IndexedDB
 */
const DB_NAME = "DailyTrackerJalaliDB";
const DB_VERSION = 1;
const STORE_ACTIVITIES = "activities";

let dbInstance = null;

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (dbInstance) return resolve(dbInstance);

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_ACTIVITIES)) {
        const store = db.createObjectStore(STORE_ACTIVITIES, { keyPath: "id" });
        store.createIndex("dateKey", "dateKey", { unique: false });
      }
    };

    request.onsuccess = (event) => {
      dbInstance = event.target.result;
      resolve(dbInstance);
    };

    request.onerror = () => reject(request.error);
  });
}

async function saveHourEntry(dateKey, hour, text, color) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ACTIVITIES, "readwrite");
    const store = tx.objectStore(STORE_ACTIVITIES);
    const id = `${dateKey}_${hour}`;

    if (!text.trim() && !color) {
      store.delete(id);
    } else {
      store.put({
        id,
        dateKey,
        hour,
        text,
        color: color || "",
        updatedAt: Date.now()
      });
    }

    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

async function getEntriesByDate(dateKey) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ACTIVITIES, "readonly");
    const store = tx.objectStore(STORE_ACTIVITIES);
    const index = store.index("dateKey");
    const request = index.getAll(dateKey);

    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error);
  });
}

async function getAllEntries() {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ACTIVITIES, "readonly");
    const store = tx.objectStore(STORE_ACTIVITIES);
    const request = store.getAll();

    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error);
  });
}

async function restoreAllEntries(entries) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ACTIVITIES, "readwrite");
    const store = tx.objectStore(STORE_ACTIVITIES);
    entries.forEach((item) => {
      if (item.id && item.dateKey !== undefined && item.hour !== undefined) {
        store.put(item);
      }
    });
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}
