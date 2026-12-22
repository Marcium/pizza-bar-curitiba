/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { 
  Pizza, 
  Settings, 
  ShoppingBag, 
  Tv, 
  Smartphone, 
  HelpCircle,
  Sparkles,
  Layers,
  Heart,
  Bike,
  Lock,
  LogOut,
  Key
} from "lucide-react";
import { Category, MenuItem, Border, Coupon, NeighborhoodFee, Order, OrderStatus, Ingredient, WeeklySchedule, DaySchedule, DeliveryCircle, formatPizzaName, isSweetPizzaName, getFixedPizzaFlavorType, OrderItem, isPizzaItem } from "./types";
import { 
  collection, 
  doc, 
  setDoc, 
  deleteDoc, 
  updateDoc,
  writeBatch,
  getDoc,
  getDocs,
  getDocFromServer,
  getDocsFromServer,
  query,
  orderBy,
  limit,
  onSnapshot,
  runTransaction
} from "firebase/firestore";
import { 
  db, 
  isFirebaseReady as isFirebaseReadyOriginal, 
  OperationType, 
  handleFirestoreError, 
  firebaseInitError, 
  registerFirebaseErrorListener,
  registerFirebaseConnectionSuccessListener,
  registerFirebaseReadyListener,
  sanitizeForFirestore,
  onSnapshotWithRetry
} from "./firebase";
import { 
  DEFAULT_CATEGORIES, 
  DEFAULT_MENU_ITEMS, 
  DEFAULT_BORDERS, 
  DEFAULT_COUPONS, 
  DEFAULT_NEIGHBORHOODS,
  DEFAULT_INGREDIENTS,
  resolvePizzaImage
} from "./data";
import { saveProductImageToStorage, loadAllProductImagesFromStorage } from "./utils/imageStorage";
import AdminPanel from "./components/AdminPanel";
import ClientApp from "./components/ClientApp";
import PrintPage from "./components/PrintPage";
import { playSound } from "./sound";
import PizzaBarLogo from "./components/PizzaBarLogo";
import { moderateChatMessage } from "./utils/moderation";
import firebaseConfig from "../firebase-applet-config.json";

// Resultado da criação de pedido — handleCreateOrder NUNCA lança erro
// para falhas do Firestore. Quem chama decide o que mostrar: o cliente
// só vê "sucesso" quando ok === true (pedido confirmado no servidor).
// Chamadores do admin (PDV/balcão/estufa) ignoram o resultado e seguem
// o fluxo local (impressão etc.), como antes — ver AGENTS.md (ACERTO BALCÃO).
interface CreateOrderResult {
  ok: boolean;
  orderId: string;
  orderNumber: string;
  /** Mensagem amigável quando ok === false. */
  error?: string;
  /** Código do erro do Firestore (ex.: invalid-argument), p/ diagnóstico. */
  errorCode?: string;
  /** Linha discreta de diagnóstico p/ rodapé de falha do WhatsApp. */
  diagnostic?: string;
}

// Pedido ENXUTO para gravar (Firestore, fila offline e localStorage).
// O carrinho embute menuItem/flavors completos, incluindo `image` — e
// neste navegador as fotos podem vir do IndexedDB como base64
// (loadAllProductImagesFromStorage injeta nos itens placeholder).
// Com várias fotos embutidas, o documento passa do limite de 1 MiB do
// Firestore e o setDoc falha nas 3 tentativas, enquanto o contador
// (documento pequeno) grava normal: o número é reservado, mas o
// pedido não chega na plataforma (foi o que aconteceu com os
// números 115-118 em 12/12/2026). Painel, comanda, WhatsApp e
// acompanhamento não usam a imagem embutida do item do pedido — só
// id/nome/preço/categoria/tipo do sabor. Por isso gravamos só o
// essencial, com image vazia.
function slimMenuItemForOrder(item: any): MenuItem {
  const src = item && typeof item === "object" ? item : {};
  return {
    id: src.id || "",
    name: src.name || (typeof item === "string" ? item : ""),
    price: typeof src.price === "number" ? src.price : 0,
    categoryId: src.categoryId || "",
    image: "",
    isAvailable: src.isAvailable !== false,
    ...(src.flavorType ? { flavorType: src.flavorType } : {}),
    ...(src.category ? { category: src.category } : {}),
  };
}

function slimOrderItemForStorage(item: OrderItem): OrderItem {
  const src: any = item || {};
  return {
    id: src.id,
    ...(src.name ? { name: src.name } : {}),
    type: src.type,
    ...(src.menuItem ? { menuItem: slimMenuItemForOrder(src.menuItem) } : {}),
    ...(src.size ? { size: src.size } : {}),
    ...(Array.isArray(src.flavors)
      ? { flavors: src.flavors.map((f: any) => slimMenuItemForOrder(f)) }
      : {}),
    quantity: src.quantity,
    ...(src.selectedBorder ? { selectedBorder: src.selectedBorder } : {}),
    ...(typeof src.selectedBorderPrice === "number"
      ? { selectedBorderPrice: src.selectedBorderPrice }
      : {}),
    price: src.price,
    ...(src.observations ? { observations: src.observations } : {}),
    ...(src.observation ? { observation: src.observation } : {}),
    ...(src.comboName ? { comboName: src.comboName } : {}),
    ...(src.selectedDrink ? { selectedDrink: src.selectedDrink } : {}),
  };
}

function slimOrderForStorage(order: Order): Order {
  return {
    ...order,
    items: Array.isArray(order.items)
      ? order.items.map(slimOrderItemForStorage)
      : [],
  };
}

// JSON.stringify com chaves ordenadas — usado para confirmar, após uma
// gravação em systemSettings/global, que o valor lido do servidor é
// exatamente o valor enviado (o Firestore pode devolver os campos de
// um mapa em outra ordem).
function stableStringify(value: any): string {
  if (value === null || value === undefined) return "null";
  if (Array.isArray(value)) {
    return "[" + value.map(stableStringify).join(",") + "]";
  }
  if (typeof value === "object") {
    const keys = Object.keys(value).sort();
    return "{" + keys.map(k => JSON.stringify(k) + ":" + stableStringify(value[k])).join(",") + "}";
  }
  return JSON.stringify(value);
}

// ------------------------------------------------------------------
// Fallback de gravação via Firestore REST (12/12/2026, pedido #126).
// O contador transacional do cliente funcionou (número reservado),
// mas o setDoc via SDK falhou nas tentativas e o documento nunca
// gravou — o pedido só chegou pelo WhatsApp. O SDK usa um canal
// persistente (long-polling/WebChannel) que algumas operadoras/
// proxies travam; um fetch HTTPS comum (REST) costuma passar onde
// o canal do SDK não passa. Por isso: se o SDK falhar, tentamos
// gravar o MESMO documento enxuto, com o MESMO id, via REST
// (PATCH + GET de confirmação) antes de declarar falha. É
// idempotente: se o SDK gravar depois em segundo plano, grava o
// mesmo conteúdo no mesmo documento. A apiKey web é pública (vai
// no bundle do site); nenhum segredo é exposto aqui.
// ------------------------------------------------------------------
function toFirestoreRestValue(value: any): any {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === "boolean") return { booleanValue: value };
  if (typeof value === "number") {
    if (!isFinite(value)) return { doubleValue: 0 };
    return Number.isInteger(value)
      ? { integerValue: String(value) }
      : { doubleValue: value };
  }
  if (typeof value === "string") return { stringValue: value };
  if (Array.isArray(value)) {
    return { arrayValue: { values: value.map(toFirestoreRestValue) } };
  }
  if (typeof value === "object") {
    const fields: Record<string, any> = {};
    for (const key of Object.keys(value)) {
      if (value[key] === undefined) continue;
      fields[key] = toFirestoreRestValue(value[key]);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(value) };
}

function toFirestoreRestFields(payload: Record<string, any>): Record<string, any> {
  const fields: Record<string, any> = {};
  for (const key of Object.keys(payload || {})) {
    if (payload[key] === undefined) continue;
    fields[key] = toFirestoreRestValue(payload[key]);
  }
  return fields;
}

function firestoreRestDocUrl(collectionName: string, docId: string): string | null {
  const cfg: any = firebaseConfig as any;
  if (!cfg?.projectId || !cfg?.apiKey || cfg.apiKey === "PLACEHOLDER") return null;
  const databaseId = cfg.firestoreDatabaseId || "(default)";
  return (
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}` +
    `/databases/${encodeURIComponent(databaseId)}/documents/` +
    `${encodeURIComponent(collectionName)}/${encodeURIComponent(docId)}` +
    `?key=${encodeURIComponent(cfg.apiKey)}`
  );
}

function restErrorCode(status: number, body: any): string {
  const raw = String(body?.error?.status || "").toLowerCase().replace(/_/g, "-");
  return raw || `http-${status}`;
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal, keepalive: true });
  } catch (err: any) {
    if (err?.name === "AbortError") {
      const e: any = new Error("Timeout na gravação via REST");
      e.code = "timeout";
      throw e;
    }
    const e: any = new Error(err?.message || "Falha de rede na gravação via REST");
    e.code = "network";
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

/** GET REST: true se o documento existe, false se 404, lança em erro. */
async function firestoreRestDocExists(collectionName: string, docId: string): Promise<boolean> {
  const url = firestoreRestDocUrl(collectionName, docId);
  if (!url) {
    const e: any = new Error("Configuração do Firestore indisponível para REST");
    e.code = "rest-indisponivel";
    throw e;
  }
  const resp = await fetchWithTimeout(url, { method: "GET" }, 5000);
  if (resp.status === 404) return false;
  if (!resp.ok) {
    const body = await resp.json().catch(() => null);
    const e: any = new Error(`REST GET falhou (HTTP ${resp.status})`);
    e.code = restErrorCode(resp.status, body);
    throw e;
  }
  return true;
}

/**
 * Grava o documento via REST (PATCH = substitui o documento inteiro,
 * como o setDoc sem merge) e confirma com GET, conferindo o
 * orderNumber quando houver. Lança erro com .code em qualquer falha.
 */
async function writeOrderViaRest(docId: string, payload: Record<string, any>): Promise<void> {
  const url = firestoreRestDocUrl("orders", docId);
  if (!url) {
    const e: any = new Error("Configuração do Firestore indisponível para REST");
    e.code = "rest-indisponivel";
    throw e;
  }
  const patchResp = await fetchWithTimeout(url, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fields: toFirestoreRestFields(payload) }),
  }, 8000);
  if (!patchResp.ok) {
    const body = await patchResp.json().catch(() => null);
    const e: any = new Error(`REST PATCH falhou (HTTP ${patchResp.status})`);
    e.code = restErrorCode(patchResp.status, body);
    throw e;
  }
  const getResp = await fetchWithTimeout(url, { method: "GET" }, 5000);
  if (!getResp.ok) {
    const body = await getResp.json().catch(() => null);
    const e: any = new Error(`REST GET de confirmação falhou (HTTP ${getResp.status})`);
    e.code = getResp.status === 404 ? "not-confirmed" : restErrorCode(getResp.status, body);
    throw e;
  }
  const docJson: any = await getResp.json().catch(() => null);
  const expected = payload?.orderNumber != null ? String(payload.orderNumber) : null;
  const got = docJson?.fields?.orderNumber?.stringValue;
  if (expected && got !== expected) {
    const e: any = new Error("Documento REST não confirmado (orderNumber divergente)");
    e.code = "not-confirmed";
    throw e;
  }
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, code: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => {
        const e: any = new Error("Timeout na nuvem");
        e.code = code;
        reject(e);
      }, timeoutMs)
    ),
  ]);
}

export function checkStoreStatus(manualOpen: boolean | string, schedule: WeeklySchedule, date: Date = new Date()): boolean {
  // "never" (nunca abre), "temp_no_driver" (fechado temporariamente por
  // falta de entregadores) e "pickup_only" (aberto somente para retirada)
  // fecham o canal avaliado — no delivery, os dois últimos mantêm o
  // balcão/retirada funcionando pelo canal do balcão.
  if (
    manualOpen === "closed" ||
    manualOpen === "never" ||
    manualOpen === "temp_no_driver" ||
    manualOpen === "pickup_only" ||
    manualOpen === false ||
    manualOpen === "false"
  ) {
    return false;
  }
  if (manualOpen === "open" || manualOpen === true || manualOpen === "true") {
    return true;
  }
  
  const day = date.getDay(); // 0-6
  const daySchedule = schedule[day];
  if (!daySchedule) return false;
  
  if (daySchedule.status === "never" || daySchedule.status === "closed") {
    return false;
  }
  
  // daySchedule.status === "open"
  const currentHours = date.getHours();
  const currentMs = currentHours * 60 + date.getMinutes();
  
  const [openH, openM] = daySchedule.openTime.split(":").map(Number);
  const [closeH, closeM] = daySchedule.closeTime.split(":").map(Number);
  
  const openMs = (openH || 0) * 60 + (openM || 0);
  const closeMs = (closeH || 0) * 60 + (closeM || 0);
  
  if (closeMs < openMs) {
    // Overnight e.g. 18:00 to 02:00
    return currentMs >= openMs || currentMs <= closeMs;
  }
  
  return currentMs >= openMs && currentMs <= closeMs;
}

// ---------------------------------------------------------------------------
// Verificação de versão do site (anti-cache antigo) — CORRECAO-CACHE
//
// Problema: sem Cache-Control no hosting, o navegador do cliente guarda
// o index.html/JS antigos por dias e continua rodando a versão velha
// mesmo depois de um deploy (foi o que deixou clientes sem o fallback
// REST de gravação). Os headers do firebase.json resolvem a próxima
// visita; esta verificação resolve quem JÁ está com a versão velha.
//
// Como funciona (só no carregamento inicial da página, nunca no meio
// de um pedido):
//  1. Busca /version.json SEM cache (gerado a cada build pelo plugin
//     em vite.config.ts). Se a versão do servidor for diferente da
//     embutida neste bundle (__APP_BUILD_ID__), recarrega UMA vez.
//  2. Plano B, independente do version.json: busca o index.html fresco
//     (fetch com cache "no-store") e compara o arquivo JS com hash
//     (/assets/index-*.js) que o servidor está servindo com o que está
//     rodando nesta aba. Se for diferente, recarrega UMA vez.
//  - Proteção contra loop: sessionStorage guarda o alvo do reload por
//    10 min; se já recarregou para aquele alvo, não recarrega de novo.
//  - Se qualquer busca falhar (offline, version.json ausente etc.),
//    não faz nada. Nunca lança erro.
// ---------------------------------------------------------------------------
declare const __APP_BUILD_ID__: string | undefined;
const RUNNING_BUILD_ID: string | null =
  typeof __APP_BUILD_ID__ !== "undefined" && __APP_BUILD_ID__
    ? String(__APP_BUILD_ID__)
    : null;

const VERSION_RELOAD_GUARD_KEY = "pizza_version_reload_guard";

function reloadOnceForNewVersion(targetId: string): void {
  try {
    const raw = sessionStorage.getItem(VERSION_RELOAD_GUARD_KEY);
    if (raw) {
      const guard = JSON.parse(raw);
      if (guard && guard.target === targetId && Date.now() - (guard.at || 0) < 10 * 60 * 1000) {
        return; // já recarregou para esta versão há pouco — não entrar em loop
      }
    }
    sessionStorage.setItem(
      VERSION_RELOAD_GUARD_KEY,
      JSON.stringify({ target: targetId, at: Date.now() })
    );
  } catch (e) {}
  window.location.reload();
}

function clearVersionReloadGuard(): void {
  try {
    sessionStorage.removeItem(VERSION_RELOAD_GUARD_KEY);
  } catch (e) {}
}

async function checkSiteVersionOnLoad(): Promise<void> {
  try {
    if (typeof window === "undefined" || typeof fetch === "undefined") return;

    // 1) /version.json gerado no build
    try {
      const resp = await fetch(`/version.json?ts=${Date.now()}`, { cache: "no-store" });
      if (resp.ok) {
        const contentType = resp.headers.get("content-type") || "";
        // Se o arquivo não existir, o hosting devolve o index.html
        // (rewrite) — só aceitar resposta JSON de verdade.
        if (contentType.includes("json")) {
          const data: any = await resp.json().catch(() => null);
          const serverVersion = data && data.version ? String(data.version) : null;
          if (serverVersion && RUNNING_BUILD_ID) {
            if (serverVersion !== RUNNING_BUILD_ID) {
              reloadOnceForNewVersion(serverVersion);
              return;
            }
            clearVersionReloadGuard();
            return; // versão confere — nada mais a fazer
          }
        }
      }
    } catch (e) {}

    // 2) Plano B: comparar o JS com hash do index.html fresco com o
    // JS que está rodando nesta aba.
    const htmlResp = await fetch(`/?vcheck=${Date.now()}`, { cache: "no-store" });
    if (!htmlResp.ok) return;
    const html = await htmlResp.text();
    const match = html.match(/\/assets\/[A-Za-z0-9._-]+\.js/);
    if (!match) return;
    const serverAsset = match[0];
    let runningAsset: string | null = null;
    const scripts = Array.from(document.scripts || []);
    for (const s of scripts) {
      try {
        const p = new URL(s.src).pathname;
        if (p.startsWith("/assets/") && p.endsWith(".js")) {
          runningAsset = p;
          break;
        }
      } catch (e) {}
    }
    if (!runningAsset) return; // dev mode ou formato inesperado — não fazer nada
    if (runningAsset !== serverAsset) {
      reloadOnceForNewVersion(serverAsset);
    } else {
      clearVersionReloadGuard();
    }
  } catch (e) {
    // Offline ou qualquer falha: não fazer nada.
  }
}

// Hierarquia de status do pedido para proteção estrita contra regressões/rollbacks acidentais (anti-rollback)
const STATUS_RANK: Record<string, number> = {
  pending: 0,
  preparing: 1,
  delivery: 2,
  completed: 3,
  cancelled: 3
};

export default function App() {
  // Trava de status recente em memória (imunidade de 45 segundos contra pacotes ou snapshots obsoletos)
  const recentStatusLocksRef = useRef<Map<string, { status: OrderStatus; epoch: number }>>(new Map());
  
  const defaultSchedule: WeeklySchedule = {
    0: { status: "open", openTime: "18:00", closeTime: "23:59" }, // Dom
    1: { status: "open", openTime: "18:00", closeTime: "23:59" }, // Seg
    2: { status: "open", openTime: "18:00", closeTime: "23:59" }, // Ter
    3: { status: "open", openTime: "18:00", closeTime: "23:59" }, // Qua
    4: { status: "open", openTime: "18:00", closeTime: "23:59" }, // Qui
    5: { status: "open", openTime: "18:00", closeTime: "23:59" }, // Sex
    6: { status: "open", openTime: "18:00", closeTime: "23:59" }, // Sab
  };

  
  // Persistent items using standard browser localStorage
  const [categories, setCategories] = useState<Category[]>(() => {
    let parsed = DEFAULT_CATEGORIES;
    try {
      const saved = localStorage.getItem("pizza_categories");
      if (saved) parsed = JSON.parse(saved);
    } catch (e) {
      console.warn("Error loading pizza_categories:", e);
    }
    const hasRefri = parsed.some((c: any) => c.id === "cat_refri" || (c.name || "").toLowerCase().includes("refri"));
    if (!hasRefri) {
      parsed.push({ id: "cat_refri", name: "Refrigerantes", type: "bebida", isAvailable: true });
    }
    return parsed.map((c: any) => {
      if (c.id === "cat_salgada" && c.name !== "Pizzas Salgadas") {
        return { ...c, name: "Pizzas Salgadas" };
      }
      return c;
    });
  });

  const [menuItems, setMenuItems] = useState<MenuItem[]>(() => {
    try {
      const deletedIds = new Set<string>(JSON.parse(localStorage.getItem("pizza_deleted_menu_item_ids") || "[]"));
      deletedIds.add("d5"); // Suco de Laranja permanently removed
      deletedIds.add("d6"); // Suco de Uva permanently removed
      deletedIds.add("p_choconana"); // CHOCONANA duplicado (salgadas) removido 2026-12-22 — mantido o de Doces
      deletedIds.add("p_lombo_catupiry"); // LOMBO CATUPIRY duplicado removido 2026-12-22 — mantido o de foto real
      deletedIds.add("guarana_2l"); // GUARANÁ lata duplicado removido 2026-12-22 — mantido guarana_lata_350ml
      try { localStorage.setItem("pizza_deleted_menu_item_ids", JSON.stringify(Array.from(deletedIds))); } catch (e) {}

      const saved = localStorage.getItem("pizza_menu_items_v2");
      const list: MenuItem[] = saved ? JSON.parse(saved) : DEFAULT_MENU_ITEMS;
      const filtered = list.filter(item => {
        const isDeleted = deletedIds.has(item.id);
        const isLaranja = (item.name || "").toLowerCase().includes("suco del valle laranja");
        return !isDeleted && !isLaranja;
      });
      const hasPepsi = filtered.some(i => i.name.toUpperCase().includes("PEPSI"));
      if (!hasPepsi) {
        filtered.push({
          id: "pepsi_lata_350ml",
          name: "PEPSI LATA 350ML",
          description: "Refrigerante de cola lata 350ml bem gelado.",
          price: 6.00,
          categoryId: "cat_refri",
          image: "https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=500&auto=format&fit=crop&q=80",
          isAvailable: true,
        });
      }
      const hasGuarana = filtered.some(i => i.name.toUpperCase().includes("GUARANA") || i.name.toUpperCase().includes("GUARANÁ"));
      if (!hasGuarana) {
        filtered.push({
          id: "guarana_lata_350ml",
          name: "GUARANA ANTARCTICA LATA 350ML",
          description: "Refrigerante de guaraná lata 350ml trincando de gelada.",
          price: 6.00,
          categoryId: "cat_refri",
          image: "https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=500&auto=format&fit=crop&q=80",
          isAvailable: true,
        });
      }
      return filtered.map(item => {
        const isPizza = item.categoryId === "cat_salgada" || item.categoryId === "cat_doce";
        let updatedItem = {
          ...item,
          image: resolvePizzaImage(item.name, item.categoryId, item.image)
        };
        if (isPizza) {
          const flavorType = item.flavorType || getFixedPizzaFlavorType(item.name);
          let p30 = 46.90;
          let p40 = 54.90;
          if (flavorType === "promocional") {
            p30 = 41.90;
            p40 = 49.90;
          } else if (flavorType === "especial") {
            p30 = 58.90;
            p40 = 73.90;
          }
          // If the item had outdated defaults or missing prices, calibrate to official rates
          const price30cm = (item.price30cm && item.price30cm !== 39.90 && item.price30cm !== 44.90 && item.price30cm !== 56.90) ? item.price30cm : p30;
          const price40cm = (item.price40cm && item.price40cm !== 44.90 && item.price40cm !== 49.90 && item.price40cm !== 69.90) ? item.price40cm : p40;
          updatedItem = {
            ...updatedItem,
            description: "",
            flavorType,
            price: price30cm, // Menor valor da pizza (A partir de 30cm)
            price30cm,
            price40cm,
            deliveryPrice: (item.deliveryPrice && item.deliveryPrice !== 39.90 && item.deliveryPrice !== 44.90 && item.deliveryPrice !== 56.90) ? item.deliveryPrice : price30cm,
            deliveryPrice30cm: price30cm,
            deliveryPrice40cm: price40cm
          };
        }
        return updatedItem;
      });
    } catch (e) {
      console.warn("Error loading pizza_menu_items_v2:", e);
      return DEFAULT_MENU_ITEMS;
    }
  });

  const [borders, setBorders] = useState<Border[]>(() => {
    try {
      const saved = localStorage.getItem("pizza_borders_v2");
      return saved ? JSON.parse(saved) : DEFAULT_BORDERS;
    } catch (e) {
      console.warn("Error loading pizza_borders_v2:", e);
      return DEFAULT_BORDERS;
    }
  });

  const [orders, setOrders] = useState<Order[]>(() => {
    try {
      const saved = localStorage.getItem("pizza_orders");
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.warn("Error loading pizza_orders:", e);
      return [];
    }
  });

  const [coupons, setCoupons] = useState<Coupon[]>(() => {
    try {
      const saved = localStorage.getItem("pizza_coupons");
      return saved ? JSON.parse(saved) : DEFAULT_COUPONS;
    } catch (e) {
      console.warn("Error loading pizza_coupons:", e);
      return DEFAULT_COUPONS;
    }
  });

  const [neighborhoods, setNeighborhoods] = useState<NeighborhoodFee[]>(() => {
    try {
      const saved = localStorage.getItem("pizza_neighborhoods");
      return saved ? JSON.parse(saved) : DEFAULT_NEIGHBORHOODS;
    } catch (e) {
      console.warn("Error loading pizza_neighborhoods:", e);
      return DEFAULT_NEIGHBORHOODS;
    }
  });

  const [deliveryCircles, setDeliveryCircles] = useState<DeliveryCircle[]>(() => {
    const defaultCircles = [
      { id: "c1", name: "Raio 2.0 km (Zona Grátis)", maxDistanceKm: 2.0, fee: 0.00, deliveryTime: "20-30 min", isActive: true },
      { id: "c2", name: "Raio 3.0 km (Zona 2)", maxDistanceKm: 3.0, fee: 7.00, deliveryTime: "25-35 min", isActive: true },
      { id: "c3", name: "Raio 5.0 km (Zona 3)", maxDistanceKm: 5.0, fee: 9.50, deliveryTime: "30-45 min", isActive: true },
      { id: "c4", name: "Raio 7.5 km (Zona 4)", maxDistanceKm: 7.5, fee: 12.00, deliveryTime: "40-55 min", isActive: true },
      { id: "c5", name: "Raio 10.0 km (Zona 5)", maxDistanceKm: 10.0, fee: 16.00, deliveryTime: "45-60 min", isActive: true }
    ];
    try {
      const saved = localStorage.getItem("pizza_delivery_circles");
      return saved ? JSON.parse(saved) : defaultCircles;
    } catch (e) {
      console.warn("Error loading pizza_delivery_circles:", e);
      return defaultCircles;
    }
  });

  const [excludedNeighborhoods, setExcludedNeighborhoods] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("pizza_excluded_neighborhoods");
      return saved ? JSON.parse(saved) : ["Bairro Industrial Excluído"];
    } catch (e) {
      console.warn("Error loading pizza_excluded_neighborhoods:", e);
      return ["Bairro Industrial Excluído"];
    }
  });

  const [ingredients, setIngredients] = useState<Ingredient[]>(() => {
    try {
      const saved = localStorage.getItem("pizza_ingredients");
      return saved ? JSON.parse(saved) : DEFAULT_INGREDIENTS;
    } catch (e) {
      console.warn("Error loading pizza_ingredients:", e);
      return DEFAULT_INGREDIENTS;
    }
  });


  const [activeOrderId, setActiveOrderId] = useState<string | null>(() => {
    try {
      const saved = localStorage.getItem("pizza_active_order_id");
      if (!saved) return null;
      if (localStorage.getItem(`pizza_dismissed_order_${saved}`) === "true") {
        localStorage.removeItem("pizza_active_order_id");
        return null;
      }
      return saved;
    } catch (e) {
      return null;
    }
  });

  const [deliveryManualOpen, setDeliveryManualOpen] = useState<any>(() => {
    const saved = localStorage.getItem("pizza_delivery_manual_open");
    if (!saved) return "auto";
    if (saved === "true") return "open";
    if (saved === "false") return "closed";
    return saved; // "auto" | "open" | "closed"
  });

  const [balcaoManualOpen, setBalcaoManualOpen] = useState<any>(() => {
    const saved = localStorage.getItem("pizza_balcao_manual_open");
    if (!saved) return "auto";
    if (saved === "true") return "open";
    if (saved === "false") return "closed";
    return saved; // "auto" | "open" | "closed"
  });

  const [retiradaOnlyMode, setRetiradaOnlyMode] = useState<boolean>(() => {
    const saved = localStorage.getItem("pizza_retirada_only_mode");
    return saved === "true";
  });

  const [scheduledDeliveryMode, setScheduledDeliveryMode] = useState<boolean>(() => {
    const saved = localStorage.getItem("pizza_scheduled_delivery_mode");
    return saved === "true";
  });

  const [deliverySchedule, setDeliverySchedule] = useState<WeeklySchedule>(() => {
    try {
      const saved = localStorage.getItem("pizza_delivery_schedule");
      return saved ? JSON.parse(saved) : defaultSchedule;
    } catch (e) {
      console.warn("Error loading pizza_delivery_schedule:", e);
      return defaultSchedule;
    }
  });

  const [balcaoSchedule, setBalcaoSchedule] = useState<WeeklySchedule>(() => {
    try {
      const saved = localStorage.getItem("pizza_balcao_schedule");
      return saved ? JSON.parse(saved) : defaultSchedule;
    } catch (e) {
      console.warn("Error loading pizza_balcao_schedule:", e);
      return defaultSchedule;
    }
  });

  // ------------------------------------------------------------------
  // CORRECAO-HORARIOS-CORRIDA (21/12/2026): suporte à serialização dos
  // salvamentos das grades (ver runScheduleSave, mais abaixo).
  // - *ScheduleRef: espelho síncrono da grade mais recente (intenção
  //   mais nova do usuário), para cada salvamento montar a grade a
  //   partir do estado atual — nunca de uma cópia velha da render.
  // - *ScheduleConfirmedRef: última grade que o SERVIDOR confirmou
  //   (salvamento confirmado ou valor vindo do listener). É o alvo da
  //   reversão em caso de falha — nunca um valor intermediário.
  // - *ScheduleQueueRef / *ScheduleSeqRef: fila (mutex) por canal e
  //   contador de sequência das intenções de salvamento.
  // ------------------------------------------------------------------
  const deliveryScheduleRef = useRef<WeeklySchedule>(deliverySchedule);
  const balcaoScheduleRef = useRef<WeeklySchedule>(balcaoSchedule);
  const deliveryScheduleConfirmedRef = useRef<WeeklySchedule>(deliverySchedule);
  const balcaoScheduleConfirmedRef = useRef<WeeklySchedule>(balcaoSchedule);
  const deliveryScheduleQueueRef = useRef<Promise<{ ok: boolean; error?: string }>>(Promise.resolve({ ok: true }));
  const balcaoScheduleQueueRef = useRef<Promise<{ ok: boolean; error?: string }>>(Promise.resolve({ ok: true }));
  const deliveryScheduleSeqRef = useRef(0);
  const balcaoScheduleSeqRef = useRef(0);

  useEffect(() => { deliveryScheduleRef.current = deliverySchedule; }, [deliverySchedule]);
  useEffect(() => { balcaoScheduleRef.current = balcaoSchedule; }, [balcaoSchedule]);

  const [nowDate, setNowDate] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setNowDate(new Date());
    }, 10000); // Check every 10 seconds
    return () => clearInterval(timer);
  }, []);

  // Verificação de versão (anti-cache antigo): roda UMA vez, só no
  // carregamento inicial da página. Se o servidor já estiver numa
  // versão mais nova que a desta aba, recarrega uma única vez. Nunca
  // roda de novo durante a sessão, então não interrompe pedido em
  // andamento. Ver checkSiteVersionOnLoad acima.
  useEffect(() => {
    checkSiteVersionOnLoad();
  }, []);

  // Restore any user-uploaded photos cached in IndexedDB
  useEffect(() => {
    loadAllProductImagesFromStorage().then(imgMap => {
      if (imgMap && Object.keys(imgMap).length > 0) {
        setMenuItems(prev => prev.map(item => {
          if (imgMap[item.id]) {
            const currentImg = (item.image || "").trim();
            const cachedImg = (imgMap[item.id] || "").trim();
            // ONLY restore if current item has NO image or has the generic placeholder logo
            // NEVER overwrite a valid external URL (like ImgBB or Unsplash)
            if (!currentImg || currentImg === "" || currentImg === "/pizzabar_logo.webp") {
              return { ...item, image: cachedImg };
            }
          }
          return item;
        }));
      }
    }).catch(() => {});
  }, []);

  const isDeliveryOpen = React.useMemo(() => {
    if (retiradaOnlyMode) return false;
    return checkStoreStatus(deliveryManualOpen, deliverySchedule, nowDate);
  }, [deliveryManualOpen, deliverySchedule, nowDate, retiradaOnlyMode]);

  const isBalcaoOpen = React.useMemo(() => {
    return checkStoreStatus(balcaoManualOpen, balcaoSchedule, nowDate);
  }, [balcaoManualOpen, balcaoSchedule, nowDate]);

  const isStoreOpen = React.useMemo(() => {
    return isDeliveryOpen || isBalcaoOpen;
  }, [isDeliveryOpen, isBalcaoOpen]);

  const setIsStoreOpen = (val: boolean) => {
    const mapped = val ? "open" : "closed";
    const now = Date.now();
    setDeliveryManualOpen(mapped);
    setBalcaoManualOpen(mapped);
    setRetiradaOnlyMode(false);
    localStorage.setItem("pizza_delivery_manual_open", mapped);
    localStorage.setItem("pizza_balcao_manual_open", mapped);
    localStorage.setItem("pizza_retirada_only_mode", "false");
    localStorage.setItem("pizza_settings_updated_at", String(now));
    if (isFirebaseReady) {
      setDoc(doc(db, "systemSettings", "global"), {
        deliveryManualOpen: mapped,
        balcaoManualOpen: mapped,
        retiradaOnlyMode: false,
        isStoreOpen: val,
        settingsUpdatedAt: now
      }, { merge: true }).catch(err => console.error("Error setting overall open status:", err));
    }
    try {
      if (typeof window !== "undefined" && "BroadcastChannel" in window) {
        const bc = new BroadcastChannel("pizza_app_orders_channel");
        bc.postMessage({ type: "SETTINGS_UPDATED", key: "pizza_delivery_manual_open", value: mapped, updatedAt: now });
        bc.postMessage({ type: "SETTINGS_UPDATED", key: "pizza_balcao_manual_open", value: mapped, updatedAt: now });
        bc.close();
      }
    } catch (e) {}
  };

  const [motoboys, setMotoboys] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("pizza_motoboys");
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.warn("Error loading pizza_motoboys:", e);
    }
    return ["Augusto Raposo", "Bruno Motoboy"];
  });

  const [fixedMotoboy, setFixedMotoboy] = useState<string | null>(() => {
    return localStorage.getItem("pizza_fixed_motoboy") || null;
  });

  // Cart state persisted in localStorage across sessions, tabs and views
  const [cart, setCart] = useState<OrderItem[]>(() => {
    try {
      const saved = localStorage.getItem("pizza_saved_cart");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem("pizza_saved_cart", JSON.stringify(cart));
    } catch (e) {
      console.error("Error saving cart to localStorage:", e);
    }
  }, [cart]);

  const resolvedMenuItems = React.useMemo(() => {
    const mapped = menuItems.map(item => {
      let updatedItem = { ...item };
      if (!updatedItem.isAvailable) {
        return { ...updatedItem, isAvailable: false };
      }
      if (updatedItem.ingredients && updatedItem.ingredients.length > 0) {
        const inactiveIngs = ingredients.filter(ing => !ing.isAvailable).map(ing => ing.id);
        const hasInactive = updatedItem.ingredients.some(id => inactiveIngs.includes(id));
        if (hasInactive) {
          const pausedIngNames = ingredients.filter(ing => !ing.isAvailable && updatedItem.ingredients?.includes(ing.id)).map(ing => ing.name);
          return { 
            ...updatedItem, 
            isAvailable: false, 
            pausedByIngredient: true,
            pausedIngredientsList: pausedIngNames 
          };
        }
      }
      return updatedItem;
    });

    const seenIds = new Set<string>();
    const uniqueItems: MenuItem[] = [];
    mapped.forEach(item => {
      if (!seenIds.has(item.id)) {
        seenIds.add(item.id);
        uniqueItems.push(item);
      }
    });
    return uniqueItems;
  }, [menuItems, ingredients]);

  const [deliveryTimeEstimate, setDeliveryTimeEstimate] = useState<string>(() => {
    return localStorage.getItem("pizza_delivery_time_estimate") || "35-50 min";
  });

  const [preparationTimeEstimate, setPreparationTimeEstimate] = useState<string>(() => {
    return localStorage.getItem("pizza_preparation_time_estimate") || "20 a 30 minutos";
  });

  const [printSettings, setPrintSettings] = useState<any>(() => {
    const defaultSettings = {
      paperWidth: 76,
      titleFontSize: 20,
      headerFontSize: 17,
      itemFontSize: 14,
      subtotalFontSize: 13.5,
      showStoreHeader: true,
      storeName: "PIZZA BAR CURITIBA",
      storeAddress: "Trajano Reis, 289 • Curitiba",
      storeWhatsApp: "4132338581",
      showLogo: true,
      showItemFlavorsConcat: true,
      showItemObservations: true,
      showItemBorders: true,
      showAddressDetails: true,
      showPaymentStatusBadge: true,
      showMotoboySignature: true,
      noCommandPrintForMotoboy: false,
      footerMessage: "Recibo de concordância do entregador. Obrigado!"
    };
    try {
      const saved = localStorage.getItem("pizza_print_settings");
      return saved ? JSON.parse(saved) : defaultSettings;
    } catch (e) {
      console.warn("Error loading pizza_print_settings:", e);
      return defaultSettings;
    }
  });

  // State for editable pizza category prices
  const [pizzaCategoryPrices, setPizzaCategoryPrices] = useState<any>(() => {
    const defaultPrices = {
      promocional30cm: 41.90,
      promocional40cm: 49.90,
      tradicional30cm: 46.90,
      tradicional40cm: 54.90,
      especial30cm: 58.90,
      especial40cm: 73.90
    };
    try {
      const saved = localStorage.getItem("pizza_category_prices");
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          ...defaultPrices,
          ...parsed,
          // Migrate any legacy defaults to the official rates
          promocional30cm: (parsed.promocional30cm === 39.90 || !parsed.promocional30cm) ? 41.90 : parsed.promocional30cm,
          promocional40cm: (parsed.promocional40cm === 44.90 || !parsed.promocional40cm) ? 49.90 : parsed.promocional40cm,
          tradicional30cm: (parsed.tradicional30cm === 44.90 || !parsed.tradicional30cm) ? 46.90 : parsed.tradicional30cm,
          tradicional40cm: (parsed.tradicional40cm === 49.90 || !parsed.tradicional40cm) ? 54.90 : parsed.tradicional40cm,
          especial30cm: (parsed.especial30cm === 56.90 || !parsed.especial30cm) ? 58.90 : parsed.especial30cm,
          especial40cm: (parsed.especial40cm === 69.90 || !parsed.especial40cm) ? 73.90 : parsed.especial40cm,
        };
      }
      return defaultPrices;
    } catch (e) {
      console.warn("Error loading pizza_category_prices:", e);
      return defaultPrices;
    }
  });

  // Real-time synchronization heartbeat & latency monitoring
  const [syncStatus, setSyncStatus] = useState<"connected" | "syncing" | "offline">("connected");
  const [lastSyncTime, setLastSyncTime] = useState<Date>(new Date());

  // Check if session is a restricted client (opened via exclusive client link - hides admin panel and motoboy features)
  const [isClientRestricted, setIsClientRestricted] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("admin") === "true" || params.get("pdv") === "true") {
      localStorage.removeItem("pizza_client_restricted");
      localStorage.removeItem("pizza_motoboy_restricted");
      localStorage.removeItem("pizza_motoboy_active_name");
      return false;
    }
    const clientParam = params.get("clientOnly") === "true" || params.get("client") === "true";
    if (clientParam) {
      localStorage.setItem("pizza_client_restricted", "true");
      localStorage.removeItem("pizza_motoboy_restricted");
      localStorage.removeItem("pizza_motoboy_active_name");
      return true;
    }
    const motoboyParam = params.get("motoboy");
    if (motoboyParam) {
      localStorage.removeItem("pizza_client_restricted");
      return false;
    }
    return localStorage.getItem("pizza_client_restricted") === "true";
  });

  // Current Interface View: "admin" | "client" | "motoboy"
  const [portalMode, setPortalMode] = useState<"admin" | "client" | "motoboy">(() => {
    const params = new URLSearchParams(window.location.search);
    const modeParam = params.get("mode");
    const appParam = params.get("app");
    if (params.get("pdv") === "true" || modeParam === "admin" || appParam === "store" || appParam === "pizzaria" || appParam === "admin") {
      return "admin";
    }
    if (isClientRestricted) {
      return "client";
    }
    return "client";
  });

  const [lastFirebaseError, setLastFirebaseError] = useState<string | null>(firebaseInitError);

  // A contingência local foi removida definitivamente para garantir sincronização total na Nuvem (Firebase)
  const localOnlyMode = false;
  const setLocalOnlyMode = (val: boolean) => {};

  useEffect(() => {
    localStorage.removeItem("pizza_contingency_local_only");
  }, []);

  const [autoContingencyDisabled, setAutoContingencyDisabled] = useState<boolean>(() => {
    return true; // Sempre desabilitado
  });

  const [isFirebaseReady, setIsFirebaseReady] = useState(isFirebaseReadyOriginal);

  useEffect(() => {
    registerFirebaseReadyListener(() => {
      setIsFirebaseReady(true);
    });
  }, []);

  // Password Authentication State for Admin
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(() => {
    return localStorage.getItem("pizza_admin_authenticated") === "true";
  });

  const [adminPasswordInput, setAdminPasswordInput] = useState("");
  const [adminLoginError, setAdminLoginError] = useState("");

  const handleAdminLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setAdminLoginError("");
    const cleaned = adminPasswordInput.trim();
    if (cleaned === "admin" || cleaned === "admin289" || cleaned === "123") {
      playSound("click");
      setIsAdminAuthenticated(true);
      localStorage.setItem("pizza_admin_authenticated", "true");
      setAdminPasswordInput("");
    } else {
      playSound("error");
      setAdminLoginError("Senha de administrador incorreta. Tente novamente.");
    }
  };

  const handleLogoutAdmin = () => {
    playSound("click");
    setIsAdminAuthenticated(false);
    localStorage.removeItem("pizza_admin_authenticated");
  };

  // Register real-time database connection error and success listeners on mount
  useEffect(() => {
    registerFirebaseErrorListener((err) => {
      setLastFirebaseError(err);
    });
    registerFirebaseConnectionSuccessListener(() => {
      setLastFirebaseError(null);
    });
  }, []);

  // 🔄 CONTROLE DE VERSÃO E LIMPEZA DE CACHE OBSOLETO DO LOCALSTORAGE
  useEffect(() => {
    try {
      const APP_CODE_VERSION = "v18_clean_images"; 
      const storedVersion = localStorage.getItem("pizza_app_version");
      if (storedVersion !== APP_CODE_VERSION) {
        // Removemos dados que possam conter URLs locais antigas
        localStorage.removeItem("pizza_menu_items_v2");
        localStorage.removeItem("pizza_category_prices");
        localStorage.removeItem("pizza_contingency_local_only");
        localStorage.setItem("pizza_app_version", APP_CODE_VERSION);
      }
    } catch (e) {}
  }, []);

  // 📱 SINCRO-WAKEUP: Re-conecta e re-sincroniza dados com o Firestore instantaneamente
  // sempre que o cliente volta para a aba do navegador (evita congelamentos de segundo plano em celulares)
  useEffect(() => {
    const handleWakeUp = () => {
      console.log("Aba retomou foco/visibilidade. Sincronizando preços e disponibilidade em tempo real...");
      if (isFirebaseReady) {
        // Força uma leitura direta do Firestore para garantir que o cliente pegue as alterações mais recentes
        getDoc(doc(db, "systemSettings", "global")).then((snap) => {
          if (snap.exists()) {
            const data = snap.data();
            if (data.pizzaCategoryPrices !== undefined) {
              setPizzaCategoryPrices(data.pizzaCategoryPrices);
              localStorage.setItem("pizza_category_prices", JSON.stringify(data.pizzaCategoryPrices));
            }
            if (data.deliveryManualOpen !== undefined) setDeliveryManualOpen(data.deliveryManualOpen);
            if (data.balcaoManualOpen !== undefined) setBalcaoManualOpen(data.balcaoManualOpen);
          }
        }).catch(err => {
          console.warn("Erro sutil ao re-sincronizar após wakeup (Firestore tentará novamente em segundo plano):", err);
        });
      }
    };

    window.addEventListener("focus", handleWakeUp);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        handleWakeUp();
      }
    });

    return () => {
      window.removeEventListener("focus", handleWakeUp);
    };
  }, [isFirebaseReady]);

  // 🔄 REAL-TIME LOCAL STORAGE SYNC: Permite sincronização instantânea em tempo real entre abas/iframe do mesmo navegador
  // quando o sistema está em Modo de Contingência Local (Offline / Salvando em Cache)
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent | any) => {
      try {
        if (!e.key || e.key === "pizza_orders") {
          const rawOrders = e.newValue || localStorage.getItem("pizza_orders");
          if (rawOrders) {
            try {
              const incomingList = JSON.parse(rawOrders) as Order[];
              if (Array.isArray(incomingList)) {
                setOrders(prev => {
                  const now = Date.now();
                  return incomingList.map(inc => {
                    const lock = recentStatusLocksRef.current.get(inc.id);
                    let safe = { ...inc };
                    if (lock && (now - lock.epoch < 45000)) {
                      if ((STATUS_RANK[lock.status] ?? 0) > (STATUS_RANK[safe.status] ?? 0)) {
                        safe.status = lock.status;
                      }
                    }
                    const existing = prev.find(p => p.id === safe.id);
                    if (existing && (STATUS_RANK[existing.status] ?? 0) > (STATUS_RANK[safe.status] ?? 0)) {
                      safe.status = existing.status;
                      safe.statusUpdatedAt = existing.statusUpdatedAt || safe.statusUpdatedAt;
                      safe.statusEpoch = Math.max(safe.statusEpoch || 0, existing.statusEpoch || 0);
                    }
                    return safe;
                  });
                });
              }
            } catch (err) {}
          }
        }
        if (!e.key) return;
        switch (e.key) {
          case "pizza_coupons":
            if (e.newValue) setCoupons(JSON.parse(e.newValue));
            break;
          case "pizza_categories":
            if (e.newValue) setCategories(JSON.parse(e.newValue));
            break;
          case "pizza_menu_items_v2":
            if (e.newValue) setMenuItems(JSON.parse(e.newValue));
            break;
          case "pizza_borders_v2":
            if (e.newValue) setBorders(JSON.parse(e.newValue));
            break;
          case "pizza_neighborhoods":
            if (e.newValue) setNeighborhoods(JSON.parse(e.newValue));
            break;
          case "pizza_ingredients":
            if (e.newValue) setIngredients(JSON.parse(e.newValue));
            break;
          case "pizza_delivery_circles":
            if (e.newValue) setDeliveryCircles(JSON.parse(e.newValue));
            break;
          case "pizza_excluded_neighborhoods":
            if (e.newValue) setExcludedNeighborhoods(JSON.parse(e.newValue));
            break;
          case "pizza_delivery_time_estimate":
            if (e.newValue) setDeliveryTimeEstimate(e.newValue);
            break;
          case "pizza_preparation_time_estimate":
            if (e.newValue) setPreparationTimeEstimate(e.newValue);
            break;
          case "pizza_category_prices":
            if (e.newValue) setPizzaCategoryPrices(JSON.parse(e.newValue));
            break;
          case "pizza_print_settings":
            if (e.newValue) setPrintSettings(JSON.parse(e.newValue));
            break;
          case "pizza_delivery_manual_open":
            if (e.newValue) {
              const val = e.newValue === "true" ? "open" : e.newValue === "false" ? "closed" : e.newValue;
              setDeliveryManualOpen(val);
            }
            break;
          case "pizza_balcao_manual_open":
            if (e.newValue) {
              const val = e.newValue === "true" ? "open" : e.newValue === "false" ? "closed" : e.newValue;
              setBalcaoManualOpen(val);
            }
            break;
          case "pizza_retirada_only_mode":
            if (e.newValue) setRetiradaOnlyMode(e.newValue === "true");
            break;
          case "pizza_scheduled_delivery_mode":
            if (e.newValue) setScheduledDeliveryMode(e.newValue === "true");
            break;
          case "pizza_delivery_schedule":
            if (e.newValue) setDeliverySchedule(JSON.parse(e.newValue));
            break;
          case "pizza_balcao_schedule":
            if (e.newValue) setBalcaoSchedule(JSON.parse(e.newValue));
            break;
          default:
            break;
        }
      } catch (err) {
        console.warn("Erro ao processar sincronização local entre abas:", err);
      }
    };

    window.addEventListener("storage", handleStorageChange);

    let bc: BroadcastChannel | null = null;
    if (typeof window !== "undefined" && "BroadcastChannel" in window) {
      bc = new BroadcastChannel("pizza_app_orders_channel");
      bc.onmessage = (msg) => {
        if (!msg.data) return;
        if (msg.data.type === "ORDER_CREATED" || msg.data.type === "ORDERS_UPDATED" || msg.data.type === "ORDER_STATUS_UPDATED") {
          if (msg.data.order) {
            const newOrd = msg.data.order as Order;
            if (msg.data.type === "ORDER_STATUS_UPDATED" && newOrd.status) {
              recentStatusLocksRef.current.set(newOrd.id, { status: newOrd.status, epoch: Date.now() });
            }
            setOrders(prev => {
              const existing = prev.find(o => o.id === newOrd.id);
              let safeOrd = { ...newOrd };
              if (existing) {
                const prevRank = STATUS_RANK[existing.status] ?? 0;
                const newRank = STATUS_RANK[safeOrd.status] ?? 0;
                if (prevRank > newRank) {
                  safeOrd.status = existing.status;
                  safeOrd.statusUpdatedAt = existing.statusUpdatedAt || safeOrd.statusUpdatedAt;
                  safeOrd.statusEpoch = Math.max(safeOrd.statusEpoch || 0, existing.statusEpoch || 0);
                }
              }
              const exists = prev.some(o => o.id === safeOrd.id);
              const updated = exists 
                ? prev.map(o => o.id === safeOrd.id ? { ...o, ...safeOrd } : o) 
                : [safeOrd, ...prev];
              try { localStorage.setItem("pizza_orders", JSON.stringify(updated)); } catch (e) {}
              return updated;
            });
          } else {
            const rawOrders = localStorage.getItem("pizza_orders");
            if (rawOrders) {
              try {
                const parsed = JSON.parse(rawOrders) as Order[];
                if (Array.isArray(parsed)) {
                  setOrders(prev => {
                    return parsed.map(po => {
                      const existing = prev.find(p => p.id === po.id);
                      if (existing && (STATUS_RANK[existing.status] ?? 0) > (STATUS_RANK[po.status] ?? 0)) {
                        return { ...po, status: existing.status, statusUpdatedAt: existing.statusUpdatedAt, statusEpoch: existing.statusEpoch };
                      }
                      return po;
                    });
                  });
                }
              } catch (err) {}
            }
          }
        } else if (msg.data.type === "SETTINGS_UPDATED") {
          const { key, value } = msg.data;
          if (key === "pizza_delivery_manual_open") {
            setDeliveryManualOpen(value);
            try { localStorage.setItem("pizza_delivery_manual_open", String(value)); } catch (e) {}
          }
          if (key === "pizza_balcao_manual_open") {
            setBalcaoManualOpen(value);
            try { localStorage.setItem("pizza_balcao_manual_open", String(value)); } catch (e) {}
          }
          if (key === "pizza_retirada_only_mode") {
            setRetiradaOnlyMode(Boolean(value));
            try { localStorage.setItem("pizza_retirada_only_mode", String(value)); } catch (e) {}
          }
          if (key === "pizza_scheduled_delivery_mode") {
            setScheduledDeliveryMode(Boolean(value));
            try { localStorage.setItem("pizza_scheduled_delivery_mode", String(value)); } catch (e) {}
          }
        }
      };
    }

    return () => {
      window.removeEventListener("storage", handleStorageChange);
      if (bc) bc.close();
    };
  }, []);

  // Limpa itens excluídos e garante persistência limpa no Firestore
  useEffect(() => {
    if (isFirebaseReady) {
      // Deletar permanentemente suco de laranja (d5) e uva (d6) caso existam no Firestore
      deleteDoc(doc(db, "menuItems", "d5")).catch(() => {});
      deleteDoc(doc(db, "menuItems", "d6")).catch(() => {});
      // Deletar permanentemente os duplicados de fábrica removidos em 2026-12-22
      deleteDoc(doc(db, "menuItems", "p_choconana")).catch(() => {});
      deleteDoc(doc(db, "menuItems", "p_lombo_catupiry")).catch(() => {});
      deleteDoc(doc(db, "menuItems", "guarana_2l")).catch(() => {});

      // Deletar qualquer item registrado como excluído
      try {
        const deletedIds = JSON.parse(localStorage.getItem("pizza_deleted_menu_item_ids") || "[]");
        deletedIds.forEach((id: string) => {
          deleteDoc(doc(db, "menuItems", id)).catch(() => {});
        });
      } catch (e) {}
    }
  }, [isFirebaseReady]);

  // Dynamically sync URL query variables on browser URL changes to handle restricted portals beautifully
  useEffect(() => {
    const syncQueryParams = () => {
      const params = new URLSearchParams(window.location.search);
      const isPdvParam = params.get("pdv") === "true";
      const adminParam = params.get("admin") === "true";
      const clientParam = params.get("clientOnly") === "true" || params.get("client") === "true";

      if (isPdvParam || adminParam) {
        localStorage.removeItem("pizza_client_restricted");
        setIsClientRestricted(false);
        setPortalMode("admin");
      } else if (clientParam) {
        localStorage.setItem("pizza_client_restricted", "true");
        setIsClientRestricted(true);
        setPortalMode("client");
      } else {
        const wasClientRestricted = localStorage.getItem("pizza_client_restricted") === "true";
        setIsClientRestricted(wasClientRestricted);
        if (wasClientRestricted) {
          setPortalMode("client");
        }
      }
    };

    // Run sync on mount and register popstate navigation listener
    syncQueryParams();
    window.addEventListener("popstate", syncQueryParams);

    // Watch for internal transitions and URL updates in sandbox container environment
    const queryCheckInterval = setInterval(syncQueryParams, 1200);

    return () => {
      window.removeEventListener("popstate", syncQueryParams);
      clearInterval(queryCheckInterval);
    };
  }, []);

  // Real-time Firestore synchronization and database auto-bootstrapping
  useEffect(() => {
    if (!db || localOnlyMode) return;

    // Listen to menu categories
    const unsubCategories = onSnapshotWithRetry(collection(db, "categories"), (snapshot) => {
      const data: Category[] = [];
      let hasCombos = false;
      let hasRefri = false;
      snapshot.forEach((docSnap) => {
        const cat = docSnap.data() as Category;
        data.push(cat);
        if (cat.id === "cat_combos" || (cat.name || "").toLowerCase().includes("combo") || (cat.name || "").toLowerCase().includes("promo")) {
          hasCombos = true;
        }
        if (cat.id === "cat_refri" || (cat.name || "").toLowerCase().includes("refri") || (cat.name || "").toLowerCase().includes("refrigerante")) {
          hasRefri = true;
        }
      });
      if (!hasCombos) {
        const defaultCombosCat: Category = {
          id: "cat_combos",
          name: "🔥 COMBOS E PROMOS",
          type: "outros",
          isAvailable: true
        };
        setDoc(doc(db, "categories", "cat_combos"), defaultCombosCat)
          .catch(err => console.error("Error auto-creating cat_combos in Firestore:", err));
      }
      if (!hasRefri) {
        const defaultRefriCat: Category = {
          id: "cat_refri",
          name: "Refrigerantes",
          type: "bebida",
          isAvailable: true
        };
        setDoc(doc(db, "categories", "cat_refri"), defaultRefriCat)
          .catch(err => console.error("Error auto-creating cat_refri in Firestore:", err));
        data.push(defaultRefriCat);
      }
      setCategories(data);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, "categories");
    });

    // Listen to menu items
    const unsubMenuItems = onSnapshotWithRetry(collection(db, "menuItems"), (snapshot) => {
      const itemsMap = new Map<string, MenuItem>();

      let deletedIds = new Set<string>();
      try {
        deletedIds = new Set<string>(JSON.parse(localStorage.getItem("pizza_deleted_menu_item_ids") || "[]"));
      } catch (e) {}

      snapshot.forEach((snapDoc) => {
        const item = snapDoc.data() as MenuItem;
        if (item && item.name) {
          item.id = snapDoc.id || item.id;
          const upper = item.name.toUpperCase().trim();

          if (
            item.id === "d5" || 
            item.id === "d6" || 
            item.id === "p_choconana" || 
            item.id === "p_lombo_catupiry" || 
            item.id === "guarana_2l" || 
            deletedIds.has(item.id) || 
            deletedIds.has(snapDoc.id) || 
            upper.includes("SUCO DEL VALLE LARANJA") || 
            (upper.includes("SUCO") && upper.includes("LARANJA"))
          ) {
            deleteDoc(snapDoc.ref).catch(() => {});
            return;
          }

          if (!item.image || item.image.trim() === "") {
            item.image = resolvePizzaImage(item.name, item.categoryId, "");
          }
          if (item.categoryId === "cat_salgada" || item.categoryId === "cat_doce" || (item.id && item.id.startsWith("p_")) || isPizzaItem(item)) {
            item.description = "";
          }
          itemsMap.set(snapDoc.id, item);
        }
      });

      // Ensure PEPSI LATA and GUARANA LATA exist in Firestore
      let hasPepsiInFs = false;
      let hasGuaranaInFs = false;
      itemsMap.forEach((item) => {
        const u = item.name.toUpperCase();
        if (u.includes("PEPSI")) hasPepsiInFs = true;
        if (u.includes("GUARANA") || u.includes("GUARANÁ")) hasGuaranaInFs = true;
      });

      if (!hasPepsiInFs) {
        const pepsiItem: MenuItem = {
          id: "pepsi_lata_350ml",
          name: "PEPSI LATA 350ML",
          description: "Refrigerante de cola lata 350ml bem gelado.",
          price: 6.00,
          categoryId: "cat_refri",
          image: "https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=500&auto=format&fit=crop&q=80",
          isAvailable: true,
        };
        setDoc(doc(db, "menuItems", "pepsi_lata_350ml"), pepsiItem).catch(err => console.error(err));
        itemsMap.set("pepsi_lata_350ml", pepsiItem);
      }

      if (!hasGuaranaInFs) {
        const guaranaItem: MenuItem = {
          id: "guarana_lata_350ml",
          name: "GUARANA ANTARCTICA LATA 350ML",
          description: "Refrigerante de guaraná lata 350ml trincando de gelada.",
          price: 6.00,
          categoryId: "cat_refri",
          image: "https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=500&auto=format&fit=crop&q=80",
          isAvailable: true,
        };
        setDoc(doc(db, "menuItems", "guarana_lata_350ml"), guaranaItem).catch(err => console.error(err));
      }

      // Reconcile and retain any locally created items that haven't synced yet (in-memory only)
      try {
        const localSaved = localStorage.getItem("pizza_menu_items_v2");
        if (localSaved) {
          const localList: MenuItem[] = JSON.parse(localSaved);
          localList.forEach(locItem => {
            if (locItem && locItem.id && !itemsMap.has(locItem.id) && !deletedIds.has(locItem.id)) {
              itemsMap.set(locItem.id, locItem);
            }
          });
        }
      } catch (e) {}

      setMenuItems(prev => {
        // Reconcile itemsMap with any items existing in current in-memory React state
        const mergedMap = new Map<string, MenuItem>(itemsMap);
        prev.forEach(pItem => {
          if (pItem && pItem.id && !mergedMap.has(pItem.id) && !deletedIds.has(pItem.id)) {
            mergedMap.set(pItem.id, pItem);
          }
        });

        // Ensure default menu items (including all sodas/drinks) are never lost if not explicitly deleted
        DEFAULT_MENU_ITEMS.forEach(defItem => {
          if (!mergedMap.has(defItem.id) && !deletedIds.has(defItem.id)) {
            mergedMap.set(defItem.id, defItem);
          }
        });

        const mergedList = Array.from(mergedMap.values());
        try {
          localStorage.setItem("pizza_menu_items_v2", JSON.stringify(mergedList));
        } catch (err) {}
        return mergedList;
      });

      // Async restore any user-uploaded photos cached in IndexedDB
      loadAllProductImagesFromStorage().then(imgMap => {
        if (imgMap && Object.keys(imgMap).length > 0) {
          setMenuItems(prev => prev.map(item => {
            const cachedImg = imgMap[item.id];
            if (!cachedImg) return item;
            // Restore if item has no image, empty string, or placeholder logo
            if (!item.image || item.image.trim() === "" || item.image === "/pizzabar_logo.webp") {
              if (cachedImg && !cachedImg.startsWith("/uploads/")) {
                return { ...item, image: cachedImg };
              }
            }
            return item;
          }));
        }
      }).catch(() => {});
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, "menuItems");
    });

    // Listen to borders
    const unsubBorders = onSnapshotWithRetry(collection(db, "borders"), (snapshot) => {
      const data: Border[] = [];
      snapshot.forEach((doc) => {
        data.push(doc.data() as Border);
      });
      setBorders(data);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, "borders");
    });

    // Listen to coupons with auto-sync fallback to prevent offline/local coupons from being wiped out
    const unsubCoupons = onSnapshotWithRetry(collection(db, "coupons"), (snapshot) => {
      const data: Coupon[] = [];
      snapshot.forEach((doc) => {
        data.push(doc.data() as Coupon);
      });

      // Ensure default promotional coupons (PIZZA10, PIZZA15, PIZZA20) exist in Firestore
      DEFAULT_COUPONS.forEach(defCoupon => {
        const hasIt = data.some(c => (c.code || "").toUpperCase().trim() === defCoupon.code.toUpperCase());
        if (!hasIt) {
          console.log(`Seeding missing default coupon ${defCoupon.code} to Firestore...`);
          setDoc(doc(db, "coupons", defCoupon.code), defCoupon).catch(err => console.error(err));
          data.push(defCoupon);
        }
      });

      // Ensure BALCAO20 and BALCA020 are deleted from Firestore so they don't appear unless manually created
      const hasBalcao20 = data.some(c => (c.code || "").toUpperCase().trim() === "BALCAO20");
      if (hasBalcao20) {
        console.log("Removendo cupom BALCAO20 obsoleto do banco...");
        deleteDoc(doc(db, "coupons", "BALCAO20")).catch(err => console.error(err));
      }
      const hasBalca020 = data.some(c => (c.code || "").toUpperCase().trim() === "BALCA020");
      if (hasBalca020) {
        console.log("Removendo cupom BALCA020 obsoleto do banco...");
        deleteDoc(doc(db, "coupons", "BALCA020")).catch(err => console.error(err));
      }

      // 🔄 AUTO-SYNC OFFLINE COUPONS: Se existirem cupons locais criados em modo offline/contingência
      // que ainda não estão salvos na nuvem (Firestore), fazemos o upload automático em vez de apagá-los
      const firestoreCodes = new Set(data.map(c => c.code.toUpperCase()));
      const savedCoupons = localStorage.getItem("pizza_coupons");
      if (savedCoupons) {
        try {
          const localCoupons = JSON.parse(savedCoupons) as Coupon[];
          let hasOfflineChanges = false;
          localCoupons.forEach(localCoupon => {
            if (localCoupon && localCoupon.code && !firestoreCodes.has(localCoupon.code.toUpperCase())) {
              hasOfflineChanges = true;
              console.log(`Sincronizando cupom criado localmente com a nuvem: ${localCoupon.code}`);
              setDoc(doc(db, "coupons", localCoupon.code.toUpperCase()), sanitizeForFirestore(localCoupon))
                .catch(err => console.error("Erro ao sincronizar cupom offline com Firestore:", err));
              data.push(localCoupon); // Mantém o cupom ativo no estado do aplicativo
            }
          });
          if (hasOfflineChanges) {
            // Se houveram mudanças, ordenamos ou apenas deixamos o estado atualizar com a versão mesclada
            console.log("Cupons locais mesclados com sucesso com a nuvem.");
          }
        } catch (e) {
          console.error("Erro ao processar sincronização de cupons locais:", e);
        }
      }

      setCoupons(data);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, "coupons");
    });

    // Listen to neighborhoods
    const unsubNeighborhoods = onSnapshotWithRetry(collection(db, "neighborhoods"), (snapshot) => {
      const data: NeighborhoodFee[] = [];
      snapshot.forEach((doc) => {
        data.push(doc.data() as NeighborhoodFee);
      });
      setNeighborhoods(data);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, "neighborhoods");
    });

    // Listen to ingredients
    const unsubIngredients = onSnapshotWithRetry(collection(db, "ingredients"), (snapshot) => {
      const data: Ingredient[] = [];
      snapshot.forEach((doc) => {
        data.push(doc.data() as Ingredient);
      });
      setIngredients(data);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, "ingredients");
    });

    // Listen to system settings (store open, beep, motoboys status)
    const unsubSettings = onSnapshotWithRetry(doc(db, "systemSettings", "global"), (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();

        if (data.deliveryManualOpen !== undefined) {
          setDeliveryManualOpen(data.deliveryManualOpen);
          localStorage.setItem("pizza_delivery_manual_open", String(data.deliveryManualOpen));
        } else if (data.isStoreOpen === false) {
          setDeliveryManualOpen("closed");
          localStorage.setItem("pizza_delivery_manual_open", "closed");
        }

        if (data.balcaoManualOpen !== undefined) {
          setBalcaoManualOpen(data.balcaoManualOpen);
          localStorage.setItem("pizza_balcao_manual_open", String(data.balcaoManualOpen));
        } else if (data.isStoreOpen === false) {
          setBalcaoManualOpen("closed");
          localStorage.setItem("pizza_balcao_manual_open", "closed");
        }

        if (data.retiradaOnlyMode !== undefined) {
          setRetiradaOnlyMode(data.retiradaOnlyMode);
          localStorage.setItem("pizza_retirada_only_mode", String(data.retiradaOnlyMode));
        }
        if (data.scheduledDeliveryMode !== undefined) {
          setScheduledDeliveryMode(data.scheduledDeliveryMode);
          localStorage.setItem("pizza_scheduled_delivery_mode", String(data.scheduledDeliveryMode));
        }
        if (data.deliverySchedule !== undefined) {
          setDeliverySchedule(data.deliverySchedule);
          deliveryScheduleConfirmedRef.current = data.deliverySchedule;
          localStorage.setItem("pizza_delivery_schedule", JSON.stringify(data.deliverySchedule));
        }
        if (data.balcaoSchedule !== undefined) {
          setBalcaoSchedule(data.balcaoSchedule);
          balcaoScheduleConfirmedRef.current = data.balcaoSchedule;
          localStorage.setItem("pizza_balcao_schedule", JSON.stringify(data.balcaoSchedule));
        }

        if (data.motoboys !== undefined) setMotoboys(data.motoboys);
        if (data.fixedMotoboy !== undefined) setFixedMotoboy(data.fixedMotoboy);
        if (data.deliveryTimeEstimate !== undefined) setDeliveryTimeEstimate(data.deliveryTimeEstimate);
        if (data.preparationTimeEstimate !== undefined) setPreparationTimeEstimate(data.preparationTimeEstimate);
        if (data.printSettings !== undefined) {
          const loadedPrintSettings = { ...data.printSettings };
          if (
            !loadedPrintSettings.storeWhatsApp ||
            loadedPrintSettings.storeWhatsApp === "41991234567" ||
            loadedPrintSettings.storeWhatsApp === "4191234567" ||
            loadedPrintSettings.storeWhatsApp.includes("9123")
          ) {
            loadedPrintSettings.storeWhatsApp = "4132338581";
            setDoc(doc(db, "systemSettings", "global"), {
              printSettings: loadedPrintSettings
            }, { merge: true }).catch(err => console.error("Error migrating storeWhatsApp:", err));
          }
          setPrintSettings(loadedPrintSettings);
          localStorage.setItem("pizza_print_settings", JSON.stringify(loadedPrintSettings));
        }
        if (data.pizzaCategoryPrices !== undefined) {
          setPizzaCategoryPrices(data.pizzaCategoryPrices);
          localStorage.setItem("pizza_category_prices", JSON.stringify(data.pizzaCategoryPrices));
        } else {
          setDoc(doc(db, "systemSettings", "global"), {
            pizzaCategoryPrices: pizzaCategoryPrices
          }, { merge: true }).catch(err => console.error("Error syncing default category prices:", err));
        }
        if (data.deliveryCircles !== undefined) {
          let circles = data.deliveryCircles;
          let changed = false;
          circles = circles.map((c: any) => {
            if (c.maxDistanceKm <= 2.0 && c.fee !== 0) {
              changed = true;
              return { ...c, fee: 0, name: c.id === "c1" ? "Raio 2.0 km (Zona Grátis)" : c.name, maxDistanceKm: c.id === "c1" ? 2.0 : c.maxDistanceKm };
            }
            return c;
          });
          setDeliveryCircles(circles);
          localStorage.setItem("pizza_delivery_circles", JSON.stringify(circles));
          if (changed) {
            setDoc(doc(db, "systemSettings", "global"), {
              deliveryCircles: circles
            }, { merge: true }).catch(err => console.error("Error migrating deliveryCircles:", err));
          }
        } else {
          setDoc(doc(db, "systemSettings", "global"), {
            deliveryCircles: deliveryCircles
          }, { merge: true }).catch(err => console.error("Error syncing default delivery circles:", err));
        }
        if (data.excludedNeighborhoods !== undefined) {
          setExcludedNeighborhoods(data.excludedNeighborhoods);
          localStorage.setItem("pizza_excluded_neighborhoods", JSON.stringify(data.excludedNeighborhoods));
        } else {
          setDoc(doc(db, "systemSettings", "global"), {
            excludedNeighborhoods: excludedNeighborhoods
          }, { merge: true }).catch(err => console.error("Error syncing default exclusions:", err));
        }
      } else {
        // Bootstrap settings if not present
        setDoc(doc(db, "systemSettings", "global"), {
          isStoreOpen: true,
          deliveryManualOpen: true,
          balcaoManualOpen: true,
          retiradaOnlyMode: false,
          scheduledDeliveryMode: false,
          deliverySchedule: defaultSchedule,
          balcaoSchedule: defaultSchedule,
          autoPrint: false,
          motoboys: ["Augusto Raposo", "Bruno Motoboy"],
          fixedMotoboy: null,
          deliveryTimeEstimate: "35-50 min",
          preparationTimeEstimate: "20 a 30 minutos",
          deliveryCircles: [
            { id: "c1", name: "Raio 2.0 km (Zona Grátis)", maxDistanceKm: 2.0, fee: 0.00, deliveryTime: "20-30 min", isActive: true },
            { id: "c2", name: "Raio 3.0 km (Zona 2)", maxDistanceKm: 3.0, fee: 7.00, deliveryTime: "25-35 min", isActive: true },
            { id: "c3", name: "Raio 5.0 km (Zona 3)", maxDistanceKm: 5.0, fee: 9.50, deliveryTime: "30-45 min", isActive: true },
            { id: "c4", name: "Raio 7.5 km (Zona 4)", maxDistanceKm: 7.5, fee: 12.00, deliveryTime: "40-55 min", isActive: true },
            { id: "c5", name: "Raio 10.0 km (Zona 5)", maxDistanceKm: 10.0, fee: 16.00, deliveryTime: "45-60 min", isActive: true }
          ],
          excludedNeighborhoods: ["Bairro Industrial Excluído"],
          pizzaCategoryPrices: {
            promocional30cm: 41.90,
            promocional40cm: 49.90,
            tradicional30cm: 46.90,
            tradicional40cm: 54.90,
            especial30cm: 58.90,
            especial40cm: 73.90
          },
          printSettings: {
            paperWidth: 76,
            titleFontSize: 20,
            headerFontSize: 17,
            itemFontSize: 14,
            subtotalFontSize: 13.5,
            showStoreHeader: true,
            storeName: "PIZZA BAR CURITIBA",
            storeAddress: "Trajano Reis, 289 • Curitiba",
            storeWhatsApp: "4132338581",
            showLogo: true,
            showItemFlavorsConcat: true,
            showItemObservations: true,
            showItemBorders: true,
            showAddressDetails: true,
            showPaymentStatusBadge: true,
            showMotoboySignature: true,
            footerMessage: "Recibo de concordância do entregador. Obrigado!"
          }
        }).catch(err => console.error("Error bootstrapping systemSettings:", err));
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, "systemSettings/global");
    });

    // Listen to orders with Realtime onSnapshot listener (sub-second response on Firebase)
    const processOrdersSnapshot = (data: Order[], source: string) => {
      data.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
      
      setOrders(prev => {
        const rawPending = localStorage.getItem("pizza_pending_offline_orders");
        const pendingList: Order[] = rawPending ? JSON.parse(rawPending) : [];
        const localActiveId = localStorage.getItem("pizza_active_order_id");

        const dataIds = new Set(data.map(d => d.id));

        // Limpa da fila offline qualquer pedido que já esteja registrado no Firestore
        if (pendingList.length > 0) {
          const remainingOffline = pendingList.filter(p => !dataIds.has(p.id));
          if (remainingOffline.length !== pendingList.length) {
            try {
              if (remainingOffline.length > 0) {
                localStorage.setItem("pizza_pending_offline_orders", JSON.stringify(remainingOffline));
              } else {
                localStorage.removeItem("pizza_pending_offline_orders");
              }
            } catch (e) {}
          }
        }

        const extraLocalOrders: Order[] = [];

        // Include offline pending orders created on this device that haven't reached Firestore yet
        for (const pendingOrder of pendingList) {
          if (!dataIds.has(pendingOrder.id)) {
            extraLocalOrders.push(pendingOrder);
            dataIds.add(pendingOrder.id);
          }
        }

        // Only include local active order if it was created in the last 24 hours and is still pending sync or in progress
        if (localActiveId && !dataIds.has(localActiveId)) {
          const activeInPrev = prev.find(p => p.id === localActiveId);
          if (activeInPrev && activeInPrev.createdAt) {
            const isWithin24h = Date.now() - new Date(activeInPrev.createdAt).getTime() < 24 * 60 * 60 * 1000;
            if (isWithin24h) {
              extraLocalOrders.push(activeInPrev);
              dataIds.add(activeInPrev.id);
            }
          }
        }

        // Proteção contra regressão de status: nunca permite que snapshot obsoleto reverta um status já avançado
        const now = Date.now();
        const safeData = data.map(incomingOrder => {
          let resolved = { ...incomingOrder };
          
          // 1. Checa trava de status recente em memória (otimista)
          const lock = recentStatusLocksRef.current.get(resolved.id);
          if (lock && (now - lock.epoch < 45000)) {
            if ((STATUS_RANK[lock.status] ?? 0) > (STATUS_RANK[resolved.status] ?? 0)) {
              resolved.status = lock.status;
            }
          }

          // 2. Checa contra o estado anterior (evita rollback de preparing/delivery/completed para pending)
          const existingInPrev = prev.find(p => p.id === resolved.id);
          if (existingInPrev) {
            const prevRank = STATUS_RANK[existingInPrev.status] ?? 0;
            const incRank = STATUS_RANK[resolved.status] ?? 0;
            if (prevRank > incRank) {
              resolved.status = existingInPrev.status;
              resolved.statusUpdatedAt = existingInPrev.statusUpdatedAt || resolved.statusUpdatedAt;
              resolved.statusEpoch = Math.max(resolved.statusEpoch || 0, existingInPrev.statusEpoch || 0);
            }
          }

          return resolved;
        });

        // Se a fonte for Server Poll (limit 40), mescla com os pedidos já existentes em prev para evitar truncar
        let combined: Order[];
        if (source === "Server Poll") {
          const polledIds = new Set(safeData.map(d => d.id));
          const unpolledPrev = prev.filter(p => !polledIds.has(p.id));
          combined = [...extraLocalOrders, ...safeData, ...unpolledPrev];
        } else {
          combined = [...extraLocalOrders, ...safeData];
        }

        combined.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
        
        // Verifica se houve alguma alteração em relação ao estado anterior
        const prevJson = JSON.stringify(prev.map(p => ({ id: p.id, status: p.status, updatedAt: p.updatedAt, ping: p.statusPing })));
        const newJson = JSON.stringify(combined.map(c => ({ id: c.id, status: c.status, updatedAt: c.updatedAt, ping: c.statusPing })));
        setSyncStatus("connected");
        setLastSyncTime(new Date());
        if (prevJson !== newJson) {
          console.log(`[ORDERS SYNC] (${source}) Pedidos atualizados em tempo real: total ${combined.length} pedido(s)`);
          try {
            localStorage.setItem("pizza_orders", JSON.stringify(combined));
          } catch (e) {}
          return combined;
        }
        return prev;
      });
    };

    const unsubOrders = onSnapshotWithRetry(collection(db, "orders"), (snapshot) => {
      const data: Order[] = [];
      snapshot.forEach((docSnap) => {
        data.push(docSnap.data() as Order);
      });
      processOrdersSnapshot(data, "onSnapshot");
      setSyncStatus("connected");
      setLastSyncTime(new Date());
    }, (error) => {
      console.warn("[ORDERS LISTENER] Falha ou reconexão no listener de pedidos:", error);
      setSyncStatus("offline");
    });

    // Polling ativo direto no servidor a cada 4 segundos para garantir que a pizzaria receba pedidos instantaneamente,
    // mesmo se o navegador suspender os WebSockets ou estiver em aba secundária.
    const pollRecentOrdersFromServer = async () => {
      if (!db || localOnlyMode) return;
      try {
        const q = query(collection(db, "orders"), orderBy("createdAt", "desc"), limit(40));
        let snap;
        try {
          snap = await getDocsFromServer(q);
        } catch (serverErr) {
          snap = await getDocs(q);
        }
        if (snap && !snap.empty) {
          const serverOrders: Order[] = [];
          snap.forEach(d => {
            serverOrders.push(d.data() as Order);
          });
          processOrdersSnapshot(serverOrders, "Server Poll");
        }
      } catch (e) {
        // Ignora erros temporários de conexão
      }
    };

    const ordersPollInterval = setInterval(pollRecentOrdersFromServer, 4000);
    const handleWindowFocusOrders = () => {
      if (document.visibilityState === "visible" || document.hasFocus()) {
        pollRecentOrdersFromServer();
      }
    };
    window.addEventListener("focus", handleWindowFocusOrders);
    window.addEventListener("online", handleWindowFocusOrders);
    document.addEventListener("visibilitychange", handleWindowFocusOrders);

    return () => {
      unsubCategories();
      unsubMenuItems();
      unsubBorders();
      unsubCoupons();
      unsubNeighborhoods();
      unsubIngredients();
      unsubSettings();
      unsubOrders();
      clearInterval(ordersPollInterval);
      window.removeEventListener("focus", handleWindowFocusOrders);
      window.removeEventListener("online", handleWindowFocusOrders);
      document.removeEventListener("visibilitychange", handleWindowFocusOrders);
    };
  }, [db, localOnlyMode]);

  // Helper function to remove order from offline pending queue
  const removeFromPendingQueue = (id: string) => {
    try {
      const rawPending = localStorage.getItem("pizza_pending_offline_orders");
      if (rawPending) {
        const pendingList: Order[] = JSON.parse(rawPending);
        const filtered = pendingList.filter(o => o.id !== id);
        if (filtered.length > 0) {
          localStorage.setItem("pizza_pending_offline_orders", JSON.stringify(filtered));
        } else {
          localStorage.removeItem("pizza_pending_offline_orders");
        }
      }
    } catch (e) {}
  };

  // Limpa o pedido ativo tanto na memória quanto no LocalStorage de forma consistente,
  // marcando-o como dispensado para que nunca ocorra reativação involuntária ou tremor na tela.
  const handleClearActiveOrder = (orderIdToClear?: string) => {
    const idToDismiss = orderIdToClear || activeOrderId;
    setActiveOrderId(null);
    try {
      localStorage.removeItem("pizza_active_order_id");
      if (idToDismiss) {
        localStorage.setItem(`pizza_dismissed_order_${idToDismiss}`, "true");
      }
    } catch (e) {}
  };

  // 🎯 VERIFICAÇÃO DE EXPIRAÇÃO DO PEDIDO ATIVO:
  // Se o pedido ativo já foi finalizado há mais de 24h ou foi marcado como dispensado pelo usuário, limpa o estado.
  useEffect(() => {
    if (!activeOrderId) return;
    try {
      const isDismissed = localStorage.getItem(`pizza_dismissed_order_${activeOrderId}`) === "true";
      if (isDismissed) {
        handleClearActiveOrder(activeOrderId);
        return;
      }
    } catch (e) {}

    const currentActive = orders.find(o => o.id === activeOrderId);
    if (currentActive && (currentActive.status === "completed" || currentActive.status === "cancelled")) {
      const orderAgeMs = currentActive.createdAt ? (Date.now() - new Date(currentActive.createdAt).getTime()) : 0;
      if (orderAgeMs > 24 * 60 * 60 * 1000) {
        handleClearActiveOrder(activeOrderId);
      }
    }
  }, [orders, activeOrderId]);

  // Sincronização limpa entre abas diferentes usando o evento storage do navegador
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === "pizza_active_order_id") {
        if (!e.newValue) {
          setActiveOrderId(null);
        } else {
          try {
            if (localStorage.getItem(`pizza_dismissed_order_${e.newValue}`) !== "true") {
              setActiveOrderId(e.newValue);
            }
          } catch (err) {}
        }
      }
    };
    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, []);

  // 🔄 WORKER DE SINCRONIZAÇÃO AUTOMÁTICA EM SEGUNDO PLANO DE PEDIDOS PENDENTES
  // Garante que nenhum pedido enviado por clientes seja perdido por instabilidade de rede ou fechamento de aba
  const syncInFlightRef = React.useRef(false);
  const syncPendingOfflineOrders = React.useCallback(async () => {
    if (!isFirebaseReady || !db) return;
    // O intervalo é de 2 s e uma tentativa travada no SDK passava
    // disso: sem esta trava, várias sincronizações empilhavam.
    if (syncInFlightRef.current) return;
    syncInFlightRef.current = true;
    try {
      const rawPending = localStorage.getItem("pizza_pending_offline_orders");
      if (!rawPending) return;
      const pendingList: Order[] = JSON.parse(rawPending);
      if (!Array.isArray(pendingList) || pendingList.length === 0) return;

      console.log(`[Sync Offline] Processando fila de ${pendingList.length} pedido(s) pendente(s)...`);
      const remaining: Order[] = [];

      for (const order of pendingList) {
        try {
          const orderRef = doc(db, "orders", order.id);

          // Verifica se o documento já existe no Firestore (em qualquer status: pending, preparing, etc.)
          // Com timeout: getDoc sem prazo, num canal SDK travado,
          // prendia a fila inteira (hipótese do #126).
          const serverDoc = await withTimeout(getDoc(orderRef), 5000, "timeout");
          if (serverDoc.exists()) {
            // Se já existe no Firestore, o pedido JÁ FOI SINCRONIZADO!
            // NUNCA chamamos setDoc novamente para não arriscar sobrescrever o status com "pending".
            console.log(`[Sync Offline] Pedido #${order.orderNumber} (${order.id}) já existe no Firestore. Liberado da fila offline.`);
            continue; // Já sincronizado, remove da fila offline!
          }

          // Se realmente não existe no banco, grava o pedido original
          // inicial — ENXUTO (sem foto embutida nos itens), para
          // pedidos antigos presos na fila com base64 conseguirem
          // gravar em vez de estourar o limite de 1 MiB para sempre.
          const sanitized = sanitizeForFirestore(slimOrderForStorage(order));
          console.log(`[Sync Offline] Gravando pedido #${order.orderNumber} (${order.id}), payload enxuto ~${(JSON.stringify(sanitized).length / 1024).toFixed(1)} KB`);
          await withTimeout(setDoc(orderRef, sanitized, { merge: true }), 5000, "timeout");
          console.log(`[Sync Offline] ✅ Pedido #${order.orderNumber} (${order.id}) sincronizado no Firestore com sucesso!`);
        } catch (err) {
          // SDK falhou/travou: tenta o mesmo documento via REST
          // (fetch comum) antes de devolver para a fila. GET antes
          // do PATCH para nunca sobrescrever um pedido que já
          // existe no servidor (ex.: já aceito no painel).
          try {
            const exists = await firestoreRestDocExists("orders", order.id);
            if (exists) {
              console.log(`[Sync Offline] Pedido #${order.orderNumber} (${order.id}) já existe no servidor (REST). Liberado da fila.`);
              continue;
            }
            const sanitizedRest = sanitizeForFirestore(slimOrderForStorage(order));
            await writeOrderViaRest(order.id, sanitizedRest);
            console.log(`[Sync Offline] ✅ Pedido #${order.orderNumber} (${order.id}) sincronizado via REST!`);
          } catch (restErr) {
            console.warn(`[Sync Offline] ⏳ Tentativa diferida para pedido #${order.orderNumber}:`, err, restErr);
            // Guarda já enxuto: a fila não fica carregando foto embutida.
            remaining.push(slimOrderForStorage(order));
          }
        }
      }

      if (remaining.length > 0) {
        localStorage.setItem("pizza_pending_offline_orders", JSON.stringify(remaining));
      } else {
        localStorage.removeItem("pizza_pending_offline_orders");
      }
    } catch (e) {
      console.warn("Erro no worker de sincronização offline de pedidos:", e);
    } finally {
      syncInFlightRef.current = false;
    }
  }, [isFirebaseReady, db]);

  useEffect(() => {
    if (!isFirebaseReady) return;

    const handleVisOrPageHide = () => {
      syncPendingOfflineOrders();
    };

    window.addEventListener("online", syncPendingOfflineOrders);
    window.addEventListener("focus", syncPendingOfflineOrders);
    window.addEventListener("visibilitychange", handleVisOrPageHide);
    window.addEventListener("pagehide", handleVisOrPageHide);
    window.addEventListener("beforeunload", handleVisOrPageHide);

    syncPendingOfflineOrders();
    const syncInterval = setInterval(syncPendingOfflineOrders, 2000);

    return () => {
      clearInterval(syncInterval);
      window.removeEventListener("online", syncPendingOfflineOrders);
      window.removeEventListener("focus", syncPendingOfflineOrders);
      window.removeEventListener("visibilitychange", handleVisOrPageHide);
      window.removeEventListener("pagehide", handleVisOrPageHide);
      window.removeEventListener("beforeunload", handleVisOrPageHide);
    };
  }, [isFirebaseReady, syncPendingOfflineOrders]);

  // Save changes to localStorage on any state modification
  useEffect(() => {
    localStorage.setItem("pizza_store_open", String(isStoreOpen));
    localStorage.setItem("pizza_delivery_manual_open", deliveryManualOpen);
    localStorage.setItem("pizza_balcao_manual_open", balcaoManualOpen);
  }, [isStoreOpen, deliveryManualOpen, balcaoManualOpen]);

  useEffect(() => {
    localStorage.setItem("pizza_motoboys", JSON.stringify(motoboys));
  }, [motoboys]);

  useEffect(() => {
    if (fixedMotoboy) {
      localStorage.setItem("pizza_fixed_motoboy", fixedMotoboy);
    } else {
      localStorage.removeItem("pizza_fixed_motoboy");
    }
  }, [fixedMotoboy]);
  useEffect(() => {
    localStorage.setItem("pizza_categories", JSON.stringify(categories));
  }, [categories]);

  useEffect(() => {
    try {
      localStorage.setItem("pizza_menu_items_v2", JSON.stringify(menuItems));
    } catch (e) {
      try {
        const stripped = menuItems.map(item => ({
          ...item,
          image: item.image?.startsWith("data:") ? "" : item.image
        }));
        localStorage.setItem("pizza_menu_items_v2", JSON.stringify(stripped));
      } catch (err) {}
    }
  }, [menuItems]);

  useEffect(() => {
    localStorage.setItem("pizza_borders_v2", JSON.stringify(borders));
  }, [borders]);

  useEffect(() => {
    localStorage.setItem("pizza_ingredients", JSON.stringify(ingredients));
  }, [ingredients]);

  useEffect(() => {
    localStorage.setItem("pizza_orders", JSON.stringify(orders));
  }, [orders]);

  useEffect(() => {
    localStorage.setItem("pizza_coupons", JSON.stringify(coupons));
  }, [coupons]);

  useEffect(() => {
    localStorage.setItem("pizza_neighborhoods", JSON.stringify(neighborhoods));
  }, [neighborhoods]);


  useEffect(() => {
    localStorage.setItem("pizza_delivery_time_estimate", deliveryTimeEstimate);
  }, [deliveryTimeEstimate]);

  useEffect(() => {
    localStorage.setItem("pizza_preparation_time_estimate", preparationTimeEstimate);
  }, [preparationTimeEstimate]);

  useEffect(() => {
    if (activeOrderId) {
      localStorage.setItem("pizza_active_order_id", activeOrderId);
    } else {
      localStorage.removeItem("pizza_active_order_id");
    }
  }, [activeOrderId]);

  // Sincronização em Tempo Real do Pedido Ativo do Cliente via LocalStorage e Firestore
  // Implementa escuta onSnapshot somada a mecanismo de Heartbeat / Fast Ping ativo para garantir confirmações instantâneas
  useEffect(() => {
    if (!activeOrderId || !db || localOnlyMode) return;

    console.log("[PEDIDO ATIVO] Iniciando escuta em tempo real do pedido ativo no Firestore:", activeOrderId);
    const orderDocRef = doc(db, "orders", activeOrderId);

    const applyOrderUpdate = (fetchedOrder: Order, source: string) => {
      setOrders(prev => {
        const existing = prev.find(o => o.id === fetchedOrder.id);
        let safeOrder = { ...fetchedOrder };

        // Proteção contra rollback de status para o pedido ativo do cliente
        const lock = recentStatusLocksRef.current.get(safeOrder.id);
        const now = Date.now();
        if (lock && (now - lock.epoch < 45000)) {
          if ((STATUS_RANK[lock.status] ?? 0) > (STATUS_RANK[safeOrder.status] ?? 0)) {
            safeOrder.status = lock.status;
          }
        }
        if (existing) {
          const prevRank = STATUS_RANK[existing.status] ?? 0;
          const incRank = STATUS_RANK[safeOrder.status] ?? 0;
          if (prevRank > incRank) {
            safeOrder.status = existing.status;
            safeOrder.statusUpdatedAt = existing.statusUpdatedAt || safeOrder.statusUpdatedAt;
            safeOrder.statusEpoch = Math.max(safeOrder.statusEpoch || 0, existing.statusEpoch || 0);
          }
        }

        const hasStatusChange = existing && existing.status !== safeOrder.status;
        const hasPingChange = existing && existing.statusPing !== safeOrder.statusPing;
        const hasTimeChange = existing && existing.updatedAt !== safeOrder.updatedAt;

        if (!existing || hasStatusChange || hasPingChange || hasTimeChange) {
          console.log(`[PEDIDO ATIVO] (${source}) Atualização recebida: #${safeOrder.orderNumber || safeOrder.id} -> Status: ${safeOrder.status}`);
          const exists = prev.some(o => o.id === safeOrder.id);
          const updated = exists 
            ? prev.map(o => o.id === safeOrder.id ? { ...o, ...safeOrder } : o) 
            : [safeOrder, ...prev];
          try {
            localStorage.setItem("pizza_orders", JSON.stringify(updated));
          } catch (e) {}
          return updated;
        }
        return prev;
      });
    };

    // 1. Escuta contínua via onSnapshot
    const unsubActiveDoc = onSnapshot(orderDocRef, (docSnap) => {
      if (docSnap.exists()) {
        const fetchedOrder = docSnap.data() as Order;
        applyOrderUpdate(fetchedOrder, "onSnapshot");
      } else {
        console.warn("[PEDIDO ATIVO] Pedido não encontrado no banco:", activeOrderId);
      }
    }, (err) => {
      console.error("[PEDIDO ATIVO] Erro na sincronização do pedido ativo:", err);
    });

    // 2. Heartbeat e Fast Ping Ativo (Consulta direta getDocFromServer periódica e em eventos de foco)
    const performHeartbeatPing = async () => {
      try {
        let snap;
        try {
          snap = await getDocFromServer(orderDocRef);
        } catch (serverErr) {
          snap = await getDoc(orderDocRef);
        }
        if (snap && snap.exists()) {
          const fetchedOrder = snap.data() as Order;
          applyOrderUpdate(fetchedOrder, "Heartbeat Ping");
        }
      } catch (pingErr) {
        // Falhas transitórias de conexão ignoradas silenciosamente
      }
    };

    // Executa ping inicial imediato
    performHeartbeatPing();

    // Intervalo de Heartbeat a cada 2 segundos para garantir que nenhuma transição de status se perca
    const heartbeatInterval = setInterval(performHeartbeatPing, 2000);

    const handleFocusOrVisible = () => {
      if (document.visibilityState === "visible" || document.hasFocus()) {
        performHeartbeatPing();
      }
    };

    window.addEventListener("focus", handleFocusOrVisible);
    window.addEventListener("online", handleFocusOrVisible);
    document.addEventListener("visibilitychange", handleFocusOrVisible);

    return () => {
      unsubActiveDoc();
      clearInterval(heartbeatInterval);
      window.removeEventListener("focus", handleFocusOrVisible);
      window.removeEventListener("online", handleFocusOrVisible);
      document.removeEventListener("visibilitychange", handleFocusOrVisible);
    };
  }, [activeOrderId, db, localOnlyMode]);

  // -------------------------------------------------------------
  // HANDLERS & CALLBACK ACTIONS FOR ADMIN SYNCING
  // -------------------------------------------------------------

  // Motoboy custom management handlers
  const handleAddMotoboy = (name: string) => {
    const nextMotoboys = motoboys.includes(name) ? motoboys : [...motoboys, name];
    if (isFirebaseReady) {
      setDoc(doc(db, "systemSettings", "global"), {
        motoboys: nextMotoboys
      }, { merge: true }).catch(err => handleFirestoreError(err, OperationType.WRITE, "systemSettings/global"));
    } else {
      setMotoboys(nextMotoboys);
    }
  };

  const handleDeleteMotoboy = (name: string) => {
    const nextMotoboys = motoboys.filter(m => m !== name);
    // If the deleted motoboy was the fixed motoboy, clear fixed motoboy
    const nextFixed = fixedMotoboy === name ? null : fixedMotoboy;
    if (nextFixed !== fixedMotoboy) {
      setFixedMotoboy(nextFixed);
    }
    if (isFirebaseReady) {
      setDoc(doc(db, "systemSettings", "global"), {
        motoboys: nextMotoboys,
        fixedMotoboy: nextFixed
      }, { merge: true }).catch(err => handleFirestoreError(err, OperationType.WRITE, "systemSettings/global"));
    } else {
      setMotoboys(nextMotoboys);
    }
  };

  // ------------------------------------------------------------------
  // Gravação CONFIRMADA de configurações (systemSettings/global) —
  // CORRECAO-HORARIOS (20/12/2026).
  //
  // Os handlers de horário/modo manual eram "dispare e esqueça": o
  // setDoc ia sem await, o erro caía num console.error invisível e o
  // botão "Salvar Horários Definitivamente" mostrava sucesso sem
  // conferir nada — resultado: as edições do dono nunca gravaram e o
  // reload restaurava o valor antigo do servidor. Agora, no mesmo
  // padrão das correções de pedidos e da pausa de itens: aguarda o
  // setDoc, relê o documento DO SERVIDOR (getDocFromServer) e só
  // declara sucesso se o valor lido for exatamente o enviado. Em
  // falha, cada handler REVERTE o estado local e o localStorage para
  // o valor anterior e devolve { ok: false, error } para a tela
  // avisar o usuário.
  // ------------------------------------------------------------------
  const saveSystemSettingsConfirmed = async (
    fields: Record<string, any>
  ): Promise<{ ok: boolean; error?: string; serverUpdatedAt?: number }> => {
    if (!isFirebaseReady) {
      return { ok: false, error: "O Firebase não está conectado nesta sessão (modo local). A alteração NÃO foi salva no servidor." };
    }
    try {
      await setDoc(doc(db, "systemSettings", "global"), sanitizeForFirestore(fields), { merge: true });
      // Confirmação com tolerância residual (CORRECAO-HORARIOS-CORRIDA):
      // se a primeira releitura divergir do valor enviado, espera um
      // pouco e relê UMA segunda vez antes de declarar erro — uma
      // leitura momentaneamente atrasada não pode condenar um
      // salvamento que o servidor de fato guardou. Se a segunda
      // leitura continuar divergindo, é erro normal, sem enfraquecer
      // a confirmação. O retorno carrega o settingsUpdatedAt lido do
      // servidor para o chamador decidir sobre reversões.
      let lastData: any = null;
      let mismatchKey: string | null = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        if (attempt > 0) {
          await new Promise(resolve => setTimeout(resolve, 700));
        }
        const verifySnap = await getDocFromServer(doc(db, "systemSettings", "global"));
        if (!verifySnap.exists()) {
          return { ok: false, error: "Documento de configurações não encontrado no servidor após salvar." };
        }
        lastData = verifySnap.data();
        mismatchKey = null;
        for (const key of Object.keys(fields)) {
          if (key === "settingsUpdatedAt") continue; // carimbo de tempo não é o conteúdo a conferir
          if (stableStringify(lastData[key]) !== stableStringify(fields[key])) {
            mismatchKey = key;
            break;
          }
        }
        if (!mismatchKey) {
          return {
            ok: true,
            serverUpdatedAt: typeof lastData.settingsUpdatedAt === "number" ? lastData.settingsUpdatedAt : undefined
          };
        }
      }
      return {
        ok: false,
        error: `A confirmação lida do servidor não bate com o valor enviado (${mismatchKey}).`,
        serverUpdatedAt: lastData && typeof lastData.settingsUpdatedAt === "number" ? lastData.settingsUpdatedAt : undefined
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: message };
    }
  };

  const broadcastSettingUpdated = (key: string, value: any, now: number) => {
    try {
      if (typeof window !== "undefined" && "BroadcastChannel" in window) {
        const bc = new BroadcastChannel("pizza_app_orders_channel");
        bc.postMessage({ type: "SETTINGS_UPDATED", key, value, updatedAt: now });
        bc.close();
      }
    } catch (e) {}
  };

  const handleUpdateDeliveryManualOpen = async (val: any): Promise<{ ok: boolean; error?: string }> => {
    const cleanVal = val === true ? "open" : val === false ? "closed" : val;
    const previousVal = deliveryManualOpen;
    const now = Date.now();
    setDeliveryManualOpen(cleanVal);
    localStorage.setItem("pizza_delivery_manual_open", String(cleanVal));
    localStorage.setItem("pizza_settings_updated_at", String(now));
    const result = await saveSystemSettingsConfirmed({
      deliveryManualOpen: cleanVal,
      settingsUpdatedAt: now
    });
    if (!result.ok) {
      setDeliveryManualOpen(previousVal);
      localStorage.setItem("pizza_delivery_manual_open", String(previousVal));
      return result;
    }
    broadcastSettingUpdated("pizza_delivery_manual_open", cleanVal, now);
    return result;
  };

  const handleUpdateBalcaoManualOpen = async (val: any): Promise<{ ok: boolean; error?: string }> => {
    const cleanVal = val === true ? "open" : val === false ? "closed" : val;
    const previousVal = balcaoManualOpen;
    const now = Date.now();
    setBalcaoManualOpen(cleanVal);
    localStorage.setItem("pizza_balcao_manual_open", String(cleanVal));
    localStorage.setItem("pizza_settings_updated_at", String(now));
    const result = await saveSystemSettingsConfirmed({
      balcaoManualOpen: cleanVal,
      settingsUpdatedAt: now
    });
    if (!result.ok) {
      setBalcaoManualOpen(previousVal);
      localStorage.setItem("pizza_balcao_manual_open", String(previousVal));
      return result;
    }
    broadcastSettingUpdated("pizza_balcao_manual_open", cleanVal, now);
    return result;
  };

  const handleUpdateRetiradaOnlyMode = async (val: boolean): Promise<{ ok: boolean; error?: string }> => {
    const previousVal = retiradaOnlyMode;
    const now = Date.now();
    setRetiradaOnlyMode(val);
    localStorage.setItem("pizza_retirada_only_mode", String(val));
    localStorage.setItem("pizza_settings_updated_at", String(now));
    const result = await saveSystemSettingsConfirmed({
      retiradaOnlyMode: val,
      settingsUpdatedAt: now
    });
    if (!result.ok) {
      setRetiradaOnlyMode(previousVal);
      localStorage.setItem("pizza_retirada_only_mode", String(previousVal));
      return result;
    }
    broadcastSettingUpdated("pizza_retirada_only_mode", val, now);
    return result;
  };

  const handleUpdateScheduledDeliveryMode = (val: boolean) => {
    const now = Date.now();
    setScheduledDeliveryMode(val);
    localStorage.setItem("pizza_scheduled_delivery_mode", String(val));
    localStorage.setItem("pizza_settings_updated_at", String(now));
    if (isFirebaseReady) {
      setDoc(doc(db, "systemSettings", "global"), {
        scheduledDeliveryMode: val,
        settingsUpdatedAt: now
      }, { merge: true }).catch(err => console.error("Error updating system settings:", err));
    }
    try {
      if (typeof window !== "undefined" && "BroadcastChannel" in window) {
        const bc = new BroadcastChannel("pizza_app_orders_channel");
        bc.postMessage({ type: "SETTINGS_UPDATED", key: "pizza_scheduled_delivery_mode", value: val, updatedAt: now });
        bc.close();
      }
    } catch (e) {}
  };

  // ------------------------------------------------------------------
  // CORRECAO-HORARIOS-CORRIDA (21/12/2026): salvamento SERIALIZADO das
  // grades, um canal por vez.
  //
  // O defeito: os campos de hora disparavam salvamentos da grade
  // inteira sem esperar o anterior terminar. Dois salvamentos
  // sobrepostos (ex.: editar a abertura e logo o fechamento) faziam a
  // confirmação do primeiro ler do servidor o valor do segundo e
  // declarar divergência "(deliverySchedule)" — e a tela revertia
  // embora o servidor tivesse ficado com o valor certo.
  //
  // Agora cada canal tem uma FILA: um salvamento só começa (setDoc +
  // confirmação) depois que o anterior do mesmo canal terminou. E
  // cada salvamento, ao executar, monta a grade a partir do espelho
  // mais recente (ref) — edições em sequência entram juntas, nunca a
  // partir de uma cópia velha da renderização.
  //
  // Reversão em caso de falha, sem "des-salvar" o que o servidor já
  // guardou: só reverte para a última grade confirmada se (a) o
  // servidor NÃO tiver um settingsUpdatedAt mais novo que o deste
  // salvamento e (b) este salvamento ainda for a intenção mais
  // recente do canal. Fora desses casos, quem manda é o servidor e o
  // listener sincroniza a tela.
  // ------------------------------------------------------------------
  const runScheduleSave = (
    channel: "delivery" | "balcao",
    newSched: WeeklySchedule
  ): Promise<{ ok: boolean; error?: string }> => {
    const isDelivery = channel === "delivery";
    const schedRef = isDelivery ? deliveryScheduleRef : balcaoScheduleRef;
    const confirmedRef = isDelivery ? deliveryScheduleConfirmedRef : balcaoScheduleConfirmedRef;
    const queueRef = isDelivery ? deliveryScheduleQueueRef : balcaoScheduleQueueRef;
    const seqRef = isDelivery ? deliveryScheduleSeqRef : balcaoScheduleSeqRef;
    const applyLocal = isDelivery ? setDeliverySchedule : setBalcaoSchedule;
    const storageKey = isDelivery ? "pizza_delivery_schedule" : "pizza_balcao_schedule";
    const fieldKey = isDelivery ? "deliverySchedule" : "balcaoSchedule";

    const mySeq = ++seqRef.current;
    // A intenção mais recente entra de imediato no espelho e na tela
    // (otimista), como antes.
    schedRef.current = newSched;
    applyLocal(newSched);
    localStorage.setItem(storageKey, JSON.stringify(newSched));

    const task = async (): Promise<{ ok: boolean; error?: string }> => {
      const schedToSave = schedRef.current; // estado mais recente, não a cópia da chamada
      const now = Date.now();
      localStorage.setItem("pizza_settings_updated_at", String(now));
      const result = await saveSystemSettingsConfirmed({
        [fieldKey]: sanitizeForFirestore(schedToSave),
        settingsUpdatedAt: now
      });
      if (result.ok) {
        confirmedRef.current = schedToSave;
        return result;
      }
      const serverHasNewer = typeof result.serverUpdatedAt === "number" && result.serverUpdatedAt > now;
      const superseded = seqRef.current > mySeq;
      if (!serverHasNewer && !superseded) {
        const confirmed = confirmedRef.current;
        schedRef.current = confirmed;
        applyLocal(confirmed);
        localStorage.setItem(storageKey, JSON.stringify(confirmed));
      }
      return result;
    };

    const queued = queueRef.current.then(task, task);
    // A fila nunca pode ficar travada por uma rejeição inesperada.
    queueRef.current = queued.then(() => ({ ok: true }), () => ({ ok: true }));
    return queued;
  };

  const handleUpdateDeliverySchedule = (newSched: WeeklySchedule): Promise<{ ok: boolean; error?: string }> => {
    return runScheduleSave("delivery", newSched);
  };

  const handleUpdateBalcaoSchedule = (newSched: WeeklySchedule): Promise<{ ok: boolean; error?: string }> => {
    return runScheduleSave("balcao", newSched);
  };

  const handleSetFixedMotoboy = (name: string | null) => {
    setFixedMotoboy(name);
    if (isFirebaseReady) {
      setDoc(doc(db, "systemSettings", "global"), {
        fixedMotoboy: name
      }, { merge: true }).catch(err => console.error("Error updating fixedMotoboy in Firestore:", err));
    }
  };

  const handleUpdateEstimates = (delivery: string, preparation: string) => {
    setDeliveryTimeEstimate(delivery);
    setPreparationTimeEstimate(preparation);
    if (isFirebaseReady) {
      setDoc(doc(db, "systemSettings", "global"), {
        deliveryTimeEstimate: delivery,
        preparationTimeEstimate: preparation,
      }, { merge: true }).catch(err => console.error("Error updating estimates in Firestore:", err));
    }
  };

  const handleUpdatePrintSettings = (newSettings: any) => {
    setPrintSettings(newSettings);
    localStorage.setItem("pizza_print_settings", JSON.stringify(newSettings));
    if (isFirebaseReady) {
      setDoc(doc(db, "systemSettings", "global"), {
        printSettings: newSettings
      }, { merge: true }).catch(err => console.error("Error updating printSettings in Firestore:", err));
    }
  };

  const handleTriggerManualSync = async () => {
    if (!db || localOnlyMode) return;
    try {
      setSyncStatus("syncing");
      const snap = await getDocs(collection(db, "orders"));
      const data: Order[] = [];
      snap.forEach(docSnap => {
        data.push(docSnap.data() as Order);
      });
      if (data.length > 0) {
        data.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
        setOrders(prev => {
          const now = Date.now();
          const merged = data.map(inc => {
            const lock = recentStatusLocksRef.current.get(inc.id);
            let safe = { ...inc };
            if (lock && (now - lock.epoch < 45000)) {
              if ((STATUS_RANK[lock.status] ?? 0) > (STATUS_RANK[safe.status] ?? 0)) {
                safe.status = lock.status;
              }
            }
            const existing = prev.find(p => p.id === safe.id);
            if (existing && (STATUS_RANK[existing.status] ?? 0) > (STATUS_RANK[safe.status] ?? 0)) {
              safe.status = existing.status;
              safe.statusUpdatedAt = existing.statusUpdatedAt || safe.statusUpdatedAt;
              safe.statusEpoch = Math.max(safe.statusEpoch || 0, existing.statusEpoch || 0);
            }
            return safe;
          });
          try {
            localStorage.setItem("pizza_orders", JSON.stringify(merged));
          } catch (e) {}
          return merged;
        });
      }
      await syncPendingOfflineOrders();
      setSyncStatus("connected");
      setLastSyncTime(new Date());
    } catch (err) {
      if (!navigator.onLine) setSyncStatus("offline");
      else setSyncStatus("connected");
    }
  };

  const handleUpdatePizzaCategoryPrices = (newPrices: any) => {
    setPizzaCategoryPrices(newPrices);
    if (isFirebaseReady) {
      setDoc(doc(db, "systemSettings", "global"), {
        pizzaCategoryPrices: newPrices
      }, { merge: true }).catch(err => console.error("Error updating pizza category prices in Firestore:", err));
    }
  };

  const handleUpdateDeliveryCircles = (circles: DeliveryCircle[]) => {
    setDeliveryCircles(circles);
    localStorage.setItem("pizza_delivery_circles", JSON.stringify(circles));
    if (isFirebaseReady) {
      setDoc(doc(db, "systemSettings", "global"), {
        deliveryCircles: circles
      }, { merge: true }).catch(err => console.error("Error updating deliveryCircles in Firestore:", err));
    }
  };

  const handleUpdateExcludedNeighborhoods = (nbhs: string[]) => {
    setExcludedNeighborhoods(nbhs);
    localStorage.setItem("pizza_excluded_neighborhoods", JSON.stringify(nbhs));
    if (isFirebaseReady) {
      setDoc(doc(db, "systemSettings", "global"), {
        excludedNeighborhoods: nbhs
      }, { merge: true }).catch(err => console.error("Error updating excludedNeighborhoods in Firestore:", err));
    }
  };
  
  // Category management
  const handleAddCategory = (newCat: Omit<Category, "id">) => {
    const id = "cat_" + Date.now().toString() + Math.random().toString(36).substring(2, 5);
    const catDoc = { ...newCat, id };
    setCategories(prev => [...prev, catDoc]);
    if (isFirebaseReady) {
      setDoc(doc(db, "categories", id), sanitizeForFirestore(catDoc)).catch(err => handleFirestoreError(err, OperationType.WRITE, `categories/${id}`));
    }
  };

  const handleUpdateCategory = (id: string, updatedCat: Category) => {
    setCategories(prev => prev.map(c => c.id === id ? updatedCat : c));
    if (isFirebaseReady) {
      setDoc(doc(db, "categories", id), sanitizeForFirestore(updatedCat)).catch(err => handleFirestoreError(err, OperationType.WRITE, `categories/${id}`));
    }
  };

  const handleDeleteCategory = (id: string) => {
    setCategories(prev => prev.filter(c => c.id !== id));
    setMenuItems(prev => prev.filter(item => item.categoryId !== id));
    if (isFirebaseReady) {
      deleteDoc(doc(db, "categories", id))
        .then(() => {
          menuItems.filter(item => item.categoryId === id).forEach(item => {
            deleteDoc(doc(db, "menuItems", item.id)).catch(err => console.error(err));
          });
        })
        .catch(err => handleFirestoreError(err, OperationType.DELETE, `categories/${id}`));
    }
  };

  // Menu Items management
  const handleAddMenuItem = (newItem: Omit<MenuItem, "id">) => {
    const id = "p_" + Date.now().toString() + "_" + Math.random().toString(36).substring(2, 9);
    const isPizza = newItem.categoryId === "cat_salgada" || newItem.categoryId === "cat_doce" || isPizzaItem(newItem as any);
    const itemDoc: MenuItem = {
      ...newItem,
      id,
      description: isPizza ? "" : (newItem.description || "")
    };

    if (itemDoc.image) {
      saveProductImageToStorage(id, itemDoc.image).catch(() => {});
    }
    
    setMenuItems(prev => {
      const existingMap = new Map<string, MenuItem>();
      // 1. Preserve current React state items
      prev.forEach(item => { if (item && item.id) existingMap.set(item.id, item); });
      // 2. Reconcile with localStorage items so items added in another tab/component are preserved
      try {
        const stored = localStorage.getItem("pizza_menu_items_v2");
        if (stored) {
          const parsed: MenuItem[] = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            parsed.forEach(item => { if (item && item.id) existingMap.set(item.id, item); });
          }
        }
      } catch (e) {}

      // 3. Append the new item
      existingMap.set(id, itemDoc);

      const updated = Array.from(existingMap.values());
      try {
        localStorage.setItem("pizza_menu_items_v2", JSON.stringify(updated));
      } catch (e) {
        try {
          const stripped = updated.map(item => ({
            ...item,
            image: item.image?.startsWith("data:") ? "" : item.image
          }));
          localStorage.setItem("pizza_menu_items_v2", JSON.stringify(stripped));
        } catch {}
      }
      return updated;
    });

    if (isFirebaseReady) {
      setDoc(doc(db, "menuItems", id), sanitizeForFirestore(itemDoc))
        .catch(err => handleFirestoreError(err, OperationType.WRITE, `menuItems/${id}`));
    }
  };

  const handleUpdateMenuItem = async (id: string, updatedItem: MenuItem): Promise<{ ok: boolean; error?: string }> => {
    const itemWithId: MenuItem = { ...updatedItem, id };
    const previousItem = menuItems.find(item => item.id === id);
    const availabilityChanged = previousItem !== undefined && previousItem.isAvailable !== itemWithId.isAvailable;
    const imageChanged = previousItem !== undefined && (previousItem.image || "") !== (itemWithId.image || "");

    if (itemWithId.image) {
      saveProductImageToStorage(id, itemWithId.image).catch(() => {});
    }

    setMenuItems(prev => {
      const updated = prev.map(item => item.id === id ? itemWithId : item);
      try {
        localStorage.setItem("pizza_menu_items_v2", JSON.stringify(updated));
      } catch (e) {
        try {
          const stripped = updated.map(item => ({
            ...item,
            image: item.image?.startsWith("data:") ? "" : item.image
          }));
          localStorage.setItem("pizza_menu_items_v2", JSON.stringify(stripped));
        } catch {}
      }
      return updated;
    });

    if (!isFirebaseReady) {
      return { ok: false, error: "O Firebase não está conectado nesta sessão (modo local). A alteração NÃO foi salva no servidor." };
    }

    try {
      await setDoc(doc(db, "menuItems", id), sanitizeForFirestore(itemWithId));
      if (availabilityChanged || imageChanged) {
        const verifySnap = await getDocFromServer(doc(db, "menuItems", id));
        if (!verifySnap.exists()) {
          return { ok: false, error: "A confirmação falhou: o item não foi encontrado no servidor após a gravação." };
        }
        if (availabilityChanged && verifySnap.data().isAvailable !== itemWithId.isAvailable) {
          return { ok: false, error: "A confirmação lida do servidor não bate com a disponibilidade enviada." };
        }
        if (imageChanged && (verifySnap.data().image || "") !== (itemWithId.image || "")) {
          return { ok: false, error: "A confirmação lida do servidor não bate com a foto enviada." };
        }
      }
      return { ok: true };
    } catch (err) {
      try { handleFirestoreError(err, OperationType.WRITE, `menuItems/${id}`); } catch {}
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: message };
    }
  };

  const handleDeleteMenuItem = (id: string) => {
    // Save to persistent deleted IDs so it never re-appears
    try {
      const deletedIds = new Set<string>(JSON.parse(localStorage.getItem("pizza_deleted_menu_item_ids") || "[]"));
      deletedIds.add(id);
      localStorage.setItem("pizza_deleted_menu_item_ids", JSON.stringify(Array.from(deletedIds)));
    } catch (e) {}

    setMenuItems(prev => {
      const updated = prev.filter(item => item.id !== id);
      try {
        localStorage.setItem("pizza_menu_items_v2", JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });

    if (isFirebaseReady) {
      deleteDoc(doc(db, "menuItems", id))
        .catch(err => handleFirestoreError(err, OperationType.DELETE, `menuItems/${id}`));
    }
  };

  // Ingredients management
  const handleAddIngredient = (newIngredient: Omit<Ingredient, "id">) => {
    const id = newIngredient.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9_]/g, "_");
    const ingDoc = { ...newIngredient, id };
    if (isFirebaseReady) {
      setDoc(doc(db, "ingredients", id), sanitizeForFirestore(ingDoc)).catch(err => handleFirestoreError(err, OperationType.WRITE, `ingredients/${id}`));
    } else {
      setIngredients(prev => [...prev, ingDoc]);
    }
  };

  const handleUpdateIngredient = (id: string, updatedIngredient: Ingredient) => {
    if (isFirebaseReady) {
      setDoc(doc(db, "ingredients", id), sanitizeForFirestore(updatedIngredient)).catch(err => handleFirestoreError(err, OperationType.WRITE, `ingredients/${id}`));
    } else {
      setIngredients(prev => prev.map(item => item.id === id ? updatedIngredient : item));
    }
  };

  const handleDeleteIngredient = (id: string) => {
    if (isFirebaseReady) {
      deleteDoc(doc(db, "ingredients", id)).catch(err => handleFirestoreError(err, OperationType.DELETE, `ingredients/${id}`));
    } else {
      setIngredients(prev => prev.filter(item => item.id !== id));
    }
  };

  // Stuffed Borders management
  const handleAddBorder = (newBorder: Omit<Border, "id">) => {
    const id = "b_" + Date.now().toString() + Math.random().toString(36).substring(2, 5);
    const borderDoc = { ...newBorder, id };
    if (isFirebaseReady) {
      setDoc(doc(db, "borders", id), sanitizeForFirestore(borderDoc)).catch(err => handleFirestoreError(err, OperationType.WRITE, `borders/${id}`));
    } else {
      setBorders(prev => [...prev, borderDoc]);
    }
  };

  const handleUpdateBorder = (id: string, updatedBorder: Border) => {
    if (isFirebaseReady) {
      setDoc(doc(db, "borders", id), sanitizeForFirestore(updatedBorder)).catch(err => handleFirestoreError(err, OperationType.WRITE, `borders/${id}`));
    } else {
      setBorders(prev => prev.map(b => b.id === id ? updatedBorder : b));
    }
  };

  const handleDeleteBorder = (id: string) => {
    if (isFirebaseReady) {
      deleteDoc(doc(db, "borders", id)).catch(err => handleFirestoreError(err, OperationType.DELETE, `borders/${id}`));
    } else {
      setBorders(prev => prev.filter(b => b.id !== id));
    }
  };

  // Coupon actions
  const handleAddCoupon = (newCoupon: Coupon) => {
    setCoupons(prev => {
      const filtered = prev.filter(c => c.code !== newCoupon.code);
      return [...filtered, newCoupon];
    });
    if (isFirebaseReady) {
      setDoc(doc(db, "coupons", newCoupon.code), sanitizeForFirestore(newCoupon)).catch(err => handleFirestoreError(err, OperationType.WRITE, `coupons/${newCoupon.code}`));
    }
  };

  const handleDeleteCoupon = (code: string) => {
    setCoupons(prev => prev.filter(c => c.code !== code));
    if (isFirebaseReady) {
      deleteDoc(doc(db, "coupons", code)).catch(err => handleFirestoreError(err, OperationType.DELETE, `coupons/${code}`));
    }
  };

  // Neighborhood delivery actions
  const handleAddNeighborhood = (newFee: NeighborhoodFee) => {
    const docId = newFee.name.replace(/[^a-zA-Z0-9]/g, "_");
    if (isFirebaseReady) {
      setDoc(doc(db, "neighborhoods", docId), sanitizeForFirestore(newFee)).catch(err => handleFirestoreError(err, OperationType.WRITE, `neighborhoods/${docId}`));
    } else {
      setNeighborhoods(prev => {
        const filtered = prev.filter(n => n.name !== newFee.name);
        return [...filtered, newFee];
      });
    }
  };

  const handleDeleteNeighborhood = (name: string) => {
    const docId = name.replace(/[^a-zA-Z0-9]/g, "_");
    if (isFirebaseReady) {
      deleteDoc(doc(db, "neighborhoods", docId)).catch(err => handleFirestoreError(err, OperationType.DELETE, `neighborhoods/${docId}`));
    } else {
      setNeighborhoods(prev => prev.filter(n => n.name !== name));
    }
  };

  // Order workflow status modifiers
  /**
   * Safe helper to update or merge order document in Firestore.
   * Performs a getDoc check first, falls back to setDoc({ merge: true }) if document doesn't exist,
   * and wraps in try/catch to ensure frontend stability and connection resilience.
   */
  const safeUpdateOrderDoc = async (
    orderId: string, 
    updateData: Record<string, any>, 
    fallbackOrderData?: Partial<Order>
  ) => {
    if (!isFirebaseReady || !db) return;
    const orderRef = doc(db, "orders", orderId);
    try {
      // 1. Atualização atômica direcionada aos campos modificados (impede sobreposição de campos obsoletos)
      await updateDoc(orderRef, sanitizeForFirestore(updateData));
    } catch (err: any) {
      try {
        const mergePayload = fallbackOrderData 
          ? { ...fallbackOrderData, ...updateData, id: orderId } 
          : { id: orderId, ...updateData };
        await setDoc(orderRef, sanitizeForFirestore(mergePayload), { merge: true });
      } catch (innerErr) {
        console.error(`[Firestore SafeUpdate] Erro ao atualizar pedido orders/${orderId}:`, innerErr);
      }
    }
  };

  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus): Promise<boolean> => {
    let autoMotoboy: string | null = null;
    if (status === "preparing" || status === "delivery") {
      const order = orders.find(o => o.id === orderId);
      if (order && order.orderType === "entrega" && !order.assignedMotoboy) {
        if (fixedMotoboy && motoboys.includes(fixedMotoboy)) {
          autoMotoboy = fixedMotoboy;
        } else if (motoboys.length === 1) {
          autoMotoboy = motoboys[0];
        }
      }
    }

    const existingOrder = orders.find(o => o.id === orderId);
    const nowIso = new Date().toISOString();
    const nowEpoch = Date.now();

    // 🔒 Registra trava de status recente em memória (imunidade contra regressão)
    recentStatusLocksRef.current.set(orderId, { status, epoch: nowEpoch });

    // Remove from offline pending queue so worker won't revert status
    removeFromPendingQueue(orderId);

    const updatedOrderPayload: Order = {
      ...(existingOrder || {
        id: orderId,
        orderNumber: orderId.slice(0, 6),
        items: [],
        subtotal: 0,
        deliveryFee: 0,
        discount: 0,
        total: 0,
        paymentMethod: "dinheiro",
        address: { clientName: "Cliente", phone: "", street: "", number: "", neighborhood: "" },
        createdAt: nowIso,
        printed: false
      }),
      status,
      ...(autoMotoboy ? { assignedMotoboy: autoMotoboy } : {}),
      statusPing: nowEpoch,
      statusUpdatedAt: nowIso,
      statusEpoch: nowEpoch,
      updatedAt: nowIso
    };

    // 1. Atualização otimista imediata na memória local e localStorage
    setOrders(prev => {
      const exists = prev.some(o => o.id === orderId);
      const updated = exists 
        ? prev.map(o => o.id === orderId ? updatedOrderPayload : o) 
        : [updatedOrderPayload, ...prev];
      try {
        localStorage.setItem("pizza_orders", JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });

    // 2. Transmissão imediata via BroadcastChannel para outras abas / janelas do cliente
    try {
      if (typeof window !== "undefined" && "BroadcastChannel" in window) {
        const bc = new BroadcastChannel("pizza_app_orders_channel");
        bc.postMessage({
          type: "ORDER_STATUS_UPDATED",
          orderId,
          status,
          order: updatedOrderPayload
        });
        bc.close();
      }
    } catch (e) {}

    // 3. Persistência no Firestore com Verificação Forçada de Consistência
    if (isFirebaseReady && db) {
      const updateData: any = {
        status,
        statusPing: nowEpoch,
        statusUpdatedAt: nowIso,
        statusEpoch: nowEpoch,
        updatedAt: nowIso
      };
      if (autoMotoboy) {
        updateData.assignedMotoboy = autoMotoboy;
      }

      try {
        // Gravação primária no banco
        await safeUpdateOrderDoc(orderId, updateData, existingOrder);

        // 🎯 VERIFICAÇÃO DE CONSISTÊNCIA FORÇADA:
        // Consulta o documento logo após o salvamento para validar se o Firestore registrou o status exato.
        try {
          const verifySnap = await getDoc(doc(db, "orders", orderId));
          if (verifySnap.exists()) {
            const verifiedData = verifySnap.data() as Order;
            if (verifiedData.status !== status) {
              console.warn(`[CONSISTENCY MISMATCH] Status no Firestore era '${verifiedData.status}', forçando reescrita para '${status}'...`);
              await setDoc(doc(db, "orders", orderId), sanitizeForFirestore({ ...updateData, id: orderId }), { merge: true });
            } else {
              console.log(`[CONSISTENCY VERIFIED] Status '${status}' confirmado com sucesso no Firestore para pedido #${orderId}.`);
            }
          }
        } catch (verifyErr) {
          console.warn("[CONSISTENCY CHECK] Aviso na checagem secundária:", verifyErr);
        }

        return true;
      } catch (err) {
        console.error(`[handleUpdateOrderStatus] Falha ao persistir status para pedido ${orderId}:`, err);
        return false;
      }
    } else {
      return true;
    }
  };

  const handleUpdateOrderFields = (orderId: string, fields: Partial<Order>) => {
    const existingOrder = orders.find(o => o.id === orderId);
    if (isFirebaseReady) {
      safeUpdateOrderDoc(orderId, {
        ...fields,
        updatedAt: new Date().toISOString()
      }, existingOrder);
    } else {
      setOrders(prev => prev.map(order => {
        if (order.id === orderId) {
          return {
            ...order,
            ...fields,
            updatedAt: new Date().toISOString()
          };
        }
        return order;
      }));
    }
  };

  const handleAssignMotoboy = (orderId: string, motoboyName: string | undefined) => {
    const existingOrder = orders.find(o => o.id === orderId);
    if (isFirebaseReady) {
      safeUpdateOrderDoc(orderId, {
        assignedMotoboy: motoboyName || null,
        updatedAt: new Date().toISOString()
      }, existingOrder);
    } else {
      setOrders(prev => prev.map(order => {
        if (order.id === orderId) {
          return {
            ...order,
            assignedMotoboy: motoboyName,
            updatedAt: new Date().toISOString()
          };
        }
        return order;
      }));
    }
  };

  const handleUpdateMotoboyLocation = (orderId: string, latitude: number, longitude: number) => {
    const existingOrder = orders.find(o => o.id === orderId);
    if (isFirebaseReady) {
      safeUpdateOrderDoc(orderId, {
        motoboyLocation: {
          latitude,
          longitude,
          updatedAt: new Date().toISOString()
        },
        updatedAt: new Date().toISOString()
      }, existingOrder);
    } else {
      setOrders(prev => prev.map(order => {
        if (order.id === orderId) {
          return {
            ...order,
            motoboyLocation: {
              latitude,
              longitude,
              updatedAt: new Date().toISOString()
            },
            updatedAt: new Date().toISOString()
          };
        }
        return order;
      }));
    }
  };

  const handleSendOrderChatMessage = (orderId: string, sender: "admin" | "motoboy" | "client", text: string, to?: "admin" | "motoboy" | "client") => {
    // Real-time content moderation check
    const moderation = moderateChatMessage(text);
    if (!moderation.isValid) {
      playSound("error");
      let categoryDesc = "linguagem inadequada ou termos impróprios";
      if (moderation.category === "racista") {
        categoryDesc = "ofensas de cunho racista ou injúria racial";
      } else if (moderation.category === "xenofobica") {
        categoryDesc = "comportamento xenofóbico ou preconceito geográfico";
      } else if (moderation.category === "ofensiva") {
        categoryDesc = "xingamentos, insultos pesados ou má conduta verbal";
      } else if (moderation.category === "vulgar") {
        categoryDesc = "termos vulgares ou obscenos não permitidos";
      }
      
      alert(
        `🛡️ [IA MODERATION PROTECTION] MENSAGEM BLOQUEADA!\n\n` +
        `Detectamos: ${categoryDesc}.\n\n` +
        `No Pizza Bar valorizamos o respeito mútuo entre clientes, motoboys e atendentes. Por favor, reescreva sua mensagem de forma cordial.`
      );
      return;
    }

    const newMessage = {
      id: "msg_" + Date.now().toString() + Math.random().toString(36).substring(2, 5),
      sender,
      text,
      to: to || null,
      timestamp: new Date().toISOString()
    };

    const existingOrder = orders.find(o => o.id === orderId);
    const currentMessages = existingOrder?.chatMessages || [];

    if (isFirebaseReady) {
      safeUpdateOrderDoc(orderId, {
        chatMessages: [...currentMessages, newMessage],
        updatedAt: new Date().toISOString()
      }, existingOrder);
    } else {
      setOrders(prev => prev.map(order => {
        if (order.id === orderId) {
          return {
            ...order,
            chatMessages: [...currentMessages, newMessage],
            updatedAt: new Date().toISOString()
          };
        }
        return order;
      }));
    }
  };

  const handleCancelOrder = (orderId: string, reason?: string) => {
    const finalReason = reason || "DIFICULDADES TÉCNICAS";
    const existingOrder = orders.find(o => o.id === orderId);
    if (isFirebaseReady) {
      safeUpdateOrderDoc(orderId, {
        status: "cancelled",
        cancelReason: finalReason,
        updatedAt: new Date().toISOString()
      }, existingOrder);
    } else {
      setOrders(prev => prev.map(order => {
        if (order.id === orderId) {
          return {
            ...order,
            status: "cancelled" as const,
            cancelReason: finalReason,
            updatedAt: new Date().toISOString()
          };
        }
        return order;
      }));
    }
  };

  const handleSettleOrders = (orderIds: string[]) => {
    if (isFirebaseReady) {
      orderIds.forEach(orderId => {
        const existingOrder = orders.find(o => o.id === orderId);
        safeUpdateOrderDoc(orderId, {
          motoboySettled: true,
          motoboySettledAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }, existingOrder);
      });
    } else {
      setOrders(prev => prev.map(order => {
        if (orderIds.includes(order.id)) {
          return {
            ...order,
            motoboySettled: true,
            motoboySettledAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          };
        }
        return order;
      }));
    }
  };

  const handleBulkClearActiveOrders = async (action: "complete" | "cancel" | "delete") => {
    // Active orders are pending, preparing, delivery
    const activeOrderIds = orders
      .filter(o => o.status === "pending" || o.status === "preparing" || o.status === "delivery")
      .map(o => o.id);
    
    if (activeOrderIds.length === 0) return;

    // Clear all active orders from offline pending queue
    activeOrderIds.forEach(id => removeFromPendingQueue(id));

    if (isFirebaseReady) {
      try {
        for (const id of activeOrderIds) {
          const existingOrder = orders.find(o => o.id === id);
          if (action === "delete") {
            try {
              await deleteDoc(doc(db, "orders", id));
            } catch (delErr) {
              console.warn(`Error deleting order ${id}:`, delErr);
            }
          } else {
            await safeUpdateOrderDoc(id, {
              status: action === "complete" ? "completed" : "cancelled",
              updatedAt: new Date().toISOString()
            }, existingOrder);
          }
        }
      } catch (err: any) {
        console.error("Error in bulk updating active orders:", err);
      }
    }

    setOrders(prev => {
      if (action === "delete") {
        return prev.filter(o => !activeOrderIds.includes(o.id));
      } else {
        return prev.map(o => {
          if (activeOrderIds.includes(o.id)) {
            return {
              ...o,
              status: action === "complete" ? "completed" : "cancelled",
              updatedAt: new Date().toISOString()
            };
          }
          return o;
        });
      }
    });
  };

  // Client creates order
  // onOrderNumber (opcional): chamado assim que o número do pedido é
  // definido (contador transacional), ANTES da gravação no Firestore.
  // O cliente usa isso para abrir o WhatsApp no contexto do clique —
  // abrir a janela depois do await é bloqueado como popup pelo
  // navegador, e o WhatsApp é o canal imprescindível para o dono.
  const handleCreateOrder = async (
    orderData: Omit<Order, "id" | "orderNumber" | "status" | "createdAt" | "updatedAt" | "printed"> & { status?: OrderStatus },
    setAsActive: boolean = true,
    onOrderNumber?: (orderNumber: string) => void
  ): Promise<CreateOrderResult> => {
    try {
      console.timeLog("envio_pedido", "3. Iniciando handleCreateOrder em App.tsx");
    } catch (e) {}

    // Número do pedido por contador transacional no Firestore, para dois
    // clientes ao mesmo tempo não receberem o mesmo número (o antigo
    // max(local)+1 tinha essa corrida). Se a transação falhar (offline,
    // por exemplo), cai para o max(local)+1 como antes — o pedido não
    // pode ser perdido por causa do contador.
    let orderNum: string;
    try {
      if (db && !localOnlyMode) {
        const nextNum = await runTransaction(db, async (tx) => {
          const counterRef = doc(db, "counters", "orders");
          const snap = await tx.get(counterRef);
          const current = snap.exists() ? Number((snap.data() as any).lastOrderNumber || 100) : 100;
          const next = current + 1;
          tx.set(counterRef, { lastOrderNumber: next }, { merge: true });
          return next;
        });
        orderNum = nextNum.toString();
      } else {
        throw new Error("Firestore indisponível para o contador");
      }
    } catch (counterErr) {
      console.warn("[PEDIDO] Contador transacional indisponível, usando max(local)+1:", counterErr);
      const maxOrderNum = orders.reduce((max, o) => {
        const n = parseInt(o.orderNumber, 10);
        return !isNaN(n) && n >= max ? n : max;
      }, 100);
      orderNum = (maxOrderNum + 1).toString();
    }
    // Avisa o número imediatamente, antes de gravar — é o que permite
    // ao cliente abrir o WhatsApp no clique, sem esperar o Firestore.
    try { onOrderNumber?.(orderNum); } catch (e) {}
    const newId = "ord_" + Date.now().toString() + Math.random().toString(36).substring(2, 6);
    
    // Versão enxuta desde o nascimento: é ela que vai para o estado
    // otimista, localStorage, BroadcastChannel, fila offline e
    // Firestore. Sem foto embutida nos itens, o documento fica em
    // poucos KB e não estoura o limite de 1 MiB do Firestore.
    const newOrder: Order = slimOrderForStorage({
      ...orderData,
      id: newId,
      orderNumber: orderNum,
      status: orderData.status || "pending",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      printed: false
    });

    const sanitizedPayload = sanitizeForFirestore(newOrder);

    // 1. ATUALIZAÇÃO OTIMISTA IMEDIATA (Garante que o cliente nunca perca o pedido, mesmo com oscilações)
    setOrders(prev => {
      const exists = prev.some(o => o.id === newId);
      const updated = exists ? prev.map(o => o.id === newId ? newOrder : o) : [newOrder, ...prev];
      try {
        localStorage.setItem("pizza_orders", JSON.stringify(updated));
        window.dispatchEvent(new Event("storage"));
      } catch (e) {}
      return updated;
    });

    try {
      if (typeof window !== "undefined" && "BroadcastChannel" in window) {
        const bc = new BroadcastChannel("pizza_app_orders_channel");
        bc.postMessage({ type: "ORDER_CREATED", order: newOrder });
        bc.close();
      }
    } catch (e) {}

    if (setAsActive && newOrder.orderType !== "estufa") {
      setActiveOrderId(newId);
      try {
        localStorage.setItem("pizza_active_order_id", newId);
      } catch (e) {}
    }

    // 2. Coloca preventivamente na fila de contingência offline
    try {
      const rawPending = localStorage.getItem("pizza_pending_offline_orders");
      const pendingList: Order[] = rawPending ? JSON.parse(rawPending) : [];
      if (!pendingList.some(o => o.id === newOrder.id)) {
        pendingList.push(newOrder);
        localStorage.setItem("pizza_pending_offline_orders", JSON.stringify(pendingList));
      }
    } catch (e) {}

    // 3. Gravação no Firestore com confirmação real — sem "sucesso falso".
    // Caminho normal: SDK, 2 tentativas curtas (5 s cada, incluindo a
    // verificação no servidor — antes a verificação não tinha timeout
    // e podia travar o cliente esperando). Se o SDK falhar (canal
    // travado por operadora/proxy é a hipótese do #126, em que o
    // contador gravou mas o pedido não), fallback via REST (fetch
    // HTTPS comum, PATCH + GET de confirmação, mesmo id e mesmo
    // payload enxuto) ANTES de declarar falha — porque, declarada a
    // falha, a aba navega para o WhatsApp e a fila offline deste
    // aparelho morre junto. Sucesso só com documento confirmado no
    // servidor, por SDK ou por REST. O setDoc não é cancelado pelo
    // timeout: se concluir depois em segundo plano, grava o mesmo
    // conteúdo no mesmo documento (idempotente).
    let confirmed = false;
    let lastError: any = null;
    let attempts = 0;
    const payloadKb = JSON.stringify(sanitizedPayload).length / 1024;
    const confirmSuccess = () => {
      confirmed = true;
      removeFromPendingQueue(newId);
      setSyncStatus("connected");
      setLastSyncTime(new Date());
      // Processamento de cupons de uso único (só após confirmação)
      if (newOrder.couponCode) {
        const usedCodes = newOrder.couponCode.split("+").map(c => c.trim().toUpperCase().replace(/\s+/g, ""));
        usedCodes.forEach(code => {
          const matched = coupons.find(c => c.code.toUpperCase().replace(/\s+/g, "") === code);
          if (matched && matched.isSingleUse) {
            deleteDoc(doc(db, "coupons", matched.code)).catch(err => console.error("Error deleting single use coupon:", err));
          }
        });
      }
    };
    if (db && !localOnlyMode) {
      console.log(`[PEDIDO FIRESTORE] Gravando pedido #${orderNum} (${newId}) na nuvem, payload enxuto ~${payloadKb.toFixed(1)} KB`);
      for (let attempt = 1; attempt <= 2 && !confirmed; attempt++) {
        attempts++;
        try {
          await withTimeout((async () => {
            await setDoc(doc(db, "orders", newId), sanitizedPayload);
            // Confirmação no servidor (não só no cache local).
            const verifySnap = await getDocFromServer(doc(db, "orders", newId));
            if (!verifySnap.exists()) {
              const e: any = new Error("Pedido não confirmado no servidor");
              e.code = "not-confirmed";
              throw e;
            }
          })(), 5000, "timeout");
          console.log("[PEDIDO FIRESTORE - SUCESSO] Pedido confirmado via SDK:", newId);
          confirmSuccess();
        } catch (err: any) {
          lastError = err;
          console.warn(`[PEDIDO FIRESTORE] Tentativa SDK ${attempt}/2 falhou para ${newId}:`, err);
          // Erro determinístico: repetir no SDK não adianta; vai
          // direto para o REST, que devolve o código HTTP/status.
          if (err?.code === "invalid-argument" || err?.code === "permission-denied") break;
          if (attempt < 2) await new Promise(r => setTimeout(r, 800));
        }
      }
    } else {
      lastError = new Error("Banco de dados indisponível (offline)");
      (lastError as any).code = "sdk-indisponivel";
    }
    if (!confirmed && !localOnlyMode) {
      // Fallback REST: mesmo documento, mesmo id, fetch comum.
      attempts++;
      try {
        console.log(`[PEDIDO REST] SDK falhou; tentando gravar #${orderNum} (${newId}) via REST...`);
        await writeOrderViaRest(newId, sanitizedPayload);
        console.log("[PEDIDO REST - SUCESSO] Pedido confirmado via REST:", newId);
        confirmSuccess();
      } catch (err: any) {
        // Mantém o erro do SDK se o REST só falhou por rede/timeout
        // genérico? Não: o erro do REST é o mais recente e o que vai
        // no diagnóstico, junto do código do SDK quando diferente.
        const sdkCode = typeof lastError?.code === "string" ? lastError.code : null;
        lastError = err;
        if (sdkCode && err?.code && sdkCode !== err.code) {
          (lastError as any).sdkCode = sdkCode;
        }
        console.warn(`[PEDIDO REST] Fallback REST falhou para ${newId}:`, err);
      }
    }
    if (!confirmed) {
      console.warn("[PEDIDO FIRESTORE - FALHA] Pedido preservado na fila offline, cliente será avisado:", lastError);
      setTimeout(syncPendingOfflineOrders, 1000);
    }

    if (confirmed && newOrder.couponCode) {
      const usedCodes = newOrder.couponCode.split("+").map(c => c.trim().toUpperCase().replace(/\s+/g, ""));
      setCoupons(prev => prev.filter(c => {
        const norm = c.code.toUpperCase().replace(/\s+/g, "");
        const isUsed = usedCodes.includes(norm);
        return !(isUsed && c.isSingleUse);
      }));
    }

    if (!confirmed) {
      const errorCode: string | undefined =
        typeof lastError?.code === "string" ? lastError.code : undefined;
      const msg = errorCode === "permission-denied"
        ? "Permissão do banco negada pelo Firestore."
        : errorCode === "resource-exhausted"
          ? "Cota do Firestore esgotada no projeto."
          : errorCode === "not-found"
            ? "Coleção ou documento não encontrado no Firestore."
            : errorCode === "invalid-argument"
              ? "O pedido foi recusado pelo banco (dados inválidos ou pedido grande demais)."
              : "Não foi possível gravar o pedido na plataforma. Verifique sua internet e tente novamente — o pedido ficou salvo neste aparelho e será reenviado automaticamente.";
      const diagnostic =
        `${errorCode || "sem-codigo"}` +
        `${lastError?.sdkCode ? `, sdk: ${lastError.sdkCode}` : ""}` +
        `, ${payloadKb.toFixed(1).replace(".", ",")} KB, ${attempts} tentativas`;
      return { ok: false, orderId: newId, orderNumber: orderNum, error: msg, errorCode, diagnostic };
    }
    return { ok: true, orderId: newId, orderNumber: orderNum };
  };

  // Client cancels their active tracking order
  const handleCancelActiveOrder = (orderId: string) => {
    handleUpdateOrderStatus(orderId, "cancelled");
    handleClearActiveOrder(orderId);
    playSound("error");
    alert("Seu pedido foi cancelado com sucesso no sistema!");
  };

  const queryParams = new URLSearchParams(window.location.search);
  const isPrintMode = queryParams.get("print") === "true";

  if (isPrintMode) {
    return (
      <PrintPage
        orderId={queryParams.get("orderId")}
        printType={queryParams.get("type")}
        motoboySettlement={queryParams.get("motoboySettlement")}
      />
    );
  }

  return (
    <div 
      id="portal-root-layout" 
      className={`min-h-screen flex flex-col font-sans selection:bg-red-500 selection:text-white ${
        portalMode === "admin" ? "bg-slate-900 text-slate-100 pb-8" : "bg-slate-50 text-slate-800"
      }`}
    >
      
      {portalMode === "admin" ? (
        !isAdminAuthenticated ? (
          <div className="flex-grow flex flex-col justify-center items-center px-4 py-12 bg-slate-950 animate-fade-in text-slate-100">
            <div className="bg-slate-900 border border-slate-800 p-8 rounded-3xl w-full max-w-sm shadow-2xl space-y-6 text-center animate-scale-in">
              <div className="w-16 h-16 rounded-2xl bg-red-600/10 border border-red-500/20 text-red-500 flex items-center justify-center mx-auto text-2xl animate-pulse">
                💻
              </div>
              <div className="space-y-1.5">
                <h2 className="text-xl font-black uppercase tracking-wider text-white">Painel Administrativo</h2>
                <p className="text-xs text-slate-400 font-medium leading-relaxed">
                  Digite a senha de segurança do Pizza Bar Curitiba para acessar o financeiro, pedidos e cardápio.
                </p>
              </div>
              
              <form onSubmit={handleAdminLogin} className="space-y-4">
                <div className="space-y-1 text-left">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Senha do Administrador</label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 font-mono">
                      <Lock className="w-4 h-4" />
                    </span>
                    <input
                      type="password"
                      placeholder="Senha de acesso..."
                      value={adminPasswordInput}
                      onChange={(e) => setAdminPasswordInput(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 focus:border-red-500 outline-none text-white text-sm py-3 pl-10 pr-4 rounded-xl transition duration-250 font-medium font-mono"
                      autoFocus
                    />
                  </div>
                  {adminLoginError && (
                    <p className="text-[10.5px] text-red-500 font-bold mt-1.5 animate-pulse">❌ {adminLoginError}</p>
                  )}
                </div>

                <button
                  type="submit"
                  className="w-full bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-extrabold text-xs py-3.5 uppercase tracking-widest rounded-xl transition cursor-pointer shadow-lg shadow-red-600/10"
                >
                  🔐 Acessar Painel
                </button>
              </form>

              <div className="text-[10px] text-slate-500 font-medium border-t border-slate-800/80 pt-4 flex flex-col gap-1">
                <span>Dica de senha padrão: <strong className="text-slate-400 font-bold">admin</strong> ou <strong className="text-slate-400 font-bold">123</strong></span>
                <button
                  type="button"
                  onClick={() => {
                    playSound("click");
                    setPortalMode("client");
                  }}
                  className="text-slate-400 hover:text-white underline font-bold mt-2 text-[11px] bg-none border-none cursor-pointer"
                >
                  Voltar para o Cardápio (Cliente)
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* GLOBAL HUB PORTAL HEADER (SWITCHER DESIGN) */}
            <div className="bg-slate-950/80 backdrop-blur-md border-b border-slate-800 p-4 sticky top-0 z-40 animate-fade-in no-print">
              <div className={`${portalMode === "admin" ? "max-w-[1550px] px-2 md:px-8" : "max-w-6xl px-4"} mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-3 w-full`}>
                
                <div className="flex items-center gap-4">
                  <PizzaBarLogo className="w-28 h-28 hover:scale-105 transition-all duration-300 transform select-none" />
                  <div>
                    <h1 className="text-sm md:text-base font-black tracking-wider uppercase text-white flex items-center gap-1.5">
                      Portal Pizza Bar Curitiba <span className="bg-red-500/10 border border-red-500/20 text-red-400 font-normal text-[10px] px-1.5 py-0.2 rounded-full font-mono">MVP FULL-STACK</span>
                    </h1>
                    <p className="text-[10.5px] text-slate-400 font-medium">
                      Altere categorias, pause sabores/bordas no Admin e teste em tempo real no Site do Cliente!
                    </p>
                  </div>
                </div>

                {/* Swith controllers */}
                <div className="flex bg-slate-900 p-1 rounded-xl border border-slate-800 self-start md:self-auto gap-1 items-center">
                  <button
                    onClick={() => {
                      playSound("click");
                      setPortalMode("admin");
                    }}
                    className={`px-4 py-2 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                      portalMode === "admin" 
                        ? "bg-red-600 text-white shadow-md shadow-red-600/20" 
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    <Tv className="w-4 h-4" /> 💻 Painel Admin (Windows)
                  </button>
                  <button
                    onClick={() => {
                      playSound("click");
                      setPortalMode("client");
                    }}
                    className={`px-4 py-2 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                      (portalMode as string) === "client" 
                        ? "bg-red-600 text-white shadow-md shadow-red-600/20" 
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    <Smartphone className="w-4 h-4" /> 📱 Site do Cliente
                  </button>
                  
                  {portalMode === "admin" && (
                    <button
                      onClick={handleLogoutAdmin}
                      className="ml-2 bg-slate-800 hover:bg-red-900 border border-slate-700 hover:border-red-800 px-3 py-1.5 rounded-lg text-xs font-bold text-slate-300 hover:text-white flex items-center gap-1 shadow-sm transition cursor-pointer"
                      title="Sair / Trancar Sessão"
                    >
                      <LogOut className="w-3.5 h-3.5" /> Sair Admin
                    </button>
                  )}
                </div>

              </div>
            </div>

            {/* INTERACTIVE WORKSPACE SCREEN */}
            <div className={`${portalMode === "admin" ? "max-w-[1550px] px-2 md:px-8" : "max-w-6xl px-4"} mx-auto w-full mt-6 flex-grow flex flex-col justify-center animate-fade-in`}>
              {localOnlyMode && (
                <div className="mb-4 bg-amber-500/15 border-2 border-dashed border-amber-500 text-amber-200 p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-md animate-pulse">
                  <div className="space-y-1 text-left">
                    <p className="font-black text-xs uppercase flex items-center gap-1.5 text-amber-400">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block animate-ping"></span>
                      ⚠️ MODO DE CONTINGÊNCIA LOCAL ATIVO (Offline Local)
                    </p>
                    <p className="text-[10.5px] font-semibold leading-relaxed max-w-2xl text-amber-200">
                      O sistema está salvando dados localmente neste navegador por conta de um erro recente de conexão ou limite de requisições excedido com a nuvem (Firebase). 
                      <span className="text-white block mt-1 font-extrabold bg-red-900/40 p-1.5 rounded border border-red-500/20">
                        Aviso: Promoções, cupons e cardápios criados no Painel Admin NÃO serão visíveis em outros celulares ou abas até restabelecer a sincronização em nuvem!
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      localStorage.removeItem("pizza_contingency_local_only");
                      localStorage.setItem("pizza_auto_contingency_disabled", "true");
                      setLocalOnlyMode(false);
                      setLastFirebaseError(null);
                      window.location.reload();
                    }}
                    className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs px-4 py-2 rounded-xl shrink-0 cursor-pointer active:scale-95 transition-all shadow-sm"
                  >
                    🔄 RECONECTAR LIVE (FIREBASE NUVEM)
                  </button>
                </div>
              )}

              {portalMode === "admin" ? (
              <>
                <div className="bg-slate-950 px-4 py-1.5 text-[11px] font-mono text-slate-500 flex justify-between rounded-t-2xl border-t border-x border-slate-800/60 shrink-0">
                  <span>PIZZARIA_PORTAL_ADMIN_SYS.EXE</span>
                  <span>127.0.0.1:3000</span>
                </div>
                
                <AdminPanel
                  categories={categories}
                  menuItems={resolvedMenuItems}
                  borders={borders}
                  orders={orders}
                  coupons={coupons}
                  neighborhoods={neighborhoods}
                  ingredients={ingredients}
                  onAddIngredient={handleAddIngredient}
                  onUpdateIngredient={handleUpdateIngredient}
                  onDeleteIngredient={handleDeleteIngredient}

                  isStoreOpen={isStoreOpen}
                  setIsStoreOpen={setIsStoreOpen}
                  deliveryManualOpen={deliveryManualOpen}
                  onUpdateDeliveryManualOpen={handleUpdateDeliveryManualOpen}
                  balcaoManualOpen={balcaoManualOpen}
                  onUpdateBalcaoManualOpen={handleUpdateBalcaoManualOpen}
                  deliverySchedule={deliverySchedule}
                  onUpdateDeliverySchedule={handleUpdateDeliverySchedule}
                  balcaoSchedule={balcaoSchedule}
                  onUpdateBalcaoSchedule={handleUpdateBalcaoSchedule}
                  isDeliveryOpen={isDeliveryOpen}
                  isBalcaoOpen={isBalcaoOpen}
                  retiradaOnlyMode={retiradaOnlyMode}
                  onUpdateRetiradaOnlyMode={handleUpdateRetiradaOnlyMode}
                  scheduledDeliveryMode={scheduledDeliveryMode}
                  onUpdateScheduledDeliveryMode={handleUpdateScheduledDeliveryMode}
                  onUpdateOrderStatus={handleUpdateOrderStatus}
                  onCancelOrder={handleCancelOrder}
                  onBulkClearActiveOrders={handleBulkClearActiveOrders}
                  onCreateOrder={handleCreateOrder}
                  motoboys={motoboys}
                  onAddMotoboy={handleAddMotoboy}
                  onDeleteMotoboy={handleDeleteMotoboy}
                  onAddCategory={handleAddCategory}
                  onUpdateCategory={handleUpdateCategory}
                  onDeleteCategory={handleDeleteCategory}
                  onAddMenuItem={handleAddMenuItem}
                  onUpdateMenuItem={handleUpdateMenuItem}
                  onDeleteMenuItem={handleDeleteMenuItem}
                  onAddBorder={handleAddBorder}
                  onUpdateBorder={handleUpdateBorder}
                  onDeleteBorder={handleDeleteBorder}
                  onAddCoupon={handleAddCoupon}
                  onDeleteCoupon={handleDeleteCoupon}
                  onAddNeighborhood={handleAddNeighborhood}
                  onDeleteNeighborhood={handleDeleteNeighborhood}
                  onSendOrderChatMessage={handleSendOrderChatMessage}
                  onAssignMotoboy={handleAssignMotoboy}
                  onUpdateOrderFields={handleUpdateOrderFields}
                  onSettleOrders={handleSettleOrders}
                  onUpdateMotoboyLocation={handleUpdateMotoboyLocation}
                  fixedMotoboy={fixedMotoboy}
                  onSetFixedMotoboy={handleSetFixedMotoboy}
                  pdvOnly={window.location.search.includes("pdv=true")}
                  deliveryTimeEstimate={deliveryTimeEstimate}
                  preparationTimeEstimate={preparationTimeEstimate}
                  onUpdateEstimates={handleUpdateEstimates}
                  printSettings={printSettings}
                  onUpdatePrintSettings={handleUpdatePrintSettings}
                  syncStatus={syncStatus}
                  lastSyncTime={lastSyncTime}
                  onTriggerSync={handleTriggerManualSync}
                  pizzaCategoryPrices={pizzaCategoryPrices}
                  onUpdatePizzaCategoryPrices={handleUpdatePizzaCategoryPrices}
                  deliveryCircles={deliveryCircles}
                  onUpdateDeliveryCircles={handleUpdateDeliveryCircles}
                  excludedNeighborhoods={excludedNeighborhoods}
                  onUpdateExcludedNeighborhoods={handleUpdateExcludedNeighborhoods}
                  localOnlyMode={localOnlyMode}
                  setLocalOnlyMode={setLocalOnlyMode}
                  lastFirebaseError={lastFirebaseError}
                  autoContingencyDisabled={autoContingencyDisabled}
                  setAutoContingencyDisabled={setAutoContingencyDisabled}
                />
              </>
            ) : null}
          </div>
        </>
      )) : (
        /* ========================================================
           RENDER GORGEOUS RESPONSIVE WEBSITE FOR CUSTOMERS (PIZZA BAR)
           ======================================================== */
        <div translate="no" className="animate-fade-in flex-grow w-full notranslate">
          <ClientApp
            categories={categories}
            menuItems={resolvedMenuItems}
            borders={borders}
            coupons={coupons}
            neighborhoods={neighborhoods}
            ingredients={ingredients}
            activeOrderId={activeOrderId}
            orders={orders}
            isStoreOpen={isStoreOpen}
            isDeliveryOpen={isDeliveryOpen}
            isBalcaoOpen={isBalcaoOpen}
            retiradaOnlyMode={retiradaOnlyMode}
            scheduledDeliveryMode={scheduledDeliveryMode}
            deliverySchedule={deliverySchedule}
            balcaoSchedule={balcaoSchedule}
            deliveryManualOpen={deliveryManualOpen}
            balcaoManualOpen={balcaoManualOpen}
            onCreateOrder={handleCreateOrder}
            onCancelActiveOrder={handleCancelActiveOrder}
            onClearActiveOrder={handleClearActiveOrder}
            onSendOrderChatMessage={handleSendOrderChatMessage}
            onBackToPortal={() => {
              playSound("click");
              setPortalMode("admin");
            }}
            isClientRestricted={isClientRestricted}
            deliveryTimeEstimate={deliveryTimeEstimate}
            preparationTimeEstimate={preparationTimeEstimate}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onUpdateOrderFields={handleUpdateOrderFields}
            pizzaCategoryPrices={pizzaCategoryPrices}
            deliveryCircles={deliveryCircles}
            excludedNeighborhoods={excludedNeighborhoods}
            printSettings={printSettings}
            onUpdateMenuItem={handleUpdateMenuItem}
            onDeleteMenuItem={handleDeleteMenuItem}
            onAddMenuItem={handleAddMenuItem}
            cart={cart}
            setCart={setCart}
            localOnlyMode={localOnlyMode}
          />
        </div>
      )}

      {/* FOOTER */}
      <div className={`text-center py-6 text-xs font-mono space-y-1.5 ${
        portalMode === "admin" || portalMode === "motoboy"
          ? "text-slate-600 mt-10" 
          : "text-slate-500 bg-slate-100 border-t border-slate-200 mt-0"
      }`}>
        <p>© 2026 Pizza Bar Curitiba - Site de Pedidos Online Integrado</p>
        
        {/* Connection Diagnostics Bar */}
        <div className="flex flex-col items-center justify-center gap-1.5 my-2 text-[10px] px-4">
          {localOnlyMode ? (
            <div className="bg-yellow-50 text-amber-900 border border-amber-300 px-4 py-3 rounded-2xl max-w-xl mx-auto space-y-1.5 text-left shadow-2xs">
              <div className="flex items-center gap-2 font-black uppercase text-xs text-amber-700 font-sans">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse inline-block"></span>
                🚀 MODO DE CONTINGÊNCIA LOCAL ATIVO
              </div>
              <p className="text-[10px] leading-relaxed font-sans text-amber-800">
                Para evitar bloqueios por limite de requisições excedido no Firebase (Quota Excedida), o sistema ativou o <strong>Modo Local</strong>. Seus pedidos, cardápios e impressões térmicas de balcão continuam operando <strong>100% normalmente neste navegador</strong>!
              </p>
              {lastFirebaseError && (
                <div className="text-[8.5px] bg-amber-100/30 p-1.5 rounded font-mono text-amber-950/80 mb-1 max-w-md break-all">
                  Origem do erro: {lastFirebaseError}
                </div>
              )}
              <div className="pt-1 flex items-center justify-start gap-2">
                <span className="text-[9px] font-bold text-amber-600 bg-amber-100/50 px-1.5 py-0.5 rounded uppercase font-mono">
                  Salvando em Cache
                </span>
                <button
                  type="button"
                  onClick={() => {
                    localStorage.removeItem("pizza_contingency_local_only");
                    localStorage.setItem("pizza_auto_contingency_disabled", "true");
                    setLocalOnlyMode(false);
                    setLastFirebaseError(null);
                    window.location.reload();
                  }}
                  className="bg-amber-600 hover:bg-amber-700 text-white font-bold text-[9px] px-2.5 py-1 rounded-md cursor-pointer transition shadow-2xs font-sans active:scale-[0.97]"
                >
                  🔄 Tentar Reestabelecer Sincronização em Nuvem (Firebase)
                </button>
              </div>
            </div>
          ) : isFirebaseReady ? (
            <div className="flex flex-col items-center gap-1 bg-slate-900/5 dark:bg-slate-100/5 px-3 py-1.5 rounded-lg max-w-lg mx-auto border border-dashed border-slate-200">
              <div className="flex items-center gap-1.5 text-emerald-600 font-extrabold uppercase tracking-wide">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse inline-block"></span>
                Conectado ao Firebase
              </div>
              {lastFirebaseError ? (
                <div className="flex flex-col items-center gap-1.5 w-full mt-1">
                  <div className="text-[9.5px] text-amber-800 font-bold bg-amber-50/80 p-2 rounded border border-amber-200 w-full break-all leading-snug text-center">
                    ⚠️ Registro de Conexão: {lastFirebaseError}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setLastFirebaseError(null);
                      syncPendingOfflineOrders();
                      window.location.reload();
                    }}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[9.5px] px-3 py-1.5 rounded-md cursor-pointer transition shadow-xs active:scale-[0.97]"
                  >
                    🔄 Recarregar e Sincronizar com Firebase
                  </button>
                </div>
              ) : (
                <p className="text-[9px] text-slate-500">Banco de dados ativo, sincronização de pedidos em tempo real operacional.</p>
              )}
            </div>
          ) : (
            <div className="bg-red-50 text-red-700 px-3 py-2 rounded-lg max-w-md mx-auto border border-red-200 space-y-1">
              <div className="flex items-center gap-1.5 font-black uppercase text-xs text-red-800">
                <span className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block"></span>
                Banco de Dados Offline
              </div>
              <p className="text-[9.5px] leading-normal font-sans">
                Seus pedidos não estão sincronizando com o servidor e estão operando de forma offline. 
                {lastFirebaseError && <span className="block font-bold text-red-950 mt-1">Detalhes do erro: {lastFirebaseError}</span>}
              </p>
            </div>
          )}
        </div>

        <p className="text-[10px] opacity-75">Estado local persistido em cache: {categories.length} categorias de pizza</p>
      </div>

    </div>
  );
}
