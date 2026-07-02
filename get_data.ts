import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs } from "firebase/firestore";
import fs from "fs";

// Read firebase-applet-config.json
const firebaseConfig = JSON.parse(fs.readFileSync("./firebase-applet-config.json", "utf-8"));

const app = initializeApp(firebaseConfig);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

async function dump() {
  console.log("Fetching categories...");
  const catSnap = await getDocs(collection(db, "categories"));
  const categories: any[] = [];
  catSnap.forEach(doc => categories.push({ id: doc.id, ...doc.data() }));

  console.log("Fetching menuItems...");
  const menuSnap = await getDocs(collection(db, "menuItems"));
  const menuItems: any[] = [];
  menuSnap.forEach(doc => menuItems.push({ id: doc.id, ...doc.data() }));

  console.log("Fetching coupons...");
  const couponSnap = await getDocs(collection(db, "coupons"));
  const coupons: any[] = [];
  couponSnap.forEach(doc => coupons.push({ id: doc.id, ...doc.data() }));

  const result = {
    categories,
    menuItems,
    coupons
  };

  fs.writeFileSync("db_dump.json", JSON.stringify(result, null, 2));
  console.log("Dump complete. Saved to db_dump.json");
}

dump().catch(console.error);
