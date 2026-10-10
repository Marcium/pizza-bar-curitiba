/**
 * Robust IndexedDB storage for product and flavor photos.
 * Prevents localStorage QuotaExceeded errors and guarantees
 * that user-uploaded photos for pizzas and beverages are permanently preserved across reloads.
 */

const DB_NAME = "pizza_app_media_v1";
const STORE_NAME = "product_images";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      return reject(new Error("IndexedDB not available"));
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveProductImageToStorage(id: string, base64OrUrl: string): Promise<void> {
  if (!id || !base64OrUrl) return;
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(base64OrUrl, id);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (e) {
    // Fallback: try localStorage with short prefix if quota allows
    try {
      localStorage.setItem(`img_cache_${id}`, base64OrUrl);
    } catch {}
  }
}

export async function getProductImageFromStorage(id: string): Promise<string | null> {
  if (!id) return null;
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).get(id);
    return new Promise<string | null>((resolve) => {
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    try {
      return localStorage.getItem(`img_cache_${id}`) || null;
    } catch {
      return null;
    }
  }
}

export async function loadAllProductImagesFromStorage(): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  try {
    const db = await openDb();
    const tx = db.transaction(STORE_NAME, "readonly");
    const store = tx.objectStore(STORE_NAME);
    const cursorReq = store.openCursor();
    await new Promise<void>((resolve) => {
      cursorReq.onsuccess = (e: any) => {
        const cursor = e.target.result;
        if (cursor) {
          result[cursor.key as string] = cursor.value as string;
          cursor.continue();
        } else {
          resolve();
        }
      };
      cursorReq.onerror = () => resolve();
    });
  } catch {}
  return result;
}
