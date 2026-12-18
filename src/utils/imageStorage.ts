/**
 * Robust IndexedDB storage for product and flavor photos.
 * Prevents localStorage QuotaExceeded errors and guarantees
 * that user-uploaded photos for pizzas and beverages are permanently preserved across reloads.
 */

import { ref as storageRef, uploadBytes, getDownloadURL } from "firebase/storage";
import { storage } from "../firebase";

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

/**
 * Converte uma data URL (base64) em Blob + tipo, para envio ao Firebase Storage.
 * Retorna null se a data URL estiver malformada.
 */
function dataUrlToBlob(dataUrl: string): { blob: Blob; contentType: string; ext: string } | null {
  const match = /^data:([^;,]*)?(;base64)?,([\s\S]*)$/.exec(dataUrl);
  if (!match) return null;
  const contentType = match[1] || "image/jpeg";
  const isBase64 = !!match[2];
  const payload = match[3] || "";
  try {
    let bytes: Uint8Array;
    if (isBase64) {
      const binary = atob(payload.replace(/\s/g, ""));
      bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    } else {
      bytes = new TextEncoder().encode(decodeURIComponent(payload));
    }
    const extByType: Record<string, string> = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
      "image/gif": "gif",
    };
    return { blob: new Blob([bytes.buffer as ArrayBuffer], { type: contentType }), contentType, ext: extByType[contentType] || "jpg" };
  } catch {
    return null;
  }
}

/**
 * Prepares and returns a product image for permanent multi-device persistence in Firestore.
 * Caches in IndexedDB locally and uploads the file to Firebase Storage,
 * returning the public download URL (https://firebasestorage.googleapis.com/...)
 * that is stored directly in Firestore, visible instantly on all computers
 * and client devices without exceeding Firestore document limits.
 *
 * Se o envio ao Storage falhar, a funcao LANCa um erro claro (e avisa na
 * tela): ela NUNCA devolve o base64 gigante como fallback silencioso, porque
 * esse base64 era gravado no documento do item no Firestore (teto de 1 MiB)
 * e so aparecia no navegador de quem enviou. Com o erro, quem chamou
 * (AdminPanel/AdminFeedSocialManager) cancela a gravacao e o item mantem a
 * foto anterior.
 */
export async function uploadProductImage(id: string, base64OrUrl: string): Promise<string> {
  if (!base64OrUrl || typeof base64OrUrl !== "string") return "";
  const trimmed = base64OrUrl.trim();

  // 1. Immediately cache in IndexedDB for instant zero-latency local availability
  if (id) {
    await saveProductImageToStorage(id, trimmed).catch(() => {});
  }

  // 2. If it is already a server-hosted URL, external URL or static file, return as-is
  if (
    trimmed.startsWith("/uploads/") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    (trimmed.startsWith("/") && !trimmed.startsWith("data:"))
  ) {
    return trimmed;
  }

  // 3. For base64 uploads: send the file to Firebase Storage and return the
  //    public URL. (The old path, POST /api/upload-image -> server disk, only
  //    existed in the local Express server; it never ran on the published
  //    static site, so every upload silently fell back to base64.)
  if (trimmed.startsWith("data:")) {
    const failUpload = (detail: string): never => {
      const message =
        "Não foi possível enviar a foto para o armazenamento do site (Firebase Storage). " +
        "A foto NÃO foi salva e o item continua com a foto anterior. " +
        "Confira a internet e tente de novo. Detalhe: " + detail;
      console.error("[uploadProductImage] " + message);
      if (typeof window !== "undefined" && typeof window.alert === "function") {
        try { window.alert(message); } catch {}
      }
      throw new Error(message);
    };

    if (!storage) {
      failUpload("o Firebase Storage não inicializou neste navegador.");
    }
    const parsed = dataUrlToBlob(trimmed);
    if (!parsed) {
      failUpload("a imagem enviada está em um formato que não foi reconhecido.");
    }
    const safeId = String(id || "prod").replace(/[^a-zA-Z0-9_-]/g, "_");
    const objectPath = `menu-items/${safeId}/${Date.now()}.${parsed!.ext}`;
    try {
      const fileRef = storageRef(storage, objectPath);
      await uploadBytes(fileRef, parsed!.blob, { contentType: parsed!.contentType });
      const downloadUrl = await getDownloadURL(fileRef);
      // Update cache with the clean public URL
      if (id) {
        await saveProductImageToStorage(id, downloadUrl).catch(() => {});
      }
      return downloadUrl;
    } catch (err: any) {
      failUpload(err?.message || String(err));
    }
  }

  // Non-data, non-URL values are returned untouched (comportamento anterior).
  return trimmed;
}
