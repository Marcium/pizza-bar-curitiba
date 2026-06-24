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
    isFirebaseReady = true;

    // Standard silent anonymous sign-in so security rules work seamlessly if necessary
    signInAnonymously(auth).catch((err) => {
      console.warn("Unable to sign in anonymously to Firebase Auth:", err);
    });

    // Validate connection with automatic fallback to standard database if custom database ID does not exist in production
    const validateAndSetDb = async () => {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
        console.log("Successfully connected to Firestore database.");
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
          } catch (fallbackError: any) {
            const fallbackMsg = fallbackError?.message || String(fallbackError);
            if (
              fallbackMsg.includes("permission-denied") || 
              fallbackMsg.includes("permissions") || 
              fallbackMsg.includes("Permission denied") ||
              fallbackMsg.includes("insufficient")
            ) {
              console.log("Connected to default Firestore (read test blocked by security rules, which is normal and secure).");
              return;
            }
            if (fallbackMsg.includes('the client is offline')) {
              console.warn("Firebase is offline. Operating in fallback offline mode.");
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
