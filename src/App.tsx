/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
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
import { Category, MenuItem, Border, Coupon, NeighborhoodFee, Order, OrderStatus, Ingredient, WeeklySchedule, DaySchedule, DeliveryCircle, formatPizzaName, isSweetPizzaName } from "./types";
import { 
  collection, 
  doc, 
  setDoc, 
  deleteDoc, 
  updateDoc,
  writeBatch,
  getDoc,
  getDocs,
  onSnapshot
} from "firebase/firestore";
import { 
  db, 
  isFirebaseReady as isFirebaseReadyOriginal, 
  OperationType, 
  handleFirestoreError, 
  firebaseInitError, 
  registerFirebaseErrorListener,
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
  DEFAULT_INGREDIENTS
} from "./data";
import AdminPanel from "./components/AdminPanel";
import ClientApp from "./components/ClientApp";
import MotoboyPortal from "./components/MotoboyPortal";
import PrintPage from "./components/PrintPage";
import { playSound } from "./sound";
import PizzaBarLogo from "./components/PizzaBarLogo";
import { moderateChatMessage } from "./utils/moderation";

export function checkStoreStatus(manualOpen: boolean | string, schedule: WeeklySchedule, date: Date = new Date()): boolean {
  if (manualOpen === "closed" || manualOpen === false || manualOpen === "false") {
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

export default function App() {
  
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
      const saved = localStorage.getItem("pizza_menu_items_v2");
      const list: MenuItem[] = saved ? JSON.parse(saved) : DEFAULT_MENU_ITEMS;
      const filtered = list.filter(item => {
        const u = (item.name || "").toUpperCase().replace(/[-_ ]/g, "");
        return !u.includes("COCACOLA") && !u.includes("COCA");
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
      return filtered;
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
    return localStorage.getItem("pizza_active_order_id");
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

  const [nowDate, setNowDate] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setNowDate(new Date());
    }, 10000); // Check every 10 seconds
    return () => clearInterval(timer);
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
      updateDoc(doc(db, "systemSettings", "global"), {
        deliveryManualOpen: mapped,
        balcaoManualOpen: mapped,
        retiradaOnlyMode: false,
        isStoreOpen: val,
        settingsUpdatedAt: now
      }).catch(err => console.error("Error setting overall open status:", err));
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

  const resolvedMenuItems = React.useMemo(() => {
    const mapped = menuItems.map(item => {
      let updatedItem = { ...item };
      if (item.categoryId === "cat_salgada") {
        updatedItem.name = formatPizzaName(item.name);
      }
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

    const seenNames = new Set<string>();
    const uniqueItems: MenuItem[] = [];
    mapped.forEach(item => {
      const normName = item.name.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      const key = `${item.categoryId}_${normName}`;
      if (!seenNames.has(key)) {
        seenNames.add(key);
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
      storeWhatsApp: "41991234567",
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
      promocional30cm: 39.90,
      promocional40cm: 44.90,
      tradicional30cm: 44.90,
      tradicional40cm: 49.90,
      especial30cm: 56.90,
      especial40cm: 69.90
    };
    try {
      const saved = localStorage.getItem("pizza_category_prices");
      return saved ? JSON.parse(saved) : defaultPrices;
    } catch (e) {
      console.warn("Error loading pizza_category_prices:", e);
      return defaultPrices;
    }
  });

  // Scratchcard promotion configurations
  const [scratchCardWinProbability, setScratchCardWinProbability] = useState<number>(50);
  const [scratchCardDailyLimit, setScratchCardDailyLimit] = useState<number>(5);
  const [scratchCardPrizesWonToday, setScratchCardPrizesWonToday] = useState<number>(0);
  const [scratchCardLastPrizeDate, setScratchCardLastPrizeDate] = useState<string>("");
  const [scratchCardEnabled, setScratchCardEnabled] = useState<boolean>(true);
  const [scratchCardEnabledDelivery, setScratchCardEnabledDelivery] = useState<boolean>(true);
  const [scratchCardEnabledRetirada, setScratchCardEnabledRetirada] = useState<boolean>(true);
  const [scratchCardEnabledMesa, setScratchCardEnabledMesa] = useState<boolean>(true);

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

  // Check if session is a restricted motoboy (opened via exclusive delivery link)
  const [isRestrictedMotoboy, setIsRestrictedMotoboy] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("admin") === "true" || params.get("pdv") === "true") {
      localStorage.removeItem("pizza_motoboy_restricted");
      localStorage.removeItem("pizza_motoboy_active_name");
      return false;
    }
    const clientParam = params.get("clientOnly") === "true" || params.get("client") === "true";
    if (clientParam) {
      localStorage.removeItem("pizza_motoboy_restricted");
      localStorage.removeItem("pizza_motoboy_active_name");
      return false;
    }
    const motoboyParam = params.get("motoboy");
    if (motoboyParam) {
      localStorage.setItem("pizza_motoboy_restricted", "true");
      localStorage.removeItem("pizza_client_restricted");
      return true;
    }
    return localStorage.getItem("pizza_motoboy_restricted") === "true";
  });

  // Current Interface View: "admin" | "client" | "motoboy"
  const [portalMode, setPortalMode] = useState<"admin" | "client" | "motoboy">(() => {
    const params = new URLSearchParams(window.location.search);
    const modeParam = params.get("mode");
    const appParam = params.get("app");
    if (params.get("pdv") === "true" || modeParam === "admin" || appParam === "store" || appParam === "pizzaria" || appParam === "admin") {
      return "admin";
    }
    if (modeParam === "motoboy" || appParam === "motoboy") {
      return "motoboy";
    }
    if (isClientRestricted) {
      return "client";
    }
    if (isRestrictedMotoboy) {
      return "motoboy";
    }
    const motoboyParam = params.get("motoboy");
    if (motoboyParam) {
      localStorage.setItem("pizza_motoboy_active_name", motoboyParam);
      return "motoboy";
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

  // Separated Password Authentication States
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(() => {
    return localStorage.getItem("pizza_admin_authenticated") === "true";
  });
  const [isMotoboyAuthenticated, setIsMotoboyAuthenticated] = useState<boolean>(() => {
    return localStorage.getItem("pizza_motoboy_authenticated") === "true";
  });

  const [adminPasswordInput, setAdminPasswordInput] = useState("");
  const [adminLoginError, setAdminLoginError] = useState("");

  const [motoboyPasswordInput, setMotoboyPasswordInput] = useState("");
  const [motoboyLoginError, setMotoboyLoginError] = useState("");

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

  const handleMotoboyLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setMotoboyLoginError("");
    const cleaned = motoboyPasswordInput.trim();
    if (cleaned === "motoboy" || cleaned === "123") {
      playSound("click");
      setIsMotoboyAuthenticated(true);
      localStorage.setItem("pizza_motoboy_authenticated", "true");
      setMotoboyPasswordInput("");
    } else {
      playSound("error");
      setMotoboyLoginError("Senha de motoboy incorreta. Tente novamente.");
    }
  };

  const handleLogoutAdmin = () => {
    playSound("click");
    setIsAdminAuthenticated(false);
    localStorage.removeItem("pizza_admin_authenticated");
  };

  const handleLogoutMotoboy = () => {
    playSound("click");
    setIsMotoboyAuthenticated(false);
    localStorage.removeItem("pizza_motoboy_authenticated");
  };

  // Register real-time database connection error listener on mount
  useEffect(() => {
    registerFirebaseErrorListener((err) => {
      setLastFirebaseError(err);
    });
  }, []);

  // 🔄 SISTEMA AUTOMÁTICO DE CACHE-BUSTER E CONTROLE DE VERSÃO
  // Evita que o cliente fique preso em versões antigas do app ou com preços desatualizados no LocalStorage
  useEffect(() => {
    const APP_CODE_VERSION = "v17_firebase_reconnect"; 
    const storedVersion = localStorage.getItem("pizza_app_version");
    if (storedVersion !== APP_CODE_VERSION) {
      console.log("Nova versão detectada! Limpando cache do LocalStorage e recarregando para garantir preços corretos...");
      
      // Removemos dados estruturais que podem estar desatualizados, permitindo que o Firestore recarregue tudo limpo
      localStorage.removeItem("pizza_menu_items_v2");
      localStorage.removeItem("pizza_category_prices");
      localStorage.removeItem("pizza_categories");
      localStorage.removeItem("pizza_borders_v2");
      localStorage.removeItem("pizza_ingredients");
      localStorage.removeItem("pizza_neighborhoods");
      localStorage.removeItem("pizza_contingency_local_only");
      
      // Gravamos a nova versão ativa
      localStorage.setItem("pizza_app_version", APP_CODE_VERSION);
      
      // Força a recarga completa da página limpando cache do navegador para carregar o novo bundle de JavaScript
      window.location.reload();
    }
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
          const rawOrders = localStorage.getItem("pizza_orders");
          if (rawOrders) {
            try { setOrders(JSON.parse(rawOrders)); } catch (err) {}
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
          case "pizza_orders":
            if (e.newValue) setOrders(JSON.parse(e.newValue));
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
        if (msg.data.type === "ORDER_CREATED" || msg.data.type === "ORDERS_UPDATED") {
          if (msg.data.order) {
            const newOrd = msg.data.order;
            setOrders(prev => {
              if (prev.some(o => o.id === newOrd.id)) {
                return prev.map(o => o.id === newOrd.id ? newOrd : o);
              }
              const updated = [newOrd, ...prev];
              try { localStorage.setItem("pizza_orders", JSON.stringify(updated)); } catch (e) {}
              return updated;
            });
          } else {
            const rawOrders = localStorage.getItem("pizza_orders");
            if (rawOrders) {
              try { setOrders(JSON.parse(rawOrders)); } catch (err) {}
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

  // Sincroniza sabores solicitados e correções de nomes no banco Firestore de forma automática e transparente
  useEffect(() => {
    if (isFirebaseReady) {
      // 1. Sincronizar categorias padrão e garantir que estejam no Firestore
      DEFAULT_CATEGORIES.forEach((cat) => {
        const catRef = doc(db, "categories", cat.id);
        getDoc(catRef).then((snap) => {
          if (!snap.exists()) {
            setDoc(catRef, cat).catch(err => console.error(`Error bootstrapping category ${cat.id}:`, err));
          } else {
            const currentCat = snap.data();
            if (currentCat.name !== cat.name || currentCat.type !== cat.type) {
              setDoc(catRef, cat, { merge: true }).catch(err => console.error(`Error updating category ${cat.id}:`, err));
            }
          }
        }).catch(err => console.error(`Error checking category ${cat.id}:`, err));
      });

      // 2. Sincronizar itens de menu padrão (como combos e refrigerantes)
      DEFAULT_MENU_ITEMS.forEach((item) => {
        const itemRef = doc(db, "menuItems", item.id);
        getDoc(itemRef).then((snap) => {
          if (!snap.exists()) {
            setDoc(itemRef, item).catch(err => console.error(`Error bootstrapping default menu item ${item.id}:`, err));
          } else {
            const currentItem = snap.data();
            // Se o item for p_pacoca ou p_sensacao ou p_2_amores, garantir que a categoria seja cat_doce
            if (["p_pacoca", "p_sensacao", "p_2_amores"].includes(item.id)) {
              if (currentItem.categoryId !== "cat_doce") {
                setDoc(itemRef, { ...currentItem, categoryId: "cat_doce" }, { merge: true })
                  .catch(err => console.error(`Error updating category of ${item.id}:`, err));
              }
            }
            // Se "p_lombo_cheddar" estiver salvo no banco, garantir que o nome esteja como "LOMBO CHEDDAR"
            if (item.id === "p_lombo_cheddar" && currentItem.name !== "LOMBO CHEDDAR") {
              setDoc(itemRef, { ...currentItem, name: "LOMBO CHEDDAR" }, { merge: true })
                .catch(err => console.error("Error renaming p_lombo_cheddar:", err));
            }
            // Garantir que o combo "combo_pizza_refri_2l" tenha o nome e descrição corretos no banco de dados
            if (item.id === "combo_pizza_refri_2l" && (currentItem.name !== "Combo Pizza calabresa 40cm + Refrigerante 2L" || currentItem.description !== "Pizza 40 cm de calabresa cortada em 12 fatias + um refri cini do dia")) {
              setDoc(itemRef, { ...currentItem, name: "Combo Pizza calabresa 40cm + Refrigerante 2L", description: "Pizza 40 cm de calabresa cortada em 12 fatias + um refri cini do dia" }, { merge: true })
                .catch(err => console.error("Error updating combo_pizza_refri_2l:", err));
            }
          }
        }).catch(err => console.error(`Error checking default menu item ${item.id}:`, err));
      });
    }
  }, [isFirebaseReady]);

  // Dynamically sync URL query variables on browser URL changes to handle restricted portals beautifully
  useEffect(() => {
    const syncQueryParams = () => {
      const params = new URLSearchParams(window.location.search);
      const isPdvParam = params.get("pdv") === "true";
      const adminParam = params.get("admin") === "true";
      const clientParam = params.get("clientOnly") === "true" || params.get("client") === "true";
      const motoboyParam = params.get("motoboy");

      if (isPdvParam) {
        localStorage.removeItem("pizza_client_restricted");
        localStorage.removeItem("pizza_motoboy_restricted");
        localStorage.removeItem("pizza_motoboy_active_name");
        setIsClientRestricted(false);
        setIsRestrictedMotoboy(false);
        setPortalMode("admin");
      } else if (adminParam) {
        localStorage.removeItem("pizza_client_restricted");
        localStorage.removeItem("pizza_motoboy_restricted");
        localStorage.removeItem("pizza_motoboy_active_name");
        setIsClientRestricted(false);
        setIsRestrictedMotoboy(false);
        setPortalMode("admin");
      } else if (clientParam) {
        localStorage.setItem("pizza_client_restricted", "true");
        localStorage.removeItem("pizza_motoboy_restricted");
        localStorage.removeItem("pizza_motoboy_active_name");
        setIsClientRestricted(true);
        setIsRestrictedMotoboy(false);
        setPortalMode("client");
      } else if (motoboyParam) {
        localStorage.setItem("pizza_motoboy_restricted", "true");
        localStorage.removeItem("pizza_client_restricted");
        localStorage.setItem("pizza_motoboy_active_name", motoboyParam);
        setIsClientRestricted(false);
        setIsRestrictedMotoboy(true);
        setPortalMode("motoboy");
      } else {
        // Fallback: load state from localStorage to persist existing user choices
        const wasClientRestricted = localStorage.getItem("pizza_client_restricted") === "true";
        const wasMotoboyRestricted = localStorage.getItem("pizza_motoboy_restricted") === "true";
        
        setIsClientRestricted(wasClientRestricted);
        setIsRestrictedMotoboy(wasMotoboyRestricted);
        
        if (wasClientRestricted) {
          setPortalMode("client");
        } else if (wasMotoboyRestricted) {
          setPortalMode("motoboy");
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
      const duplicateRefsToDelete: any[] = [];

      snapshot.forEach((snapDoc) => {
        const item = snapDoc.data() as MenuItem;
        if (item && item.name) {
          item.id = snapDoc.id || item.id;
          const upper = item.name.toUpperCase().trim();
          const upperNorm = upper.replace(/[-_ ]/g, "");

          // EXCLUDE AND DELETE ALL COCA COLA PRODUCTS DEFINITIVELY
          if (
            upperNorm.includes("COCACOLA") || upper.includes("COCA COLA") || upper.includes("COCA-COLA") || upperNorm.includes("COCA")
          ) {
            deleteDoc(snapDoc.ref).catch(() => {});
            return;
          }

          let finalName = item.name;

          if (upper === "BRANCO DE CHOCOLATE") {
            finalName = "CHOCOLATE BRANCO";
          } else if (upper === "ESTRAGONOFE DE CARNE" || upper === "STROGONOFF DE CARNE" || upper === "ESTROGONOFE DE CARNE" || upper === "STROFONOFF DE CARNE") {
            finalName = "STROFONOFF DE CARNE";
          } else if (upper === "QUEIJO CHEDDAR" || upper === "CHEDDAR") {
            finalName = "CALABRESA CHEDDAR";
          } else if (upper === "CATUPIRIA LOMBO" || upper === "CATUPIRY LOMBO" || upper === "LOMBO CATUPIRIA" || upper === "LOMBO CATUPIRY") {
            finalName = "LOMBO CATUPIRY";
          } else if (upper === "CHEDDAR LOMBO" || upper === "LOMBO CHEDDAR") {
            finalName = "LOMBO CHEDDAR";
          } else if (upper === "BAR DE PIZZA" || upper === "PIZZARIA" || upper === "PIZA BAR" || upper === "PIZZABAR" || upper === "PIZZA BAR") {
            finalName = "PIZZA BAR";
          }

          if (finalName !== item.name) {
            item.name = finalName;
            updateDoc(snapDoc.ref, { name: finalName })
              .catch(err => console.error("Error auto-updating flavor name in Firestore:", err));
          }
          
          const cleanKey = finalName.toUpperCase().trim();
          const existing = itemsMap.get(cleanKey);

          if (!existing) {
            itemsMap.set(cleanKey, item);
          } else {
            // Duplicate item found in Firestore!
            // Prefer the item with custom ID or modified price
            let chosen = existing;
            let discardedRef = snapDoc.ref;
            if (item.price !== existing.price || (item.image && item.image !== existing.image && item.image.length !== existing.image?.length)) {
              chosen = item;
              discardedRef = doc(db, "menuItems", existing.id);
            }
            itemsMap.set(cleanKey, chosen);
            duplicateRefsToDelete.push(discardedRef);
          }

          // Auto-categorize sweet pizzas to cat_doce exclusively
          if (isSweetPizzaName(finalName) && item.categoryId !== "cat_doce") {
            item.categoryId = "cat_doce";
            updateDoc(snapDoc.ref, { categoryId: "cat_doce" })
              .catch(err => console.error("Error auto-updating sweet pizza category in Firestore:", err));
          }
        }
      });

      // Clean up discarded duplicates from Firestore so they don't linger
      duplicateRefsToDelete.forEach((ref) => {
        deleteDoc(ref).catch(() => {});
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
        itemsMap.set("PEPSI LATA 350ML", pepsiItem);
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
        itemsMap.set("GUARANA ANTARCTICA LATA 350ML", guaranaItem);
      }

      setMenuItems(Array.from(itemsMap.values()));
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

      // Migration: Convert TAXALIVER / TAXALIVRE to "TAXA LIVRE" and enforce minOrderValue: 65
      let hasTaxaliver = false;
      let hasTaxalivre = false;
      let hasTaxaLivreSpace = false;
      let existingCouponObj: any = null;

      data.forEach(c => {
        const upCode = (c.code || "").toUpperCase().trim();
        if (upCode === "TAXALIVER") {
          hasTaxaliver = true;
          existingCouponObj = c;
        } else if (upCode === "TAXALIVRE") {
          hasTaxalivre = true;
          existingCouponObj = c;
        } else if (upCode === "TAXA LIVRE") {
          hasTaxaLivreSpace = true;
          existingCouponObj = c;
        }
      });

      if (hasTaxaliver || hasTaxalivre || !hasTaxaLivreSpace) {
        console.log("Migrando cupom TAXALIVER/TAXALIVRE para TAXA LIVRE...");
        if (hasTaxaliver) deleteDoc(doc(db, "coupons", "TAXALIVER")).catch(err => console.error(err));
        if (hasTaxalivre) deleteDoc(doc(db, "coupons", "TAXALIVRE")).catch(err => console.error(err));
        
        const migratedCoupon: Coupon = {
          code: "TAXA LIVRE",
          discountType: "free_delivery",
          value: 0,
          isActive: true,
          description: "Entrega gratis em todo nosso raio de entrega",
          minOrderValue: 65
        };
        setDoc(doc(db, "coupons", "TAXA LIVRE"), migratedCoupon).catch(err => console.error(err));
        
        const filteredData = data.filter(c => {
          const up = (c.code || "").toUpperCase().trim();
          return up !== "TAXALIVER" && up !== "TAXALIVRE" && up !== "TAXA LIVRE";
        });
        filteredData.push(migratedCoupon);
        setCoupons(filteredData);
        return;
      }

      if (hasTaxaLivreSpace && existingCouponObj && (existingCouponObj.minOrderValue !== 65 || existingCouponObj.description !== "Entrega gratis em todo nosso raio de entrega")) {
        console.log("Atualizando cupom TAXA LIVRE com novas configurações...");
        setDoc(doc(db, "coupons", "TAXA LIVRE"), { 
          ...existingCouponObj, 
          minOrderValue: 65, 
          description: "Entrega gratis em todo nosso raio de entrega" 
        }).catch(err => console.error(err));
      }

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
        const firestoreUpdatedAt = data.settingsUpdatedAt || 0;
        const localUpdatedAt = Number(localStorage.getItem("pizza_settings_updated_at") || 0);

        // Only overwrite store open status if Firestore data is as new or newer than local timestamp
        if (firestoreUpdatedAt >= localUpdatedAt || !localUpdatedAt) {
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
            localStorage.setItem("pizza_delivery_schedule", JSON.stringify(data.deliverySchedule));
          }
          if (data.balcaoSchedule !== undefined) {
            setBalcaoSchedule(data.balcaoSchedule);
            localStorage.setItem("pizza_balcao_schedule", JSON.stringify(data.balcaoSchedule));
          }
        }

        if (data.motoboys !== undefined) setMotoboys(data.motoboys);
        if (data.fixedMotoboy !== undefined) setFixedMotoboy(data.fixedMotoboy);
        if (data.deliveryTimeEstimate !== undefined) setDeliveryTimeEstimate(data.deliveryTimeEstimate);
        if (data.preparationTimeEstimate !== undefined) setPreparationTimeEstimate(data.preparationTimeEstimate);
        if (data.scratchCardWinProbability !== undefined) setScratchCardWinProbability(data.scratchCardWinProbability);
        if (data.scratchCardDailyLimit !== undefined) setScratchCardDailyLimit(data.scratchCardDailyLimit);
        if (data.scratchCardPrizesWonToday !== undefined) setScratchCardPrizesWonToday(data.scratchCardPrizesWonToday);
        if (data.scratchCardLastPrizeDate !== undefined) setScratchCardLastPrizeDate(data.scratchCardLastPrizeDate);
        if (data.scratchCardEnabled !== undefined) setScratchCardEnabled(data.scratchCardEnabled);
        if (data.scratchCardEnabledDelivery !== undefined) setScratchCardEnabledDelivery(data.scratchCardEnabledDelivery);
        if (data.scratchCardEnabledRetirada !== undefined) setScratchCardEnabledRetirada(data.scratchCardEnabledRetirada);
        if (data.scratchCardEnabledMesa !== undefined) setScratchCardEnabledMesa(data.scratchCardEnabledMesa);
        if (data.printSettings !== undefined) {
          setPrintSettings(data.printSettings);
          localStorage.setItem("pizza_print_settings", JSON.stringify(data.printSettings));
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
          scratchCardWinProbability: 50,
          scratchCardDailyLimit: 5,
          scratchCardPrizesWonToday: 0,
          scratchCardLastPrizeDate: "",
          scratchCardEnabled: true,
          scratchCardEnabledDelivery: true,
          scratchCardEnabledRetirada: true,
          scratchCardEnabledMesa: true,
          deliveryCircles: [
            { id: "c1", name: "Raio 2.0 km (Zona Grátis)", maxDistanceKm: 2.0, fee: 0.00, deliveryTime: "20-30 min", isActive: true },
            { id: "c2", name: "Raio 3.0 km (Zona 2)", maxDistanceKm: 3.0, fee: 7.00, deliveryTime: "25-35 min", isActive: true },
            { id: "c3", name: "Raio 5.0 km (Zona 3)", maxDistanceKm: 5.0, fee: 9.50, deliveryTime: "30-45 min", isActive: true },
            { id: "c4", name: "Raio 7.5 km (Zona 4)", maxDistanceKm: 7.5, fee: 12.00, deliveryTime: "40-55 min", isActive: true },
            { id: "c5", name: "Raio 10.0 km (Zona 5)", maxDistanceKm: 10.0, fee: 16.00, deliveryTime: "45-60 min", isActive: true }
          ],
          excludedNeighborhoods: ["Bairro Industrial Excluído"],
          pizzaCategoryPrices: {
            promocional30cm: 39.90,
            promocional40cm: 44.90,
            tradicional30cm: 44.90,
            tradicional40cm: 49.90,
            especial30cm: 56.90,
            especial40cm: 69.90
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
            storeWhatsApp: "41991234567",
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

        // Bootstrap other collections only once during original setup
        DEFAULT_CATEGORIES.forEach((cat) => {
          setDoc(doc(db, "categories", cat.id), cat).catch(err => console.error("Error bootstrapping default categories:", err));
        });
        DEFAULT_MENU_ITEMS.forEach((item) => {
          setDoc(doc(db, "menuItems", item.id), item).catch(err => console.error("Error bootstrapping default menuItems:", err));
        });
        DEFAULT_BORDERS.forEach((border) => {
          setDoc(doc(db, "borders", border.id), border).catch(err => console.error("Error bootstrapping default borders:", err));
        });
        DEFAULT_COUPONS.forEach((coupon) => {
          setDoc(doc(db, "coupons", coupon.code), coupon).catch(err => console.error("Error bootstrapping default coupons:", err));
        });
        DEFAULT_NEIGHBORHOODS.forEach((n) => {
          const docId = n.name.replace(/[^a-zA-Z0-9]/g, "_");
          setDoc(doc(db, "neighborhoods", docId), n).catch(err => console.error("Error bootstrapping default neighborhoods:", err));
        });
        DEFAULT_INGREDIENTS.forEach((ing) => {
          setDoc(doc(db, "ingredients", ing.id), ing).catch(err => console.error("Error bootstrapping default ingredients:", err));
        });
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, "systemSettings/global");
    });

    // Listen to orders
    const unsubOrders = onSnapshotWithRetry(collection(db, "orders"), (snapshot) => {
      const data: Order[] = [];
      snapshot.forEach((doc) => {
        data.push(doc.data() as Order);
      });
      // Sort orders by createdAt descending
      data.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      
      setOrders(prev => {
        const rawPending = localStorage.getItem("pizza_pending_offline_orders");
        const pendingList: Order[] = rawPending ? JSON.parse(rawPending) : [];
        const localActiveId = localStorage.getItem("pizza_active_order_id");
        const rawStored = localStorage.getItem("pizza_orders");
        let storedOrders: Order[] = [];
        try { storedOrders = rawStored ? JSON.parse(rawStored) : []; } catch (e) {}

        const extraLocalOrders: Order[] = [];
        const dataIds = new Set(data.map(d => d.id));

        for (const pendingOrder of pendingList) {
          if (!dataIds.has(pendingOrder.id)) {
            extraLocalOrders.push(pendingOrder);
            dataIds.add(pendingOrder.id);
          }
        }

        if (localActiveId) {
          const activeInPrev = prev.find(p => p.id === localActiveId) || storedOrders.find(s => s.id === localActiveId);
          if (activeInPrev && !dataIds.has(activeInPrev.id)) {
            extraLocalOrders.push(activeInPrev);
            dataIds.add(activeInPrev.id);
          }
        }

        // Also preserve any recent local order in prev or storedOrders not yet returned by Firestore
        const candidateList = [...prev, ...storedOrders];
        for (const cand of candidateList) {
          if (!dataIds.has(cand.id)) {
            const isRecent = cand.createdAt && (Date.now() - new Date(cand.createdAt).getTime() < 48 * 3600 * 1000);
            const isActiveStatus = cand.status === "pending" || cand.status === "preparing" || cand.status === "delivery";
            if (isRecent && isActiveStatus) {
              extraLocalOrders.push(cand);
              dataIds.add(cand.id);
            }
          }
        }

        const combined = [...extraLocalOrders, ...data];
        combined.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        try {
          localStorage.setItem("pizza_orders", JSON.stringify(combined));
        } catch (e) {}
        return combined;
      });
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, "orders");
    });

    return () => {
      unsubCategories();
      unsubMenuItems();
      unsubBorders();
      unsubCoupons();
      unsubNeighborhoods();
      unsubIngredients();
      unsubSettings();
      unsubOrders();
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

  // 🎯 SELEÇÃO INTELIGENTE DO PEDIDO ATIVO:
  // Garante que pedidos em andamento (pending, preparing, delivery) sejam sempre priorizados e
  // evita que pedidos antigos concluídos fiquem presos na tela do cliente.
  useEffect(() => {
    if (!orders || orders.length === 0) return;

    const currentActive = orders.find(o => o.id === activeOrderId);
    
    // Procura por qualquer pedido do cliente em andamento
    const inProgressOrder = orders.find(o => 
      (o.status === "pending" || o.status === "preparing" || o.status === "delivery") && 
      o.orderType !== "estufa"
    );

    if (inProgressOrder) {
      // Se existir pedido em andamento, garante que ele seja o activeOrderId se o atual for inexistente ou concluído
      if (!currentActive || currentActive.status === "completed" || currentActive.status === "cancelled") {
        setActiveOrderId(inProgressOrder.id);
        try {
          localStorage.setItem("pizza_active_order_id", inProgressOrder.id);
        } catch (e) {}
      }
    } else if (currentActive) {
      // Se não há pedidos em andamento, verifica se o pedido concluído atual tem mais de 6 horas
      const createdMs = new Date(currentActive.createdAt).getTime();
      if (!isNaN(createdMs) && (Date.now() - createdMs) > 6 * 3600 * 1000) {
        setActiveOrderId(null);
        try {
          localStorage.removeItem("pizza_active_order_id");
        } catch (e) {}
      }
    }
  }, [orders, activeOrderId]);

  // 🔄 WORKER DE SINCRONIZAÇÃO AUTOMÁTICA EM SEGUNDO PLANO DE PEDIDOS PENDENTES
  // Garante que nenhum pedido enviado por clientes seja perdido por instabilidade de rede ou fechamento de aba
  const syncPendingOfflineOrders = React.useCallback(async () => {
    if (!isFirebaseReady || !db) return;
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
          // Verifica se o pedido já existe no Firestore
          const snap = await getDoc(orderRef);
          if (snap.exists()) {
            // O pedido já foi salvo no Firestore e pode ter sido atualizado pelo admin. Não sobrescrever com o estado local 'pending'!
            console.log(`[Sync Offline] ℹ️ Pedido #${order.orderNumber} (${order.id}) já existe no Firestore. Removendo da fila offline.`);
          } else {
            // Documento ainda não existe no Firestore, criar pela primeira vez
            const sanitized = sanitizeForFirestore(order);
            await setDoc(orderRef, sanitized);
            console.log(`[Sync Offline] ✅ Pedido #${order.orderNumber} (${order.id}) sincronizado no Firestore com sucesso!`);
          }
        } catch (err) {
          console.warn(`[Sync Offline] ⏳ Tentativa diferida para pedido #${order.orderNumber}:`, err);
          remaining.push(order);
        }
      }

      if (remaining.length > 0) {
        localStorage.setItem("pizza_pending_offline_orders", JSON.stringify(remaining));
      } else {
        localStorage.removeItem("pizza_pending_offline_orders");
      }
    } catch (e) {
      console.warn("Erro no worker de sincronização offline de pedidos:", e);
    }
  }, [isFirebaseReady, db]);

  useEffect(() => {
    if (!isFirebaseReady) return;

    const interval = setInterval(syncPendingOfflineOrders, 15000);
    const handleVisOrPageHide = () => {
      syncPendingOfflineOrders();
    };

    window.addEventListener("online", syncPendingOfflineOrders);
    window.addEventListener("focus", syncPendingOfflineOrders);
    window.addEventListener("visibilitychange", handleVisOrPageHide);
    window.addEventListener("pagehide", handleVisOrPageHide);
    window.addEventListener("beforeunload", handleVisOrPageHide);

    syncPendingOfflineOrders();

    return () => {
      clearInterval(interval);
      window.removeEventListener("online", syncPendingOfflineOrders);
      window.removeEventListener("focus", syncPendingOfflineOrders);
      window.removeEventListener("visibilitychange", handleVisOrPageHide);
      window.removeEventListener("pagehide", handleVisOrPageHide);
      window.removeEventListener("beforeunload", handleVisOrPageHide);
    };
  }, [isFirebaseReady, syncPendingOfflineOrders]);

  // 🔄 BUSCA DE SEGURANÇA PARA GARANTIR RECONCILIAÇÃO DE PEDIDOS
  useEffect(() => {
    if (!isFirebaseReady || !db) return;

    const fetchOrdersFromDb = async () => {
      try {
        let querySnapshot;
        try {
          querySnapshot = await getDocs(collection(db, "orders"));
        } catch (serverErr) {
          return;
        }

        const data: Order[] = [];
        querySnapshot.forEach((docSnap) => {
          if (docSnap.exists()) {
            data.push(docSnap.data() as Order);
          }
        });
        if (data.length > 0) {
          data.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          setOrders(prev => {
            const rawPending = localStorage.getItem("pizza_pending_offline_orders");
            const pendingList: Order[] = rawPending ? JSON.parse(rawPending) : [];
            const localActiveId = localStorage.getItem("pizza_active_order_id");
            const rawStored = localStorage.getItem("pizza_orders");
            let storedOrders: Order[] = [];
            try { storedOrders = rawStored ? JSON.parse(rawStored) : []; } catch (e) {}

            const extraLocalOrders: Order[] = [];
            const dataIds = new Set(data.map(d => d.id));

            for (const pendingOrder of pendingList) {
              if (!dataIds.has(pendingOrder.id)) {
                extraLocalOrders.push(pendingOrder);
                dataIds.add(pendingOrder.id);
              }
            }

            if (localActiveId) {
              const activeInPrev = prev.find(p => p.id === localActiveId) || storedOrders.find(s => s.id === localActiveId);
              if (activeInPrev && !dataIds.has(activeInPrev.id)) {
                extraLocalOrders.push(activeInPrev);
                dataIds.add(activeInPrev.id);
              }
            }

            // Preserve recent local orders in prev/storedOrders
            const candidateList = [...prev, ...storedOrders];
            for (const cand of candidateList) {
              if (!dataIds.has(cand.id)) {
                const isRecent = cand.createdAt && (Date.now() - new Date(cand.createdAt).getTime() < 48 * 3600 * 1000);
                const isActiveStatus = cand.status === "pending" || cand.status === "preparing" || cand.status === "delivery";
                if (isRecent && isActiveStatus) {
                  extraLocalOrders.push(cand);
                  dataIds.add(cand.id);
                }
              }
            }

            const combined = [...extraLocalOrders, ...data];
            combined.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
            try {
              localStorage.setItem("pizza_orders", JSON.stringify(combined));
            } catch (e) {}
            return combined;
          });
        }
      } catch (err) {
        // Silently catch quota or offline errors
      }
    };

    fetchOrdersFromDb();
    const interval = setInterval(fetchOrdersFromDb, 60000);
    return () => clearInterval(interval);
  }, [isFirebaseReady]);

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
    localStorage.setItem("pizza_menu_items_v2", JSON.stringify(menuItems));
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
  useEffect(() => {
    if (!activeOrderId || !db || localOnlyMode) return;

    console.log("[PEDIDO ATIVO] Iniciando escuta em tempo real do pedido ativo no Firestore:", activeOrderId);
    const unsubActiveDoc = onSnapshot(doc(db, "orders", activeOrderId), (docSnap) => {
      if (docSnap.exists()) {
        const fetchedOrder = docSnap.data() as Order;
        console.log("[PEDIDO ATIVO] Atualização recebida do servidor:", fetchedOrder.id, "Status:", fetchedOrder.status);
        setOrders(prev => {
          const exists = prev.some(o => o.id === fetchedOrder.id);
          const updated = exists ? prev.map(o => o.id === fetchedOrder.id ? fetchedOrder : o) : [fetchedOrder, ...prev];
          try {
            localStorage.setItem("pizza_orders", JSON.stringify(updated));
          } catch (e) {}
          return updated;
        });
      } else {
        console.warn("[PEDIDO ATIVO] Pedido não encontrado no banco:", activeOrderId);
      }
    }, (err) => {
      console.error("[PEDIDO ATIVO] Erro na sincronização do pedido ativo:", err);
    });

    return () => unsubActiveDoc();
  }, [activeOrderId, db, localOnlyMode]);

  // -------------------------------------------------------------
  // HANDLERS & CALLBACK ACTIONS FOR ADMIN SYNCING
  // -------------------------------------------------------------

  // Motoboy custom management handlers
  const handleAddMotoboy = (name: string) => {
    const nextMotoboys = motoboys.includes(name) ? motoboys : [...motoboys, name];
    if (isFirebaseReady) {
      updateDoc(doc(db, "systemSettings", "global"), {
        motoboys: nextMotoboys
      }).catch(err => handleFirestoreError(err, OperationType.WRITE, "systemSettings/global"));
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
      updateDoc(doc(db, "systemSettings", "global"), {
        motoboys: nextMotoboys,
        fixedMotoboy: nextFixed
      }).catch(err => handleFirestoreError(err, OperationType.WRITE, "systemSettings/global"));
    } else {
      setMotoboys(nextMotoboys);
    }
  };

  const handleUpdateDeliveryManualOpen = (val: any) => {
    const cleanVal = val === true ? "open" : val === false ? "closed" : val;
    const now = Date.now();
    setDeliveryManualOpen(cleanVal);
    localStorage.setItem("pizza_delivery_manual_open", String(cleanVal));
    localStorage.setItem("pizza_settings_updated_at", String(now));
    if (isFirebaseReady) {
      updateDoc(doc(db, "systemSettings", "global"), {
        deliveryManualOpen: cleanVal,
        settingsUpdatedAt: now
      }).catch(err => console.error("Error updating system settings:", err));
    }
    try {
      if (typeof window !== "undefined" && "BroadcastChannel" in window) {
        const bc = new BroadcastChannel("pizza_app_orders_channel");
        bc.postMessage({ type: "SETTINGS_UPDATED", key: "pizza_delivery_manual_open", value: cleanVal, updatedAt: now });
        bc.close();
      }
    } catch (e) {}
  };

  const handleUpdateBalcaoManualOpen = (val: any) => {
    const cleanVal = val === true ? "open" : val === false ? "closed" : val;
    const now = Date.now();
    setBalcaoManualOpen(cleanVal);
    localStorage.setItem("pizza_balcao_manual_open", String(cleanVal));
    localStorage.setItem("pizza_settings_updated_at", String(now));
    if (isFirebaseReady) {
      updateDoc(doc(db, "systemSettings", "global"), {
        balcaoManualOpen: cleanVal,
        settingsUpdatedAt: now
      }).catch(err => console.error("Error updating system settings:", err));
    }
    try {
      if (typeof window !== "undefined" && "BroadcastChannel" in window) {
        const bc = new BroadcastChannel("pizza_app_orders_channel");
        bc.postMessage({ type: "SETTINGS_UPDATED", key: "pizza_balcao_manual_open", value: cleanVal, updatedAt: now });
        bc.close();
      }
    } catch (e) {}
  };

  const handleUpdateRetiradaOnlyMode = (val: boolean) => {
    const now = Date.now();
    setRetiradaOnlyMode(val);
    localStorage.setItem("pizza_retirada_only_mode", String(val));
    localStorage.setItem("pizza_settings_updated_at", String(now));
    if (isFirebaseReady) {
      updateDoc(doc(db, "systemSettings", "global"), {
        retiradaOnlyMode: val,
        settingsUpdatedAt: now
      }).catch(err => console.error("Error updating system settings:", err));
    }
    try {
      if (typeof window !== "undefined" && "BroadcastChannel" in window) {
        const bc = new BroadcastChannel("pizza_app_orders_channel");
        bc.postMessage({ type: "SETTINGS_UPDATED", key: "pizza_retirada_only_mode", value: val, updatedAt: now });
        bc.close();
      }
    } catch (e) {}
  };

  const handleUpdateScheduledDeliveryMode = (val: boolean) => {
    const now = Date.now();
    setScheduledDeliveryMode(val);
    localStorage.setItem("pizza_scheduled_delivery_mode", String(val));
    localStorage.setItem("pizza_settings_updated_at", String(now));
    if (isFirebaseReady) {
      updateDoc(doc(db, "systemSettings", "global"), {
        scheduledDeliveryMode: val,
        settingsUpdatedAt: now
      }).catch(err => console.error("Error updating system settings:", err));
    }
    try {
      if (typeof window !== "undefined" && "BroadcastChannel" in window) {
        const bc = new BroadcastChannel("pizza_app_orders_channel");
        bc.postMessage({ type: "SETTINGS_UPDATED", key: "pizza_scheduled_delivery_mode", value: val, updatedAt: now });
        bc.close();
      }
    } catch (e) {}
  };

  const handleUpdateDeliverySchedule = (newSched: WeeklySchedule) => {
    setDeliverySchedule(newSched);
    localStorage.setItem("pizza_delivery_schedule", JSON.stringify(newSched));
    if (isFirebaseReady) {
      updateDoc(doc(db, "systemSettings", "global"), {
        deliverySchedule: sanitizeForFirestore(newSched)
      }).catch(err => console.error("Error updating system settings:", err));
    }
  };

  const handleUpdateBalcaoSchedule = (newSched: WeeklySchedule) => {
    setBalcaoSchedule(newSched);
    localStorage.setItem("pizza_balcao_schedule", JSON.stringify(newSched));
    if (isFirebaseReady) {
      updateDoc(doc(db, "systemSettings", "global"), {
        balcaoSchedule: sanitizeForFirestore(newSched)
      }).catch(err => console.error("Error updating system settings:", err));
    }
  };

  const handleSetFixedMotoboy = (name: string | null) => {
    setFixedMotoboy(name);
    if (isFirebaseReady) {
      updateDoc(doc(db, "systemSettings", "global"), {
        fixedMotoboy: name
      }).catch(err => console.error("Error updating fixedMotoboy in Firestore:", err));
    }
  };

  const handleUpdateEstimates = (delivery: string, preparation: string) => {
    setDeliveryTimeEstimate(delivery);
    setPreparationTimeEstimate(preparation);
    if (isFirebaseReady) {
      updateDoc(doc(db, "systemSettings", "global"), {
        deliveryTimeEstimate: delivery,
        preparationTimeEstimate: preparation,
      }).catch(err => console.error("Error updating estimates in Firestore:", err));
    }
  };

  const handleUpdatePrintSettings = (newSettings: any) => {
    setPrintSettings(newSettings);
    localStorage.setItem("pizza_print_settings", JSON.stringify(newSettings));
    if (isFirebaseReady) {
      updateDoc(doc(db, "systemSettings", "global"), {
        printSettings: newSettings
      }).catch(err => console.error("Error updating printSettings in Firestore:", err));
    }
  };

  const handleUpdateScratchCardSettings = (
    prob: number,
    limit: number,
    enabled?: boolean,
    enabledDelivery?: boolean,
    enabledRetirada?: boolean,
    enabledMesa?: boolean
  ) => {
    setScratchCardWinProbability(prob);
    setScratchCardDailyLimit(limit);
    if (enabled !== undefined) {
      setScratchCardEnabled(enabled);
    }
    if (enabledDelivery !== undefined) {
      setScratchCardEnabledDelivery(enabledDelivery);
    }
    if (enabledRetirada !== undefined) {
      setScratchCardEnabledRetirada(enabledRetirada);
    }
    if (enabledMesa !== undefined) {
      setScratchCardEnabledMesa(enabledMesa);
    }
    if (isFirebaseReady) {
      const updateData: any = {
        scratchCardWinProbability: prob,
        scratchCardDailyLimit: limit
      };
      if (enabled !== undefined) {
        updateData.scratchCardEnabled = enabled;
      }
      if (enabledDelivery !== undefined) {
        updateData.scratchCardEnabledDelivery = enabledDelivery;
      }
      if (enabledRetirada !== undefined) {
        updateData.scratchCardEnabledRetirada = enabledRetirada;
      }
      if (enabledMesa !== undefined) {
        updateData.scratchCardEnabledMesa = enabledMesa;
      }
      updateDoc(doc(db, "systemSettings", "global"), updateData).catch(err => console.error("Error updating scratchcard settings in Firestore:", err));
    }
  };

  const handleRecordScratchCardPrizeWon = (wonTodayCount: number, todayStr: string) => {
    setScratchCardPrizesWonToday(wonTodayCount);
    setScratchCardLastPrizeDate(todayStr);
    if (isFirebaseReady) {
      updateDoc(doc(db, "systemSettings", "global"), {
        scratchCardPrizesWonToday: wonTodayCount,
        scratchCardLastPrizeDate: todayStr
      }).catch(err => console.error("Error updating scratchcard prize tracking in Firestore:", err));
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
    const targetNameNorm = (newItem.name || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const existing = menuItems.find(m => (m.name || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "") === targetNameNorm);

    if (existing) {
      handleUpdateMenuItem(existing.id, { ...newItem, id: existing.id });
      return;
    }

    const id = "p_" + Date.now().toString() + Math.random().toString(36).substring(2, 5);
    const itemDoc = { ...newItem, id };
    setMenuItems(prev => [...prev, itemDoc]);
    if (isFirebaseReady) {
      setDoc(doc(db, "menuItems", id), sanitizeForFirestore(itemDoc)).catch(err => handleFirestoreError(err, OperationType.WRITE, `menuItems/${id}`));
    }
  };

  const handleUpdateMenuItem = (id: string, updatedItem: MenuItem) => {
    const targetNameNorm = (updatedItem.name || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

    setMenuItems(prev => prev.map(item => {
      const norm = (item.name || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      if (item.id === id || (targetNameNorm && norm === targetNameNorm)) {
        return { ...updatedItem, id: item.id };
      }
      return item;
    }));

    if (isFirebaseReady) {
      setDoc(doc(db, "menuItems", id), sanitizeForFirestore(updatedItem)).catch(err => handleFirestoreError(err, OperationType.WRITE, `menuItems/${id}`));

      // Sync any duplicate records in Firestore with same normalized name
      if (targetNameNorm) {
        menuItems.forEach(m => {
          if (m.id !== id) {
            const norm = (m.name || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
            if (norm === targetNameNorm) {
              setDoc(doc(db, "menuItems", m.id), sanitizeForFirestore({ ...updatedItem, id: m.id }))
                .catch(err => console.error("Error updating duplicate menuItem in Firestore:", err));
            }
          }
        });
      }
    }
  };

  const handleDeleteMenuItem = (id: string) => {
    const itemToDelete = menuItems.find(m => m.id === id);
    const targetNameNorm = itemToDelete ? (itemToDelete.name || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "") : "";

    setMenuItems(prev => prev.filter(item => {
      if (item.id === id) return false;
      if (targetNameNorm) {
        const norm = (item.name || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        if (norm === targetNameNorm) return false;
      }
      return true;
    }));

    if (isFirebaseReady) {
      deleteDoc(doc(db, "menuItems", id)).catch(err => handleFirestoreError(err, OperationType.DELETE, `menuItems/${id}`));
      if (targetNameNorm) {
        menuItems.forEach(m => {
          if (m.id !== id) {
            const norm = (m.name || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
            if (norm === targetNameNorm) {
              deleteDoc(doc(db, "menuItems", m.id)).catch(err => console.error("Error deleting duplicate menuItem in Firestore:", err));
            }
          }
        });
      }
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
      const snap = await getDoc(orderRef);
      if (snap.exists()) {
        await updateDoc(orderRef, sanitizeForFirestore(updateData));
      } else {
        console.warn(`[Firestore SafeUpdate] Document orders/${orderId} missing on update. Merging with setDoc.`);
        const mergePayload = fallbackOrderData 
          ? { ...fallbackOrderData, ...updateData, id: orderId } 
          : { id: orderId, ...updateData };
        await setDoc(orderRef, sanitizeForFirestore(mergePayload), { merge: true });
      }
    } catch (err: any) {
      console.warn(`[Firestore SafeUpdate Recovery] updateDoc/getDoc failed for orders/${orderId}: ${err?.message}. Executing setDoc fallback.`);
      try {
        const mergePayload = fallbackOrderData 
          ? { ...fallbackOrderData, ...updateData, id: orderId } 
          : { id: orderId, ...updateData };
        await setDoc(orderRef, sanitizeForFirestore(mergePayload), { merge: true });
      } catch (fallbackErr: any) {
        console.error(`[Firestore SafeUpdate Critical] Emergency setDoc fallback failed for orders/${orderId}:`, fallbackErr);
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

    // Remove from offline pending queue so worker won't revert status
    removeFromPendingQueue(orderId);

    if (isFirebaseReady) {
      const updateData: any = {
        status,
        updatedAt: new Date().toISOString()
      };
      if (autoMotoboy) {
        updateData.assignedMotoboy = autoMotoboy;
      }
      try {
        // Wait for database confirmation
        await safeUpdateOrderDoc(orderId, updateData, existingOrder);
        setOrders(prev => prev.map(order => {
          if (order.id === orderId) {
            return {
              ...order,
              status,
              ...(autoMotoboy ? { assignedMotoboy: autoMotoboy } : {}),
              updatedAt: new Date().toISOString()
            };
          }
          return order;
        }));
        return true;
      } catch (err) {
        console.error(`[handleUpdateOrderStatus] Failed to update status for order ${orderId}:`, err);
        return false;
      }
    } else {
      setOrders(prev => prev.map(order => {
        if (order.id === orderId) {
          return {
            ...order,
            status,
            ...(autoMotoboy ? { assignedMotoboy: autoMotoboy } : {}),
            updatedAt: new Date().toISOString()
          };
        }
        return order;
      }));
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
  const handleCreateOrder = async (
    orderData: Omit<Order, "id" | "orderNumber" | "status" | "createdAt" | "updatedAt" | "printed"> & { status?: OrderStatus },
    setAsActive: boolean = true
  ): Promise<void> => {
    try {
      console.timeLog("envio_pedido", "3. Iniciando handleCreateOrder em App.tsx");
    } catch (e) {}

    const orderNum = (orders.length + 101).toString();
    const newId = "ord_" + Date.now().toString() + Math.random().toString(36).substring(2, 5);
    
    const newOrder: Order = {
      ...orderData,
      id: newId,
      orderNumber: orderNum,
      status: orderData.status || "pending",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      printed: false
    };

    const sanitizedPayload = sanitizeForFirestore(newOrder);

    // 1. ATUALIZAÇÃO IMEDIATA OPTIMÍSTICA DO ESTADO LOCAL, FILA PENDENTE E CANAL MULTI-ABA
    try {
      const rawPending = localStorage.getItem("pizza_pending_offline_orders");
      const pendingList: Order[] = rawPending ? JSON.parse(rawPending) : [];
      if (!pendingList.some(o => o.id === newOrder.id)) {
        pendingList.push(newOrder);
        localStorage.setItem("pizza_pending_offline_orders", JSON.stringify(pendingList));
      }
    } catch (e) {}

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

    // 2. GRAVAÇÃO NO BANCO DE DADOS FIRESTORE
    console.log("[RESULTADO DO ENVIO] Enviando pedido para o banco de dados Firestore (orders)...", newId, sanitizedPayload);
    if (db) {
      try {
        await setDoc(doc(db, "orders", newId), sanitizedPayload);
        console.log("[RESULTADO DO ENVIO - SUCESSO] Pedido salvo com sucesso no banco de dados com ID:", newId);
        removeFromPendingQueue(newId);

        if (newOrder.couponCode) {
          const usedCodes = newOrder.couponCode.split("+").map(c => c.trim().toUpperCase().replace(/\s+/g, ""));
          usedCodes.forEach(code => {
            const matched = coupons.find(c => c.code.toUpperCase().replace(/\s+/g, "") === code);
            if (matched && matched.isSingleUse) {
              deleteDoc(doc(db, "coupons", matched.code)).catch(err => console.error("Error deleting single use coupon:", err));
            }
          });
        }
      } catch (err: any) {
        console.warn("[RESULTADO DO ENVIO - MODO CONTINGÊNCIA] Falha/Atraso ao gravar direto no Firestore, adicionando à fila offline de sincronização automática:", err);
        try {
          const rawPending = localStorage.getItem("pizza_pending_offline_orders");
          const pendingList: Order[] = rawPending ? JSON.parse(rawPending) : [];
          if (!pendingList.some(o => o.id === newOrder.id)) {
            pendingList.push(newOrder);
            localStorage.setItem("pizza_pending_offline_orders", JSON.stringify(pendingList));
          }
        } catch (e) {}
        setTimeout(() => {
          syncPendingOfflineOrders();
        }, 300);
      }
    } else {
      console.warn("[RESULTADO DO ENVIO - OFFLINE] Banco db indisponível, guardando pedido na fila offline local.");
      try {
        const rawPending = localStorage.getItem("pizza_pending_offline_orders");
        const pendingList: Order[] = rawPending ? JSON.parse(rawPending) : [];
        if (!pendingList.some(o => o.id === newOrder.id)) {
          pendingList.push(newOrder);
          localStorage.setItem("pizza_pending_offline_orders", JSON.stringify(pendingList));
        }
      } catch (e) {}
      setTimeout(() => {
        syncPendingOfflineOrders();
      }, 300);
    }

    // Processamento de cupons de uso único
    if (newOrder.couponCode) {
      const usedCodes = newOrder.couponCode.split("+").map(c => c.trim().toUpperCase().replace(/\s+/g, ""));
      setCoupons(prev => prev.filter(c => {
        const norm = c.code.toUpperCase().replace(/\s+/g, "");
        const isUsed = usedCodes.includes(norm);
        return !(isUsed && c.isSingleUse);
      }));
    }
  };

  // Client cancels their active tracking order
  const handleCancelActiveOrder = (orderId: string) => {
    handleUpdateOrderStatus(orderId, "cancelled");
    setActiveOrderId(null);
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
        portalMode === "admin" || portalMode === "motoboy" ? "bg-slate-900 text-slate-100 pb-8" : "bg-slate-50 text-slate-800"
      }`}
    >
      
      {isRestrictedMotoboy ? (
        !isMotoboyAuthenticated ? (
          <div className="flex-grow flex flex-col justify-center items-center px-4 py-12 bg-slate-950 animate-fade-in text-slate-100">
            <div className="bg-slate-900 border border-slate-800 p-8 rounded-3xl w-full max-w-sm shadow-2xl space-y-6 text-center animate-scale-in">
              <div className="w-16 h-16 rounded-2xl bg-red-600/10 border border-red-500/20 text-red-500 flex items-center justify-center mx-auto text-2xl animate-pulse">
                🏍️
              </div>
              <div className="space-y-1.5">
                <h2 className="text-xl font-black uppercase tracking-wider text-white">Portal do Motoboy</h2>
                <p className="text-xs text-slate-400 font-medium leading-relaxed">
                  Digite a senha de segurança do Pizza Bar Curitiba para ver e despachar corridas.
                </p>
              </div>
              
              <form onSubmit={handleMotoboyLogin} className="space-y-4">
                <div className="space-y-1 text-left">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Senha do Motoboy</label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 font-mono">
                      <Lock className="w-4 h-4" />
                    </span>
                    <input
                      type="password"
                      placeholder="Senha do motoboy..."
                      value={motoboyPasswordInput}
                      onChange={(e) => setMotoboyPasswordInput(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 focus:border-red-500 outline-none text-white text-sm py-3 pl-10 pr-4 rounded-xl transition duration-250 font-medium font-mono"
                      autoFocus
                    />
                  </div>
                  {motoboyLoginError && (
                    <p className="text-[10.5px] text-red-500 font-bold mt-1.5 animate-pulse">❌ {motoboyLoginError}</p>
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
                <span>Dica de senha padrão: <strong className="text-slate-400 font-bold">motoboy</strong> ou <strong className="text-slate-400 font-bold">123</strong></span>
                <button
                  type="button"
                  onClick={() => {
                    playSound("click");
                    localStorage.removeItem("pizza_motoboy_restricted");
                    localStorage.removeItem("pizza_motoboy_active_name");
                    const url = new URL(window.location.href);
                    url.searchParams.delete("motoboy");
                    window.history.replaceState({}, "", url.toString());
                    setIsRestrictedMotoboy(false);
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
          <div id="restrito-motoboy-portal" className="max-w-md mx-auto w-full px-4 mt-6 flex-grow flex flex-col justify-center animate-fade-in pb-12">
            <div className="flex justify-end mb-2">
              <button
                onClick={handleLogoutMotoboy}
                className="bg-slate-800 hover:bg-red-900 border border-slate-700 hover:border-red-800 px-3 py-1.5 rounded-lg text-slate-300 hover:text-white font-heavy text-[10px] transition flex items-center gap-1 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" /> Sair do Portal
              </button>
            </div>
            <MotoboyPortal
              orders={orders}
              onUpdateOrderStatus={handleUpdateOrderStatus}
              onUpdateOrderFields={handleUpdateOrderFields}
              onAssignMotoboy={handleAssignMotoboy}
              onUpdateMotoboyLocation={handleUpdateMotoboyLocation}
              onSendOrderChatMessage={handleSendOrderChatMessage}
              onSettleOrders={handleSettleOrders}
              onBackToPortal={() => {}}
              isRestricted={
                !["true", "portal", "login", "select", "all"].includes(new URLSearchParams(window.location.search).get("motoboy") || "")
              }
              motoboys={motoboys}
            />
          </div>
        )
      ) : portalMode !== "client" ? (
        portalMode === "admin" && !isAdminAuthenticated ? (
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
        ) : portalMode === "motoboy" && !isMotoboyAuthenticated ? (
          <div className="flex-grow flex flex-col justify-center items-center px-4 py-12 bg-slate-950 animate-fade-in text-slate-100">
            <div className="bg-slate-900 border border-slate-800 p-8 rounded-3xl w-full max-w-sm shadow-2xl space-y-6 text-center animate-scale-in">
              <div className="w-16 h-16 rounded-2xl bg-red-600/10 border border-red-500/20 text-red-500 flex items-center justify-center mx-auto text-2xl animate-pulse">
                🏍️
              </div>
              <div className="space-y-1.5">
                <h2 className="text-xl font-black uppercase tracking-wider text-white">Área do Motoboy</h2>
                <p className="text-xs text-slate-400 font-medium leading-relaxed">
                  Digite a senha de acesso para visualizar e despachar as entregas do Pizza Bar Curitiba.
                </p>
              </div>
              
              <form onSubmit={handleMotoboyLogin} className="space-y-4">
                <div className="space-y-1 text-left">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Senha do Motoboy</label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 font-mono">
                      <Lock className="w-4 h-4" />
                    </span>
                    <input
                      type="password"
                      placeholder="Senha do motoboy..."
                      value={motoboyPasswordInput}
                      onChange={(e) => setMotoboyPasswordInput(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 focus:border-red-500 outline-none text-white text-sm py-3 pl-10 pr-4 rounded-xl transition duration-250 font-medium font-mono"
                      autoFocus
                    />
                  </div>
                  {motoboyLoginError && (
                    <p className="text-[10.5px] text-red-500 font-bold mt-1.5 animate-pulse">❌ {motoboyLoginError}</p>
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
                <span>Dica de senha padrão: <strong className="text-slate-400 font-bold">motoboy</strong> ou <strong className="text-slate-400 font-bold">123</strong></span>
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
                      setPortalMode("motoboy");
                    }}
                    className={`px-4 py-2 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                      portalMode === "motoboy" 
                        ? "bg-red-600 text-white shadow-md shadow-red-600/20" 
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    <Bike className="w-4 h-4" /> 🏍️ Área do Motoboy
                  </button>
                  <button
                    onClick={() => {
                      playSound("click");
                      setPortalMode("client");
                    }}
                    className={`px-4 py-2 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                      portalMode === "client" 
                        ? "bg-red-600 text-white shadow-md shadow-red-600/20" 
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    <Smartphone className="w-4 h-4" /> 📱 Site do Cliente
                  </button>
                  
                  {portalMode === "admin" ? (
                    <button
                      onClick={handleLogoutAdmin}
                      className="ml-2 bg-slate-800 hover:bg-red-900 border border-slate-700 hover:border-red-800 px-3 py-1.5 rounded-lg text-xs font-bold text-slate-300 hover:text-white flex items-center gap-1 shadow-sm transition cursor-pointer"
                      title="Sair / Trancar Sessão"
                    >
                      <LogOut className="w-3.5 h-3.5" /> Sair Admin
                    </button>
                  ) : (
                    <button
                      onClick={handleLogoutMotoboy}
                      className="ml-2 bg-slate-800 hover:bg-red-900 border border-slate-700 hover:border-red-800 px-3 py-1.5 rounded-lg text-xs font-bold text-slate-300 hover:text-white flex items-center gap-1 shadow-sm transition cursor-pointer"
                      title="Sair / Trancar Sessão"
                    >
                      <LogOut className="w-3.5 h-3.5" /> Sair Motoboy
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
                  scratchCardWinProbability={scratchCardWinProbability}
                  scratchCardDailyLimit={scratchCardDailyLimit}
                  scratchCardPrizesWonToday={scratchCardPrizesWonToday}
                  scratchCardLastPrizeDate={scratchCardLastPrizeDate}
                  scratchCardEnabled={scratchCardEnabled}
                  scratchCardEnabledDelivery={scratchCardEnabledDelivery}
                  scratchCardEnabledRetirada={scratchCardEnabledRetirada}
                  scratchCardEnabledMesa={scratchCardEnabledMesa}
                  onUpdateScratchCardSettings={handleUpdateScratchCardSettings}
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
            ) : (
              <MotoboyPortal
                orders={orders}
                onUpdateOrderStatus={handleUpdateOrderStatus}
                onAssignMotoboy={handleAssignMotoboy}
                onUpdateMotoboyLocation={handleUpdateMotoboyLocation}
                onSendOrderChatMessage={handleSendOrderChatMessage}
                onSettleOrders={handleSettleOrders}
                onBackToPortal={() => {
                  playSound("click");
                  setPortalMode("admin");
                }}
                motoboys={motoboys}
                printSettings={printSettings}
              />
            )}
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
            onClearActiveOrder={() => setActiveOrderId(null)}
            onSendOrderChatMessage={handleSendOrderChatMessage}
            onBackToPortal={() => {
              playSound("click");
              setPortalMode("admin");
            }}
            isClientRestricted={isClientRestricted}
            deliveryTimeEstimate={deliveryTimeEstimate}
            preparationTimeEstimate={preparationTimeEstimate}
            scratchCardWinProbability={scratchCardWinProbability}
            scratchCardDailyLimit={scratchCardDailyLimit}
            scratchCardPrizesWonToday={scratchCardPrizesWonToday}
            scratchCardLastPrizeDate={scratchCardLastPrizeDate}
            scratchCardEnabled={scratchCardEnabled}
            scratchCardEnabledDelivery={scratchCardEnabledDelivery}
            scratchCardEnabledRetirada={scratchCardEnabledRetirada}
            scratchCardEnabledMesa={scratchCardEnabledMesa}
            onRecordScratchCardPrizeWon={handleRecordScratchCardPrizeWon}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onUpdateOrderFields={handleUpdateOrderFields}
            pizzaCategoryPrices={pizzaCategoryPrices}
            deliveryCircles={deliveryCircles}
            excludedNeighborhoods={excludedNeighborhoods}
            printSettings={printSettings}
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
          ) : isFirebaseReadyOriginal ? (
            <div className="flex flex-col items-center gap-1 bg-slate-900/5 dark:bg-slate-100/5 px-3 py-1.5 rounded-lg max-w-lg mx-auto border border-dashed border-slate-200">
              <div className="flex items-center gap-1.5 text-emerald-600 font-extrabold uppercase tracking-wide">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse inline-block"></span>
                Conectado ao Firebase
              </div>
              {lastFirebaseError ? (
                <div className="text-[9.5px] text-red-500 font-bold bg-white p-1 rounded border border-red-200 mt-1 max-w-md break-all leading-snug">
                  ⚠️ Alerta de Conexão: {lastFirebaseError}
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
