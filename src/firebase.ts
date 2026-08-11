/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp, getApp, getApps } from 'firebase/app';
import { getAuth, signInAnonymously } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer, onSnapshot } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

let app;
let db: any = null;
let auth: any = null;
let isFirebaseReady = false;
let firebaseInitError: string | null = null;
let dbId: string | null = null;

// Safe initialization to prevent crashing with default placeholder config
try {
  if (firebaseConfig && firebaseConfig.apiKey !== "PLACEHOLDER") {
    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
    
    // Attempt initialization. If a custom database fails, we log it and can fallback if needed.
    try {
      dbId = (firebaseConfig as any).firestoreDatabaseId;
      db = dbId ? getFirestore(app, dbId) : getFirestore(app);
    } catch (dbErr: any) {
      console.error("Failed to initialize custom database, falling back to default database:", dbErr);
      db = getFirestore(app);
    }

    auth = getAuth(app);

    // Standard silent anonymous sign-in so security rules work seamlessly if necessary
    signInAnonymously(auth).catch((err) => {
      console.warn("Unable to sign in anonymously to Firebase Auth:", err);
    });

    // Validate connection with automatic fallback to standard database if custom database ID does not exist in production
    const validateAndSetDb = async () => {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
        console.log("Successfully connected to Firestore database.");
        isFirebaseReady = true;
        if (onFirebaseReadyCallback) {
          try { onFirebaseReadyCallback(); } catch(e) {}
        }
      } catch (error: any) {
        const errorMsg = error?.message || String(error);
        
        // If the error is a security rule block, the connection is 100% working
        if (
          errorMsg.includes("permission-denied") || 
          errorMsg.includes("permissions") || 
          errorMsg.includes("Permission denied") ||
          errorMsg.includes("insufficient")
        ) {
          console.log("Connected to Firestore (read test blocked by security rules, which is normal and secure).");
          isFirebaseReady = true;
          if (onFirebaseReadyCallback) {
            try { onFirebaseReadyCallback(); } catch(e) {}
          }
          return;
        }

        // If the database does not exist or is invalid on their production project, fallback to default
        if (dbId && (
          errorMsg.includes("not-found") || 
          errorMsg.includes("not found") || 
          errorMsg.includes("database") || 
          errorMsg.includes("Database") || 
          errorMsg.includes("invalid") || 
          errorMsg.includes("ID")
        )) {
          console.warn(`Custom database '${dbId}' not found. Falling back to default database...`);
          try {
            db = getFirestore(app);
            await getDocFromServer(doc(db, 'test', 'connection'));
            console.log("Connected to default '(default)' Firestore database.");
            isFirebaseReady = true;
            if (onFirebaseReadyCallback) {
              try { onFirebaseReadyCallback(); } catch(e) {}
            }
          } catch (fallbackError: any) {
            const fallbackMsg = fallbackError?.message || String(fallbackError);
            if (
              fallbackMsg.includes("permission-denied") || 
              fallbackMsg.includes("permissions") || 
              fallbackMsg.includes("Permission denied") ||
              fallbackMsg.includes("insufficient")
            ) {
              console.log("Connected to default Firestore (read test blocked by security rules, which is normal and secure).");
              isFirebaseReady = true;
              if (onFirebaseReadyCallback) {
                try { onFirebaseReadyCallback(); } catch(e) {}
              }
              return;
            }
            if (fallbackMsg.includes('the client is offline')) {
              console.warn("Firebase is offline. Operating in fallback offline mode.");
              isFirebaseReady = true;
              if (onFirebaseReadyCallback) {
                try { onFirebaseReadyCallback(); } catch(e) {}
              }
            } else {
              firebaseInitError = `Connection Error: ${fallbackMsg}`;
              if (onFirebaseError) {
                onFirebaseError(firebaseInitError);
              }
            }
          }
        } else {
          if (errorMsg.includes('the client is offline')) {
            console.warn("Firebase is offline. Operating in fallback offline mode.");
            isFirebaseReady = true;
            if (onFirebaseReadyCallback) {
              try { onFirebaseReadyCallback(); } catch(e) {}
            }
          } else {
            console.error("Firestore connectivity warning:", errorMsg);
            firebaseInitError = `Connection Error: ${errorMsg}`;
            if (onFirebaseError) {
              onFirebaseError(firebaseInitError);
            }
          }
        }
      }
    };

    validateAndSetDb();
  } else {
    console.info("Firebase integration: Awaiting real credentials. Operating in Offline fallback.");
    firebaseInitError = "Offline: Config is PLACEHOLDER";
  }
} catch (error: any) {
  console.error("Firebase Initialization Critical Error. Operating in Offline fallback mode:", error);
  firebaseInitError = `Critical Init Error: ${error.message || error}`;
}

export { db, auth, isFirebaseReady, firebaseInitError };

/**
 * Recursively cleans any undefined properties from an object so Firestore doesn't fail.
 */
export function sanitizeForFirestore(obj: any): any {
  if (obj === undefined) return null;
  if (obj === null) return null;
  
  if (Array.isArray(obj)) {
    return obj.map(item => sanitizeForFirestore(item));
  }
  
  if (typeof obj === "object") {
    const cleaned: any = {};
    for (const key of Object.keys(obj)) {
      const val = obj[key];
      if (val !== undefined) {
        cleaned[key] = sanitizeForFirestore(val);
      }
    }
    return cleaned;
  }
  
  return obj;
}

export let onFirebaseError: ((err: string) => void) | null = null;
export let onFirebaseReadyCallback: (() => void) | null = null;
export let onFirebaseConnectionSuccess: (() => void) | null = null;

export function registerFirebaseConnectionSuccessListener(listener: () => void) {
  onFirebaseConnectionSuccess = listener;
}

export function registerFirebaseReadyListener(listener: () => void) {
  onFirebaseReadyCallback = listener;
  if (isFirebaseReady) {
    try { listener(); } catch(e) {}
  }
}

export function registerFirebaseErrorListener(listener: (err: string) => void) {
  onFirebaseError = listener;
  if (firebaseInitError) {
    listener(firebaseInitError);
  }
}

/**
 * Standardized Firestore Error Handler for the application.
 * Formats errors into a structural JSON schema for high-precision debugging.
 */
export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const currentAuth = auth;
  const errMsg = error instanceof Error ? error.message : String(error);
  const isQuotaError = errMsg.includes("resource-exhausted") || errMsg.includes("Quota limit exceeded");
  
  const errInfo: FirestoreErrorInfo = {
    error: errMsg,
    authInfo: {
      userId: currentAuth?.currentUser?.uid || null,
      email: currentAuth?.currentUser?.email || null,
      emailVerified: currentAuth?.currentUser?.emailVerified || null,
      isAnonymous: currentAuth?.currentUser?.isAnonymous || null,
      tenantId: currentAuth?.currentUser?.tenantId || null,
      providerInfo: currentAuth?.currentUser?.providerData?.map((provider: any) => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || [],
    },
    operationType,
    path,
  };
  
  if (isQuotaError) {
    console.warn(`[Firestore Quota] [${operationType.toUpperCase()} ${path || ""}] Cota gratuita do Firestore atingida. Operando normalmente via armazenamento local (localStorage / BroadcastChannel).`);
    if (onFirebaseError) {
      try { onFirebaseError("Operando em modo contingência local (Cota Firestore atingida)"); } catch (e) {}
    }
    return;
  }

  const formattedError = `[${operationType.toUpperCase()} ${path || ""}] ${errMsg}`;
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  
  if (onFirebaseError) {
    try {
      onFirebaseError(formattedError);
    } catch (e) {
      console.error("Failed to notify Firebase error listener", e);
    }
  }

  throw new Error(JSON.stringify(errInfo));
}

/**
 * Enhanced onSnapshot listener wrapper with Exponential Backoff and Jitter retry logic.
 * This prevents the application from entering Local Contingency Mode due to transient network drops,
 * micro-outages, or temporary quota thresholds.
 */
export function onSnapshotWithRetry<T>(
  ref: any,
  onNext: (snapshot: any) => void,
  onError: (error: any) => void,
  maxAttempts: number = 5,
  baseDelayMs: number = 1500,
  maxDelayMs: number = 30000
): () => void {
  let attempt = 0;
  let activeUnsubscribe: (() => void) | null = null;
  let retryTimeoutId: any = null;
  let isCancelled = false;

  function startListening() {
    if (isCancelled) return;

    // Clear previous subscription if it exists
    if (activeUnsubscribe) {
      try {
        activeUnsubscribe();
      } catch (e) {
        // ignore
      }
      activeUnsubscribe = null;
    }

    activeUnsubscribe = onSnapshot(ref,
      (snapshot) => {
        // Reset retry attempts on successful read/connection
        attempt = 0;
        if (onFirebaseConnectionSuccess) {
          try { onFirebaseConnectionSuccess(); } catch (e) {}
        }
        if (!isCancelled) {
          onNext(snapshot);
        }
      },
      (error: any) => {
        if (isCancelled) return;

        attempt++;
        const errMsg = error?.message || String(error);
        const isQuota = error?.code === "resource-exhausted" || errMsg.includes("resource-exhausted") || errMsg.includes("Quota limit exceeded");

        if (isQuota) {
          console.warn(`[Firestore Listener] Cota do Firestore excedida em "${ref.path || 'collection'}". Ativando modo contingência local.`);
          onError(error);
          return;
        }

        if (attempt <= maxAttempts) {
          // Exponential backoff delay calculation
          const exponentialDelay = baseDelayMs * Math.pow(2, attempt - 1);
          const cappedDelay = Math.min(maxDelayMs, exponentialDelay);
          // Decorrelation Jitter (up to 1500ms randomized) to stagger reconnects
          const jitter = Math.random() * 1500;
          const finalDelay = cappedDelay + jitter;

          console.warn(
            `[Firestore Resilient Listener] Temporary drop on "${ref.path || 'collection'}". ` +
            `Attempt ${attempt}/${maxAttempts}. Re-establishing in ${Math.round(finalDelay)}ms... ` +
            `Error details: ${errMsg}`
          );

          // Teardown the failed listener so we can re-open it clean
          if (activeUnsubscribe) {
            try {
              activeUnsubscribe();
            } catch (e) {}
            activeUnsubscribe = null;
          }

          // Schedule reconnection attempt
          retryTimeoutId = setTimeout(() => {
            startListening();
          }, finalDelay);
        } else {
          console.error(
            `[Firestore Resilient Listener] All ${maxAttempts} retry attempts exhausted for "${ref.path || 'collection'}". ` +
            `Escalating error to activate Local Contingency mode. Error: ${errMsg}`
          );
          onError(error);
        }
      }
    );
  }

  startListening();

  // Return the master unsubscribe method
  return () => {
    isCancelled = true;
    if (retryTimeoutId) {
      clearTimeout(retryTimeoutId);
    }
    if (activeUnsubscribe) {
      try {
        activeUnsubscribe();
      } catch (e) {
        // ignore
      }
    }
  };
}
