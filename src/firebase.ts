/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp, getApp, getApps } from 'firebase/app';
import { getAuth, signInAnonymously } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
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

// Safe initialization to prevent crashing with default placeholder config
try {
  if (firebaseConfig && firebaseConfig.apiKey !== "PLACEHOLDER") {
    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
    
    // Attempt initialization. If a custom database fails, we log it and can fallback if needed.
    try {
      const dbId = (firebaseConfig as any).firestoreDatabaseId;
      db = dbId ? getFirestore(app, dbId) : getFirestore(app);
    } catch (dbErr: any) {
      console.error("Failed to initialize custom database, falling back to default database:", dbErr);
      db = getFirestore(app);
      firebaseInitError = `DB Warning: ${dbErr.message || dbErr}`;
    }

    auth = getAuth(app);
    isFirebaseReady = true;

    // Standard silent anonymous sign-in so security rules work seamlessly if necessary
    signInAnonymously(auth).catch((err) => {
      console.warn("Unable to sign in anonymously to Firebase Auth:", err);
      firebaseInitError = `Auth Warning: ${err.message || err}`;
      if (onFirebaseError) {
        onFirebaseError(firebaseInitError);
      }
    });

    // Validate the connection to Firestore as requested by guidelines
    getDocFromServer(doc(db, 'test', 'connection')).catch((error) => {
      if (error instanceof Error) {
        if (error.message.includes('the client is offline')) {
          console.warn("Firebase is offline. Please check your project status.");
        } else {
          console.error("Firestore connectivity warning:", error.message);
          firebaseInitError = `Connection Error: ${error.message}`;
          if (onFirebaseError) {
            onFirebaseError(firebaseInitError);
          }
        }
      }
    });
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
