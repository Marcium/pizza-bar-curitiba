/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from "react";
import { 
  Pizza, 
  Bike,
  Settings, 
  Trash2, 
  Plus, 
  Check, 
  X, 
  Printer, 
  Volume2, 
  Database, 
  Clock, 
  Tag, 
  MapPin, 
  Layers, 
  Sliders, 
  Edit, 
  AlertCircle,
  TrendingUp,
  HeartOff,
  Lock,
  RefreshCw,
  ShoppingBag,
  MessageSquare,
  Navigation,
  User,
  Store,
  Camera,
  Mic,
  MicOff,
  Send
} from "lucide-react";
import { Category, MenuItem, Border, Coupon, NeighborhoodFee, Order, OrderStatus, Ingredient, WeeklySchedule, DaySchedule, DeliveryCircle, getFixedPizzaFlavorType, isSweetPizzaName, formatPizzaName, formatItemDisplayName, isPizzaName } from "../types";
import { playSound, playPresetTone, startOrderAlarm, stopOrderAlarm, saveCustomSound, getCustomSound, stopCustomAudio } from "../sound";
import PizzaBarLogo from "./PizzaBarLogo";
import logoUrl from "../assets/images/pizzabar_logo.webp";
import DeliveryAreaMap from "./DeliveryAreaMap";

const isNoImageProduct = (name?: string, id?: string): boolean => {
  const n = (name || "").toUpperCase();
  const i = (id || "").toUpperCase();
  if (n.includes("GUARANA ANTARCTICA LATA 350ML") || n.includes("GUARANÁ ANTARCTICA LATA 350ML")) return true;
  if (n.includes("PEPSI LATA 350ML")) return true;
  if (i === "guarana_lata_350ml" || i === "pepsi_lata_350ml") return true;
  if ((n.includes("GUARANA") || n.includes("GUARANÁ")) && n.includes("350") && n.includes("LATA")) return true;
  if (n.includes("PEPSI") && n.includes("350") && n.includes("LATA")) return true;
  return false;
};

function compressImage(file: File, maxDimension = 600, quality = 0.82): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/jpeg", quality));
        } else {
          resolve((e.target?.result as string) || "");
        }
      };
      img.onerror = () => resolve((e.target?.result as string) || "");
      img.src = (e.target?.result as string) || "";
    };
    reader.onerror = () => resolve("");
    reader.readAsDataURL(file);
  });
}

const FLAVOR_GROUPS: Record<string, { base: string; variations: string[] }> = {
  "Calabresa": {
    base: "Calabresa",
    variations: ["Calabresa", "Calabresa Acebolada", "Calabresa Cheddar", "Catubresa"]
  },
  "Frango": {
    base: "Frango",
    variations: ["Frango", "Frango Acebolado", "Frango Catupiry", "Frango Cheddar", "Frango Milho", "Strogonoff Frango"]
  },
  "Bacon": {
    base: "Bacon",
    variations: ["Bacon", "Bacon Cheddar e Catupiry", "Bacon Crocante", "Bacon Milho", "Mussacrante"]
  },
  "Brocolis": {
    base: "Brocolis Alho e Catupiry",
    variations: ["Brocolis Alho e Catupiry", "Brocolis Bacon e Catupiry"]
  },
  "Lombo": {
    base: "Lombo",
    variations: ["Lombo", "Lombo Acebolado", "Lombo Catupiry", "Lombo Cheddar"]
  },
  "Fraldinha": {
    base: "Fraldinha com Provolone",
    variations: ["Fraldinha com Provolone", "Fraldinha na Mostarda"]
  },
  "Strogonoff": {
    base: "STROFONOFF DE CARNE",
    variations: ["STROFONOFF DE CARNE", "Strogonoff Frango"]
  },
  "Chocolate": {
    base: "Chocolate Preto",
    variations: ["Chocolate Preto", "Chocolate Branco"]
  }
};

interface AdminPanelProps {
  categories: Category[];
  menuItems: MenuItem[];
  borders: Border[];
  orders: Order[];
  coupons: Coupon[];
  neighborhoods: NeighborhoodFee[];
  ingredients: Ingredient[];
  onAddIngredient: (ing: Omit<Ingredient, "id">) => void;
  onUpdateIngredient: (id: string, ing: Ingredient) => void;
  onDeleteIngredient: (id: string) => void;

  isStoreOpen: boolean;
  setIsStoreOpen: (open: boolean) => void;
  deliveryManualOpen?: any;
  onUpdateDeliveryManualOpen?: (open: any) => void;
  balcaoManualOpen?: any;
  onUpdateBalcaoManualOpen?: (open: any) => void;
  retiradaOnlyMode?: boolean;
  onUpdateRetiradaOnlyMode?: (val: boolean) => void;
  scheduledDeliveryMode?: boolean;
  onUpdateScheduledDeliveryMode?: (val: boolean) => void;
  deliverySchedule?: WeeklySchedule;
  onUpdateDeliverySchedule?: (schedule: WeeklySchedule) => void;
  balcaoSchedule?: WeeklySchedule;
  onUpdateBalcaoSchedule?: (schedule: WeeklySchedule) => void;
  isDeliveryOpen?: boolean;
  isBalcaoOpen?: boolean;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => void;
  onCancelOrder: (orderId: string, reason?: string) => void;
  // Motoboys custom lists and links callbacks
  motoboys: string[];
  onAddMotoboy: (name: string) => void;
  onDeleteMotoboy: (name: string) => void;
  // Category callbacks
  onAddCategory: (category: Omit<Category, "id">) => void;
  onUpdateCategory: (id: string, category: Category) => void;
  onDeleteCategory: (id: string) => void;
  // Menu item callbacks
  onAddMenuItem: (item: Omit<MenuItem, "id">) => void;
  onUpdateMenuItem: (id: string, item: MenuItem) => void;
  onDeleteMenuItem: (id: string) => void;
  // Border callbacks
  onAddBorder: (border: Omit<Border, "id">) => void;
  onUpdateBorder: (id: string, border: Border) => void;
  onDeleteBorder: (id: string) => void;
  // Coupon callbacks
  onAddCoupon: (coupon: Coupon) => void;
  onDeleteCoupon: (code: string) => void;
  // Neighborhood callbacks
  onAddNeighborhood: (fee: NeighborhoodFee) => void;
  onDeleteNeighborhood: (name: string) => void;
  onSendOrderChatMessage?: (orderId: string, sender: "admin" | "motoboy" | "client", text: string, to?: "admin" | "motoboy" | "client") => void;
  onAssignMotoboy?: (orderId: string, motoboyName: string | undefined) => void;
  onSettleOrders?: (orderIds: string[]) => void;
  onUpdateMotoboyLocation?: (orderId: string, latitude: number, longitude: number) => void;
  fixedMotoboy?: string | null;
  onSetFixedMotoboy?: (name: string | null) => void;
  onCreateOrder?: (orderData: Omit<Order, "id" | "orderNumber" | "status" | "createdAt" | "updatedAt" | "printed">, setAsActive?: boolean) => Promise<void> | void;
  pdvOnly?: boolean;
  deliveryTimeEstimate?: string;
  preparationTimeEstimate?: string;
  onUpdateEstimates?: (delivery: string, preparation: string) => void;
  printSettings?: any;
  onUpdatePrintSettings?: (settings: any) => void;
  scratchCardWinProbability?: number;
  scratchCardDailyLimit?: number;
  scratchCardPrizesWonToday?: number;
  scratchCardLastPrizeDate?: string;
  scratchCardEnabled?: boolean;
  scratchCardEnabledDelivery?: boolean;
  scratchCardEnabledRetirada?: boolean;
  scratchCardEnabledMesa?: boolean;
  onUpdateScratchCardSettings?: (
    prob: number,
    limit: number,
    enabled?: boolean,
    enabledDelivery?: boolean,
    enabledRetirada?: boolean,
    enabledMesa?: boolean
  ) => void;
  pizzaCategoryPrices?: any;
  onUpdatePizzaCategoryPrices?: (prices: any) => void;
  onUpdateOrderFields?: (orderId: string, fields: Partial<Order>) => void;
  onBulkClearActiveOrders?: (action: "complete" | "cancel" | "delete") => Promise<void> | void;
  deliveryCircles: DeliveryCircle[];
  onUpdateDeliveryCircles: (circles: DeliveryCircle[]) => void;
  excludedNeighborhoods: string[];
  onUpdateExcludedNeighborhoods: (exclusions: string[]) => void;
  localOnlyMode?: boolean;
  setLocalOnlyMode?: (val: boolean) => void;
  lastFirebaseError?: string | null;
  autoContingencyDisabled?: boolean;
  setAutoContingencyDisabled?: (val: boolean) => void;
}

export interface ComandaBlock {
  id: string;
  label: string;
  fontSizeScale?: number;
  highlight?: boolean;
  visible?: boolean;
}

export const defaultComandaBlocks: ComandaBlock[] = [
  { id: 'logo', label: '🍕 CABEÇALHO & LOGO DA LOJA', fontSizeScale: 1.0, highlight: false, visible: true },
  { id: 'title', label: '🏷️ TÍTULO PRINCIPAL (DELIVERY/MESA/VIA)', fontSizeScale: 1.0, highlight: false, visible: true },
  { id: 'date', label: '📅 DATA E HORA DE EMISSÃO', fontSizeScale: 1.0, highlight: false, visible: true },
  { id: 'order_info', label: '👤 NÚMERO DO PEDIDO E CLIENTE', fontSizeScale: 1.0, highlight: false, visible: true },
  { id: 'items', label: '🍕 LISTA DE PIZZAS & NÃO-PIZZAS', fontSizeScale: 1.0, highlight: false, visible: true },
  { id: 'observations', label: '⚠️ OBSERVAÇÕES GERAIS', fontSizeScale: 1.0, highlight: false, visible: true },
  { id: 'address', label: '📍 ENDEREÇO DE ENTREGA COMPLETO', fontSizeScale: 1.0, highlight: false, visible: true },
  { id: 'totals', label: '💰 TOTAL DA COMANDA E TROCO', fontSizeScale: 1.0, highlight: false, visible: true },
];

export default function AdminPanel({
  categories,
  menuItems,
  borders,
  orders,
  coupons,
  neighborhoods,
  ingredients,
  onAddIngredient,
  onUpdateIngredient,
  onDeleteIngredient,

  isStoreOpen,
  setIsStoreOpen,
  onUpdateOrderStatus: onUpdateOrderStatusProp,
  onCancelOrder,
  motoboys,
  onAddMotoboy,
  onDeleteMotoboy,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
  onAddMenuItem,
  onUpdateMenuItem,
  onDeleteMenuItem,
  onAddBorder,
  onUpdateBorder,
  onDeleteBorder,
  onAddCoupon,
  onDeleteCoupon,
  onAddNeighborhood,
  onDeleteNeighborhood,
  onSendOrderChatMessage,
  onAssignMotoboy,
  onUpdateOrderFields,
  onSettleOrders,
  onUpdateMotoboyLocation,
  fixedMotoboy,
  onSetFixedMotoboy,
  onCreateOrder,
  onBulkClearActiveOrders,
  pdvOnly = false,
  deliveryTimeEstimate = "35-50 min",
  preparationTimeEstimate = "20 a 30 minutos",
  onUpdateEstimates,
  printSettings = {
    paperWidth: 76,
    titleFontSize: 24,
    headerFontSize: 20,
    itemFontSize: 17,
    subtotalFontSize: 16,
    showStoreHeader: true,
    storeName: "PIZZA BAR CURITIBA",
    storeAddress: "Trajano Reis, 289 • Curitiba",
    showLogo: true,
    showItemFlavorsConcat: true,
    showItemObservations: true,
    showItemBorders: true,
    showAddressDetails: true,
    showPaymentStatusBadge: true,
    showMotoboySignature: true,
    footerMessage: "Recibo de concordância do entregador. Obrigado!"
  },
  onUpdatePrintSettings = () => {},
  scratchCardWinProbability = 50,
  scratchCardDailyLimit = 5,
  scratchCardPrizesWonToday = 0,
  scratchCardLastPrizeDate = "",
  scratchCardEnabled = true,
  scratchCardEnabledDelivery = true,
  scratchCardEnabledRetirada = true,
  scratchCardEnabledMesa = true,
  onUpdateScratchCardSettings,
  pizzaCategoryPrices = {
    promocional30cm: 39.90,
    promocional40cm: 44.90,
    tradicional30cm: 44.90,
    tradicional40cm: 49.90,
    especial30cm: 56.90,
    especial40cm: 69.90
  },
  onUpdatePizzaCategoryPrices = () => {},
  deliveryManualOpen = "auto",
  onUpdateDeliveryManualOpen = () => {},
  balcaoManualOpen = "auto",
  onUpdateBalcaoManualOpen = () => {},
  retiradaOnlyMode = false,
  onUpdateRetiradaOnlyMode = () => {},
  scheduledDeliveryMode = false,
  onUpdateScheduledDeliveryMode = () => {},
  deliverySchedule = {},
  onUpdateDeliverySchedule = () => {},
  balcaoSchedule = {},
  onUpdateBalcaoSchedule = () => {},
  isDeliveryOpen = true,
  isBalcaoOpen = true,
  deliveryCircles = [],
  onUpdateDeliveryCircles = () => {},
  excludedNeighborhoods = [],
  onUpdateExcludedNeighborhoods = () => {},
  localOnlyMode = false,
  setLocalOnlyMode = () => {},
  lastFirebaseError = null,
  autoContingencyDisabled = false,
  setAutoContingencyDisabled = () => {},
}: AdminPanelProps) {
  
  // Active Management Tab: "pedidos" | "cardapio" | "motoboys" | "bairros_cupons" | "banco" | "vendas_presenciais" | "config_impressao"
  const [toasts, setToasts] = useState<{ id: string; message: string; type: "success" | "warning" | "info" }[]>([]);
  const [refuseOrderId, setRefuseOrderId] = useState<string | null>(null);
  const [refuseReasonText, setRefuseReasonText] = useState<string>("DIFICULDADES TÉCNICAS");

  useEffect(() => {
    // Intercept default browser alert to prevent sandbox DOMException in iframe
    window.alert = (msg: string) => {
      console.log("Admin Intercepted Alert:", msg);
      let type: "success" | "warning" | "info" = "info";
      const upper = msg.toUpperCase();
      if (upper.includes("SUCESSO") || upper.includes("✓") || upper.includes("CONCLUÍDO") || upper.includes("ZERADO")) {
        type = "success";
      } else if (upper.includes("ATENÇÃO") || upper.includes("🚨") || upper.includes("ERRO") || upper.includes("RECUSADO") || upper.includes("LIMIT") || upper.includes("MÁXIMO") || upper.includes("VALIDA") || upper.includes("PREENCHA")) {
        type = "warning";
      }
      
      const event = new CustomEvent("app-toast", { detail: { message: msg, type } });
      window.dispatchEvent(event);
    };

    const handleToastEvent = (e: Event) => {
      const customEvent = e as CustomEvent<{ message: string; type?: string }>;
      const msg = customEvent.detail?.message || "";
      const type = customEvent.detail?.type || "info";
      
      const newToast = {
        id: "admin_toast_" + Date.now() + "_" + Math.random().toString(36).substring(2, 5),
        message: msg,
        type: (type === "success" || type === "warning") ? type : "info"
      };
      
      setToasts(prev => [...prev, newToast]);
      
      setTimeout(() => {
        setToasts(prev => prev.filter(t => t.id !== newToast.id));
      }, 7000);
    };

    window.addEventListener("app-toast", handleToastEvent);
    return () => {
      window.removeEventListener("app-toast", handleToastEvent);
    };
  }, []);

  const [activeTab, setActiveTab] = useState<"pedidos" | "cardapio" | "motoboys" | "bairros_cupons" | "banco" | "vendas_presenciais" | "config_impressao">(() => {
    return pdvOnly ? "vendas_presenciais" : "pedidos";
  });

  const formatDisplayName = (name: string, categoryId?: string) => {
    if (!name) return "";
    let isPizza = false;
    if (categoryId) {
      const cat = categories.find(c => c.id === categoryId);
      isPizza = !!(cat && (cat.type === "pizza" || cat.name.toLowerCase().includes("pizza") || categoryId === "cat_salgada" || categoryId === "cat_doce"));
    } else {
      const lower = name.toLowerCase();
      isPizza = lower.includes("calabresa") || lower.includes("marg") || lower.includes("frango") || lower.includes("lombo") || lower.includes("strogonoff") || lower.includes("strofonoff") || lower.includes("bacon") || lower.includes("choconana") || lower.includes("chocolate");
    }
    return formatItemDisplayName(name, isPizza);
  };
  
  const [deliveryConfigMode, setDeliveryConfigMode] = useState<"map" | "neighborhoods">("map");
  const [editingCircleId, setEditingCircleId] = useState<string | null>(null);
  const [newCircleRadius, setNewCircleRadius] = useState<string>("2.0");
  const [newCircleFee, setNewCircleFee] = useState<string>("7.00");
  const [newCircleName, setNewCircleName] = useState<string>("");
  const [newCircleTime, setNewCircleTime] = useState<string>("30-45 min");
  
  // Active Pedidos Subtab: "esteira" | "historico" | "motoboys_fluxo"
  const [pedidosSubTab, setPedidosSubTab] = useState<"esteira" | "historico" | "motoboys_fluxo">("esteira");
  const [selectedFluxoMotoboy, setSelectedFluxoMotoboy] = useState<string>("all");
  const [fluxoMotoboyQuickName, setFluxoMotoboyQuickName] = useState<string>("");
  const [showClearEsteiraModal, setShowClearEsteiraModal] = useState(false);
  
  // Active Cardapio Subtab: "categorias" | "sabores" | "bordas" | "componentes"
  const [cardapioSubtab, setCardapioSubtab] = useState<"categorias" | "sabores" | "bordas" | "componentes">("sabores");

  // Thermal Printer preview selection state
  const [selectedReceiptOrder, setSelectedReceiptOrder] = useState<Order | null>(null);
  const [receiptPrintType, setReceiptPrintType] = useState<"cozinha" | "motoboy">("cozinha");
  const [directPrintMarkup, setDirectPrintMarkup] = useState<any | null>(null);
  const [isBalcaoSidebarExpanded, setIsBalcaoSidebarExpanded] = useState<boolean>(false);
  const [settlingMotoboy, setSettlingMotoboy] = useState<string | null>(null);
  const [isAppInstallModalOpen, setIsAppInstallModalOpen] = useState<boolean>(false);
  const [adminDeferredPrompt, setAdminDeferredPrompt] = useState<any>(null);

  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setAdminDeferredPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    return () => window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
  }, []);

  // Customizable alert sound states (Admin)
  const [adminSoundTone, setAdminSoundTone] = useState<string>(() => {
    return localStorage.getItem("pizza_sound_config_admin") || "default";
  });
  const [adminSoundVolume, setAdminSoundVolume] = useState<number>(() => {
    return parseFloat(localStorage.getItem("pizza_sound_volume_admin") || "0.8");
  });
  const [adminCustomSoundName, setAdminCustomSoundName] = useState<string>(() => {
    return localStorage.getItem("pizza_sound_custom_name_admin") || "Nenhum arquivo enviado";
  });

  // Alerta sonoro intermitente de novo pedido pendente/em preparo (ciência do admin)
  const [unacknowledgedOrderIds, setUnacknowledgedOrderIds] = useState<string[]>([]);
  const lastOrderIdsRef = React.useRef<Set<string>>(new Set());
  const isFirstLoadRef = React.useRef<boolean>(true);

  useEffect(() => {
    if (orders && orders.length > 0) {
      // Pedidos pendentes externos que exigem atenção e confirmação da equipe da pizzaria
      const pendingExternalOrders = orders.filter(
        order => order.status === "pending" &&
        !order.isLocalPDV &&
        order.orderType !== "estufa"
      );

      if (isFirstLoadRef.current) {
        lastOrderIdsRef.current = new Set(orders.map(o => o.id));
        isFirstLoadRef.current = false;
        if (pendingExternalOrders.length > 0) {
          console.log("🔔 [Pizzaria] Pedidos pendentes detectados no carregamento inicial! Ativando alertas de atenção:", pendingExternalOrders.map(o => o.id));
          setUnacknowledgedOrderIds(pendingExternalOrders.map(o => o.id));
        }
        return;
      }

      // Procura novos pedidos pendentes ou em preparo
      // SOMENTE pedidos externos (ignora local PDV ou estufa)
      const newOrders = orders.filter(
        order => !lastOrderIdsRef.current.has(order.id) && 
        (order.status === "pending" || order.status === "preparing") &&
        !order.isLocalPDV &&
        order.orderType !== "estufa"
      );

      if (newOrders.length > 0) {
        console.log("🔔 [Pizzaria] Novo pedido recebido! Iniciando loop de alerta intermitente...", newOrders.map(o => o.id));
        setUnacknowledgedOrderIds(prev => {
          const updated = [...prev];
          newOrders.forEach(o => {
            if (!updated.includes(o.id)) {
              updated.push(o.id);
            }
          });
          return updated;
        });
      }

      // Atualiza os IDs conhecidos
      lastOrderIdsRef.current = new Set(orders.map(o => o.id));
    }
  }, [orders]);

  // Limpa automaticamente pedidos resolvidos (fora de pendente/preparo) da lista de não reconhecidos
  useEffect(() => {
    if (orders && orders.length > 0 && unacknowledgedOrderIds.length > 0) {
      const activeOrderIds = new Set(orders.filter(o => o.status === "pending" || o.status === "preparing").map(o => o.id));
      setUnacknowledgedOrderIds(prev => {
        const filtered = prev.filter(id => activeOrderIds.has(id));
        if (filtered.length !== prev.length) {
          return filtered;
        }
        return prev;
      });
    }
  }, [orders, unacknowledgedOrderIds]);

  // Sincroniza o loop de alerta sonoro com a presença de pedidos não reconhecidos
  useEffect(() => {
    if (unacknowledgedOrderIds.length > 0) {
      const customData = getCustomSound("admin") || undefined;
      startOrderAlarm(adminSoundTone, adminSoundVolume, customData);
    } else {
      stopOrderAlarm();
    }
    return () => {
      stopOrderAlarm();
    };
  }, [unacknowledgedOrderIds, adminSoundTone, adminSoundVolume]);

  const executeIsolatedThermalPrint = (overrideElement?: HTMLElement) => {
    let hasPrinted = false;
    try {
      const printElement = overrideElement || document.getElementById("receipt-print-root");
      if (!printElement) {
        console.warn("Print element not found in DOM yet. Falling back to standard print...");
        window.print();
        return;
      }

      const htmlContent = printElement.innerHTML;

      // Clean up previous frame
      const oldFrame = document.getElementById("pizzabar-print-iframe");
      if (oldFrame && oldFrame.parentNode) {
        oldFrame.parentNode.removeChild(oldFrame);
      }

      // Create isolated hidden printing iframe with layout dimensions (absolute position offscreen)
      // to satisfy modern browser security sandboxes that ignore print() on 0-size elements.
      const printFrame = document.createElement("iframe");
      printFrame.id = "pizzabar-print-iframe";
      printFrame.style.position = "absolute";
      printFrame.style.left = "-9999px";
      printFrame.style.top = "-9999px";
      printFrame.style.width = "400px"; // Give it enough width to render correctly
      printFrame.style.height = "600px";
      printFrame.style.border = "0";
      printFrame.style.opacity = "0.01";
      printFrame.style.pointerEvents = "none";

      document.body.appendChild(printFrame);

      const frameDoc = printFrame.contentWindow?.document || printFrame.contentDocument;
      if (frameDoc) {
        // Prepare to execute print as soon as the document is written and loaded
        const runPrint = () => {
          if (hasPrinted) return;
          hasPrinted = true;
          try {
            printFrame.contentWindow?.focus();
            printFrame.contentWindow?.print();
          } catch (irr) {
            console.warn("Iframe isolated print error, using fallback print:", irr);
            window.print();
          }

          // Clean up after 60 seconds to ensure the print spooler has loaded the content fully
          setTimeout(() => {
            if (document.body.contains(printFrame)) {
              document.body.removeChild(printFrame);
            }
          }, 60000);
        };

        // Set the onload function before writing so it fires on document closure
        printFrame.onload = runPrint;

        frameDoc.open();
        frameDoc.write(`
          <!DOCTYPE html>
          <html lang="pt-BR" class="notranslate" translate="no">
            <head>
              <meta charset="UTF-8" />
              <meta name="google" content="notranslate" />
              <title>Comanda - Pizza Bar</title>
              <style>
                @page {
                  margin: 0 !important;
                  size: auto;
                }
                html, body {
                  background: white !important;
                  color: black !important;
                  margin: 0 !important;
                  padding: 0 !important;
                  font-family: 'Courier New', Courier, monospace !important;
                  font-size: 14px !important;
                  font-weight: bold !important;
                }
                #receipt-print-root {
                  width: ${printSettings.paperWidth || 76}mm !important;
                  margin: 0 auto !important;
                  padding: 2mm !important;
                  padding-bottom: 25mm !important;
                  line-height: 1.25 !important;
                  background-color: white !important;
                  color: black !important;
                }
                p, li {
                  margin: 4px 0 !important;
                }
                p, span, div, li, strong {
                  font-weight: bold !important;
                  color: black !important;
                }
                .print-title {
                  font-size: 20px !important;
                  font-weight: 950 !important;
                  text-align: center !important;
                  text-transform: uppercase !important;
                }
                .print-mini, .print-mini * {
                  font-size: 11px !important;
                  font-weight: bold !important;
                }
                .print-header-badge {
                  font-size: 17px !important;
                  font-weight: 950 !important;
                }
                .print-item-title {
                  font-size: 14px !important;
                  font-weight: 900 !important;
                }
                .print-total {
                  font-size: 18px !important;
                  font-weight: 950 !important;
                }
                hr {
                  border: none !important;
                  border-top: 1px dashed black !important;
                  margin: 8px 0 !important;
                  height: 0 !important;
                }
                .flex { display: flex !important; }
                .flex-col { flex-direction: column !important; display: block !important; }
                .flex-row { flex-direction: row !important; }
                .items-center { align-items: center !important; }
                .justify-center { justify-content: center !important; }
                .justify-between {
                  display: block !important;
                }
                .justify-between > *:first-child {
                  float: left !important;
                  display: inline-block !important;
                }
                .justify-between > *:last-child {
                  float: right !important;
                  display: inline-block !important;
                }
                .justify-between::after {
                  content: "" !important;
                  display: table !important;
                  clear: both !important;
                }
                .inline-block { display: inline-block !important; }
                .block { display: block !important; }
                .hidden { display: none !important; }
                
                .w-full { width: 100% !important; }
                .w-fit { width: fit-content !important; }
                .mx-auto { margin-left: auto !important; margin-right: auto !important; }
                .w-10 { width: 40px !important; }
                .h-10 { height: 40px !important; }
                .w-16 { width: 64px !important; }
                .h-16 { height: 64px !important; }
                .rounded-full { border-radius: 9999px !important; }
                .rounded-lg { border-radius: 8px !important; }
                .rounded-md { border-radius: 6px !important; }
                .rounded { border-radius: 4px !important; }
                .border { border: 1px solid black !important; }
                .border-2 { border: 2px solid black !important; }
                .border-4 { border: 4px solid black !important; }
                .border-t { border-top: 1px solid black !important; }
                .border-b { border-bottom: 1px solid black !important; }
                .border-t-2 { border-top: 2px solid black !important; }
                .border-b-2 { border-bottom: 2px solid black !important; }
                .border-dashed { border-style: dashed !important; }
                .border-dotted { border-style: dotted !important; }
                
                .gap-1 { gap: 4px !important; }
                .gap-1.5 { gap: 6px !important; }
                .gap-2 { gap: 8px !important; }
                .gap-2.5 { gap: 10px !important; }
                .gap-3 { gap: 12px !important; }
                .gap-3.5 { gap: 14px !important; }
                
                .p-1 { padding: 4px !important; }
                .p-1.5 { padding: 6px !important; }
                .p-2 { padding: 8px !important; }
                .p-3 { padding: 12px !important; }
                .p-3.5 { padding: 14px !important; }
                .p-6 { padding: 24px !important; }
                
                .py-0.5 { padding-top: 2px !important; padding-bottom: 2px !important; }
                .py-1 { padding-top: 4px !important; padding-bottom: 4px !important; }
                .py-1.5 { padding-top: 6px !important; padding-bottom: 6px !important; }
                .py-2 { padding-top: 8px !important; padding-bottom: 8px !important; }
                .py-2.5 { padding-top: 10px !important; padding-bottom: 10px !important; }
                .px-1.5 { padding-left: 6px !important; padding-right: 6px !important; }
                .px-2 { padding-left: 8px !important; padding-right: 8px !important; }
                .px-3 { padding-left: 12px !important; padding-right: 12px !important; }
                .px-4 { padding-left: 16px !important; padding-right: 16px !important; }
                
                .mt-1 { margin-top: 4px !important; }
                .mt-1.5 { margin-top: 6px !important; }
                .mt-2 { margin-top: 8px !important; }
                .mt-3 { margin-top: 12px !important; }
                .mt-4 { margin-top: 16px !important; }
                .mb-1 { margin-bottom: 4px !important; }
                .mb-2 { margin-bottom: 8px !important; }
                .mb-3 { margin-bottom: 12px !important; }
                .my-1.5 { margin-top: 6px !important; margin-bottom: 6px !important; }
                .my-2 { margin-top: 8px !important; margin-bottom: 8px !important; }
                .my-3 { margin-top: 12px !important; margin-bottom: 12px !important; }
                .my-3.5 { margin-top: 14px !important; margin-bottom: 14px !important; }
                
                .text-center { text-align: center !important; }
                .text-left { text-align: left !important; }
                .text-right { text-align: right !important; }
                .underline { text-decoration: underline !important; }
                .uppercase { text-transform: uppercase !important; }
                .font-mono { font-family: 'Courier New', Courier, monospace !important; }
                .font-sans { font-family: Arial, Helvetica, sans-serif !important; }
                .italic { font-style: italic !important; }
                .font-bold { font-weight: bold !important; }
                .font-extrabold { font-weight: bold !important; }
                .font-black { font-weight: 900 !important; }
                
                .bg-black { background-color: black !important; color: white !important; }
                .text-white { color: white !important; }
                .bg-white { background-color: white !important; color: black !important; }
                .bg-zinc-50 { background-color: #f9f9f9 !important; }
                .bg-zinc-100 { background-color: #f4f4f5 !important; }
                .bg-yellow-50 { background-color: #fefce8 !important; }
                .bg-yellow-300 { background-color: #fde047 !important; border-color: black !important; color: black !important; }
                .text-black { color: black !important; }
                .text-zinc-500 { color: #71717a !important; }
                .text-zinc-700 { color: #3f3f46 !important; }
                .text-zinc-900 { color: #18181b !important; }
                .text-zinc-950 { color: #09090b !important; }
                
                .relative { position: relative !important; }
                .absolute { position: absolute !important; }
                .top-2 { top: 8px !important; }
                .right-4 { right: 16px !important; }
                
                .space-y-1 > * + * { margin-top: 4px !important; }
                .space-y-1.5 > * + * { margin-top: 6px !important; }
                .space-y-2 > * + * { margin-top: 8px !important; }
                .space-y-4 > * + * { margin-top: 16px !important; }
                
                .shrink-0 { flex-shrink: 0 !important; }
                .flex-grow { flex-grow: 1 !important; }
                .min-w-0 { min-width: 0 !important; }
                .break-words { overflow-wrap: break-word !important; word-break: break-all !important; }

                /* SPECIFIC RECEIPT PHYSICAL PRINT LAYOUT RULES (MATCHES MOCKUP EXACTLY) */
                #receipt-print-root .print-title-box {
                  border: 4px solid black !important;
                  background-color: transparent !important;
                  color: black !important;
                  font-family: 'Courier New', Courier, monospace !important;
                  font-size: 32px !important;
                  font-weight: 900 !important;
                  letter-spacing: 2px !important;
                  padding: 8px 24px !important;
                  display: inline-block !important;
                  margin: 15px auto !important;
                  text-transform: uppercase !important;
                  line-height: 1.1 !important;
                  border-radius: 0px !important;
                  text-align: center !important;
                }

                #receipt-print-root .print-date-text {
                  font-family: 'Courier New', Courier, monospace !important;
                  font-size: 14px !important;
                  font-weight: 900 !important;
                  text-align: center !important;
                  margin: 10px 0 !important;
                  display: block !important;
                }

                #receipt-print-root .print-order-info {
                  border-top: 3px dashed black !important;
                  border-left: 3px dashed black !important;
                  border-right: 3px dashed black !important;
                  border-bottom: 6px double black !important;
                  padding: 10px 8px !important;
                  margin: 15px 0 !important;
                  text-align: center !important;
                  display: block !important;
                  background-color: transparent !important;
                  border-radius: 0px !important;
                  box-sizing: border-box !important;
                }

                #receipt-print-root .print-order-info p {
                  font-family: 'Courier New', Courier, monospace !important;
                  font-size: 16px !important;
                  font-weight: 950 !important;
                  letter-spacing: 0.02em !important;
                  line-height: 1.3 !important;
                  margin: 0 !important;
                  text-transform: uppercase !important;
                }

                #receipt-print-root .print-pizza-item {
                  border-left: 5px dotted black !important;
                  border-bottom: 4px solid black !important;
                  border-top: none !important;
                  border-right: none !important;
                  padding-top: 15px !important;
                  padding-bottom: 20px !important;
                  margin-top: 20px !important;
                  margin-bottom: 20px !important;
                  display: block !important;
                  width: 100% !important;
                  padding-left: 15px !important;
                  box-sizing: border-box !important;
                  text-align: left !important;
                }

                #receipt-print-root .print-pizza-header {
                  display: flex !important;
                  flex-direction: column !important;
                  align-items: center !important;
                  justify-content: center !important;
                  text-align: center !important;
                  width: 100% !important;
                  gap: 8px !important;
                  margin-bottom: 10px !important;
                }

                #receipt-print-root .print-pizza-title,
                #receipt-print-root .print-pizza-price,
                #receipt-print-root .print-item-unit-price {
                  display: none !important;
                }

                #receipt-print-root .print-pizza-size-circle {
                  border: 8px solid black !important;
                  border-radius: 9999px !important;
                  display: flex !important;
                  align-items: center !important;
                  justify-content: center !important;
                  background-color: transparent !important;
                  width: 130px !important;
                  height: 75px !important;
                  min-width: 130px !important;
                  min-height: 75px !important;
                  box-sizing: border-box !important;
                  margin: 10px auto !important;
                }

                #receipt-print-root .print-pizza-size-circle span {
                  font-family: Arial, Helvetica, sans-serif !important;
                  font-size: 44px !important;
                  font-weight: 900 !important;
                  color: black !important;
                  line-height: 1 !important;
                  text-align: center !important;
                }

                #receipt-print-root .print-pizza-size-circle span .cm-unit {
                  display: none !important;
                }

                #receipt-print-root .print-pizza-flavors {
                  display: block !important;
                  text-align: left !important;
                  width: 100% !important;
                  padding-left: 0px !important;
                  margin: 15px 0 !important;
                }

                #receipt-print-root .print-flavor-item {
                  display: block !important;
                  text-align: left !important;
                  padding-top: 5px !important;
                  padding-bottom: 5px !important;
                  border-bottom: none !important;
                  width: 100% !important;
                }

                #receipt-print-root .print-flavor-item span,
                #receipt-print-root .print-flavor-item strong {
                  font-family: 'Courier New', Courier, monospace !important;
                  font-size: 18px !important;
                  font-weight: 950 !important;
                  text-align: left !important;
                  letter-spacing: 0.02em !important;
                  color: black !important;
                  display: inline-block !important;
                  width: 100% !important;
                }

                #receipt-print-root .print-final-total-box {
                  padding: 10px 15px !important;
                  margin: 15px 0 !important;
                  border: 3px solid black !important;
                  border-radius: 8px !important;
                  background-color: white !important;
                  color: black !important;
                  display: flex !important;
                  align-items: center !important;
                  justify-content: space-between !important;
                  width: 100% !important;
                  box-sizing: border-box !important;
                }

                #receipt-print-root .print-final-total-box span {
                  font-family: 'Courier New', Courier, monospace !important;
                  font-size: 16px !important;
                  font-weight: 950 !important;
                  color: black !important;
                  letter-spacing: 0.01em !important;
                }

                #receipt-print-root .print-cut-line {
                  border: 3px dashed black !important;
                  padding: 10px 15px !important;
                  margin: 20px auto 0 auto !important;
                  font-size: 13px !important;
                  font-weight: 950 !important;
                  letter-spacing: 0.05em !important;
                  color: black !important;
                  text-align: center !important;
                  display: inline-block !important;
                  width: auto !important;
                  font-family: 'Courier New', Courier, monospace !important;
                  box-sizing: border-box !important;
                }
              </style>
            </head>
            <body>
              <div id="receipt-print-root">
                ${htmlContent}
              </div>
            </body>
          </html>
        `);
        frameDoc.close();

        // Fallback print in case onload didn't fire for some reason
        setTimeout(() => {
          if (hasPrinted) return;
          if (printFrame.parentNode && printFrame.contentWindow) {
            hasPrinted = true;
            try {
              printFrame.contentWindow.focus();
              printFrame.contentWindow.print();
            } catch (irr) {
              console.warn("Iframe fallback print error:", irr);
            }
          }
        }, 650);
      } else {
        window.print();
      }
    } catch (err) {
      console.warn("Unified printing exception, using fallback standard print:", err);
      window.print();
    }
  };

  const triggerDirectPrint = (orderInfo: any) => {
    playSound("print-beep");
    setDirectPrintMarkup(orderInfo);

    let attempts = 0;
    const checkAndPrint = () => {
      const printElement = document.getElementById("receipt-print-root");
      if (printElement) {
        addSimLog(
          "success",
          "Fila de Impressão (Estufa/Balcão/Mesa)",
          "A comanda foi gerada e enviada com sucesso para a impressora física."
        );
        executeIsolatedThermalPrint(printElement);
      } else if (attempts < 15) {
        attempts++;
        setTimeout(checkAndPrint, 80);
      } else {
        console.warn("receipt-print-root not found in DOM, falling back to execution search...");
        executeIsolatedThermalPrint();
      }
    };

    // Keep print markup mounted in the hidden DOM for a safe period of 20 seconds,
    // avoiding instant unmounting on unstable browser events like afterprint.
    setTimeout(() => {
      setDirectPrintMarkup(current => {
        if (current === orderInfo) {
          return null;
        }
        return current;
      });
    }, 20000);

    setTimeout(() => {
      checkAndPrint();
    }, 150);
  };

  // Helper function to detect Bematech printer capability on Windows, pre-format the receipt data, and print
  const detectAndPrintBematechWindows = (order: any) => {
    // Check navigator/userAgent for Windows platform
    const isWindows = typeof window !== 'undefined' && (
      (navigator.userAgent && navigator.userAgent.toLowerCase().includes("win")) || 
      ((navigator as any).userAgentData && (navigator as any).userAgentData.platform?.toLowerCase().includes("win"))
    );
    
    console.log("Bematech direct-printing system: initializing verification...");
    
    if (isWindows) {
      console.log(`Windows OS detected. Defaulting to Bematech active spool configuration (Page width: ${printSettings?.paperWidth || 76}mm).`);
      // Log to our simulator console if present
      addSimLog(
        "success", 
        `🖨️ Autodetecção Bematech (Windows) — Pedido #${order.orderNumber}`, 
        `Pedido entrou em preparo. Driver Bematech pronto na porta padrão da fita. Largura configurada: ${printSettings?.paperWidth || 76}mm.`
      );
    } else {
      console.log("Non-Windows OS detected. Standard browser print fallback wrapper initialized.");
      addSimLog(
        "info", 
        `🖨️ Impressão Padrão — Pedido #${order.orderNumber}`, 
        `Pedido em preparo. Disparando diálogo do navegador de forma silenciosa para o recibo de ${printSettings?.paperWidth || 76}mm.`
      );
    }

    // Trigger standard browser API configured for the default/Bematech printer
    triggerDirectPrint(order);
  };

  // Local wrapper to intercept order status transitions and execute automated printing
  const onUpdateOrderStatus = (orderId: string, status: OrderStatus) => {
    // Call the parent state updater
    onUpdateOrderStatusProp(orderId, status);
  };

  // Keep track of auto-printed order to prevent repetitive window.print loops
  const [lastAutoPrintedOrderId, setLastAutoPrintedOrderId] = useState<string | null>(null);
  const [autoProcessedOrderIds, setAutoProcessedOrderIds] = useState<string[]>([]);
  
  // Synchronous refs to prevent race-conditions and double-printing during rapid render cycles
  const autoProcessedRef = React.useRef<Set<string>>(new Set());
  const autoPrintedRef = React.useRef<Set<string>>(new Set());

  // Smart Time Assistant states
  const [smartWeather, setSmartWeather] = useState<"sun" | "rainy">("sun");
  const [smartTraffic, setSmartTraffic] = useState<"normal" | "moderate" | "heavy">("normal");
  const [isSmartTimeOpen, setIsSmartTimeOpen] = useState(false);

  // Helper to calculate smart suggestions
  const getSmartSuggestedTime = () => {
    const activeKitchenOrders = orders.filter(o => o.status === "pending" || o.status === "preparing").length;
    let prepMin = 20;
    let prepMax = 30;
    if (activeKitchenOrders > 0) {
      prepMin += activeKitchenOrders * 3;
      prepMax += activeKitchenOrders * 5;
    } else {
      prepMin = 15;
      prepMax = 20;
    }
    if (smartWeather === "rainy") {
      prepMin += 5;
      prepMax += 5;
    }

    let delMin = 35;
    let delMax = 50;
    const activeDeliveryOrders = orders.filter(o => o.status === "delivery").length;
    delMin += activeDeliveryOrders * 5;
    delMax += activeDeliveryOrders * 8;

    if (smartWeather === "rainy") {
      delMin += 15;
      delMax += 20;
    }

    if (smartTraffic === "heavy") {
      delMin += 10;
      delMax += 15;
    } else if (smartTraffic === "moderate") {
      delMin += 5;
      delMax += 8;
    }

    return {
      delivery: `${delMin}-${delMax} min`,
      preparation: `${prepMin} a ${prepMax} minutos`,
      activeKitchenOrders,
      activeDeliveryOrders
    };
  };

  const smartSuggestion = getSmartSuggestedTime();

  // Helper functions for parsing and formatting range values for sliders
  const getDeliveryMinutes = (str: string): number => {
    const match = str.match(/(\d+)/);
    return match ? parseInt(match[1], 10) : 35;
  };

  const getPrepMinutes = (str: string): number => {
    const match = str.match(/(\d+)/);
    return match ? parseInt(match[1], 10) : 20;
  };

  const handleDeliverySliderChange = (newVal: number) => {
    const formatted = `${newVal}-${newVal + 15} min`;
    if (onUpdateEstimates) {
      onUpdateEstimates(formatted, preparationTimeEstimate);
    }
  };

  const handlePrepSliderChange = (newVal: number) => {
    const formatted = `${newVal} a ${newVal + 10} minutos`;
    if (onUpdateEstimates) {
      onUpdateEstimates(deliveryTimeEstimate, formatted);
    }
  };

  // Quick form state additions
  // Categories Form
  const [simulatedOrderType, setSimulatedOrderType] = useState<"entrega" | "estufa">("entrega");
  const [newCatName, setNewCatName] = useState("");
  const [newCatType, setNewCatType] = useState<"pizza" | "bebida" | "outros">("pizza");

  // Menu Item Form
  const [newItemName, setNewItemName] = useState("");
  const [newItemDescription, setNewItemDescription] = useState("");
  const [newItemPrice, setNewItemPrice] = useState("");
  const [newItemPrice30cm, setNewItemPrice30cm] = useState("");
  const [newItemCategoryId, setNewItemCategoryId] = useState("");
  const [newItemImage, setNewItemImage] = useState("");
  const [editingMenuItemId, setEditingMenuItemId] = useState<string | null>(null);

  // Filters for Catalog (Sabores / Produtos) list
  const [cardapioSearch, setCardapioSearch] = useState("");
  const [cardapioFilter, setCardapioFilter] = useState<"all" | "pizza" | "refri" | "suco" | "cerveja" | "combos">("all");

  // New catalog item fields
  const [newItemFlavorType, setNewItemFlavorType] = useState<"tradicional" | "promocional" | "especial" | "">("");
  const [newItemDeliveryPrice, setNewItemDeliveryPrice] = useState("");
  const [newItemDeliveryPrice30cm, setNewItemDeliveryPrice30cm] = useState("");
  const [newItemAllowedFlavorCategories, setNewItemAllowedFlavorCategories] = useState<string[]>(["promocional", "tradicional", "especial"]);
  const [newItemComboSizes, setNewItemComboSizes] = useState<string[]>(["30cm", "40cm"]);
  const [newItemIncludedSodas, setNewItemIncludedSodas] = useState<string[]>([]);
  const [newItemIncludedBorders, setNewItemIncludedBorders] = useState<string[]>([]);
  const [newItemAvailableDays, setNewItemAvailableDays] = useState<string[]>(["seg", "ter", "qua", "qui", "sex", "sab", "dom"]);

  // Helper to calculate exact presencial/POS category-based pizza prices based on the average of selected flavors
  const calculatePresencialPizzaPrice = (flavorNames: string[], size: "30cm" | "40cm") => {
    if (flavorNames.length === 0) return 0;
    
    // Normalize helping function to compare names with accents and case mismatch
    const norm = (str: string) => {
      return (str || "")
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/ç/g, "c")
        .replace(/ã/g, "a")
        .replace(/õ/g, "o")
        .replace(/á/g, "a")
        .replace(/é/g, "e")
        .replace(/í/g, "i")
        .replace(/ó/g, "o")
        .replace(/ú/g, "u");
    };
    
    const flavorPrices = flavorNames.map(name => {
      const formatted = formatPizzaName(name);
      const cleanName = norm(formatted);
      const mi = menuItems.find(item => norm(item.name) === cleanName);
      const originalName = mi ? mi.name : formatted;
      
      const type = getFixedPizzaFlavorType(originalName);
      if (size === "30cm") {
        if (type === "promocional") return Number(pizzaCategoryPrices.promocional30cm ?? 39.90);
        if (type === "especial") return Number(pizzaCategoryPrices.especial30cm ?? 56.90);
        return Number(pizzaCategoryPrices.tradicional30cm ?? 44.90);
      } else { // 40cm
        if (type === "promocional") return Number(pizzaCategoryPrices.promocional40cm ?? 44.90);
        if (type === "especial") return Number(pizzaCategoryPrices.especial40cm ?? 69.90);
        return Number(pizzaCategoryPrices.tradicional40cm ?? 49.90);
      }
    });
    
    if (flavorPrices.length === 0) return 0;
    const sum = flavorPrices.reduce((sum, val) => sum + val, 0);
    return sum / flavorPrices.length;
  };

  // Helper to calculate real-time flavor/product popularity rankings based on non-cancelled orders
  const getMenuItemRankings = () => {
    const counts: Record<string, number> = {};
    
    // Initialize all items with count 0 so everything has a score
    menuItems.forEach(item => {
      counts[item.id] = 0;
    });

    // Populate counts
    orders.forEach(order => {
      if (order.status === "cancelled") return;
      if (!order.items) return;
      order.items.forEach(item => {
        const q = item.quantity || 1;
        if (item.type === "simple" && item.menuItem) {
          counts[item.menuItem.id] = (counts[item.menuItem.id] || 0) + q;
        } else if (item.type === "pizza_multi" && item.flavors) {
          item.flavors.forEach(flv => {
            counts[flv.id] = (counts[flv.id] || 0) + q;
          });
        }
      });
    });

    // Sort IDs by count descending
    const sortedIds = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);

    // Build position dictionary
    const rankings: Record<string, number> = {};
    let currentRank = 1;
    for (let i = 0; i < sortedIds.length; i++) {
      const id = sortedIds[i];
      if (i > 0 && counts[sortedIds[i]] < counts[sortedIds[i - 1]]) {
        currentRank = i + 1;
      }
      rankings[id] = currentRank;
    }

    return { rankings, counts };
  };

  // Chat tracking states inside AdminPanel
  const [openChatOrderId, setOpenChatOrderId] = useState<string | null>(null);
  const [adminTypedMessage, setAdminTypedMessage] = useState("");
  const [adminChatRecipient, setAdminChatRecipient] = useState<"motoboy" | "client">("motoboy");
  const [showGlobalBilling, setShowGlobalBilling] = useState(false);

  // Local states for on-site order creation (Balcão, Mesa, Estufa POS UI)
  const [presencialType, setPresencialType] = useState<"mesa" | "retirada" | "estufa">("retirada");
  const [presencialClientName, setPresencialClientName] = useState("");

  // Get autocomplete client names for Balcão
  const getMostUsedBalcaoClients = () => {
    const names = orders
      .filter(o => o.orderType === "mesa" || o.orderType === "retirada")
      .map(o => o.address?.clientName || (o as any).clientName)
      .filter((n): n is string => typeof n === "string" && n.trim().length > 0 && n.toUpperCase() !== "REPOSIÇÃO DE ESTUFA");

    const freq: Record<string, number> = {};
    names.forEach(n => {
      const clean = n.trim().toUpperCase();
      freq[clean] = (freq[clean] || 0) + 1;
    });

    return Object.keys(freq).sort((a, b) => freq[b] - freq[a]).slice(0, 15);
  };

  const getParsedBalcaoData = (text: string) => {
    const raw = (text || "").trim();
    if (!raw) {
      return {
        clientName: "NÃO INFORMADO",
        orderType: "retirada" as const,
        labelText: "VIAGEM",
        tableNumber: undefined,
        extractedObs: ""
      };
    }

    const lower = raw.toLowerCase();
    
    // Extract observations if any are written in the name/main input
    // "sem cebola", "sem oregano", "sem orégano", "bem assada", "bem assado", "sem tomate", "caprichado", "massa bem assada", "sem azeitona", "sem azeitonas"
    const obsKeywords = [
      "sem cebola", "sem oregano", "sem orégano", "bem assada", 
      "bem assado", "sem tomate", "caprichado", "massa bem assada", 
      "sem azeitona", "sem azeitonas", "borda recheada", "sem milho"
    ];
    
    let extractedObsList: string[] = [];
    let nameWithNoObs = raw;

    obsKeywords.forEach(keyword => {
      // Create a regex to match the keyword as a separate phrase/word
      const regex = new RegExp(`\\b${keyword}\\b`, "gi");
      if (regex.test(nameWithNoObs)) {
        extractedObsList.push(keyword.toUpperCase());
        nameWithNoObs = nameWithNoObs.replace(regex, "");
      }
    });

    // Clean remaining spaces, dashes
    nameWithNoObs = nameWithNoObs.replace(/\s+/g, " ").trim();
    nameWithNoObs = nameWithNoObs.replace(/^[-,\s]+|[-,\s]+$/g, "").trim();

    const cleanLower = nameWithNoObs.toLowerCase();

    // Check for "mesa" with number or just "mesa"
    const mesaRegex = /\b(?:mesa|m)\s*-?\s*(\d+)\b/i;
    const matchMesa = nameWithNoObs.match(mesaRegex);

    if (matchMesa) {
      const tableNum = matchMesa[1];
      let finalClient = nameWithNoObs.replace(mesaRegex, "").replace(/\b(?:mesa|m)\b/gi, "").trim();
      finalClient = finalClient.replace(/^[-,\s]+|[-,\s]+$/g, "").trim();
      return {
        clientName: finalClient || "NÃO INFORMADO",
        orderType: "mesa" as const,
        labelText: `MESA ${tableNum}`,
        tableNumber: tableNum,
        extractedObs: extractedObsList.join(", ")
      };
    }

    // Just "mesa" (without number)
    if (/\bmesa\b/i.test(cleanLower)) {
      let finalClient = nameWithNoObs.replace(/\bmesa\b/gi, "").trim();
      finalClient = finalClient.replace(/^[-,\s]+|[-,\s]+$/g, "").trim();
      return {
        clientName: finalClient || "NÃO INFORMADO",
        orderType: "mesa" as const,
        labelText: "MESA",
        tableNumber: "LOCAL",
        extractedObs: extractedObsList.join(", ")
      };
    }

    // "estufa" keyword
    if (/\bestufa\b/i.test(cleanLower)) {
      let finalClient = nameWithNoObs.replace(/\bestufa\b/gi, "").trim();
      finalClient = finalClient.replace(/^[-,\s]+|[-,\s]+$/g, "").trim();
      return {
        clientName: finalClient || "REPOSIÇÃO DE ESTUFA",
        orderType: "estufa" as const,
        labelText: "ESTUFA",
        tableNumber: undefined,
        extractedObs: extractedObsList.join(", ")
      };
    }

    // "viagem" keyword
    if (/\bviagem\b/i.test(cleanLower)) {
      let finalClient = nameWithNoObs.replace(/\bviagem\b/gi, "").trim();
      finalClient = finalClient.replace(/^[-,\s]+|[-,\s]+$/g, "").trim();
      return {
        clientName: finalClient || "NÃO INFORMADO",
        orderType: "retirada" as const,
        labelText: "VIAGEM",
        tableNumber: undefined,
        extractedObs: extractedObsList.join(", ")
      };
    }

    // Default: treated as a customer name, default orderType is "retirada" (VIAGEM)
    return {
      clientName: nameWithNoObs || "NÃO INFORMADO",
      orderType: "retirada" as const,
      labelText: "VIAGEM",
      tableNumber: undefined,
      extractedObs: extractedObsList.join(", ")
    };
  };

  const [presencialTableNumber, setPresencialTableNumber] = useState("");
  const [balcaoOption, setBalcaoOption] = useState<"VIAGEM" | "MESA">("VIAGEM");
  const [presencialPaymentStatus, setPresencialPaymentStatus] = useState<"pago" | "pendente">("pendente");
  const [presencialPaymentMethod, setPresencialPaymentMethod] = useState<"dinheiro" | "cartao_credito" | "cartao_debito" | "pix">("pix");
  const [lastPrintedPresencialOrder, setLastPrintedPresencialOrder] = useState<any | null>(null);
  
  const [liveDateTime, setLiveDateTime] = useState<Date>(new Date());
  useEffect(() => {
    const timer = setInterval(() => {
      setLiveDateTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Clear printed/selected simulation ticket after 2 minutes (120000ms).
  useEffect(() => {
    if (selectedReceiptOrder) {
      const timer = setTimeout(() => {
        setSelectedReceiptOrder(null);
      }, 120000);
      return () => clearTimeout(timer);
    }
  }, [selectedReceiptOrder]);
  
  // Custom pizza states
  const [pizzaBuilderSize, setPizzaBuilderSize] = useState<"30cm" | "40cm">("40cm");
  const [pizzaBuilderFlavors, setPizzaBuilderFlavors] = useState<string[]>([]); // names of selected pizza menuitems
  const [pizzaBuilderBorder, setPizzaBuilderBorder] = useState<string>("Sem Borda Recheada");
  const [pizzaBuilderObs, setPizzaBuilderObs] = useState("");
  const [activeComplementBase, setActiveComplementBase] = useState<string | null>(null);
  const [pizzaBuilderQuantity, setPizzaBuilderQuantity] = useState<number>(1);
  const [hoveredFlavorGroup, setHoveredFlavorGroup] = useState<{
    base: string;
    variations: string[];
    top: number;
    left: number;
    itemId: string;
  } | null>(null);
  const hoverTimeoutRef = React.useRef<any>(null);

  // Delivery Simulation Mode states & handlers
  const [isSimulationActive, setIsSimulationActive] = useState<boolean>(() => {
    return localStorage.getItem("delivery_sim_active") === "true";
  });
  const [simMinInterval, setSimMinInterval] = useState<number>(() => {
    const v = localStorage.getItem("delivery_sim_min");
    return v ? parseInt(v, 10) : 10;
  });
  const [simMaxInterval, setSimMaxInterval] = useState<number>(() => {
    const v = localStorage.getItem("delivery_sim_max");
    return v ? parseInt(v, 10) : 35;
  });
  const [simulationLogs, setSimulationLogs] = useState<{
    id: string;
    timestamp: string;
    type: "success" | "warning" | "error" | "info";
    message: string;
    description?: string;
  }[]>(() => {
    try {
      const saved = localStorage.getItem("delivery_sim_logs");
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.warn("Error loading delivery_sim_logs:", e);
      return [];
    }
  });

  const addSimLog = (type: "success" | "warning" | "error" | "info", message: string, description?: string) => {
    const newLog = {
      id: "log_" + Date.now().toString() + Math.random().toString(36).substring(2, 5),
      timestamp: new Date().toLocaleTimeString("pt-BR"),
      type,
      message,
      description
    };
    setSimulationLogs(prev => {
      const updated = [newLog, ...prev].slice(0, 50); // Keep last 50 logs
      localStorage.setItem("delivery_sim_logs", JSON.stringify(updated));
      return updated;
    });
  };

  useEffect(() => {
    localStorage.setItem("delivery_sim_active", String(isSimulationActive));
  }, [isSimulationActive]);

  useEffect(() => {
    localStorage.setItem("delivery_sim_min", String(simMinInterval));
  }, [simMinInterval]);

  useEffect(() => {
    localStorage.setItem("delivery_sim_max", String(simMaxInterval));
  }, [simMaxInterval]);

  const triggerSingleDeliverySimulation = () => {
    try {
      const clientNames = [
        "Gabriel Silva", "Bruna Oliveira", "Rodrigo Santos", "Mariana Costa", "Felipe Souza",
        "Aline Rodrigues", "Lucas Ferreira", "Sofia Almeida", "Tiago Pereira", "Juliana Martins",
        "Bruno Dias", "Camila Rocha", "Rafael Lima", "Larissa Neves", "Thiago Carvalho",
        "Isabela Gomes", "Mateus Ribeiro", "Beatriz Alves", "William Barbosa", "Renata Cardoso"
      ];
      const chosenName = clientNames[Math.floor(Math.random() * clientNames.length)];

      const SIMULATED_PLACES = [
        { street: "Rua Visconde de Nácar", number: "1200", neighborhood: "Mercês", reference: "Canal da Música", lat: -25.4325, lng: -49.2789, phone: "41991234501" },
        { street: "Avenida Batel", number: "1500", neighborhood: "Batel", reference: "Shopping Batel", lat: -25.4435, lng: -49.2882, phone: "41991234502" },
        { street: "Rua Padre Anchieta", number: "2000", neighborhood: "Bigorrilho", reference: "Condor Champagnat", lat: -25.4348, lng: -49.2995, phone: "41991234503" },
        { street: "Avenida Manoel Ribas", number: "1000", neighborhood: "Mercês", reference: "Portal de Santa Felicidade", lat: -25.4241, lng: -49.2855, phone: "41991234504" },
        { street: "Rua Mateus Leme", number: "1500", neighborhood: "Bom Retiro", reference: "Perto da OAB Curitiba", lat: -25.4182, lng: -49.2698, phone: "41991234505" },
        { street: "Avenida Paraná", number: "800", neighborhood: "Cabral", reference: "Próximo ao Terminal Cabral", lat: -25.4095, lng: -49.2558, phone: "41991234506" },
        { street: "Rua Erasto Gaertner", number: "500", neighborhood: "Bacacheri", reference: "Perto do Cindacta", lat: -25.3995, lng: -49.2395, phone: "41991234507" },
        { street: "Avenida República Argentina", number: "2500", neighborhood: "Portão", reference: "Próximo Palladium", lat: -25.4678, lng: -49.2942, phone: "41991234508" },
        { street: "Rua Itupava", number: "1200", neighborhood: "Hugo Lange", reference: "Polo Gastronômico", lat: -25.4255, lng: -49.2502, phone: "41991234509" },
        { street: "Rua Brigadeiro Franco", number: "3000", neighborhood: "Rebouças", reference: "Arena da Baixada", lat: -25.4491, lng: -49.2721, phone: "41991234510" },
        { street: "Rua Alberto Folloni", number: "400", neighborhood: "Juvevê", reference: "Perto do MON", lat: -25.4158, lng: -49.2612, phone: "41991234511" },
        { street: "Praça Tiradentes", number: "100", neighborhood: "Centro", reference: "Catedral Metropolitana", lat: -25.4297, lng: -49.2711, phone: "41991234512" },
        { street: "Rua Augusto Stresser", number: "600", neighborhood: "Juvevê", reference: "Confeitaria Banoffi", lat: -25.4199, lng: -49.2530, phone: "41991234513" },
        { street: "Avenida João Gualberto", number: "1100", neighborhood: "Alto da Glória", reference: "Alto da Glória", lat: -25.4165, lng: -49.2645, phone: "41991234514" },
        { street: "Rua Brigadeiro Franco", number: "1200", neighborhood: "Centro", reference: "Próximo ao Ouvidor Pardinho", lat: -25.4380, lng: -49.2770, phone: "41991234515" }
      ];
      const chosenAddress = SIMULATED_PLACES[Math.floor(Math.random() * SIMULATED_PLACES.length)];

      let evaluatedFee = 0;
      let distanceKm = 0;
      let isExcluded = false;
      let regionName = "Nenhuma";

      const RESTAURANT_CENTER = { lat: -25.426115, lng: -49.274154 };
      const R = 6371;
      const dLat = ((chosenAddress.lat - RESTAURANT_CENTER.lat) * Math.PI) / 180;
      const dLon = ((chosenAddress.lng - RESTAURANT_CENTER.lng) * Math.PI) / 180;
      const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos((RESTAURANT_CENTER.lat * Math.PI) / 180) *
          Math.cos((chosenAddress.lat * Math.PI) / 180) *
          Math.sin(dLon / 2) *
          Math.sin(dLon / 2);
      const cVal = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      distanceKm = R * cVal;

      if (deliveryConfigMode === "map") {
        const activeCircles = [...deliveryCircles]
          .filter((c) => c.isActive !== false)
          .sort((aCircle, bCircle) => aCircle.maxDistanceKm - bCircle.maxDistanceKm);
        
        const isExcludedByNeighborhood = (excludedNeighborhoods || []).some(
          (nbh) => nbh.trim().toLowerCase() === chosenAddress.neighborhood.trim().toLowerCase()
        );

        if (isExcludedByNeighborhood) {
          isExcluded = true;
          regionName = "Excluído por Regra de Bairro";
        } else {
          const match = activeCircles.find((c) => distanceKm <= c.maxDistanceKm);
          if (match) {
            regionName = match.name;
            evaluatedFee = distanceKm <= 2.0 ? 0.00 : match.fee;
          } else {
            isExcluded = true;
            regionName = "Longe demais (Fora dos Círculos)";
          }
        }
      } else {
        const foundNeigh = (neighborhoods || []).find(
          (n) => n.name.trim().toLowerCase() === chosenAddress.neighborhood.trim().toLowerCase()
        );
        if (foundNeigh && foundNeigh.isActive !== false) {
          regionName = foundNeigh.name;
          const isUnder2Km = foundNeigh.distanceKm !== undefined && foundNeigh.distanceKm <= 2.0;
          const isCentro = foundNeigh.name.trim().toLowerCase() === "centro";
          evaluatedFee = (isUnder2Km || isCentro || distanceKm <= 2.0) ? 0.00 : foundNeigh.fee;
        } else {
          isExcluded = true;
          regionName = "Bairro não cadastrado ou inativo";
        }
      }

      const availablePizzas = (menuItems || []).filter(mi => mi.isAvailable && mi.categoryId === "cat_salgada");
      const availableSimple = (menuItems || []).filter(mi => mi.isAvailable && mi.categoryId !== "cat_salgada");

      const simulatedItems: any[] = [];
      let subtotal = 0;

      const itemCount = Math.floor(Math.random() * 3) + 1;
      for (let i = 0; i < itemCount; i++) {
        const isPizza = Math.random() < 0.7 && availablePizzas.length > 0;
        if (isPizza) {
          const size = Math.random() < 0.5 ? "30cm" : "40cm";
          const maxFlavors = size === "30cm" ? 2 : 3;
          const flavorCount = Math.floor(Math.random() * maxFlavors) + 1;
          const selectedFlavors: any[] = [];
          const selectedFlavorNames: string[] = [];

          for (let f = 0; f < flavorCount; f++) {
            const randomFlv = availablePizzas[Math.floor(Math.random() * availablePizzas.length)];
            selectedFlavors.push(randomFlv);
            selectedFlavorNames.push(randomFlv.name);
          }

          const basePizzaPrice = calculatePresencialPizzaPrice(selectedFlavorNames, size as "30cm" | "40cm");
          
          let borderPrice = 0;
          let chosenBorderName = "Sem Borda Recheada";
          if (Math.random() < 0.5 && (borders || []).length > 0) {
            const availableBorders = (borders || []).filter(b => b.isAvailable);
            if (availableBorders.length > 0) {
              const bItem = availableBorders[Math.floor(Math.random() * availableBorders.length)];
              chosenBorderName = bItem.name;
              borderPrice = size === "30cm" 
                ? (bItem.price30cm !== undefined ? bItem.price30cm : bItem.price) 
                : (bItem.price40cm !== undefined ? bItem.price40cm : bItem.price);
            }
          }

          const pizzaUnitPrice = basePizzaPrice + borderPrice;
          const qty = 1;
          subtotal += pizzaUnitPrice * qty;

          simulatedItems.push({
            id: "sim_item_" + Date.now().toString() + Math.random().toString(36).substring(2, 5),
            type: "pizza_multi",
            size,
            flavors: selectedFlavors,
            selectedBorder: chosenBorderName,
            selectedBorderPrice: borderPrice,
            quantity: qty,
            price: pizzaUnitPrice,
            observations: Math.random() < 0.4 ? "Enviar guardanapos" : ""
          });
        } else if (availableSimple.length > 0) {
          const sItem = availableSimple[Math.floor(Math.random() * availableSimple.length)];
          const qty = Math.floor(Math.random() * 2) + 1;
          subtotal += sItem.price * qty;

          simulatedItems.push({
            id: "sim_item_" + Date.now().toString() + Math.random().toString(36).substring(2, 5),
            type: "simple",
            menuItem: sItem,
            quantity: qty,
            price: sItem.price,
            observations: ""
          });
        }
      }

      if (simulatedItems.length === 0) {
        addSimLog("error", "Simulação falhou: Nenhum produto padrão disponível no cardápio");
        return;
      }

      let discount = 0;
      let appliedCoupon: any = null;
      if (Math.random() < 0.3 && (coupons || []).length > 0) {
        const activeCoupons = (coupons || []).filter(c => c.isActive && subtotal >= (c.minOrderValue || 0));
        if (activeCoupons.length > 0) {
          appliedCoupon = activeCoupons[Math.floor(Math.random() * activeCoupons.length)];
          if (appliedCoupon.discountType === "free_delivery") {
            discount = evaluatedFee;
          } else if (appliedCoupon.discountType === "percentage") {
            discount = Number((subtotal * (appliedCoupon.value / 100)).toFixed(2));
          } else if (appliedCoupon.discountType === "fixed") {
            discount = Math.min(appliedCoupon.value, subtotal);
          }
        }
      }

      const pmOpts = ["dinheiro", "cartao_credito", "cartao_debito", "pix"];
      const paymentMethod = pmOpts[Math.floor(Math.random() * pmOpts.length)] as any;
      let changeValue = 0;
      const totalOrderValue = Math.max(0, subtotal + evaluatedFee - discount);

      if (paymentMethod === "dinheiro") {
        const remainder = totalOrderValue % 10;
        changeValue = remainder === 0 ? totalOrderValue : totalOrderValue + (10 - remainder);
        if (Math.random() < 0.3) {
          changeValue = totalOrderValue;
        }
      }

      const payload = {
        items: simulatedItems,
        subtotal: Number(subtotal.toFixed(2)),
        deliveryFee: evaluatedFee,
        discount: Number(discount.toFixed(2)),
        total: Number(totalOrderValue.toFixed(2)),
        paymentMethod,
        changeValue: paymentMethod === "dinheiro" && changeValue > totalOrderValue ? Number((changeValue - totalOrderValue).toFixed(2)) : undefined,
        couponCode: appliedCoupon ? appliedCoupon.code : undefined,
        orderType: "entrega" as const,
        status: "pending" as const,
        address: {
          clientName: chosenName,
          phone: chosenAddress.phone,
          street: chosenAddress.street,
          number: chosenAddress.number,
          neighborhood: chosenAddress.neighborhood,
          reference: chosenAddress.reference,
          lat: chosenAddress.lat,
          lng: chosenAddress.lng
        },
        paymentStatus: paymentMethod === "pix" ? "pago" as const : "pendente" as const
      };

      if (onCreateOrder) {
        onCreateOrder(payload);

        const itemsDesc = simulatedItems.map(it => {
          if (it.type === "pizza_multi") {
            return `${it.quantity}x Pizza ${it.size} (${it.flavors.map((f: any) => f.name).join("/")})`;
          }
          return `${it.quantity}x ${it.menuItem.name}`;
        }).join(", ");

        if (isExcluded) {
          addSimLog(
            "warning",
            `⚠️ Fora de Área: ${chosenName} (${chosenAddress.neighborhood})`,
            `Rua: ${chosenAddress.street}, ${chosenAddress.number}. Dist: ${distanceKm.toFixed(2)} km. Regra: ${regionName}. Produtos: ${itemsDesc}`
          );
        } else {
          addSimLog(
            "success",
            `✅ Pedido de ${chosenName} criado (${chosenAddress.neighborhood})`,
            `Parâmetros: R$ ${evaluatedFee.toFixed(2)} de frete (${distanceKm.toFixed(2)} km). Total: R$ ${payload.total.toFixed(2)}. Pgto: ${paymentMethod.toUpperCase()}${appliedCoupon ? ` (Cupom: ${appliedCoupon.code})` : ""}. Produtos: ${itemsDesc}`
          );
        }
      } else {
        addSimLog("error", "Simulador inoperante: onCreateOrder está indefinido!");
      }
    } catch (e: any) {
      console.error(e);
      addSimLog("error", "Erro interno na simulação de pedido:", e.message || String(e));
    }
  };

  useEffect(() => {
    if (!isSimulationActive) return;

    let timeoutId: any = null;

    const scheduleNext = () => {
      const minSec = Math.max(2, simMinInterval);
      const maxSec = Math.max(minSec, simMaxInterval);
      const randomSeconds = Math.floor(Math.random() * (maxSec - minSec + 1)) + minSec;
      
      timeoutId = setTimeout(() => {
        triggerSingleDeliverySimulation();
        scheduleNext();
      }, randomSeconds * 1000);
    };

    scheduleNext();

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [isSimulationActive, simMinInterval, simMaxInterval, menuItems, borders, coupons, deliveryCircles, neighborhoods, deliveryConfigMode, excludedNeighborhoods]);

  // AI Order Assistant States for Admin Desk
  const [aiText, setAiText] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [isAiProcessing, setIsAiProcessing] = useState(false);
  const [aiWarnings, setAiWarnings] = useState<string[]>([]);
  const [voiceError, setVoiceError] = useState("");

  const addParsedOrderToPresencialCart = (parsedData: any) => {
    if (!parsedData || !parsedData.items || parsedData.items.length === 0) return false;
    
    const newItems: any[] = [];
    parsedData.items.forEach((item: any) => {
      if (item.type === "simple") {
        const foundItem = menuItems.find(mi => mi.id === item.menuItemId) || menuItems.find(mi => mi.name.toLowerCase() === item.name.toLowerCase());
        if (foundItem) {
          newItems.push({
            type: "simple",
            menuItem: foundItem,
            quantity: item.quantity || 1,
            price: foundItem.price,
            observations: item.observations || ""
          });
        }
      } else {
        const size = item.size || "40cm";
        const flavorIdsOrNames = item.flavors || [];
        const selectedFlavorItems = flavorIdsOrNames.map((idOrName: string) => {
          const found = menuItems.find(mi => mi.id === idOrName) || menuItems.find(mi => mi.name.toLowerCase() === idOrName.toLowerCase());
          if (found) return found;
          return { id: idOrName, name: idOrName, category: "Pizzas", price: 0 };
        });
        
        const flavorNames = selectedFlavorItems.map((f: any) => f.name);
        const calculatedBasePrice = calculatePresencialPizzaPrice(flavorNames, size as "30cm" | "40cm");
        
        const borderItem = borders.find(b => b.id === item.selectedBorderId) || borders.find(b => b.name.toLowerCase() === item.selectedBorderId?.toLowerCase()) || borders.find(b => b.name.toLowerCase() === item.selectedBorderId?.replace("b_","")?.toLowerCase());
        const borderPrice = borderItem 
          ? (size === "30cm" 
              ? (borderItem.price30cm !== undefined ? borderItem.price30cm : borderItem.price) 
              : (borderItem.price40cm !== undefined ? borderItem.price40cm : borderItem.price))
          : 0;
        
        const finalUnitPrice = calculatedBasePrice + borderPrice;
        
        newItems.push({
          type: "pizza_multi",
          size: size,
          flavors: selectedFlavorItems,
          selectedBorder: borderItem ? borderItem.name : "Sem Borda Recheada",
          selectedBorderPrice: borderPrice,
          quantity: item.quantity || 1,
          price: finalUnitPrice,
          observations: item.observations || ""
        });
      }
    });

    if (newItems.length > 0) {
      setPresencialCart(prev => [...prev, ...newItems]);
      return true;
    }
    return false;
  };

  const startVoiceRecognition = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Seu navegador não tem suporte nativo para reconhecimento de voz. Por favor digite seu pedido na caixa de texto!");
      return;
    }
    
    playSound("click");
    const rec = new SpeechRecognition();
    rec.lang = "pt-BR";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    
    rec.onstart = () => {
      setIsListening(true);
      setVoiceError("");
    };
    
    rec.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setAiText(transcript);
    };
    
    rec.onerror = (event: any) => {
      console.error(event);
      setVoiceError("Erro ou microfone bloqueado. Digite seu pedido na caixa!");
      setIsListening(false);
    };
    
    rec.onend = () => {
      setIsListening(false);
    };
    
    rec.start();
  };

  const handleProcessAiOrder = async () => {
    if (!aiText.trim()) return;
    setIsAiProcessing(true);
    setAiWarnings([]);

    try {
      // 100% LOCAL DETERMINISTIC EXTRACTION ENGINE (Zero API Delay, Fully Offline)
      const normalized = aiText.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      
      let prepText = normalized
        .replace(/acebolada/g, "acebolado")
        .replace(/calabreza/g, "calabresa")
        .replace(/brotinho/g, "30cm")
        .replace(/broto/g, "30cm")
        .replace(/gigante/g, "40cm")
        .replace(/familia/g, "40cm")
        .replace(/grande/g, "40cm")
        .replace(/media/g, "30cm")
        .replace(/medio/g, "30cm")
        .replace(/pequena/g, "30cm")
        .replace(/4\s*queijos/g, "quatro queijos")
        .replace(/3\s*amores/g, "tres amores");

      const warnings: string[] = [];
      const unmatchedItems: string[] = [];
      const items: any[] = [];

      // Helper for numerical quantities preceding matches
      const numberWords: { [key: string]: number } = {
        "uma": 1, "um": 1, "duas": 2, "dois": 2, "tres": 3, "quatro": 4, "cinco": 5, "seis": 6,
        "1": 1, "2": 2, "3": 3, "4": 4, "5": 5, "6": 6, "7": 7, "8": 8, "9": 9, "10": 10
      };

      const getQuantityBefore = (fullText: string, matchedSub: string): number => {
        const index = fullText.indexOf(matchedSub);
        if (index <= 0) return 1;
        const before = fullText.substring(Math.max(0, index - 15), index).trim().split(/\s+/);
        for (let i = before.length - 1; i >= 0; i--) {
          const w = before[i].toLowerCase();
          if (numberWords[w] !== undefined) {
            return numberWords[w];
          }
        }
        return 1;
      };

      // 1. Size Detection
      let size: "30cm" | "40cm" = "30cm";
      if (normalized.includes("40cm") || normalized.includes("40 cm") || normalized.includes("grande") || normalized.includes("gigante") || normalized.includes("familia")) {
        size = "40cm";
      }

      // 2. Border Detection
      let selectedBorderId = "b0"; // Default: sem borda
      if (normalized.includes("borda")) {
        const foundBorder = borders.find(b => {
          const bNorm = b.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
          if (bNorm.includes("catupiry") && (normalized.includes("catup") || normalized.includes("katup"))) return true;
          if (bNorm.includes("cheddar") && (normalized.includes("cheddar") || normalized.includes("cedar"))) return true;
          if (bNorm.includes("chocolate branco") && normalized.includes("branco")) return true;
          if (bNorm.includes("chocolate preto") && (normalized.includes("preto") || normalized.includes("escur") || normalized.includes("escura"))) return true;
          
          // Fallback matching border names
          const words = bNorm.split(/\s+/).filter(w => w.length > 2 && w !== "borda" && w !== "com" && w !== "recheada" && w !== "de");
          return words.length > 0 && words.every(w => normalized.includes(w));
        });
        if (foundBorder) {
          selectedBorderId = foundBorder.id;
        }
      }

      // 3. Pizza Flavor Matching from active menu items
      const pizzas = menuItems.filter(item => {
        const cat = categories.find(c => c.id === item.categoryId);
        return cat ? (cat.type === "pizza" || cat.name.toLowerCase().includes("pizza")) : false;
      });
      const sortedPizzas = [...pizzas].sort((a, b) => b.name.length - a.name.length);
      const matchedPizzaIds: string[] = [];
      let pizzaQty = 1;

      sortedPizzas.forEach(p => {
        const pNameNorm = p.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        let isMatch = false;

        // Substring checks in remaining prepText
        if (prepText.includes(pNameNorm)) {
          isMatch = true;
        } else {
          // words-based check
          const words = pNameNorm.split(/\s+/).filter(w => w.length > 2 && w !== "com" && w !== "sem" && w !== "com/" && w !== "na/");
          if (words.length > 1 && words.every(w => prepText.includes(w))) {
            isMatch = true;
          }
        }

        // Specials
        if (!isMatch) {
          if (pNameNorm === "4 queijos" && (prepText.includes("quatro queijos") || prepText.includes("4 queijos"))) isMatch = true;
          if (pNameNorm === "3 amores" && (prepText.includes("tres amores") || prepText.includes("3 amores"))) isMatch = true;
          if (pNameNorm === "mussarela" && (prepText.includes("mucarela") || prepText.includes("mozarela") || prepText.includes("muzarela"))) isMatch = true;
          if (pNameNorm === "frango catupiry" && prepText.includes("frango") && (prepText.includes("catu") || prepText.includes("katup"))) isMatch = true;
          if (pNameNorm === "calabresa acebolada" && prepText.includes("calabresa") && prepText.includes("cebola")) isMatch = true;
          if (pNameNorm === "lombo acebolado" && prepText.includes("lombo") && prepText.includes("cebola")) isMatch = true;
        }

        if (isMatch) {
          matchedPizzaIds.push(p.id);
          // Try to see if there was a specific quantity for this pizza
          pizzaQty = getQuantityBefore(prepText, pNameNorm);

          // Remove matches from prepText so we do not trigger sub-phrases of this pizza name
          prepText = prepText.replace(pNameNorm, "[matched]");
          const words = pNameNorm.split(/\s+/).filter(w => w.length > 2);
          words.forEach(w => {
            prepText = prepText.replace(w, "[matched]");
          });
        }
      });

      // 4. Non-pizza/Drinks matching from dynamically loaded menuItems
      const nonPizzas = menuItems.filter(item => {
        const cat = categories.find(c => c.id === item.categoryId);
        if (!cat) return true;
        return cat.type !== "pizza" && !cat.name.toLowerCase().includes("pizza") && !cat.name.toLowerCase().includes("borda");
      });
      const sortedNonPizzas = [...nonPizzas].sort((a, b) => b.name.length - a.name.length);
      const matchedNonPizzas: any[] = [];

      sortedNonPizzas.forEach(item => {
        const itemNameNorm = item.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        let isMatch = false;

        // Custom mappings for common beverages
        if (itemNameNorm.includes("coca-cola original 2 litros") && (prepText.includes("coca 2l") || prepText.includes("coca-cola 2") || prepText.includes("coca de 2") || prepText.includes("coca 2 litros") || prepText.includes("coca grande"))) {
          isMatch = true;
        } else if (itemNameNorm.includes("coca-cola zero lata") && (prepText.includes("coca zero") || prepText.includes("coca-cola zero") || prepText.includes("coca lata"))) {
          isMatch = true;
        } else if (itemNameNorm.includes("heineken") && (prepText.includes("heineken") || prepText.includes("cerveja verde") || prepText.includes("long neck"))) {
          isMatch = true;
        } else if (itemNameNorm.includes("brahma") && (prepText.includes("brahma") || prepText.includes("duplo malte"))) {
          isMatch = true;
        } else if (itemNameNorm.includes("laranja") && (prepText.includes("laranja") && (prepText.includes("suco") || prepText.includes("del valle")))) {
          isMatch = true;
        } else if (itemNameNorm.includes("uva") && (prepText.includes("uva") && (prepText.includes("suco") || prepText.includes("del valle")))) {
          isMatch = true;
        } else if (prepText.includes(itemNameNorm)) {
          isMatch = true;
        } else {
          const words = itemNameNorm.split(/\s+/).filter(w => w.length > 2 && w !== "com" && w !== "sem");
          if (words.length > 1 && words.every(w => prepText.includes(w))) {
            isMatch = true;
          }
        }

        if (isMatch) {
          const matchedQty = getQuantityBefore(prepText, itemNameNorm);
          matchedNonPizzas.push({
            type: "simple",
            menuItemId: item.id,
            name: item.name,
            quantity: matchedQty,
            observations: ""
          });

          // Redact matching text to prevent duplicate sub-phrase matches
          prepText = prepText.replace(itemNameNorm, "[matched]");
          const words = itemNameNorm.split(/\s+/).filter(w => w.length > 2);
          words.forEach(w => {
            prepText = prepText.replace(w, "[matched]");
          });
        }
      });

      // 5. Unmatched alerts for common out-of-stock items
      const outOfStockTerms = ["fanta", "guarana", "sprite", "pepperoni", "peperone", "peperoni", "palmito", "escarola"];
      outOfStockTerms.forEach(term => {
        if (normalized.includes(term)) {
          let prettyName = term.charAt(0).toUpperCase() + term.slice(1);
          if (term.includes("fanta")) prettyName = "Refrigerante Fanta";
          if (term.includes("guarana")) prettyName = "Refrigerante Guaraná";
          if (term.includes("sprite")) prettyName = "Refrigerante Sprite";
          if (term.includes("pepperoni") || term.includes("peperone") || term.includes("peperoni")) prettyName = "Pizza de Pepperoni";
          
          if (!unmatchedItems.includes(prettyName)) {
            unmatchedItems.push(prettyName);
          }
        }
      });

      // Compile Pizza group
      const uniquePizzaFlavors = Array.from(new Set(matchedPizzaIds));
      if (uniquePizzaFlavors.length > 0) {
        const limit = size === "30cm" ? 2 : 3;
        if (uniquePizzaFlavors.length > limit) {
          warnings.push(`A pizza de ${size} aceita no máximo ${limit} sabores. Removemos o excedente.`);
          while (uniquePizzaFlavors.length > limit) {
            uniquePizzaFlavors.pop();
          }
        }

        // Warnings for size defaults if not mentioned
        const sizeKeywords = ["30cm", "40cm", "grande", "gigante", "familia", "broto", "pequena", "media"];
        const hasSizeWords = sizeKeywords.some(kw => normalized.includes(kw));
        if (!hasSizeWords) {
          warnings.push("Assumimos o tamanho padrão de 30cm para sua pizza pelas palavras do texto. Altere na comanda se desejar de 40cm!");
        }

        items.push({
          type: "pizza_multi",
          size: size,
          flavors: uniquePizzaFlavors,
          selectedBorderId: selectedBorderId,
          quantity: pizzaQty,
          observations: ""
        });
      }

      // Append simple items (Drinks, etc.)
      items.push(...matchedNonPizzas);

      // Final structured body
      const data = {
        success: items.length > 0,
        warnings: warnings,
        unmatchedItems: unmatchedItems,
        items: items
      };

      const hasUnmatched = data.unmatchedItems && data.unmatchedItems.length > 0;
      let finalWarnings = [...(data.warnings || [])];

      if (hasUnmatched) {
        data.unmatchedItems.forEach((item: string) => {
          const warnMsg = `O item "${item}" solicitado não existe ou está esgotado no momento no cardápio!`;
          if (!finalWarnings.some(w => w.toLowerCase().includes(item.toLowerCase()))) {
            finalWarnings.push(warnMsg);
          }
        });
      }

      if (data.success && data.items && data.items.length > 0) {
        const itemsAdded = addParsedOrderToPresencialCart(data);
        if (itemsAdded) {
          playSound("click");
          if (finalWarnings.length > 0) {
            setAiWarnings(finalWarnings);
          } else {
            setAiText("");
          }
        }
      } else {
        setAiWarnings(finalWarnings.length > 0 ? finalWarnings : ["Não conseguimos entender os sabores ou itens do pedido. Tente digitar ou falar novamente com nomes de produtos do cardápio!"]);
      }
    } catch (e: any) {
      console.error("Local parsing error:", e);
      setAiWarnings([
        "Erro local no processamento do pedido.",
        `Detalhes: ${e.message || e.toString()}`
      ]);
    } finally {
      setIsAiProcessing(false);
    }
  };
  
  // Other single menu item states
  const [nonPizzaSelectedId, setNonPizzaSelectedId] = useState("");
  const [nonPizzaQuantity, setNonPizzaQuantity] = useState<number>(1);

  // PDV Combo Builder States
  const [pdvActiveCombo, setPdvActiveCombo] = useState<MenuItem | null>(null);
  const [pdvComboSize, setPdvComboSize] = useState<"30cm" | "40cm" | "">("");
  const [pdvComboFlavors, setPdvComboFlavors] = useState<string[]>([]);
  const [pdvComboBorder, setPdvComboBorder] = useState("Sem Borda Recheada");
  const [pdvComboDrink, setPdvComboDrink] = useState("");
  const [pdvComboObs, setPdvComboObs] = useState("");
  const [pdvComboQty, setPdvComboQty] = useState<number>(1);
  
  // Estufa specific state
  const [estufaFlavorsList, setEstufaFlavorsList] = useState<string[]>([
    "CALABRESA", "FRANGO", "BACON", "LOMBO", "ESPECIAL", "PORTUGUESA", "BOLONHESA", "BROCOLIS", "4 QUEIJOS", "MUSSARELA", "MARGUERITA", "PALMITO/MILHO", "ALHO", "DOCE"
  ]);
  const [customEstufaFlavor, setCustomEstufaFlavor] = useState("");
  const [selectedEstufaFlavor, setSelectedEstufaFlavor] = useState<string>("CALABRESA");
  const [selectedEstufaFlavors, setSelectedEstufaFlavors] = useState<string[]>([]);
  const [lastEstufaSentTime, setLastEstufaSentTime] = useState<string | null>(null);
  const [estufaSlicePrice, setEstufaSlicePrice] = useState<string>("9.00");
  const [estufaQuantity, setEstufaQuantity] = useState<number>(1);
  const [estufaObs, setEstufaObs] = useState("");

  // Presencial cart structure
  const [presencialCart, setPresencialCart] = useState<any[]>([]);

  const [prevMsgCount, setPrevMsgCount] = useState<number>(() => {
    return orders.flatMap(o => o.chatMessages || []).length;
  });

  useEffect(() => {
    const currentMsgCount = orders.flatMap(o => o.chatMessages || []).length;
    if (currentMsgCount > prevMsgCount) {
      const allMessages = orders
        .flatMap(o => (o.chatMessages || []))
        .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
      
      if (allMessages.length > 0) {
        const latestMsg = allMessages[allMessages.length - 1];
        if (latestMsg.sender !== "admin") {
          playSound("message-beep");
        }
      }
    }
    setPrevMsgCount(currentMsgCount);
  }, [orders, prevMsgCount]);

  // Centralized, automated order processing and printing has been removed per user feedback to prevent intermittent print popups.
  // Printing is now strictly manual upon clicking "Emitir e Imprimir" or selecting from the orders panel.

  // Border Form
  const [newBorderName, setNewBorderName] = useState("");
  const [newBorderPrice30cm, setNewBorderPrice30cm] = useState("");
  const [newBorderPrice40cm, setNewBorderPrice40cm] = useState("");

  // Edit Border state
  const [editingBorderId, setEditingBorderId] = useState<string | null>(null);
  const [editingBorderName, setEditingBorderName] = useState("");
  const [editingBorderPrice30cm, setEditingBorderPrice30cm] = useState("");
  const [editingBorderPrice40cm, setEditingBorderPrice40cm] = useState("");

  // Component/Ingredient Form and editing selector
  const [newIngredientName, setNewIngredientName] = useState("");
  const [selectedNewItemIngredients, setSelectedNewItemIngredients] = useState<string[]>([]);

  // Coupon Form
  const [newCouponCode, setNewCouponCode] = useState("");
  const [newCouponType, setNewCouponType] = useState<"percentage" | "fixed" | "free_delivery" | "free_border" | "free_item" | "custom">("percentage");
  const [newCouponValue, setNewCouponValue] = useState("");
  const [newCouponMinVal, setNewCouponMinVal] = useState("");
  const [newCouponDesc, setNewCouponDesc] = useState("");
  const [newCouponIsScratchReward, setNewCouponIsScratchReward] = useState<boolean>(false);
  const [newCouponIsSingleUse, setNewCouponIsSingleUse] = useState<boolean>(true);

  // Neighborhood Form
  const [newNeighName, setNewNeighName] = useState("");
  const [newNeighFee, setNewNeighFee] = useState("");
  const [newNeighDeliveryTime, setNewNeighDeliveryTime] = useState("30-45 min");
  const [newNeighIsActive, setNewNeighIsActive] = useState(true);
  const [newNeighDistance, setNewNeighDistance] = useState("3.0");
  const [neighSearchText, setNeighSearchText] = useState("");

  const filteredNeighborhoods = useMemo(() => {
    return neighborhoods.filter(n => 
      n.name.toLowerCase().includes(neighSearchText.toLowerCase())
    );
  }, [neighborhoods, neighSearchText]);

  // System statistics
  const dashboardStats = useMemo(() => {
    const completedOrders = orders.filter(o => o.status === "completed");
    const totalEarnings = completedOrders.reduce((sum, o) => sum + o.total, 0);
    const pendingCount = orders.filter(o => o.status === "pending" && o.orderType === "entrega").length;
    const itemsCount = menuItems.length;
    const activeCuponCount = coupons.filter(c => c.isActive).length;
    
    return {
      totalEarnings,
      pendingCount,
      itemsCount,
      activeCuponCount,
      completedCount: completedOrders.length
    };
  }, [orders, menuItems, coupons]);

  // Dynamic grouping for receipts lists
  const ordersByStatus = useMemo(() => {
    const isLocalOrDelivery = (ot?: string) => {
      if (!ot) return true; // Default to true if orderType is omitted
      const clean = ot.toLowerCase().trim();
      return clean === "entrega" || clean === "retirada" || clean === "mesa" || clean === "viagem" || clean === "balcao" || clean === "balcão" || clean !== "estufa";
    };

    const cleanStatus = (s?: string) => (s || "").toLowerCase().trim();

    return {
      pending: orders.filter(o => {
        const s = cleanStatus(o.status);
        return (s === "pending" || s === "pendente") && isLocalOrDelivery(o.orderType);
      }),
      preparing: orders.filter(o => {
        const s = cleanStatus(o.status);
        return (s === "preparing" || s === "preparando" || s === "em_producao") && isLocalOrDelivery(o.orderType);
      }),
      delivery: orders.filter(o => {
        const s = cleanStatus(o.status);
        return (s === "delivery" || s === "entrega" || s === "a_caminho") && (o.orderType || "entrega") === "entrega";
      }),
      finished: orders.filter(o => {
        const s = cleanStatus(o.status);
        return (s === "completed" || s === "cancelled" || s === "entregue" || s === "concluido" || s === "finalizado") && isLocalOrDelivery(o.orderType);
      })
    };
  }, [orders]);

  const ordersCompletedToday = useMemo(() => {
    const todayStr = new Date().toISOString().substring(0, 10);
    return orders.filter(o => 
      (o.status === "completed" || o.status === "cancelled") && 
      o.createdAt.substring(0, 10) === todayStr
    ).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [orders]);

  const ordersCompletedOlder = useMemo(() => {
    const todayStr = new Date().toISOString().substring(0, 10);
    return orders.filter(o => 
      (o.status === "completed" || o.status === "cancelled") && 
      o.createdAt.substring(0, 10) !== todayStr
    ).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [orders]);

  // Trigger simulated printer receipt sound
  const handlePrintReceipt = (order: Order) => {
    playSound("print-beep");
    setSelectedReceiptOrder(order);
  };

  // Trigger physical standard system printing
  const handlePhysicalPrint = (order: Order, printType: "cozinha" | "motoboy" = "cozinha") => {
    setReceiptPrintType(printType);
    setSelectedReceiptOrder(order);
    playSound("print-beep");

    // Listen for print completion or cancellation to cleanly restore standard dashboard view
    const handleAfterPrint = () => {
      setSelectedReceiptOrder(null);
      window.removeEventListener("afterprint", handleAfterPrint);
    };
    window.addEventListener("afterprint", handleAfterPrint);

    setTimeout(() => {
      try {
        executeIsolatedThermalPrint();
      } catch (err) {
        console.warn("Printing is not supported or blocked in this browser sandbox context:", err);
        setSelectedReceiptOrder(null);
      }
    }, 150);
  };

  // Check if an item is a pizza (used for unified printing)
  const isItemPizza = (it: any) => {
    if (!it) return false;
    if (it.type === "pizza_multi") return true;
    if (it.type === "simple") {
      const menuItem = it.menuItem;
      if (!menuItem) return false;
      const cat = categories.find(c => c.id === menuItem.categoryId);
      if (cat) {
        const catType = (cat.type || "").toLowerCase();
        const catName = (cat.name || "").toLowerCase();
        if (catType === "pizza" || catName.includes("pizza") || catName.includes("salgada") || catName.includes("doce")) return true;
      }
      if (menuItem.name?.toLowerCase().includes("pizza")) return true;
    }
    // Fallback for strings
    if (typeof it === "string") {
      return it.toLowerCase().includes("pizza");
    }
    return false;
  };
  const renderUniversalComandaMarkup = (orderInfo: {
    orderNumber: string | number;
    createdAt: Date | string | number;
    clientName?: string;
    orderType?: string;
    items: any[];
    observations?: string;
    isEstufa?: boolean;
    tableNumber?: string;
    total?: number;
    paymentMethod?: string;
    changeValue?: number;
    address?: {
      street?: string;
      number?: string;
      neighborhood?: string;
      reference?: string;
      phone?: string;
      clientName?: string;
    };
    isInteractiveBuilder?: boolean;
    deliveryFee?: number;
    discount?: number;
    subtotal?: number;
    couponCode?: string;
    assignedMotoboy?: string;
    isScheduled?: boolean;
    scheduledDate?: string;
    scheduledTime?: string;
  }, isKitchenCopyInput: boolean = false) => {
    const { 
      orderNumber, 
      createdAt, 
      clientName, 
      orderType, 
      items, 
      observations, 
      isEstufa, 
      tableNumber,
      total,
      paymentMethod,
      changeValue,
      address,
      isInteractiveBuilder,
      deliveryFee,
      discount,
      subtotal,
      couponCode,
      assignedMotoboy,
      isScheduled,
      scheduledDate,
      scheduledTime
    } = orderInfo;

    const finalDiscount = typeof discount === "number" ? discount : 0;
    const finalDeliveryFee = typeof deliveryFee === "number" ? deliveryFee : 0;

    const computedTotalFromItems = (items || []).reduce((sum: number, it: any) => {
      const p = typeof it.price === "number" ? it.price : (it.menuItem?.price || 0);
      const q = typeof it.quantity === "number" ? it.quantity : 1;
      return sum + (p * q);
    }, 0);

    const calculatedTotal = (typeof total === "number" && total > 0) ? total : Math.max(0, computedTotalFromItems + finalDeliveryFee - finalDiscount);
    const finalSubtotal = typeof subtotal === "number" ? subtotal : computedTotalFromItems;

    const isActualEstufa = isEstufa || orderType === "estufa";
    const otClean = String(orderType || "").toLowerCase();
    const nrClean = String(orderNumber || "").toLowerCase();
    const nameClean = String(clientName || "").toLowerCase();

    // Determine if the order belongs to Viagem (retirada), Mesa, or Estufa robustly, checking all clean indicators
    const isViagemOrMesaOrEstufa = 
      otClean.includes("retirada") || 
      otClean.includes("mesa") || 
      otClean.includes("estufa") ||
      otClean.includes("viagem") ||
      otClean.includes("balcao") ||
      isActualEstufa ||
      nrClean.includes("balcao") ||
      nrClean.includes("viagem") ||
      nrClean.includes("estufa") ||
      nameClean.includes("mesa") ||
      nameClean.includes("viagem") ||
      nameClean.includes("estufa") ||
      (address?.street?.toLowerCase()?.includes("mesa") || false) ||
      (address?.street?.toLowerCase()?.includes("viagem") || false) ||
      (address?.street?.toLowerCase()?.includes("estufa") || false) ||
      (address?.neighborhood?.toLowerCase()?.includes?.("mesa") || false) ||
      (address?.neighborhood?.toLowerCase()?.includes?.("viagem") || false) ||
      (address?.neighborhood?.toLowerCase()?.includes?.("estufa") || false) ||
      (address?.reference?.toLowerCase()?.includes?.("mesa") || false) ||
      (address?.reference?.toLowerCase()?.includes?.("balcão") || false) ||
      (address?.reference?.toLowerCase()?.includes?.("viagem") || false);

    // "no setor de pedidos para viagem e mesa e estufa queria que fosse como antes, com valores tambem e nome de cliente"
    // We override isKitchenCopy to false for these sectors, which returns the comanda to its fully featured print layout
    const isKitchenCopy = isKitchenCopyInput && !isViagemOrMesaOrEstufa;

    // Filter items to calculate quantity of anything NOT pizza (such as drinks, beers, sides etc.)
    const nonPizzaQty = items.reduce((sum: number, it: any) => {
      if (isItemPizza(it)) return sum;
      return sum + (it.quantity || 1);
    }, 0);

    let formattedDate = "";
    try {
      formattedDate = new Date(createdAt || new Date()).toLocaleString("pt-BR", {
        dateStyle: "short",
        timeStyle: "short"
      });
    } catch (e) {
      formattedDate = new Date().toLocaleString("pt-BR", {
        dateStyle: "short",
        timeStyle: "short"
      });
    }

    // Explicit requested titles:
    const headerTitle = isActualEstufa 
      ? "ESTUFA" 
      : orderType === "mesa" 
        ? "MESA" 
        : (orderType === "retirada" ? "VIAGEM" : "DELIVERY");

    const displayClientName = clientName || address?.clientName || "";
    const displayTableNumber = tableNumber || address?.number || "";

    // Load custom reorganizable blocks or fall back to default list
    const blocks = defaultComandaBlocks;

    return (
      <div className="relative text-black bg-white p-6 font-mono text-center select-text w-full">
        {/* Universal Large Circular Qty Badge for anything NOT pizza */}
        {nonPizzaQty > 0 && (
          <div 
            className="absolute top-2 right-4 w-16 h-16 rounded-full border-[5px] border-black text-black bg-white flex flex-col items-center justify-center font-sans z-10 select-none shadow-md"
            style={{
              fontWeight: 999,
              fontSize: "24px",
              lineHeight: "1.0"
            }}
            title="Quantidade de não-pizzas"
          >
            <span className="text-[9px] font-black tracking-widest text-zinc-800 uppercase leading-none mb-0.5">ITENS</span>
            <span className="leading-none font-black">{nonPizzaQty}</span>
          </div>
        )}

        {/* Dynamic block list rendering pipeline */}
        {blocks
          .filter((block: ComandaBlock) => block.visible !== false)
          .map((block: ComandaBlock) => {
            const scale = block.fontSizeScale || 1.0;
            const isHighlighted = block.highlight || false;

            switch (block.id) {
              case 'logo':
                // Removido cabeçalho/logotipo da loja para tornar a impressão física mais econômica e compacta conforme solicitado.
                // Mantém apenas a identificação de "ESTUFA" caso seja um pedido de reposição da estufa.
                if (isActualEstufa) {
                  return (
                    <div key="logo" className="text-center py-3 border-b border-black border-dashed mb-6">
                      <p className="font-sans font-black tracking-widest uppercase text-black" style={{ fontSize: `${38 * scale}px`, fontWeight: 999 }}>
                        ESTUFA
                      </p>
                    </div>
                  );
                }
                return null;

              case 'title':
                return (isActualEstufa || headerTitle || isKitchenCopy) && (
                  <div key="title" className="text-center my-4">
                    <p 
                      className="text-center font-black uppercase tracking-widest my-0 py-2 inline-block mx-auto"
                      style={{
                        fontSize: `${(isActualEstufa ? 54 : (headerTitle === "DELIVERY" ? 22 : 44)) * scale}px`,
                        fontWeight: 999,
                        lineHeight: "1.1",
                        backgroundColor: (isActualEstufa || isKitchenCopy || isHighlighted) ? "black" : "transparent",
                        color: (isActualEstufa || isKitchenCopy || isHighlighted) ? "white" : "black",
                        padding: (isActualEstufa || isKitchenCopy || isHighlighted) ? "8px 16px" : "4px 8px",
                        border: "4px solid black",
                        borderRadius: "4px",
                        marginBottom: "12px"
                      }}
                    >
                      {isKitchenCopy ? "VIA COZINHA" : (isActualEstufa ? "🔥 ESTUFA 🔥" : headerTitle)}
                    </p>
                  </div>
                );

              case 'date':
                return (
                  <p 
                    key="date"
                    className={`print-date-text text-center font-bold mt-4 mb-4 font-mono leading-relaxed ${isHighlighted ? "bg-black text-white px-3 py-1.5 inline-block border-2 border-black rounded" : ""}`} 
                    style={{ fontSize: `${(printSettings.itemFontSize || 14) * scale}px` }}
                  >
                    {formattedDate}
                  </p>
                );

              case 'order_info':
                return (
                  <div 
                    key="order_info" 
                    className={`print-order-info ${isHighlighted ? "bg-zinc-100 border-4 border-black p-4.5 my-4.5" : "border-t-2 border-b-2 border-black border-dashed"} text-center py-4 space-y-2.5 my-4 leading-relaxed`}
                  >
                    {orderNumber !== "BALCÃO" && orderNumber !== "VIAGEM" && (
                      isActualEstufa ? (
                        <p className="font-black uppercase tracking-wider text-center" style={{ fontSize: `${((printSettings.titleFontSize || 20) + 2) * scale}px` }}>
                          ESTUFA
                        </p>
                      ) : (
                        <p className="font-black uppercase tracking-wider" style={{ fontSize: `${((printSettings.titleFontSize || 20) + 3) * scale}px` }}>
                          Nº: {orderNumber}
                        </p>
                      )
                    )}
                    {displayClientName.toUpperCase() !== "REPOSIÇÃO DE ESTUFA" && (
                      <p className="font-extrabold uppercase tracking-wide" style={{ fontSize: `${(printSettings.headerFontSize || 17) * scale}px` }}>
                        CLIENTE: {displayClientName.trim() === "" ? "Não informado" : displayClientName}
                      </p>
                    )}
                    {isKitchenCopy && (
                      <p className="font-semibold uppercase" style={{ fontSize: `${((printSettings.headerFontSize || 17) - 2) * scale}px` }}>
                        ESTILO: {orderType === "mesa" ? "MESA (LOCAL)" : orderType === "retirada" ? "VIAGEM" : "DELIVERY"}
                      </p>
                    )}
                    {orderType === "mesa" && displayTableNumber && (
                      <p className="font-black uppercase bg-black text-white px-4 py-2 inline-block mx-auto mt-1.5 rounded" style={{ fontSize: `${(printSettings.headerFontSize || 17) * scale}px` }}>
                        MESA: {displayTableNumber}
                      </p>
                    )}
                    {isScheduled && (
                      <div className="border-4 border-black p-3.5 my-3 bg-white text-black text-center font-bold font-mono uppercase rounded-lg">
                        <span className="block font-black tracking-widest text-[11px] bg-black text-white px-2 py-1 rounded mb-1 inline-block">📅 INÍCIO PREPARO (ACEITE)</span>
                        <span className="block text-[19px] font-black">{scheduledDate} às {scheduledTime}</span>
                        <span className="block text-[9px] font-bold leading-tight mt-1 text-zinc-600 italic">Preparo agendado para este horário. Tempo de entrega padrão somado após início.</span>
                      </div>
                    )}
                  </div>
                );

              case 'items':
                return (
                  <div 
                    key="items" 
                    className={`${isHighlighted ? "border-4 border-black p-4 bg-zinc-50" : ""} space-y-6 my-5 text-center`}
                  >
                    {items.length === 0 ? (
                      <p className="text-zinc-400 text-sm italic py-4">Nenhum item selecionado</p>
                    ) : (
                      items.map((it, idx) => {
                        const checkPizza = isItemPizza(it);

                        if (!checkPizza) {
                          // Non-pizza item representation - compact size requested!
                           let name = "";
                           if (it.type === "combo") {
                             const flavorList = (it.flavors || []).map((f: any) => String(f?.name || f).toUpperCase()).join(" e ");
                             const comboTitle = formatDisplayName(it.menuItem?.name || it.comboName || "Combo", "cat_combos");
                             const borderLabel = it.border || it.selectedBorder || "S/ Borda";
                             const drinkLabel = formatDisplayName(it.drink || it.selectedDrink || "S/ Refri", "cat_refri");
                             name = `${comboTitle} (${it.targetSize || it.size || "40cm"}) - Pizza: ${flavorList || "Metade/Metade"} c/ ${borderLabel} - Refri: ${drinkLabel}`;
                           } else {
                             name = it.type === "simple" ? formatDisplayName(it.menuItem?.name || it.name || "Bebida/Extra", it.menuItem?.categoryId) : "Item Extra";
                           }
                          
                          // If it's cooking copy, build a thick bold border-filled block
                          if (isKitchenCopy) {
                            return (
                              <div key={idx} className="border-4 border-black p-3.5 my-3 bg-white text-black rounded-lg text-center flex flex-col items-center justify-center space-y-1">
                                <div className="w-10 h-10 rounded-full border-4 border-black bg-black text-white flex items-center justify-center font-bold text-base font-sans">
                                  {it.quantity}X
                                </div>
                                <p className="font-extrabold uppercase text-black leading-tight" style={{ fontSize: `${((printSettings.titleFontSize || 20) - 6) * scale}px` }}>
                                  {name}
                                </p>
                                {it.observations && (
                                  <p className="italic font-black text-black bg-zinc-100 p-0.5 inline-block border border-black" style={{ fontSize: `${((printSettings.itemFontSize || 14) - 2) * scale}px` }}>
                                    OBS: {it.observations.toUpperCase()}
                                  </p>
                                )}
                              </div>
                            );
                          } else {
                            const unitPrice = it.price !== undefined ? it.price : (it.menuItem?.price || 0);
                            const itemSubtotal = unitPrice * (it.quantity || 1);
                            return (
                              <div key={idx} className="print-non-pizza-row text-center py-2 border-b border-zinc-150 last:border-0 flex items-center justify-between gap-2.5 w-full">
                                <div className="text-left min-w-0 flex-grow">
                                  <p className="print-non-pizza-text font-extrabold uppercase text-zinc-900" style={{ fontSize: `${((printSettings.headerFontSize || 17) - 4) * scale}px` }}>
                                    • {it.quantity}x {name}
                                  </p>
                                  {it.observations && (
                                    <p className="print-non-pizza-obs italic font-black text-zinc-805 bg-zinc-100 p-0.5 inline-block rounded border border-zinc-300 mt-0.5" style={{ fontSize: `${((printSettings.itemFontSize || 14) - 2) * scale}px` }}>
                                      OBS: {it.observations.toUpperCase()}
                                    </p>
                                  )}
                                </div>
                                <div className="print-non-pizza-price text-right shrink-0 font-bold text-zinc-800 text-xs whitespace-nowrap">
                                  <span>R$ {unitPrice.toFixed(2)}</span>
                                  {it.quantity > 1 && (
                                    <span className="block text-[10px] text-zinc-500 font-medium font-sans">Subtotal: R$ {itemSubtotal.toFixed(2)}</span>
                                  )}
                                </div>
                                {isInteractiveBuilder && !it.isBuilderItem && (
                                  <div className="flex items-center gap-1 shrink-0 font-sans select-none">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        playSound("click");
                                        setPresencialCart(prev => {
                                          const next = [...prev];
                                          if (next[idx].quantity > 1) {
                                            next[idx] = { ...next[idx], quantity: next[idx].quantity - 1 };
                                          } else {
                                            return prev.filter((_, i) => i !== idx);
                                          }
                                          return next;
                                        });
                                      }}
                                      className="w-6 h-6 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 flex items-center justify-center font-black text-xs cursor-pointer border border-slate-350 shadow-sm"
                                      title="Diminuir"
                                    >
                                      -
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        playSound("click");
                                        setPresencialCart(prev => {
                                          const next = [...prev];
                                          next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
                                          return next;
                                        });
                                      }}
                                      className="w-6 h-6 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 flex items-center justify-center font-black text-xs cursor-pointer border border-slate-350 shadow-sm"
                                      title="Aumentar"
                                    >
                                      +
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (window.confirm(`Deseja remover ${name} do pedido?`)) {
                                          playSound("click");
                                          setPresencialCart(prev => prev.filter((_, i) => i !== idx));
                                        }
                                      }}
                                      className="w-6 h-6 rounded-full bg-red-50 hover:bg-red-100 text-red-600 flex items-center justify-center font-black text-xs cursor-pointer border border-red-200 shadow-sm ml-1"
                                      title="Remover"
                                    >
                                      ✕
                                    </button>
                                  </div>
                                )}
                              </div>
                            );
                          }
                        }

                        // Pizza representation (Big prominent circular size badge)
                        const flavorsArr = it.flavors || (it.menuItem ? [it.menuItem] : []);
                        const numFlavors = flavorsArr.length;

                        return (
                          <div key={idx} className="print-pizza-item py-5 border-b border-dashed border-zinc-350 last:border-0 text-left w-full mx-auto space-y-3.5">
                            {/* Pizza Header row */}
                            <div className="print-pizza-header flex justify-between items-start w-full">
                              <div className="print-pizza-header-left flex flex-col space-y-1">
                                <span className="print-pizza-title font-extrabold uppercase text-zinc-950" style={{ fontSize: `${((printSettings.headerFontSize || 17) + 3) * scale}px`, fontWeight: 999 }}>
                                  {it.quantity}X PIZZA
                                </span>
                                {!isKitchenCopy && !isActualEstufa && (
                                  <span className="print-pizza-price font-black text-zinc-950 font-mono text-base pt-0.5" style={{ fontSize: `${15 * scale}px` }}>
                                    R$ {((it.price || 0) * it.quantity).toFixed(2)}
                                  </span>
                                )}
                              </div>

                              {/* Highlighted circle for Pizza size */}
                              <div className="print-pizza-size-circle border-[6px] border-black rounded-full flex items-center justify-center font-black select-none shrink-0" style={{
                                width: `${75 * scale}px`,
                                height: `${75 * scale}px`,
                                minWidth: `${75 * scale}px`,
                                minHeight: `${75 * scale}px`,
                                borderWidth: '6px',
                                borderColor: 'black',
                                borderRadius: '9999px',
                              }}>
                                <span className="font-sans text-black font-extrabold text-center block leading-none" style={{ fontSize: `${24 * scale}px`, fontWeight: 1000 }}>
                                  {it.size === "30cm" ? "30" : "40"}
                                  <span className="cm-unit block text-[8px] tracking-tighter" style={{ fontSize: `${9 * scale}px`, marginTop: '1px' }}>CM</span>
                                </span>
                              </div>
                            </div>

                            {/* Pizza Flavors */}
                            <div className="print-pizza-flavors pl-4 space-y-3">
                              {(() => {
                                const grouped: { name: string; count: number }[] = [];
                                flavorsArr.forEach((fl: any) => {
                                  const rawName = typeof fl === "string" ? fl : (fl?.name || fl?.menuItem?.name || JSON.stringify(fl) || "SABOR");
                                  const name = String(rawName).toUpperCase();
                                  const existing = grouped.find(g => g.name === name);
                                  if (existing) {
                                    existing.count += 1;
                                  } else {
                                    grouped.push({ name, count: 1 });
                                  }
                                });
                                const totalParts = flavorsArr.length || 1;
                                return grouped.map((g, fIdx) => {
                                  const fraction = isActualEstufa 
                                    ? "1/1"
                                    : (g.count === totalParts ? "1/1" : `${g.count}/${totalParts}`);
                                  return (
                                    <div 
                                      key={fIdx} 
                                      className="print-flavor-item flex items-center justify-between text-left text-black font-sans py-3.5 border-b border-black/15 last:border-0"
                                      style={{ fontSize: `${((printSettings.itemFontSize || 14) + 6) * scale}px`, fontWeight: 999 }}
                                    >
                                      <span className="font-sans text-black uppercase tracking-widest leading-loose">
                                        <strong>• [ {fraction} ] {g.name}</strong>
                                      </span>
                                      
                                      {/* Interactive buttons visible only on screen (print hidden) */}
                                      {isInteractiveBuilder && (
                                        <div className="flex items-center gap-1 shrink-0 ml-2 font-sans select-none print:hidden">
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.preventDefault();
                                              e.stopPropagation();
                                              playSound("click");
                                              
                                              if (it.isBuilderItem) {
                                                setPizzaBuilderFlavors(prev => {
                                                  const iVal = prev.findIndex(f => f.toUpperCase() === g.name.toUpperCase());
                                                  if (iVal > -1) {
                                                    const copy = [...prev];
                                                    copy.splice(iVal, 1);
                                                    return copy;
                                                  }
                                                  return prev;
                                                });
                                              } else {
                                                setPresencialCart(prev => {
                                                  const next = [...prev];
                                                  if (!next[idx]) return prev;
                                                  const cartItem = { ...next[idx] };
                                                  if (cartItem.flavors) {
                                                    const fIdx = cartItem.flavors.findIndex((f: any) => {
                                                      const nameStr = (typeof f === "string" ? f : f.name || "").toUpperCase();
                                                      return nameStr === g.name.toUpperCase();
                                                    });
                                                    if (fIdx > -1) {
                                                      const nextFlavors = [...cartItem.flavors];
                                                      nextFlavors.splice(fIdx, 1);
                                                      if (nextFlavors.length === 0) {
                                                        return prev.filter((_, i) => i !== idx);
                                                      } else {
                                                        cartItem.flavors = nextFlavors;
                                                        const flavorNames = nextFlavors.map((f: any) => typeof f === "string" ? f : f.name);
                                                        const basePrice = calculatePresencialPizzaPrice(flavorNames, cartItem.size);
                                                        const borderPrice = cartItem.selectedBorderPrice || 0;
                                                        cartItem.price = basePrice + borderPrice;
                                                        next[idx] = cartItem;
                                                      }
                                                    }
                                                  }
                                                  return next;
                                                });
                                              }
                                            }}
                                            className="w-5 h-5 rounded border border-red-300 bg-red-50 text-red-650 hover:bg-red-100 flex items-center justify-center cursor-pointer text-[10px]"
                                            title="Remover porção"
                                          >
                                            -
                                          </button>
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.preventDefault();
                                              e.stopPropagation();
                                              playSound("click");
                                              
                                              if (it.isBuilderItem) {
                                                const limit = pizzaBuilderSize === "30cm" ? 2 : 3;
                                                if (pizzaBuilderFlavors.length >= limit) {
                                                  alert(`A pizza de ${pizzaBuilderSize} aceita no máximo ${limit} sabores!`);
                                                  return;
                                                }
                                                const originalName = pizzaBuilderFlavors.find(f => f.toUpperCase() === g.name.toUpperCase()) || g.name;
                                                setPizzaBuilderFlavors(prev => [...prev, originalName]);
                                              } else {
                                                setPresencialCart(prev => {
                                                  const next = [...prev];
                                                  if (!next[idx]) return prev;
                                                  const cartItem = { ...next[idx] };
                                                  if (cartItem.flavors) {
                                                    const limit = cartItem.size === "30cm" ? 2 : 3;
                                                    if (cartItem.flavors.length >= limit) {
                                                      alert(`A pizza de ${cartItem.size} aceita no máximo ${limit} sabores!`);
                                                      return prev;
                                                    }
                                                    const matchFl = cartItem.flavors.find((f: any) => {
                                                      const nameStr = (typeof f === "string" ? f : f.name || "").toUpperCase();
                                                      return nameStr === g.name.toUpperCase();
                                                    });
                                                    if (matchFl) {
                                                      cartItem.flavors = [...cartItem.flavors, matchFl];
                                                      const flavorNames = cartItem.flavors.map((f: any) => typeof f === "string" ? f : f.name);
                                                      const basePrice = calculatePresencialPizzaPrice(flavorNames, cartItem.size);
                                                      const borderPrice = cartItem.selectedBorderPrice || 0;
                                                      cartItem.price = basePrice + borderPrice;
                                                      next[idx] = cartItem;
                                                    }
                                                  }
                                                  return next;
                                                });
                                              }
                                            }}
                                            className="w-5 h-5 rounded border border-emerald-300 bg-emerald-50 text-emerald-650 hover:bg-emerald-100 flex items-center justify-center cursor-pointer text-[10px]"
                                            title="Adicionar porção"
                                          >
                                            +
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                  );
                                });
                              })()}
                            </div>

                            {/* Borda details highlighted inside a prominent box */}
                            {it.selectedBorder && it.selectedBorder !== "Sem Borda Recheada" && it.selectedBorder !== "Sem Borda" ? (
                              <div className="print-item-border-details my-3 border-4 border-black p-3 bg-white text-black text-center font-black rounded-lg w-full" style={{ fontSize: `${24 * scale}px` }}>
                                <span className="border-4 border-black px-4 py-1.5 inline-block font-sans bg-black text-white text-center font-black rounded uppercase tracking-widest mb-2" style={{ fontWeight: 1000, fontSize: `${26 * scale}px` }}>
                                  BORDA
                                </span>
                                <span className="block font-black text-black uppercase tracking-wider font-mono" style={{ fontSize: `${22 * scale}px`, fontWeight: 1000 }}>
                                  {it.selectedBorder.toUpperCase()} {it.selectedBorderPrice > 0 && `(+ R$ ${it.selectedBorderPrice.toFixed(2)})`}
                                </span>
                              </div>
                            ) : null}

                            {/* Observations */}
                            {it.observations && (
                              <p className="print-item-obs-details pl-4 uppercase tracking-tight font-black text-red-700 italic text-[11px]" style={{ fontSize: `${((printSettings.itemFontSize || 14) - 2) * scale}px` }}>
                                OBS: {it.observations.toUpperCase()}
                              </p>
                            )}

                            {/* Optional single unit price reference */}
                            {!isActualEstufa && !isKitchenCopy && (
                              <div className="print-item-unit-price pl-4 text-[10.5px] text-zinc-550 font-medium">
                                <span>Preço Unitário: R$ {(it.price || 0).toFixed(2)}</span>
                                {it.quantity > 1 && (
                                  <span className="ml-2 font-bold text-zinc-700">(R$ {((it.price || 0) * it.quantity).toFixed(2)} total)</span>
                                )}
                              </div>
                            )}

                            {/* On-screen only full item removal triggers */}
                            {isInteractiveBuilder && !it.isBuilderItem && (
                              <div className="pl-4 pt-1 print:hidden">
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (window.confirm(`Deseja remover esta pizza de ${it.size} do pedido?`)) {
                                      playSound("click");
                                      setPresencialCart(prev => prev.filter((_, i) => i !== idx));
                                    }
                                  }}
                                  className="text-[10px] text-red-650 hover:underline font-black uppercase cursor-pointer"
                                >
                                  REMOVER PIZZA DO PEDIDO ✕
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                );

              case 'observations':
                return observations && (
                  <div 
                    key="observations" 
                    className={`border-2 border-black p-4 text-center mt-6 font-black uppercase mx-auto max-w-[310px] bg-zinc-50 leading-relaxed ${isHighlighted ? "bg-black text-white border-dashed border-4 border-white" : ""}`} 
                    style={{ fontSize: `${((printSettings.itemFontSize || 14) + 0.5) * scale}px` }}
                  >
                    ⚠️ OBSERVAÇÃO GERAL:<br />
                    {observations.toUpperCase()}
                  </div>
                );

              case 'address':
                return (orderType === "entrega" || orderType === "delivery") && address && !isKitchenCopy && (
                  <div 
                    key="address" 
                    className="border-4 border-black bg-white p-4 text-left my-4 font-mono leading-relaxed space-y-3.5"
                    style={{ fontSize: `${(printSettings.itemFontSize || 14) * scale}px` }}
                  >
                    {/* PHONE NUMBER - VERY LARGE AND CLEAR (NO BLACK BG FOR COMPATIBILITY) */}
                    <div className="border-2 border-black p-2.5 bg-white text-black">
                      <p className="font-black" style={{ fontSize: `${20 * scale}px` }}>
                        📞 CONTATO: <span style={{ fontSize: `${24 * scale}px`, textDecoration: "underline" }}>{address.phone}</span>
                      </p>
                    </div>

                    {/* ADDRESS BLOCK */}
                    <div className="border-4 border-black p-3 space-y-2 bg-white text-black">
                      <p className="font-black uppercase tracking-wider text-center border-b-2 border-black pb-1.5" style={{ fontSize: `${12 * scale}px` }}>
                        📍 ENDEREÇO DE ENTREGA
                      </p>
                      
                      {/* STREET */}
                      <p className="font-black" style={{ fontSize: `${22 * scale}px`, lineHeight: "1.2" }}>
                        RUA: <span className="underline">{address.street?.toUpperCase()}</span>
                      </p>
                      
                      {/* NUMBER / APARTMENT */}
                      <div className="flex gap-4 items-center border-t-2 border-b-2 border-black py-2 my-2">
                        <p className="font-black" style={{ fontSize: `${26 * scale}px` }}>
                          Nº: <span className="border-2 border-black px-2 py-0.5">{address.number}</span>
                        </p>
                      </div>

                      {/* NEIGHBORHOOD */}
                      <p className="font-black" style={{ fontSize: `${18 * scale}px` }}>
                        BAIRRO: {address.neighborhood?.toUpperCase()}
                      </p>
                    </div>

                    {/* REFERENCE / APARTMENT / COMPLEMENT */}
                    {address.reference && (
                      <div className="border-2 border-black p-3 bg-white text-black">
                        <p className="font-bold uppercase text-[10px] text-zinc-600 tracking-wider">💡 APTO / COMPLEMENTO / REF:</p>
                        <p className="font-black leading-tight uppercase mt-1" style={{ fontSize: `${18 * scale}px` }}>
                          {address.reference.toUpperCase()}
                        </p>
                      </div>
                    )}

                    {assignedMotoboy && (
                      <p className="font-black text-[14px] text-black border-2 border-dashed border-black p-1.5 text-center">
                        👤 MOTOBOY: {assignedMotoboy.toUpperCase()}
                      </p>
                    )}
                  </div>
                );

              case 'totals':
                // Kitchen copy should NEVER display total as explicitly requested ("diminue... na via da cozinha, nao insira o valor")
                if (typeof calculatedTotal !== "number" || isKitchenCopy) return null;
                const isDeliveryOrder = orderType === "entrega" || orderType === "delivery";
                return (
                  <div 
                    key="totals" 
                    className="print-totals-block py-2 my-2 leading-relaxed text-center text-black font-mono w-full"
                  >
                    {/* TOTAL BOX (LEAVING ONLY THE TOTAL ON THE LEFT SIDE, REMOVED BLANK NOTES BOX, SUBTOTAL BREAKDOWN AND PAYMENT METHOD ACCORDING TO VISUAL INSTRUCTIONS) */}
                    <div className="print-final-total-box border-4 border-black rounded-xl p-3.5 bg-white text-black select-none mt-2">
                      <div className="flex items-center justify-between">
                        <span className="font-black text-[16px] uppercase">
                          {isDeliveryOrder ? "COBRAR DO CLIENTE:" : "TOTAL DO PEDIDO:"}
                        </span>
                        <span className="font-black text-[26px]" style={{ fontSize: `${26 * scale}px` }}>R$ {calculatedTotal.toFixed(2)}</span>
                      </div>
                    </div>

                    {paymentMethod === "dinheiro" && changeValue && changeValue > 0 ? (
                      <div className="border-2 border-black text-black p-2 rounded text-center mt-2 space-y-1">
                        <p className="font-black text-[12px]">💵 TROCO PARA: R$ {changeValue.toFixed(2)}</p>
                        <p className="font-black text-[13px] border-2 border-black py-0.5 inline-block px-3">RETORNAR TROCO: R$ {(changeValue - calculatedTotal).toFixed(2)}</p>
                      </div>
                    ) : null}
                  </div>
                );

              default:
                return null;
            }
          })}

        {/* Removed final cut lines / --- FINAL DE IMPRESSÃO --- as explicitly crossed out in user guidelines */}

        {/* Generous blank space for physical tear-off/cutting on thermal printers */}
        {!isActualEstufa && <div className="h-2 print:block hidden" />}
      </div>
    );
  };

  // Quick category submit
  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    onAddCategory({
      name: newCatName.trim(),
      type: newCatType,
      isAvailable: true
    });
    setNewCatName("");
    playSound("status-change");
  };

  // Quick menu item submit (or save edits)
  const handleSaveMenuItem = (e: React.FormEvent) => {
    e.preventDefault();
    
    const nameTrimmed = newItemName.trim();
    const nameLower = nameTrimmed.toLowerCase();
    const isExplicitDrinkName = nameLower.includes("coca") || nameLower.includes("guaraná") || nameLower.includes("guarana") || nameLower.includes("pepsi") || nameLower.includes("fanta") || nameLower.includes("sprite") || nameLower.includes("cini") || nameLower.includes("sukita") || nameLower.includes("schweppes") || nameLower.includes("refrigerante") || nameLower.includes("refri") || nameLower.includes("suco") || nameLower.includes("cerveja") || nameLower.includes("lata") || nameLower.includes("2l") || nameLower.includes("600ml") || nameLower.includes("1.5l") || nameLower.includes("água") || nameLower.includes("agua");

    let effectiveCatId = newItemCategoryId;
    if (!effectiveCatId) {
      if (cardapioFilter !== "all" && cardapioFilter !== "pizza") {
        const found = categories.find(c => c.id === cardapioFilter || c.id.includes(cardapioFilter) || c.name.toLowerCase().includes(cardapioFilter));
        if (found) effectiveCatId = found.id;
      }
      if (!effectiveCatId) {
        effectiveCatId = categories[0]?.id || "cat_salgada";
      }
    }

    const catObj = categories.find(c => c.id === effectiveCatId);
    const isPizza = catObj?.type === "pizza" || (catObj?.name || "").toLowerCase().includes("pizza");

    if (!nameTrimmed) {
      playSound("error");
      alert("Por favor preencha o Nome do produto.");
      return;
    }

    // Parse prices cleanly treating comma "18,00" as dot "18.00"
    const cleanedPriceStr = (newItemPrice || "").toString().replace(/[^\d.,]/g, "").replace(",", ".");
    let priceVal = parseFloat(cleanedPriceStr);

    if (!isPizza) {
      if (isNaN(priceVal) || priceVal <= 0) {
        playSound("error");
        alert("Insira um preço de Balcão válido maior do que zero (ex: 18,00).");
        return;
      }
    }

    const cleanedDeliveryPriceStr = (newItemDeliveryPrice || "").toString().replace(/[^\d.,]/g, "").replace(",", ".");
    let deliveryPriceNum = parseFloat(cleanedDeliveryPriceStr);
    if (isNaN(deliveryPriceNum) || deliveryPriceNum <= 0) {
      deliveryPriceNum = priceVal;
    }

    const drinkFallbackImage = "https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=500&auto=format&fit=crop&q=80";
    const pizzaFallbackImage = "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80";
    const imageUrl = newItemImage.trim() !== "" ? newItemImage.trim() : (isPizza ? pizzaFallbackImage : drinkFallbackImage);

    const isCombo = catObj?.id === "cat_combos" || 
                    (catObj?.name || "").toLowerCase().includes("combo") || 
                    (catObj?.name || "").toLowerCase().includes("promo");

    // Set pizza pricing defaults or custom values
    let calculatedFlavorType: "tradicional" | "promocional" | "especial" = "tradicional";
    
    const cleanedPrice30cmStr = (newItemPrice30cm || "").toString().replace(/[^\d.,]/g, "").replace(",", ".");
    let price30cmNum: number | undefined = parseFloat(cleanedPrice30cmStr);
    if (isNaN(price30cmNum) || price30cmNum <= 0) {
      price30cmNum = undefined;
    }

    if (isPizza) {
      calculatedFlavorType = (newItemFlavorType || "tradicional") as any;
      if (price30cmNum === undefined) {
        if (calculatedFlavorType === "promocional") {
          priceVal = pizzaCategoryPrices.promocional40cm ?? 44.90;
          price30cmNum = pizzaCategoryPrices.promocional30cm ?? 39.90;
        } else if (calculatedFlavorType === "especial") {
          priceVal = pizzaCategoryPrices.especial40cm ?? 69.90;
          price30cmNum = pizzaCategoryPrices.especial30cm ?? 56.90;
        } else {
          priceVal = pizzaCategoryPrices.tradicional40cm ?? 49.90;
          price30cmNum = pizzaCategoryPrices.tradicional30cm ?? 44.90;
        }
      }
    }

    const cleanedDeliveryPrice30cmStr = (newItemDeliveryPrice30cm || "").toString().replace(/[^\d.,]/g, "").replace(",", ".");
    let deliveryPrice30cmNum = parseFloat(cleanedDeliveryPrice30cmStr);
    if (isNaN(deliveryPrice30cmNum) || deliveryPrice30cmNum <= 0) {
      if (isPizza) {
        if (calculatedFlavorType === "promocional") {
          deliveryPrice30cmNum = pizzaCategoryPrices.promocional30cm ?? 39.90;
        } else if (calculatedFlavorType === "especial") {
          deliveryPrice30cmNum = pizzaCategoryPrices.especial30cm ?? 56.90;
        } else {
          deliveryPrice30cmNum = pizzaCategoryPrices.tradicional30cm ?? 44.90;
        }
      } else if (isCombo) {
        deliveryPrice30cmNum = price30cmNum || priceVal;
      } else {
        deliveryPrice30cmNum = priceVal;
      }
    }

    if (!isPizza) {
      if (isNaN(deliveryPriceNum) || deliveryPriceNum <= 0) {
        deliveryPriceNum = priceVal;
      }
      if (isCombo) {
        deliveryPrice30cmNum = price30cmNum || priceVal;
      }
    }

    if (editingMenuItemId) {
      // Find the existing one
      const existing = menuItems.find(i => i.id === editingMenuItemId);
      if (existing) {
        onUpdateMenuItem(editingMenuItemId, {
          ...existing,
          name: isPizza ? formatPizzaName(nameTrimmed) : nameTrimmed,
          description: newItemDescription.trim(),
          price: priceVal,
          deliveryPrice: deliveryPriceNum,
          categoryId: (isPizza && isSweetPizzaName(nameTrimmed)) ? "cat_doce" : effectiveCatId,
          image: imageUrl,
          isAvailable: existing.isAvailable !== undefined ? existing.isAvailable : true,
          flavorType: isPizza ? calculatedFlavorType : undefined,
          price30cm: isPizza ? (existing.price30cm || price30cmNum) : (isCombo ? price30cmNum : undefined),
          deliveryPrice30cm: (isPizza || isCombo) ? deliveryPrice30cmNum : undefined,
          ingredients: isPizza ? selectedNewItemIngredients : undefined,
          allowedFlavorCategories: newItemAllowedFlavorCategories,
          allowedSizes: newItemComboSizes,
          includedSodas: newItemIncludedSodas,
          includedBorders: newItemIncludedBorders,
          availableDays: newItemAvailableDays
        });
      }
      setEditingMenuItemId(null);
    } else {
      onAddMenuItem({
        name: isPizza ? formatPizzaName(nameTrimmed) : nameTrimmed,
        description: newItemDescription.trim(),
        price: priceVal,
        deliveryPrice: deliveryPriceNum,
        categoryId: (isPizza && isSweetPizzaName(nameTrimmed)) ? "cat_doce" : effectiveCatId,
        image: imageUrl,
        isAvailable: true,
        flavorType: isPizza ? calculatedFlavorType : undefined,
        price30cm: isPizza ? price30cmNum : (isCombo ? price30cmNum : undefined),
        deliveryPrice30cm: (isPizza || isCombo) ? deliveryPrice30cmNum : undefined,
        ingredients: isPizza ? selectedNewItemIngredients : undefined,
        allowedFlavorCategories: newItemAllowedFlavorCategories,
        allowedSizes: newItemComboSizes,
        includedSodas: newItemIncludedSodas,
        includedBorders: newItemIncludedBorders,
        availableDays: newItemAvailableDays
      });
    }

    // Reset fields
    setNewItemName("");
    setNewItemDescription("");
    setNewItemPrice("");
    setNewItemPrice30cm("");
    setNewItemImage("");
    setNewItemCategoryId("");
    setNewItemFlavorType("");
    setNewItemDeliveryPrice("");
    setNewItemDeliveryPrice30cm("");
    setSelectedNewItemIngredients([]);
    setNewItemAllowedFlavorCategories(["promocional", "tradicional", "especial"]);
    setNewItemComboSizes(["30cm", "40cm"]);
    setNewItemIncludedSodas([]);
    setNewItemIncludedBorders([]);
    setNewItemAvailableDays(["seg", "ter", "qua", "qui", "sex", "sab", "dom"]);
    playSound("status-change");
  };

  const handleEditItemClick = (item: MenuItem) => {
    setEditingMenuItemId(item.id);
    setNewItemName(item.name);
    setNewItemDescription(item.description);
    setNewItemPrice(item.price.toString());
    setNewItemPrice30cm(item.price30cm ? item.price30cm.toString() : "");
    setNewItemCategoryId(item.categoryId);
    setNewItemImage(item.image);
    setNewItemFlavorType(item.flavorType || "");
    setNewItemDeliveryPrice(item.deliveryPrice ? item.deliveryPrice.toString() : "");
    setNewItemDeliveryPrice30cm(item.deliveryPrice30cm ? item.deliveryPrice30cm.toString() : "");
    setSelectedNewItemIngredients(item.ingredients || []);
    setNewItemAllowedFlavorCategories(item.allowedFlavorCategories || ["promocional", "tradicional", "especial"]);
    setNewItemComboSizes(item.allowedSizes || ["30cm", "40cm"]);
    setNewItemIncludedSodas(item.includedSodas || []);
    setNewItemIncludedBorders(item.includedBorders || []);
    setNewItemAvailableDays(item.availableDays || ["seg", "ter", "qua", "qui", "sex", "sab", "dom"]);
    playSound("click");
  };

  const handleCancelEditItem = () => {
    setEditingMenuItemId(null);
    setNewItemName("");
    setNewItemDescription("");
    setNewItemPrice("");
    setNewItemImage("");
    setNewItemCategoryId("");
    setNewItemFlavorType("");
    setNewItemDeliveryPrice("");
    setNewItemDeliveryPrice30cm("");
    setSelectedNewItemIngredients([]);
    setNewItemAllowedFlavorCategories(["promocional", "tradicional", "especial"]);
    setNewItemComboSizes(["30cm", "40cm"]);
    setNewItemIncludedSodas([]);
    setNewItemIncludedBorders([]);
    setNewItemAvailableDays(["seg", "ter", "qua", "qui", "sex", "sab", "dom"]);
    playSound("click");
  };

  // Border saving
  const handleSaveBorder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBorderName.trim() || !newBorderPrice30cm || !newBorderPrice40cm) return;
    const price30 = parseFloat(newBorderPrice30cm.replace(",", "."));
    const price40 = parseFloat(newBorderPrice40cm.replace(",", "."));
    if (isNaN(price30) || isNaN(price40)) return;

    onAddBorder({
      name: newBorderName.trim(),
      price: price30,
      price30cm: price30,
      price40cm: price40,
      isAvailable: true
    });

    setNewBorderName("");
    setNewBorderPrice30cm("");
    setNewBorderPrice40cm("");
    playSound("status-change");
  };

  // Coupon saving
  const handleSaveCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCouponCode.trim()) return;
    
    // For free_delivery, free_border, free_item, or custom, we don't strictly require a value.
    const isValueRequired = newCouponType === "percentage" || newCouponType === "fixed";
    if (isValueRequired && !newCouponValue) {
      alert("Por favor, preencha o campo Dedução / Valor para este tipo de cupom.");
      return;
    }

    const val = newCouponValue ? parseFloat(newCouponValue.replace(",", ".")) : 0;
    if (isValueRequired && isNaN(val)) {
      alert("Por favor, insira um valor numérico válido para o desconto.");
      return;
    }

    const minV = newCouponMinVal ? parseFloat(newCouponMinVal.replace(",", ".")) : undefined;

    // Set a sensible fallback description based on type if empty
    let fallbackDesc = newCouponDesc.trim();
    if (!fallbackDesc) {
      if (newCouponType === "percentage") {
        fallbackDesc = `${val}% de desconto`;
      } else if (newCouponType === "fixed") {
        fallbackDesc = `R$ ${val.toFixed(2)} de desconto`;
      } else if (newCouponType === "free_delivery") {
        fallbackDesc = "Taxa de entrega grátis!";
      } else if (newCouponType === "free_border") {
        fallbackDesc = "Borda recheada grátis!";
      } else if (newCouponType === "free_item") {
        fallbackDesc = "Brinde especial grátis!";
      } else {
        fallbackDesc = "Desconto promocional ativo";
      }
    }

    onAddCoupon({
      code: newCouponCode.trim().toUpperCase(),
      discountType: newCouponType,
      value: isNaN(val) ? 0 : val,
      minOrderValue: isNaN(minV as number) ? undefined : minV,
      isActive: true,
      description: fallbackDesc,
      isScratchReward: newCouponIsScratchReward,
      isSingleUse: newCouponIsSingleUse
    });

    setNewCouponCode("");
    setNewCouponValue("");
    setNewCouponMinVal("");
    setNewCouponDesc("");
    setNewCouponIsScratchReward(false);
    setNewCouponIsSingleUse(true);
    playSound("status-change");
  };

  // Neighborhood saving
  const handleSaveNeighborhood = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNeighName.trim() || !newNeighFee) return;

    const feeNum = parseFloat(newNeighFee.replace(",", "."));
    if (isNaN(feeNum)) return;

    const distNum = parseFloat(newNeighDistance.replace(",", "."));

    onAddNeighborhood({
      name: newNeighName.trim(),
      fee: feeNum,
      deliveryTime: newNeighDeliveryTime || "30-45 min",
      isActive: newNeighIsActive,
      distanceKm: isNaN(distNum) ? 3.0 : distNum
    });

    setNewNeighName("");
    setNewNeighFee("");
    setNewNeighDeliveryTime("30-45 min");
    setNewNeighIsActive(true);
    setNewNeighDistance("3.0");
    playSound("status-change");
  };

  return (
    <div className="w-full flex flex-col gap-4">
      {/* GORGEOUS IN-APP FLOATING TOASTS (ADMIN) */}
      <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[9999] flex flex-col gap-2 w-full max-w-sm px-4 pointer-events-none">
        {toasts.map(t => (
          <div
            key={t.id}
            className={`pointer-events-auto p-4 rounded-xl shadow-2xl border flex items-start gap-2.5 animate-scale-in text-xs font-sans text-left transition-all duration-300 ${
              t.type === "success"
                ? "bg-slate-950/95 border-emerald-500/50 text-emerald-100 shadow-emerald-500/10"
                : t.type === "warning"
                ? "bg-slate-950/95 border-red-500/50 text-red-100 shadow-red-500/10"
                : "bg-slate-950/95 border-slate-800 text-slate-100 shadow-black/40"
            }`}
          >
            <div className="flex-grow">
              <p className="font-bold uppercase tracking-wider mb-0.5 text-[9px] text-slate-400">
                {t.type === "success" ? "✨ Notificação" : t.type === "warning" ? "⚠️ Alerta" : "ℹ️ Informativo"}
              </p>
              <p className="leading-relaxed whitespace-pre-line text-[11px] font-medium">{t.message}</p>
            </div>
            <button
              onClick={() => setToasts(prev => prev.filter(item => item.id !== t.id))}
              className="text-slate-500 hover:text-white transition font-mono font-bold text-xs p-0.5 cursor-pointer"
            >
              ✕
            </button>
          </div>
        ))}
      </div>

      {/* CUSTOM REFUSE ORDER MODAL (PREVENTS IFRAME PROMPT BLOCKS) */}
      {refuseOrderId && (
        <div className="fixed inset-0 bg-black/85 z-[9999] flex justify-center items-center p-4 animate-fade-in font-sans">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-md p-6 text-slate-100 flex flex-col space-y-4 shadow-2xl animate-scale-in">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <span className="text-sm font-black uppercase text-red-500 tracking-wider">🚫 Recusar / Cancelar Pedido</span>
              <button 
                onClick={() => { playSound("click"); setRefuseOrderId(null); }} 
                className="text-slate-400 hover:text-white font-mono text-sm p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="space-y-2 text-left">
              <p className="text-xs text-slate-400 font-semibold leading-relaxed">
                Insira o motivo da recusa ou cancelamento do pedido. O cliente será notificado instantaneamente com este motivo:
              </p>
              <textarea
                value={refuseReasonText}
                onChange={(e) => setRefuseReasonText(e.target.value)}
                placeholder="Ex: DIFICULDADES TÉCNICAS, PRODUTOS ESGOTADOS..."
                className="w-full bg-slate-800 text-white border border-slate-700 rounded-xl p-3 text-xs outline-none focus:border-red-500 h-24 font-bold uppercase resize-none"
              />
            </div>
            <div className="flex gap-2.5 justify-end font-bold">
              <button
                type="button"
                onClick={() => { playSound("click"); setRefuseOrderId(null); }}
                className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs px-4 py-2.5 rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  if (refuseReasonText.trim()) {
                    onCancelOrder(refuseOrderId, refuseReasonText.trim().toUpperCase());
                    playSound("error");
                    setRefuseOrderId(null);
                  } else {
                    alert("Por favor, preencha o motivo do cancelamento.");
                  }
                }}
                className="bg-red-600 hover:bg-red-500 text-white font-black text-xs px-5 py-2.5 rounded-xl cursor-pointer uppercase tracking-wider"
              >
                Confirmar Recusa
              </button>
            </div>
          </div>
        </div>
      )}

      {localOnlyMode && (
        <div className="w-full bg-gradient-to-r from-amber-500 via-red-600 to-amber-500 text-white p-4.5 rounded-2xl shadow-xl flex flex-col md:flex-row items-center justify-between gap-4 animate-pulse border-2 border-red-400">
          <div className="flex items-center gap-3 text-left">
            <span className="text-3xl shrink-0">⚠️</span>
            <div>
              <p className="font-extrabold text-sm uppercase tracking-wider text-yellow-300">MODO DE CONTINGÊNCIA LOCAL ATIVO (OFFLINE)</p>
              <p className="text-xs text-white leading-normal font-semibold mt-1">
                Seu painel está desconectado do banco de dados na Nuvem. Clientes reais estão enviando pedidos pelo celular, mas eles <strong>NÃO chegarão aqui</strong> até você reestabelecer a conexão!
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              playSound("click");
              localStorage.removeItem("pizza_contingency_local_only");
              localStorage.setItem("pizza_auto_contingency_disabled", "true");
              setLocalOnlyMode(false);
              alert("Reativando sincronização em Nuvem (Firebase)... A página será recarregada para puxar os pedidos dos clientes.");
              window.location.reload();
            }}
            className="bg-emerald-500 hover:bg-emerald-600 active:scale-95 text-white font-black text-xs px-5 py-3 rounded-xl shadow-lg transition cursor-pointer shrink-0 uppercase tracking-widest border border-emerald-400"
          >
            🔌 Reativar Sincronização Online Já
          </button>
        </div>
      )}

      <div id="admin-panel-root" translate="no" className={`notranslate w-full bg-slate-100 flex flex-col md:flex-row shadow-2xl rounded-2xl ${pdvOnly ? "overflow-visible md:h-auto" : "overflow-hidden md:h-[880px]"} border border-slate-300 font-sans`}>
      
      {/* LEFT SIDEBAR: WINDOW OS BANNER & SUBSECTIONS */}
      {!pdvOnly && (
        <div className={`w-full bg-slate-900 text-slate-100 flex flex-col justify-between shrink-0 transition-all duration-200 ${
          activeTab === "vendas_presenciais"
            ? (isBalcaoSidebarExpanded ? "md:w-64" : "md:w-16")
            : "md:w-64"
        }`}>
          {activeTab === "vendas_presenciais" ? (
            /* COLLAPSED SINGLE FUNCTION FOCUS SIDEBAR FOR BALCÃO */
            <div className="h-full flex flex-col justify-between">
              <div>
                {/* OS Title Header */}
                <div className="bg-slate-950 p-4 border-b border-slate-800 flex items-center justify-between">
                  {isBalcaoSidebarExpanded ? (
                    <div className="flex items-center gap-2">
                      <span className="h-6 w-6 rounded bg-emerald-600 flex items-center justify-center text-xs font-black text-white shadow-md">B</span>
                      <span className="font-mono text-[11px] font-bold tracking-tight text-slate-300">BALCÃO ACTIVE</span>
                    </div>
                  ) : (
                    <div className="flex justify-center w-full">
                      <span className="h-6 w-6 rounded bg-emerald-600 flex items-center justify-center text-xs font-black text-white shadow-md" title="Modo Balcão Ativo">B</span>
                    </div>
                  )}
                </div>

                {isBalcaoSidebarExpanded && (
                  <div className="p-4 bg-slate-950/40 text-slate-400 space-y-1.5 border-b border-slate-800/60 font-mono text-[10px]">
                    <p className="font-bold text-slate-200 text-xs">💻 MODO BALCÃO ATIVO</p>
                    <p>Operador: <span className="text-emerald-400 font-semibold">CAIXA LOCAL</span></p>
                    <p>Foco: <span className="text-slate-200 font-semibold">Vendas Presenciais</span></p>
                  </div>
                )}

                <div className="p-2 md:p-3 space-y-3 font-sans text-center flex flex-col items-center">
                  {isBalcaoSidebarExpanded && (
                    <h4 className="text-[10px] text-slate-500 font-black tracking-widest uppercase mb-1">Navegação</h4>
                  )}
                  
                  {isBalcaoSidebarExpanded ? (
                    <button
                      onClick={() => {
                        playSound("click");
                        setActiveTab("pedidos");
                      }}
                      className="w-full flex items-center justify-center gap-2 px-3 py-3 bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-lg hover:shadow-red-600/20 active:scale-95 cursor-pointer border border-red-500"
                    >
                      ⬅️ Voltar às Opções
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        playSound("click");
                        setActiveTab("pedidos");
                      }}
                      className="flex flex-col items-center justify-center bg-red-600 hover:bg-red-500 text-white rounded-xl py-3 px-1.5 font-black uppercase text-[9.5px] tracking-wider cursor-pointer border border-red-500 hover:border-red-400 active:scale-95 transition"
                      title="Voltar às Opções"
                    >
                      <span className="mb-1.5 text-xs">⬅️</span>
                      <span>V</span>
                      <span>O</span>
                      <span>L</span>
                      <span>T</span>
                      <span>A</span>
                      <span>R</span>
                    </button>
                  )}

                  {/* Toggle button to expand/minimize */}
                  <button
                    onClick={() => {
                      playSound("click");
                      setIsBalcaoSidebarExpanded(!isBalcaoSidebarExpanded);
                    }}
                    className="mt-4 p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-[10px] font-bold cursor-pointer flex items-center justify-center w-full"
                    title={isBalcaoSidebarExpanded ? "Minimizar Menu" : "Maximizar Menu"}
                  >
                    {isBalcaoSidebarExpanded ? "◀ Minimizar" : "▶"}
                  </button>
                </div>
              </div>

              {/* Collapsed Info label in footer */}
              {isBalcaoSidebarExpanded && (
                <div className="p-4 bg-slate-950 border-t border-slate-800 text-[10px] text-slate-400 font-mono space-y-1">
                  <p className="text-[9px] text-slate-500 leading-snug">Painéis recolhidos para um fluxo de balcão mais limpo e livre de distrações.</p>
                </div>
              )}
            </div>
          ) : (
            /* ORIGINAL FULL MENU SIDEBAR */
            <div className="h-full flex flex-col justify-between overflow-hidden">
              {/* OS Title Header (Pinned at top) */}
              <div className="bg-slate-950 p-4 border-b border-slate-800 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2">
                  <span className="h-6 w-6 rounded bg-red-600 flex items-center justify-center text-xs font-black text-white shadow-md">P</span>
                  <span className="font-mono text-[11px] font-bold tracking-tight text-slate-300">ADMIN-SYS v2.4</span>
                </div>
                <div className="flex gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-700 block"></span>
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-700 block"></span>
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500 block"></span>
                </div>
              </div>

              {/* Scrollable middle container */}
              <div className="flex-grow overflow-y-auto scrollbar-thin min-h-0">
                {/* Quick stats panel left */}
                <div className="p-4 bg-slate-950/40 text-slate-400 space-y-1.5 border-b border-slate-800/60 font-mono text-[10px]">
                  <p className="font-bold text-slate-200 text-xs">💻 DESKTOP MONITOR</p>
                  <p>Conexão Local: <span className="text-green-400 font-semibold">ONLINE [127.0.0.1]</span></p>
                  <p>Aguardando: <span className={`font-semibold ${dashboardStats.pendingCount > 0 ? "text-yellow-400 font-black animate-pulse" : "text-slate-400"}`}>{dashboardStats.pendingCount} Pedido(s)</span></p>
                  <p>Impressora: <span className="bg-green-800/60 border border-green-500 text-green-300 px-1.5 py-0.2 rounded font-bold text-[9px]">BEMATECH-OK</span></p>
                </div>

                {/* Menu Sections Navigation */}
                <div className="p-3 space-y-1">
                  <h4 className="text-[10px] text-slate-500 font-black tracking-widest uppercase px-3 py-1.5">Painéis de Fluxo</h4>
                  
                  <button
                    onClick={() => { playSound("click"); setActiveTab("pedidos"); }}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs font-bold transition flex items-center justify-between cursor-pointer ${
                      activeTab === "pedidos" ? "bg-red-600 text-white shadow" : "text-slate-300 hover:bg-slate-800"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <ShoppingBag className="w-4 h-4" /> Esteira de Pedidos
                    </span>
                    {dashboardStats.pendingCount > 0 && (
                      <span className="bg-yellow-400 text-slate-950 font-black text-[9px] px-1.5 py-0.5 rounded-full animate-pulse shrink-0">
                        {dashboardStats.pendingCount}
                      </span>
                    )}
                  </button>

                  <button
                    onClick={() => {
                      playSound("click");
                      setActiveTab("vendas_presenciais");
                      setPresencialType("retirada");
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs font-bold transition flex items-center justify-between cursor-pointer ${
                      activeTab === "vendas_presenciais" && presencialType === "retirada" ? "bg-red-600 text-white shadow" : "text-slate-300 hover:bg-slate-800"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Store className="w-4 h-4 text-emerald-400" /> Balcão
                    </span>
                    <span className="text-[8.5px] bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-normal px-1 md:px-1.5 py-0.2 rounded-full font-mono scale-95 shrink-0 font-bold">PDV LOCAL</span>
                  </button>

                  <button
                    onClick={() => { playSound("click"); setActiveTab("cardapio"); }}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                      activeTab === "cardapio" ? "bg-red-600 text-white shadow" : "text-slate-300 hover:bg-slate-800"
                    }`}
                  >
                    <Settings className="w-4 h-4" /> Gerenciador de Cardápio
                  </button>

                  <button
                    onClick={() => { playSound("click"); setActiveTab("motoboys"); }}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs font-bold transition flex items-center justify-between cursor-pointer ${
                      activeTab === "motoboys" ? "bg-red-600 text-white shadow" : "text-slate-300 hover:bg-slate-800"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Bike className="w-4 h-4 text-orange-400" /> Gestão de Motoboys
                    </span>
                    {orders.filter(o => o.status === "delivery").length > 0 && (
                      <span className="bg-orange-500 text-white font-mono text-[9px] px-1.5 py-0.5 rounded-full shrink-0 animate-pulse">
                        {orders.filter(o => o.status === "delivery").length} na rua
                      </span>
                    )}
                  </button>

                  <button
                    onClick={() => { playSound("click"); setActiveTab("bairros_cupons"); }}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                      activeTab === "bairros_cupons" ? "bg-red-600 text-white shadow" : "text-slate-300 hover:bg-slate-800"
                    }`}
                  >
                    <Tag className="w-4 h-4" /> Bairros & Cupons de Desconto
                  </button>

                  <button
                    onClick={() => { playSound("click"); setActiveTab("config_impressao"); }}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs font-bold transition flex items-center justify-between cursor-pointer ${
                      activeTab === "config_impressao" ? "bg-red-600 text-white shadow" : "text-slate-300 hover:bg-slate-800"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Volume2 className="w-4 h-4 text-emerald-400 animate-pulse" /> ALERTAS E IMPRESSÃO
                    </span>
                    <span className="text-[8.5px] bg-red-500/10 border border-red-500/20 text-red-400 font-normal px-1 py-0.2 rounded-full font-mono scale-95 shrink-0 font-bold animate-pulse">NOVO</span>
                  </button>

                  <button
                    onClick={() => { playSound("click"); setActiveTab("banco"); }}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs font-bold transition flex items-center justify-between cursor-pointer ${
                      activeTab === "banco" ? "bg-red-600 text-white shadow" : "text-slate-300 hover:bg-slate-800"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-emerald-400" /> Financeiro & Sincronização
                    </span>
                    <span className="text-[8px] bg-slate-500/20 border border-slate-500/30 text-slate-300 font-normal px-1.5 py-0.5 rounded-full font-mono scale-95 shrink-0 font-bold tracking-tight">HORÁRIOS</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => { playSound("click"); setIsAppInstallModalOpen(true); }}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs font-bold transition flex items-center justify-between cursor-pointer bg-gradient-to-r from-amber-500/20 to-red-600/20 hover:from-amber-500/30 hover:to-red-600/30 text-yellow-300 border border-amber-500/30 shadow mt-1"
                  >
                    <span className="flex items-center gap-2">
                      📱 Instalar App do Painel
                    </span>
                    <span className="text-[8.5px] bg-yellow-400 text-slate-950 font-extrabold px-1.5 py-0.5 rounded-full font-mono uppercase tracking-wider animate-pulse shrink-0">PWA</span>
                  </button>
                </div>

                {/* INTERACTIVE ESTIMATES CONTROLLERS & RANGE SLIDERS */}
                <div id="sidebar-time-controls" className="p-3 mx-3 mb-3 bg-slate-950/80 border border-slate-800 rounded-xl space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-yellow-500 font-extrabold uppercase tracking-wider flex items-center gap-1 font-mono">
                      ⏱️ Tempo do Site
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        playSound("click");
                        setIsSmartTimeOpen(!isSmartTimeOpen);
                      }}
                      className={`text-[8px] font-black uppercase px-1.5 py-0.5 rounded cursor-pointer transition-all ${
                        isSmartTimeOpen ? "bg-amber-500 text-slate-950 shadow" : "bg-slate-800 hover:bg-slate-705 text-slate-300"
                      }`}
                      title="Assistente de Tempo Inteligente"
                    >
                      🧙‍♂️ {isSmartTimeOpen ? "Ocultar IP" : "Fórmula IP"}
                    </button>
                  </div>

                  {isSmartTimeOpen ? (
                    <div className="space-y-1.5 bg-slate-900/60 p-2 rounded border border-slate-800/80 text-[10px] leading-snug">
                      <div className="flex justify-between items-center gap-1">
                        <span className="text-slate-400 text-[9px] font-bold">☀️ Clima:</span>
                        <select
                          value={smartWeather}
                          onChange={(e) => { playSound("click"); setSmartWeather(e.target.value as any); }}
                          className="bg-slate-950 text-white border border-slate-800 rounded px-1.5 py-0.5 text-[8.5px] outline-none"
                        >
                          <option value="sun">☀️ Sol/Limpo</option>
                          <option value="rainy">☔ Chovendo</option>
                        </select>
                      </div>
                      <div className="flex justify-between items-center gap-1">
                        <span className="text-slate-400 text-[9px] font-bold">🚦 Tráfego:</span>
                        <select
                          value={smartTraffic}
                          onChange={(e) => { playSound("click"); setSmartTraffic(e.target.value as any); }}
                          className="bg-slate-950 text-white border border-slate-800 rounded px-1.5 py-0.5 text-[8.5px] outline-none"
                        >
                          <option value="normal">🚗 Normal</option>
                          <option value="moderate">🚗 Moderado</option>
                          <option value="heavy">🚦 Intenso</option>
                        </select>
                      </div>
                      <div className="text-[8.5px] border-t border-slate-800 pt-1.5 mt-1 text-slate-400 space-y-0.5 font-mono">
                        <div className="flex justify-between">
                          <span>Cozinha:</span>
                          <span className="text-white font-bold">{smartSuggestion.activeKitchenOrders} itens</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Entregas:</span>
                          <span className="text-white font-bold">{smartSuggestion.activeDeliveryOrders} itens</span>
                        </div>
                        <div className="text-yellow-300 font-extrabold text-[9px] border-t border-slate-800 pt-1 mt-1 text-center bg-slate-950/40 py-1 rounded">
                          Gerado: {smartSuggestion.delivery} • {smartSuggestion.preparation}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          playSound("click");
                          if (onUpdateEstimates) {
                            onUpdateEstimates(smartSuggestion.delivery, smartSuggestion.preparation);
                          }
                          setIsSmartTimeOpen(false);
                        }}
                        className="w-full bg-yellow-500 hover:bg-yellow-400 text-slate-950 font-black py-1 rounded text-[8.5px] transition cursor-pointer mt-1 font-mono tracking-wider shadow animate-pulse"
                      >
                        APLICAR FÓRMULA
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="space-y-1">
                        <div className="flex justify-between items-center text-[9px]">
                          <span className="text-slate-400 font-bold uppercase">🛵 Entrega</span>
                          <span className="text-yellow-300 font-black font-mono text-[10px]">{deliveryTimeEstimate}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              playSound("click");
                              const currentVal = getDeliveryMinutes(deliveryTimeEstimate);
                              const newVal = Math.max(15, currentVal - 5);
                              handleDeliverySliderChange(newVal);
                            }}
                            className="bg-slate-800 hover:bg-slate-700 text-slate-300 w-5 h-5 rounded flex items-center justify-center font-bold text-xs select-none active:scale-95 transition cursor-pointer"
                            title="Diminuir 5 min"
                          >
                            -
                          </button>
                          <input
                            type="range"
                            min="15"
                            max="90"
                            step="5"
                            value={getDeliveryMinutes(deliveryTimeEstimate)}
                            onChange={(e) => {
                              const val = parseInt(e.target.value, 10);
                              handleDeliverySliderChange(val);
                            }}
                            className="w-full accent-red-600 h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              playSound("click");
                              const currentVal = getDeliveryMinutes(deliveryTimeEstimate);
                              const newVal = Math.min(90, currentVal + 5);
                              handleDeliverySliderChange(newVal);
                            }}
                            className="bg-slate-800 hover:bg-slate-700 text-slate-300 w-5 h-5 rounded flex items-center justify-center font-bold text-xs select-none active:scale-95 transition cursor-pointer"
                            title="Aumentar 5 min"
                          >
                            +
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="flex justify-between items-center text-[9px]">
                          <span className="text-slate-400 font-bold uppercase">🏪 Retirada</span>
                          <span className="text-yellow-300 font-black font-mono text-[10px]">{preparationTimeEstimate}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              playSound("click");
                              const currentVal = getPrepMinutes(preparationTimeEstimate);
                              const newVal = Math.max(5, currentVal - 5);
                              handlePrepSliderChange(newVal);
                            }}
                            className="bg-slate-800 hover:bg-slate-700 text-slate-300 w-5 h-5 rounded flex items-center justify-center font-bold text-xs select-none active:scale-95 transition cursor-pointer"
                            title="Diminuir 5 min"
                          >
                            -
                          </button>
                          <input
                            type="range"
                            min="5"
                            max="60"
                            step="5"
                            value={getPrepMinutes(preparationTimeEstimate)}
                            onChange={(e) => {
                              const val = parseInt(e.target.value, 10);
                              handlePrepSliderChange(val);
                            }}
                            className="w-full accent-amber-500 h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              playSound("click");
                              const currentVal = getPrepMinutes(preparationTimeEstimate);
                              const newVal = Math.min(60, currentVal + 5);
                              handlePrepSliderChange(newVal);
                            }}
                            className="bg-slate-800 hover:bg-slate-700 text-slate-300 w-5 h-5 rounded flex items-center justify-center font-bold text-xs select-none active:scale-95 transition cursor-pointer"
                            title="Aumentar 5 min"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* STORE STATUS CONTROLS (ABERTO/FECHADO) */}
                <div id="sidebar-status-controls" className="p-3 mx-3 mb-3 bg-slate-950/80 border border-slate-800 rounded-xl space-y-2.5">
                  <span className="text-[10px] text-yellow-500 font-extrabold uppercase tracking-wider flex items-center gap-1 font-mono">
                    🚦 STATUS DA LOJA
                  </span>
                  
                  {/* Delivery manual control */}
                  <div className="flex flex-col gap-1 border-t border-slate-800/80 pt-1.5 text-[10px]">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1">
                        🛵 Delivery
                      </span>
                      <span className={`text-[8.5px] font-black uppercase font-mono px-1.5 py-0.2 rounded leading-none ${isDeliveryOpen ? "text-green-400 bg-green-950/40" : "text-red-400 bg-red-950/40"}`}>
                        {isDeliveryOpen ? "🟢 Aberto" : "🔴 Fechado"}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1 mt-1 text-[8.5px] font-bold font-mono">
                      <button
                        type="button"
                        onClick={() => {
                          playSound("click");
                          onUpdateDeliveryManualOpen?.("auto");
                        }}
                        className={`py-1 rounded cursor-pointer text-center uppercase tracking-wider transition-all ${
                          deliveryManualOpen === "auto" || deliveryManualOpen === true
                            ? "bg-sky-600 text-white shadow-sm font-black"
                            : "bg-slate-900 text-slate-400 hover:bg-slate-850"
                        }`}
                      >
                        Auto
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playSound("click");
                          onUpdateDeliveryManualOpen?.("open");
                        }}
                        className={`py-1 rounded cursor-pointer text-center uppercase tracking-wider transition-all ${
                          deliveryManualOpen === "open"
                            ? "bg-green-600 text-white shadow-sm font-black"
                            : "bg-slate-900 text-slate-400 hover:bg-slate-850"
                        }`}
                      >
                        Abri
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playSound("click");
                          onUpdateDeliveryManualOpen?.("closed");
                        }}
                        className={`py-1 rounded cursor-pointer text-center uppercase tracking-wider transition-all ${
                          deliveryManualOpen === "closed" || deliveryManualOpen === false
                            ? "bg-red-600 text-white shadow-sm font-black"
                            : "bg-slate-900 text-slate-400 hover:bg-slate-850"
                        }`}
                      >
                        Fech
                      </button>
                    </div>
                  </div>

                  {/* Balcão manual control */}
                  <div className="flex flex-col gap-1 border-t border-slate-800/80 pt-1.5 text-[10px]">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1">
                        🏪 Balcão
                      </span>
                      <span className={`text-[8.5px] font-black uppercase font-mono px-1.5 py-0.2 rounded leading-none ${isBalcaoOpen ? "text-green-400 bg-green-950/40" : "text-red-400 bg-red-950/40"}`}>
                        {isBalcaoOpen ? "🟢 Aberto" : "🔴 Fechado"}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1 mt-1 text-[8.5px] font-bold font-mono">
                      <button
                        type="button"
                        onClick={() => {
                          playSound("click");
                          onUpdateBalcaoManualOpen?.("auto");
                        }}
                        className={`py-1 rounded cursor-pointer text-center uppercase tracking-wider transition-all ${
                          balcaoManualOpen === "auto" || balcaoManualOpen === true
                            ? "bg-sky-600 text-white shadow-sm font-black"
                            : "bg-slate-900 text-slate-400 hover:bg-slate-850"
                        }`}
                      >
                        Auto
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playSound("click");
                          onUpdateBalcaoManualOpen?.("open");
                        }}
                        className={`py-1 rounded cursor-pointer text-center uppercase tracking-wider transition-all ${
                          balcaoManualOpen === "open"
                            ? "bg-green-600 text-white shadow-sm font-black"
                            : "bg-slate-900 text-slate-400 hover:bg-slate-850"
                        }`}
                      >
                        Abri
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playSound("click");
                          onUpdateBalcaoManualOpen?.("closed");
                        }}
                        className={`py-1 rounded cursor-pointer text-center uppercase tracking-wider transition-all ${
                          balcaoManualOpen === "closed" || balcaoManualOpen === false
                            ? "bg-red-600 text-white shadow-sm font-black"
                            : "bg-slate-900 text-slate-400 hover:bg-slate-850"
                        }`}
                      >
                        Fech
                      </button>
                    </div>
                  </div>

                  {/* Apenas Retirada manual control */}
                  <div className="flex flex-col gap-1 border-t border-slate-800/80 pt-1.5 text-[10px]">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1">
                        🛍️ Apenas Retirada
                      </span>
                      <span className={`text-[8.5px] font-black uppercase font-mono px-1.5 py-0.2 rounded leading-none ${retiradaOnlyMode ? "text-amber-400 bg-amber-950/40" : "text-slate-500 bg-slate-900"}`}>
                        {retiradaOnlyMode ? "🟢 Ativo" : "⚪ Off"}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1 mt-1 text-[8.5px] font-bold font-mono">
                      <button
                        type="button"
                        onClick={() => {
                          playSound("click");
                          onUpdateRetiradaOnlyMode?.(true);
                        }}
                        className={`py-1 rounded cursor-pointer text-center uppercase tracking-wider transition-all ${
                          retiradaOnlyMode
                            ? "bg-amber-600 text-white shadow-sm font-black"
                            : "bg-slate-900 text-slate-400 hover:bg-slate-850"
                        }`}
                      >
                        Ativar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playSound("click");
                          onUpdateRetiradaOnlyMode?.(false);
                        }}
                        className={`py-1 rounded cursor-pointer text-center uppercase tracking-wider transition-all ${
                          !retiradaOnlyMode
                            ? "bg-slate-700 text-slate-300 shadow-sm font-black"
                            : "bg-slate-900 text-slate-400 hover:bg-slate-850"
                        }`}
                      >
                        Desativar
                      </button>
                    </div>
                  </div>

                  {/* Entrega Programada manual control */}
                  <div className="flex flex-col gap-1 border-t border-slate-800/80 pt-1.5 text-[10px]">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1">
                        📅 Entr. Programada
                      </span>
                      <span className={`text-[8.5px] font-black uppercase font-mono px-1.5 py-0.2 rounded leading-none ${scheduledDeliveryMode ? "text-sky-400 bg-sky-950/40" : "text-slate-500 bg-slate-900"}`}>
                        {scheduledDeliveryMode ? "🟢 Ativo" : "⚪ Off"}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1 mt-1 text-[8.5px] font-bold font-mono">
                      <button
                        type="button"
                        onClick={() => {
                          playSound("click");
                          onUpdateScheduledDeliveryMode?.(true);
                        }}
                        className={`py-1 rounded cursor-pointer text-center uppercase tracking-wider transition-all ${
                          scheduledDeliveryMode
                            ? "bg-sky-600 text-white shadow-sm font-black"
                            : "bg-slate-900 text-slate-400 hover:bg-slate-850"
                        }`}
                      >
                        Ativar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playSound("click");
                          onUpdateScheduledDeliveryMode?.(false);
                        }}
                        className={`py-1 rounded cursor-pointer text-center uppercase tracking-wider transition-all ${
                          !scheduledDeliveryMode
                            ? "bg-slate-700 text-slate-300 shadow-sm font-black"
                            : "bg-slate-900 text-slate-400 hover:bg-slate-850"
                        }`}
                      >
                        Desativar
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Info label in footer */}
              <div className="p-4 bg-slate-950 border-t border-slate-800 text-[10px] text-slate-500 font-mono space-y-1">
                <p>Uptime: 04:22:15</p>
                <p>Dispositivo: <span className="text-light-200">Terminal01_Windows</span></p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* RIGHT CONTENT WORKSPACE */}
      <div className="flex-grow flex flex-col min-w-0">
        
        {/* TOP HEADER BAR OF ADMIN PANEL */}
        <div className="bg-slate-900 border-b border-slate-800 p-3 px-4 flex flex-wrap items-center justify-between gap-3 text-white shrink-0 shadow-md">
          <div className="flex items-center gap-3">
            <span className="text-xl">🍕</span>
            <div>
              <h2 className="font-extrabold text-sm uppercase text-yellow-300 tracking-wider font-mono">
                Painel de Gestão - Pizza Bar
              </h2>
              <p className="text-[10px] text-slate-400 font-medium">
                Controle de Cozinha, Entregas, Balcão & Configurações
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                playSound("click");
                setIsAppInstallModalOpen(true);
              }}
              className="bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-slate-950 font-black text-xs px-3.5 py-2 rounded-xl transition shadow-lg flex items-center gap-1.5 border border-yellow-200 cursor-pointer animate-pulse"
            >
              <span>📱</span>
              <span>Instalar App do Painel</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playSound("click");
                window.open("/?mode=admin", "_blank");
              }}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs px-3 py-2 rounded-xl transition flex items-center gap-1 border border-slate-700 cursor-pointer"
              title="Abrir em uma nova janela para instalar o aplicativo no seu dispositivo"
            >
              <span>↗️</span>
              <span className="hidden sm:inline">Abrir em Nova Aba</span>
            </button>
          </div>
        </div>

        {/* Blinking notification banner for unacknowledged orders */}
        {unacknowledgedOrderIds.length > 0 && (
          <div className="bg-red-600 text-white px-4 py-3.5 shrink-0 flex flex-col sm:flex-row justify-between items-center gap-3 animate-pulse border-b border-red-700 shadow-xl z-20">
            <div className="flex items-center gap-2">
              <span className="text-xl">🚨</span>
              <div className="text-left">
                <p className="text-xs font-black uppercase tracking-wider">Novo(s) Pedido(s) Recebido(s)!</p>
                <p className="text-[10px] text-red-100 font-medium">Existem {unacknowledgedOrderIds.length} pedido(s) aguardando ciência. O som de alerta continuará tocando.</p>
              </div>
            </div>
            <button
              onClick={() => {
                playSound("click");
                setUnacknowledgedOrderIds([]);
              }}
              className="bg-white hover:bg-red-50 text-red-600 font-black text-xs px-4 py-2 rounded-xl shadow-sm transition active:scale-95 shrink-0 cursor-pointer"
            >
              Estou Ciente & Silenciar Alerta
            </button>
          </div>
        )}
        


        {/* MAIN BODY AREA AREA WITH CORRESPONDING TABS */}
        <div className="flex-grow p-4 min-h-0 overflow-y-auto">
          
          {/* ========================================================
              TAB 1: PEDIDOS / ESTEIRA DE PEDIDOS
              ======================================================== */}
          {activeTab === "pedidos" && (
            <div className="space-y-4 h-full flex flex-col w-full">
              {/* Subtab Selector */}
              <div className="flex flex-col sm:flex-row pb-1.5 justify-between items-start sm:items-center bg-slate-100 p-2 rounded-xl border border-slate-200 gap-2">
                <div className="flex gap-1.5">
                  <button
                    onClick={() => { playSound("click"); setPedidosSubTab("esteira"); }}
                    className={`px-3 py-1.5 text-[10px] font-black uppercase tracking-wider rounded-lg transition-all cursor-pointer ${
                      pedidosSubTab === "esteira" 
                        ? "bg-slate-900 text-white shadow" 
                        : "text-slate-600 hover:text-slate-800 hover:bg-slate-200"
                    }`}
                  >
                    Esteira de Pedidos Ativos
                  </button>
                  <button
                    onClick={() => { playSound("click"); setPedidosSubTab("historico"); }}
                    className={`px-3 py-1.5 text-[10px] font-black uppercase tracking-wider rounded-lg transition-all cursor-pointer ${
                      pedidosSubTab === "historico" 
                        ? "bg-slate-900 text-white shadow" 
                        : "text-slate-600 hover:text-slate-800 hover:bg-slate-200"
                    }`}
                  >
                    Histórico e Arquivo de Vendas
                  </button>
                  <button
                    onClick={() => { playSound("click"); setPedidosSubTab("motoboys_fluxo"); }}
                    className={`px-3 py-1.5 text-[10px] font-black uppercase tracking-wider rounded-lg transition-all cursor-pointer ${
                      pedidosSubTab === "motoboys_fluxo" 
                        ? "bg-red-600 text-white shadow" 
                        : "text-slate-600 hover:text-slate-800 hover:bg-slate-200"
                    }`}
                  >
                    Fluxo dos Motoboys
                  </button>
                </div>
                <div className="flex items-center gap-3">
                  {pedidosSubTab === "esteira" && (ordersByStatus.pending.length > 0 || ordersByStatus.preparing.length > 0 || ordersByStatus.delivery.length > 0) && (
                    <button
                      onClick={() => {
                        playSound("click");
                        setShowClearEsteiraModal(true);
                      }}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 text-[9.5px] font-extrabold uppercase tracking-widest bg-red-600 hover:bg-red-700 active:bg-red-800 text-white rounded-lg transition-all cursor-pointer shadow-md transform hover:scale-102 active:scale-98"
                      title="Limpar toda a esteira de pedidos ativos de uma vez"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Limpar Esteira
                    </button>
                  )}
                  <div className="text-[9.5px] text-slate-500 font-mono italic pr-2 font-bold flex items-center gap-1">
                    <span>{pedidosSubTab === "esteira" ? "Fluxo de Entrega em Tempo Real" : pedidosSubTab === "historico" ? "Pedidos Concluídos / Arquivados" : "Painel de Entregas e Repasses de Motoboys"}</span>
                  </div>
                </div>
              </div>

              {pedidosSubTab === "esteira" && (
                <div className="grid grid-cols-1 lg:grid-cols-11 gap-4 h-full min-h-[450px]">
              
              {/* Pipeline Col 1: Novos Pedidos */}
              <div className="lg:col-span-2 bg-red-50/50 p-3 rounded-xl border border-red-100 flex flex-col h-full">
                <div className="flex items-center justify-between border-b border-red-200 pb-2 mb-3">
                  <h3 className="text-xs font-black text-red-700 uppercase tracking-wider flex items-center gap-1">
                    Novos Pedidos ({ordersByStatus.pending.length})
                  </h3>
                  {ordersByStatus.pending.length > 0 && (
                    <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-ping"></span>
                  )}
                </div>

                <div className="space-y-3 flex-grow overflow-y-auto pr-1">
                  {ordersByStatus.pending.length === 0 ? (
                    <div className="text-slate-400 text-center py-8 text-xs font-mono">Sem pedidos pendentes...</div>
                  ) : (
                    ordersByStatus.pending.map(order => (
                      <div 
                        key={order.id} 
                        onClick={() => setSelectedReceiptOrder(order)}
                        className={`bg-white rounded-xl p-3 border-2 transition cursor-pointer hover:shadow-lg ${selectedReceiptOrder?.id === order.id ? 'border-amber-400 ring-2 ring-amber-100 shadow-lg' : 'border-red-500 shadow-md'}`}
                      >
                        {unacknowledgedOrderIds.includes(order.id) && (
                          <div className="bg-red-600 text-white p-2.5 rounded-lg mb-3 animate-pulse border border-red-700 shadow text-left space-y-1.5 z-20">
                            <p className="text-[10.5px] font-black uppercase tracking-wider flex items-center gap-1">🚨 NOVO PEDIDO RECEBIDO!</p>
                            <p className="text-[9.5px] text-red-100 leading-snug">Este pedido aguarda sua ciência. O som de alerta continua tocando.</p>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                playSound("click");
                                setUnacknowledgedOrderIds(prev => prev.filter(id => id !== order.id));
                              }}
                              className="w-full bg-white hover:bg-red-50 text-red-600 font-black text-[9px] uppercase py-1 px-1.5 rounded transition active:scale-95 cursor-pointer text-center"
                            >
                              Estou Ciente e Silenciar Alerta
                            </button>
                          </div>
                        )}
                        <div className="flex justify-between items-center font-black text-xs text-slate-900 border-b border-slate-100 pb-1.5 mb-2">
                          <div className="flex flex-col gap-1">
                            <span className="bg-red-100 text-red-800 px-1.5 py-0.5 rounded font-mono w-fit">#{order.orderNumber}</span>
                            {(() => {
                              if (order.orderType === "estufa") {
                                return <span className="bg-amber-500 text-slate-950 font-black text-[8.5px] px-1.5 py-0.5 rounded uppercase border border-amber-400 w-fit">🔥 Estufa</span>;
                              }
                              const isMes = order.orderType === "mesa" || (order.address?.neighborhood || "").toLowerCase().includes("mesa") || (order.address?.street || "").toLowerCase().includes("mesa");
                              const isRet = order.orderType === "retirada" || (order.address?.neighborhood || "").toLowerCase().includes("retirada") || (order.address?.street || "").toLowerCase().includes("retirada");
                              if (isMes) {
                                const tbl = order.address?.number && order.address?.number !== "N/A" ? `Mesa ${order.address?.number}` : "Na Mesa";
                                return <span className="bg-teal-100 text-teal-850 font-extrabold text-[8.5px] px-1 py-0.2 rounded uppercase border border-teal-305 w-fit">Mesa {tbl}</span>;
                              }
                              if (isRet) {
                                return <span className="bg-amber-100 text-amber-800 font-extrabold text-[8.5px] px-1 py-0.2 rounded uppercase border border-amber-300 w-fit">Balcão</span>;
                              }
                              return <span className="bg-blue-105 bg-blue-100 text-blue-800 font-extrabold text-[8.5px] px-1 py-0.2 rounded uppercase border border-blue-300 w-fit">Entrega</span>;
                            })()}
                            {order.isScheduled && (
                              <span className="bg-sky-100 text-sky-850 font-extrabold text-[8.5px] px-1.5 py-0.5 rounded uppercase border border-sky-300 w-fit animate-pulse">
                                📅 PREPARAR ÀS: {order.scheduledDate} - {order.scheduledTime}
                              </span>
                            )}
                          </div>
                          <span className="text-red-600">R$ {order.total.toFixed(2)}</span>
                        </div>

                        {/* Order details items */}
                        <div className="space-y-1 mb-3">
                          {order.items.map((item, idx) => (
                            <div key={item.id || idx} className="text-[11px] text-slate-700 font-mono">
                              {item.type === "simple" ? (
                                <span>{item.quantity}x {formatDisplayName(item.menuItem?.name || item.name || "", item.menuItem?.categoryId)} {item.menuItem?.category === "pizza" ? "- M" : ""}</span>
                              ) : (
                                <div>
                                  <span className="font-bold">{item.quantity}x Pizza {item.size === "30cm" ? "30 cm(Méd.)" : "40 cm(Fam.)"}:</span>
                                  <ul className="pl-2 border-l border-slate-200 text-[10px] text-slate-500 font-sans italic">
                                    {(() => {
                                      const grouped: { name: string; count: number }[] = [];
                                      item.flavors?.forEach((fl: any) => {
                                        const name = fl.name || fl;
                                        const existing = grouped.find(g => g.name === name);
                                        if (existing) {
                                          existing.count += 1;
                                        } else {
                                          grouped.push({ name, count: 1 });
                                        }
                                      });
                                      const totalParts = item.flavors?.length || 1;
                                      return grouped.map((g, fIdx) => {
                                        const fraction = g.count === totalParts ? "1/1" : `${g.count}/${totalParts}`;
                                        return (
                                          <li key={fIdx}>• ({fraction}) {formatDisplayName(g.name)}</li>
                                        );
                                      });
                                    })()}
                                  </ul>
                                </div>
                              )}
                              {item.selectedBorder && item.selectedBorder !== "Sem Borda Recheada" && item.selectedBorder !== "Sem Borda" && (
                                <p className="text-[11.5px] text-red-600 font-extrabold bg-red-50 border border-red-200 px-1.5 py-0.5 rounded mt-1 uppercase">🚨 BORDA: {item.selectedBorder.toUpperCase()}</p>
                              )}
                            </div>
                          ))}
                        </div>

                        <div className="bg-slate-50 p-2 rounded text-[10px] text-slate-500 leading-tight mb-3">
                          <p className="font-semibold text-slate-705 text-slate-700"><strong>Cliente:</strong> {order.address?.clientName || order.clientName || "Não informado"}</p>
                          {(() => {
                            const phoneNum = order.phone || order.address?.phone;
                            if (!phoneNum) return null;
                            return (
                              <p className="font-bold text-slate-800 my-1 flex items-center gap-1 font-sans">
                                <strong>WhatsApp:</strong>{" "}
                                <a 
                                  href={`https://wa.me/55${phoneNum.replace(/\D/g, "")}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="text-emerald-600 hover:text-emerald-700 hover:underline flex items-center gap-1 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-250 font-black font-sans"
                                >
                                  💬 {phoneNum}
                                </a>
                              </p>
                            );
                          })()}
                          <p className="font-semibold text-slate-705 text-slate-700"><strong>Endereço:</strong> {order.address?.street || "Balcão (Consumo Local)"}, {order.address?.number || ""}</p>
                          <p><strong>Bairro:</strong> {order.address?.neighborhood || ""}</p>
                          {order.address?.reference && <p className="italic text-slate-400">Ref: {order.address?.reference}</p>}
                          <p className="mt-0.5 font-bold text-slate-600"><strong>Data/Hora:</strong> {order.createdAt ? new Date(order.createdAt).toLocaleString("pt-BR") : ""}</p>
                          <p className="mt-1 text-slate-900 border-t border-slate-100 pt-1 font-bold">Pgto: {order.paymentMethod?.toUpperCase() || "PIX"}</p>
                          {order.changeValue && <p className="text-red-600 font-bold">Troco p/ R$ {order.changeValue.toFixed(2)}</p>}
                        </div>

                        {/* Imprimir comandos directly from the card */}
                        <div className="grid grid-cols-2 gap-1.5 mb-2.5 mt-1 select-none">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handlePhysicalPrint(order, "cozinha");
                            }}
                            className="bg-red-50 hover:bg-red-100 text-red-700 text-[9px] font-black py-1.5 px-2 rounded-lg border border-red-200 uppercase transition flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Printer className="w-3 h-3" /> Cozinha
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handlePhysicalPrint(order, "motoboy");
                            }}
                            className="bg-slate-50 hover:bg-slate-100 text-slate-800 text-[9px] font-black py-1.5 px-2 rounded-lg border border-slate-300 uppercase tracking-tight transition flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Printer className="w-3 h-3 text-amber-500" /> Motoboy
                          </button>
                        </div>

                        {/* Action buttons */}
                        <div className="grid grid-cols-2 gap-1.5 text-[10px] font-bold">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onUpdateOrderStatus(order.id, "preparing");
                              playSound("status-change");
                            }}
                            className="bg-green-600 hover:bg-green-700 text-white rounded py-1.5 uppercase transition shrink-0 cursor-pointer text-center font-black"
                          >
                            {(order.orderType === "mesa" || order.orderType === "retirada") ? "ACEITAR PEDIDO" : "ACEITAR E PREPARAR"}
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setRefuseOrderId(order.id);
                              setRefuseReasonText("DIFICULDADES TÉCNICAS");
                              playSound("click");
                            }}
                            className="bg-slate-200 hover:bg-slate-300 text-slate-700 rounded py-1.5 uppercase transition shrink-0 cursor-pointer text-center"
                          >
                            Recusar
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Pipeline Col 2: Na Produção */}
              <div className="lg:col-span-2 bg-orange-50/50 p-3 rounded-xl border border-orange-100 flex flex-col h-full">
                <div className="border-b border-orange-200 pb-2 mb-3">
                  <h3 className="text-xs font-black text-orange-800 uppercase tracking-wider flex items-center gap-1">
                    Na Produção ({ordersByStatus.preparing.length})
                  </h3>
                </div>

                <div className="space-y-3 flex-grow overflow-y-auto pr-1">
                  {ordersByStatus.preparing.length === 0 ? (
                    <div className="text-slate-400 text-center py-8 text-xs font-mono">Produção vazia...</div>
                  ) : (
                    ordersByStatus.preparing.map(order => (
                      <div 
                        key={order.id} 
                        onClick={() => setSelectedReceiptOrder(order)}
                        className={`bg-white rounded-xl p-3 border transition cursor-pointer hover:shadow-md ${selectedReceiptOrder?.id === order.id ? 'border-orange-500 ring-2 ring-orange-100 shadow' : 'border-orange-200 shadow-xs'}`}
                      >
                        {unacknowledgedOrderIds.includes(order.id) && (
                          <div className="bg-red-600 text-white p-2.5 rounded-lg mb-3 animate-pulse border border-red-700 shadow text-left space-y-1.5 z-20">
                            <p className="text-[10.5px] font-black uppercase tracking-wider flex items-center gap-1">🚨 NOVO PEDIDO RECEBIDO!</p>
                            <p className="text-[9.5px] text-red-100 leading-snug">Este pedido aguarda sua ciência. O som de alerta continua tocando.</p>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                playSound("click");
                                setUnacknowledgedOrderIds(prev => prev.filter(id => id !== order.id));
                              }}
                              className="w-full bg-white hover:bg-red-50 text-red-600 font-black text-[9px] uppercase py-1 px-1.5 rounded transition active:scale-95 cursor-pointer text-center"
                            >
                              Estou Ciente e Silenciar Alerta
                            </button>
                          </div>
                        )}
                        <div className="flex justify-between items-center font-bold text-xs text-slate-950 border-b border-slate-50 pb-1 mb-2">
                          <div className="flex flex-col gap-1">
                            <span className="bg-orange-100 text-orange-800 px-1.5 py-0.5 rounded font-mono w-fit">#{order.orderNumber}</span>
                            {(() => {
                              if (order.orderType === "estufa") {
                                return <span className="bg-amber-500 text-slate-950 font-black text-[8.5px] px-1.5 py-0.5 rounded uppercase border border-amber-400 w-fit font-sans">🔥 Estufa</span>;
                              }
                              const isMes = order.orderType === "mesa" || (order.address?.neighborhood || "").toLowerCase().includes("mesa") || (order.address?.street || "").toLowerCase().includes("mesa");
                              const isRet = order.orderType === "retirada" || (order.address?.neighborhood || "").toLowerCase().includes("retirada") || (order.address?.street || "").toLowerCase().includes("retirada");
                              if (isMes) {
                                const tbl = order.address?.number && order.address?.number !== "N/A" ? `Mesa ${order.address?.number}` : "Na Mesa";
                                return <span className="bg-teal-100 text-teal-850 font-extrabold text-[8.5px] px-1 py-0.2 rounded uppercase border border-teal-305 w-fit font-sans">🍽️ {tbl}</span>;
                              }
                              if (isRet) {
                                return <span className="bg-amber-100 text-amber-800 font-extrabold text-[8.5px] px-1 py-0.2 rounded uppercase border border-amber-305 w-fit font-sans">🏪 Balcão</span>;
                              }
                              return <span className="bg-blue-100 text-blue-800 font-extrabold text-[8.5px] px-1 py-0.2 rounded uppercase border border-blue-300 w-fit font-sans">🏍️ Entrega</span>;
                            })()}
                          </div>
                          <span>R$ {order.total.toFixed(2)}</span>
                        </div>

                        {/* Order details items */}
                        <div className="space-y-1 mb-2">
                          {order.items.map((item, idx) => (
                            <div key={item.id || idx} className="text-[11px] text-slate-705 font-mono">
                              {item.type === "simple" ? (
                                <span>{item.quantity}x {formatDisplayName(item.menuItem?.name || item.name || "", item.menuItem?.categoryId)} {item.menuItem?.category === "pizza" ? "- M" : ""}</span>
                              ) : (
                                <div>
                                  <span className="font-bold">{item.quantity}x Pizza {item.size === "30cm" ? "30 cm(Méd.)" : "40 cm(Fam.)"}:</span>
                                  <ul className="pl-2 border-l border-slate-200 text-[10px] text-slate-500 font-sans italic">
                                    {(() => {
                                      const grouped: { name: string; count: number }[] = [];
                                      item.flavors?.forEach((fl: any) => {
                                        const name = fl.name || fl;
                                        const existing = grouped.find(g => g.name === name);
                                        if (existing) {
                                          existing.count += 1;
                                        } else {
                                          grouped.push({ name, count: 1 });
                                        }
                                      });
                                      const totalParts = item.flavors?.length || 1;
                                      return grouped.map((g, fIdx) => {
                                        const fraction = g.count === totalParts ? "1/1" : `${g.count}/${totalParts}`;
                                        return (
                                          <li key={fIdx}>• ({fraction}) {formatDisplayName(g.name)}</li>
                                        );
                                      });
                                    })()}
                                  </ul>
                                </div>
                              )}
                              {item.selectedBorder && item.selectedBorder !== "Sem Borda Recheada" && item.selectedBorder !== "Sem Borda" && (
                                <p className="text-[11.5px] text-red-600 font-extrabold bg-red-50 border border-red-200 px-1.5 py-0.5 rounded mt-1 uppercase">🚨 BORDA: {item.selectedBorder.toUpperCase()}</p>
                              )}
                            </div>
                          ))}
                        </div>

                        <div className="bg-slate-50 p-1.5 rounded text-[10px] text-slate-500 mb-2 font-mono space-y-0.5">
                          <p><strong>Cliente:</strong> {order.address?.clientName || order.clientName || "Não informado"}</p>
                          {(() => {
                            const phoneNum = order.phone || order.address?.phone;
                            if (!phoneNum) return null;
                            return (
                              <p className="font-bold text-slate-800 my-1 flex items-center gap-1 font-sans">
                                <strong>WhatsApp:</strong>{" "}
                                <a 
                                  href={`https://wa.me/55${phoneNum.replace(/\D/g, "")}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="text-emerald-600 hover:text-emerald-700 hover:underline flex items-center gap-1 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-250 font-black font-sans"
                                >
                                  💬 {phoneNum}
                                </a>
                              </p>
                            );
                          })()}
                          <p><strong>Data/Hora:</strong> {order.createdAt ? new Date(order.createdAt).toLocaleString("pt-BR") : ""}</p>
                        </div>

                        {/* Motoboy Assignment Area (Hidden if Pickup or Mesa) */}
                        {(() => {
                          const isRet = order.orderType === "retirada" || (order.address?.neighborhood || "").toLowerCase().includes("retirada") || (order.address?.street || "").toLowerCase().includes("retirada");
                          const isMes = order.orderType === "mesa" || (order.address?.neighborhood || "").toLowerCase().includes("mesa") || (order.address?.street || "").toLowerCase().includes("mesa");
                          if (isRet || isMes) return null;
                          return (
                            <div className="bg-slate-50 p-1.5 rounded text-[10px] text-slate-600 mb-2 font-mono border border-slate-100 flex flex-col gap-1">
                              <label className="font-bold text-slate-500 text-[9px] uppercase tracking-wider block">🚚 Delegar Entregador:</label>
                              <div className="flex gap-1.5">
                                <select
                                  value={order.assignedMotoboy || ""}
                                  onChange={(e) => {
                                    if (onAssignMotoboy) {
                                      onAssignMotoboy(order.id, e.target.value ? e.target.value : undefined);
                                      playSound("click");
                                    }
                                  }}
                                  className="flex-grow bg-white border border-slate-200 rounded px-1.5 py-0.5 text-[9.5px] outline-none font-sans"
                                >
                                  <option value="">A escolher...</option>
                                  {motoboys.map(m => (
                                    <option key={m} value={m}>{m}</option>
                                  ))}
                                  {motoboys.length === 0 && (
                                    <>
                                      <option value="Manoel">Manoel (Giro Rápido)</option>
                                      <option value="Cleiton">Cleiton (Rodas de Aço)</option>
                                      <option value="Everton">Everton (Foguete Curitiba)</option>
                                      <option value="Sandro">Sandro (A Jato)</option>
                                      <option value="Raimundo">Raimundo (Asa Branca)</option>
                                    </>
                                  )}
                                </select>
                              </div>
                            </div>
                          );
                        })()}

                        {/* Imprimir comandos directly from the card */}
                        <div className="grid grid-cols-2 gap-1.5 mb-2.5 mt-1 select-none">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handlePhysicalPrint(order, "cozinha");
                            }}
                            className="bg-red-50 hover:bg-red-100 text-red-700 text-[9px] font-black py-1.5 px-2 rounded-lg border border-red-200 uppercase transition flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Printer className="w-3 h-3" /> Cozinha
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handlePhysicalPrint(order, "motoboy");
                            }}
                            className="bg-slate-50 hover:bg-slate-100 text-slate-800 text-[9px] font-black py-1.5 px-2 rounded-lg border border-slate-300 uppercase tracking-tight transition flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Printer className="w-3 h-3 text-amber-500" /> Motoboy
                          </button>
                        </div>

                        {(() => {
                          const isRet = order.orderType === "retirada" || (order.address?.neighborhood || "").toLowerCase().includes("retirada") || (order.address?.street || "").toLowerCase().includes("retirada");
                          const isMes = order.orderType === "mesa" || (order.address?.neighborhood || "").toLowerCase().includes("mesa") || (order.address?.street || "").toLowerCase().includes("mesa");
                          if (isRet || isMes) {
                            return (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onUpdateOrderStatus(order.id, "completed");
                                  playSound("status-change");
                                }}
                                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] font-black py-2 uppercase rounded-lg transition cursor-pointer text-center"
                              >
                                ✓ CONCLUÍDO
                              </button>
                            );
                          }
                          return (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onUpdateOrderStatus(order.id, "delivery");
                                playSound("status-change");
                              }}
                              className="w-full bg-orange-500 hover:bg-orange-600 text-white text-[10px] font-bold py-1.5 uppercase rounded transition cursor-pointer"
                            >
                              Saiu para Entrega
                            </button>
                          );
                        })()}
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Pipeline Col 3: Saiu para Entrega */}
              <div className="lg:col-span-2 bg-green-50/50 p-3 rounded-xl border border-green-100 flex flex-col h-full">
                <div className="border-b border-green-200 pb-2 mb-3">
                  <h3 className="text-xs font-black text-green-800 uppercase tracking-wider flex items-center gap-1">
                    Em Rota de Entrega ({ordersByStatus.delivery.length})
                  </h3>
                </div>

                <div className="space-y-3 flex-grow overflow-y-auto pr-1">
                  {ordersByStatus.delivery.length === 0 ? (
                    <div className="text-slate-400 text-center py-8 text-xs font-mono">Nenhum motoboy na rua...</div>
                  ) : (
                    ordersByStatus.delivery.map(order => (
                      <div 
                        key={order.id} 
                        onClick={() => setSelectedReceiptOrder(order)}
                        className={`bg-white rounded-xl p-3 border transition cursor-pointer hover:shadow-md space-y-2 ${selectedReceiptOrder?.id === order.id ? 'border-green-500 ring-2 ring-green-150 shadow' : 'border-green-200 shadow-xs'}`}
                      >
                        <div className="flex justify-between items-center font-bold text-xs text-slate-950 border-b border-slate-100 pb-1 pb-1">
                          <div className="flex flex-col gap-1">
                            <span className="bg-green-100 text-green-800 px-1.5 py-0.5 rounded font-mono w-fit">#{order.orderNumber}</span>
                            <span className="bg-blue-105 text-blue-800 font-extrabold text-[8.5px] px-1 py-0.2 rounded uppercase border border-blue-200 w-fit">Entrega</span>
                          </div>
                          <span className="text-emerald-700">R$ {order.total.toFixed(2)}</span>
                        </div>

                        <div className="bg-slate-50 p-1.5 rounded text-[10px] text-slate-500 font-mono space-y-0.5">
                          <p className="font-bold text-green-700 font-sans">Rua: {order.address?.street || "Balcão (Consumo Local)"}, {order.address?.number || ""}</p>
                          <p className="font-sans"><strong>Bairro:</strong> {order.address?.neighborhood || ""}</p>
                          <p className="font-sans"><strong>Cliente:</strong> {order.address?.clientName || order.clientName || "Não informado"}</p>
                          {(() => {
                            const phoneNum = order.phone || order.address?.phone;
                            if (!phoneNum) return null;
                            return (
                              <p className="font-bold text-slate-800 my-1 flex items-center gap-1 font-sans">
                                <strong>WhatsApp:</strong>{" "}
                                <a 
                                  href={`https://wa.me/55${phoneNum.replace(/\D/g, "")}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={(e) => e.stopPropagation()}
                                  className="text-emerald-600 hover:text-emerald-700 hover:underline flex items-center gap-1 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-250 font-black font-sans"
                                >
                                  💬 {phoneNum}
                                </a>
                              </p>
                            );
                          })()}
                        </div>

                        {/* Motoboy Assignment details & GPS tracking status */}
                        <div className="bg-slate-50 p-1.5 rounded text-[10px] space-y-1 border border-slate-100">
                          <div className="flex justify-between items-center text-slate-600">
                            <span className="font-bold flex items-center gap-1">
                              <User className="w-3.5 h-3.5 text-slate-400" />
                              {order.assignedMotoboy ? (
                                <span className="text-green-700 bg-green-50 px-1.5 py-0.2 rounded font-sans">{order.assignedMotoboy}</span>
                              ) : (
                                <span className="text-yellow-600 bg-yellow-50 px-1.5 py-0.2 rounded font-sans">Aguardando Retirada</span>
                              )}
                            </span>
                            {order.motoboyLocation && (
                              <span className="text-[8px] bg-blue-100 text-blue-700 font-mono font-bold px-1 py-0.2 rounded animate-pulse">
                                GPS ATIVO
                              </span>
                            )}
                          </div>

                          {order.motoboyLocation && (
                            <a 
                              href={`https://www.google.com/maps/search/?api=1&query=${order.motoboyLocation.latitude},${order.motoboyLocation.longitude}`}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[9px] text-blue-600 hover:underline block font-semibold text-right"
                            >
                              Ver Localização no GPS
                            </a>
                          )}
                        </div>

                        {/* Chat Expand toggle */}
                        <div className="text-center pt-0.5">
                          <button
                            onClick={() => {
                              playSound("click");
                              setOpenChatOrderId(openChatOrderId === order.id ? null : order.id);
                            }}
                            className="bg-slate-100 hover:bg-slate-200 text-[10px] font-bold text-slate-600 hover:text-red-600 px-2 py-1 rounded-lg transition-colors flex items-center justify-center gap-1 mx-auto cursor-pointer"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            {openChatOrderId === order.id ? "Fechar Conversas" : `Mural de Conversas do Pedido (${order.chatMessages?.length || 0})`}
                          </button>
                        </div>

                        {/* Direct chat block */}
                        {openChatOrderId === order.id && (
                          <div className="p-2 bg-slate-900 text-slate-100 rounded-lg text-[10px] space-y-2 border border-slate-800">
                            <p className="text-[8px] uppercase tracking-wider text-slate-500 font-bold border-b border-slate-800 pb-1 flex justify-between">
                              <span>CHAT UNIFICADO DO PEDIDO</span>
                              <span className="text-green-400">Tempo Real</span>
                            </p>

                            {/* Messages Feed */}
                            <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1 scrollbar-thin text-left">
                              {(() => {
                                const relevantMessages = order.chatMessages || [];
                                if (relevantMessages.length === 0) {
                                  return (
                                    <p className="text-slate-500 italic text-[9px] text-center py-2">Sem mensagens trocadas neste pedido ainda.</p>
                                  );
                                }
                                return relevantMessages.map(msg => {
                                  const isMe = msg.sender === "admin";
                                  const isClient = msg.sender === "client";
                                  const isMotoboy = msg.sender === "motoboy";
                                  
                                  let nameTag = "";
                                  let bubbleStyle = "";
                                  
                                  if (isMe) {
                                    nameTag = `Você (Loja) para ` + (msg.to === "motoboy" ? "Motoboy" : "Cliente");
                                    bubbleStyle = "bg-red-700 text-white animate-scale-in";
                                  } else if (isClient) {
                                    nameTag = `Cliente [${order.address?.clientName || "Não informado"}] para ` + (msg.to === "motoboy" ? "Motoboy" : "Loja");
                                    bubbleStyle = "bg-blue-950 text-blue-100 border border-blue-900 animate-scale-in";
                                  } else if (isMotoboy) {
                                    nameTag = `Motoboy [${order.assignedMotoboy || "Entregador"}] para ` + (msg.to === "client" ? "Cliente" : "Loja");
                                    bubbleStyle = "bg-green-950 text-emerald-100 border border-emerald-900 animate-scale-in";
                                  }

                                  return (
                                    <div key={msg.id} className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}>
                                      <div className={`p-1.5 rounded-lg max-w-[85%] leading-normal ${bubbleStyle}`}>
                                        <p className="font-semibold text-[7.5px] opacity-75 leading-tight mb-0.5">
                                          {nameTag}
                                        </p>
                                        <p className="text-[9.5px] whitespace-pre-wrap">{msg.text}</p>
                                      </div>
                                      <span className="text-[7.5px] text-slate-500 font-mono mt-0.5">
                                        {new Date(msg.timestamp).toLocaleTimeString("pt-BR", {hour: '2-digit', minute: '2-digit'})}
                                      </span>
                                    </div>
                                  );
                                });
                              })()}
                            </div>

                            {/* Target selector */}
                            <div className="flex items-center justify-between text-[8px] border-t border-slate-800 pt-1.5 pb-1">
                              <span className="text-slate-400 font-semibold uppercase">Enviar resposta para:</span>
                              <div className="flex gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => { playSound("click"); setAdminChatRecipient("client"); }}
                                  className={`px-1.5 py-0.5 rounded font-black transition cursor-pointer text-[8px] ${
                                    adminChatRecipient === "client"
                                      ? "bg-blue-600 text-white shadow"
                                      : "bg-slate-800 text-slate-400 hover:text-white"
                                  }`}
                                >
                                  Cliente
                                </button>
                                <button
                                  type="button"
                                  disabled={!order.assignedMotoboy}
                                  onClick={() => { playSound("click"); setAdminChatRecipient("motoboy"); }}
                                  className={`px-1.5 py-0.5 rounded font-black transition cursor-pointer text-[8px] ${
                                    !order.assignedMotoboy ? "opacity-35 cursor-not-allowed" : ""
                                  } ${
                                    adminChatRecipient === "motoboy"
                                      ? "bg-emerald-600 text-slate-950 font-black"
                                      : "bg-slate-800 text-slate-400 hover:text-white"
                                  }`}
                                  title={!order.assignedMotoboy ? "Atribua um motoboy primeiro!" : ""}
                                >
                                  Motoboy
                                </button>
                              </div>
                            </div>

                            {/* Form typing */}
                            <div className="flex gap-1">
                              <input
                                type="text"
                                placeholder={adminChatRecipient === "client" ? "Responder para o Cliente..." : "Responder para o Entregador..."}
                                value={adminTypedMessage}
                                onChange={(e) => setAdminTypedMessage(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter" && adminTypedMessage.trim() && onSendOrderChatMessage) {
                                    onSendOrderChatMessage(order.id, "admin", adminTypedMessage, adminChatRecipient);
                                    setAdminTypedMessage("");
                                    playSound("click");
                                  }
                                }}
                                className="chat-input flex-grow bg-slate-800 text-slate-100 border border-slate-700 rounded px-1.5 py-1 text-[9.5px] outline-none focus:border-red-500"
                              />
                              <button
                                onClick={() => {
                                  if (adminTypedMessage.trim() && onSendOrderChatMessage) {
                                    onSendOrderChatMessage(order.id, "admin", adminTypedMessage, adminChatRecipient);
                                    setAdminTypedMessage("");
                                    playSound("click");
                                  }
                                }}
                                disabled={!adminTypedMessage.trim()}
                                className="bg-red-600 hover:bg-red-500 disabled:opacity-40 text-white font-bold px-2 py-1 rounded transition cursor-pointer shrink-0"
                              >
                                Enviar
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Imprimir comandos directly from the card */}
                        <div className="grid grid-cols-2 gap-1.5 mb-2 mt-1 select-none">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handlePhysicalPrint(order, "cozinha");
                            }}
                            className="bg-red-50 hover:bg-red-100 text-red-700 text-[9px] font-black py-1.5 px-2 rounded-lg border border-red-200 uppercase transition flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Printer className="w-3 h-3" /> Cozinha
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handlePhysicalPrint(order, "motoboy");
                            }}
                            className="bg-slate-50 hover:bg-slate-100 text-slate-800 text-[9px] font-black py-1.5 px-2 rounded-lg border border-slate-300 uppercase tracking-tight transition flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Printer className="w-3 h-3 text-amber-500" /> Motoboy
                          </button>
                        </div>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onUpdateOrderStatus(order.id, "completed");
                            playSound("new-order"); // joy bells
                          }}
                          className="w-full bg-green-600 hover:bg-green-700 text-white text-[10px] font-bold py-1.5 uppercase rounded transition cursor-pointer flex items-center justify-center gap-1"
                        >
                          Concluir Entrega
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Pipeline Col 4: Print Emulator (BEMATECH THERMAL PRINTER RENDER) */}
              <div className="lg:col-span-5 bg-slate-200 p-3 rounded-xl border border-slate-300 flex flex-col h-full">
                <div className="border-b border-slate-300 pb-2 mb-3 flex flex-col sm:flex-row items-center justify-between gap-2">
                  <h3 className="text-xs font-black text-slate-700 uppercase tracking-wider flex items-center gap-1">
                    <Printer className="w-4 h-4" /> Impressora Térmica
                  </h3>
                  {selectedReceiptOrder && (
                    <div className="flex bg-slate-300 p-0.5 rounded-lg border border-slate-450 font-sans select-none text-[8.5px] font-bold">
                      <button
                        type="button"
                        onClick={() => {
                          playSound("click");
                          setReceiptPrintType("cozinha");
                        }}
                        className={`px-1.5 py-0.5 rounded transition whitespace-nowrap ${
                          receiptPrintType === "cozinha"
                            ? "bg-slate-900 text-white shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        VIA COZINHA
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playSound("click");
                          setReceiptPrintType("motoboy");
                        }}
                        className={`px-1.5 py-0.5 rounded transition whitespace-nowrap ${
                          receiptPrintType === "motoboy"
                            ? "bg-slate-900 text-white shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        VIA CLIENTE / COBRANÇA
                      </button>
                    </div>
                  )}
                </div>
                  {selectedReceiptOrder ? (
                    <div className="bg-[#fafaf0] text-black border-2 border-dashed border-slate-400 p-4 rounded shadow-md font-mono text-[9px] leading-relaxed relative select-all flex-grow overflow-y-auto max-h-[500px]">
                      {renderUniversalComandaMarkup({
                        orderNumber: selectedReceiptOrder.orderNumber,
                        createdAt: selectedReceiptOrder.createdAt,
                        clientName: selectedReceiptOrder.address?.clientName || selectedReceiptOrder.clientName,
                        orderType: selectedReceiptOrder.orderType,
                        items: selectedReceiptOrder.items,
                        observations: selectedReceiptOrder.observations,
                        tableNumber: selectedReceiptOrder.address?.number,
                        total: selectedReceiptOrder.total,
                        paymentMethod: selectedReceiptOrder.paymentMethod,
                        changeValue: selectedReceiptOrder.changeValue,
                        address: selectedReceiptOrder.address,
                        deliveryFee: selectedReceiptOrder.deliveryFee,
                        discount: selectedReceiptOrder.discount,
                        subtotal: selectedReceiptOrder.subtotal,
                        couponCode: selectedReceiptOrder.couponCode,
                        assignedMotoboy: selectedReceiptOrder.assignedMotoboy
                      }, receiptPrintType === "cozinha")}
                    </div>
                  ) : (
                    <div className="text-slate-400 text-center py-16 text-xs italic">
                      Selecione um pedido ao lado para visualizar a simulação e imprimir.
                    </div>
                  )}

                  {selectedReceiptOrder && (
                    <div className="grid grid-cols-2 gap-2 mt-4 text-left select-none">
                      <button
                        onClick={() => {
                          handlePhysicalPrint(selectedReceiptOrder, "cozinha");
                        }}
                        className="bg-red-600 hover:bg-red-700 text-white font-black py-3 text-[10.5px] rounded uppercase transition flex items-center justify-center gap-1.5 cursor-pointer shadow-md active:scale-[0.99] border-2 border-red-700"
                      >
                        <Printer className="w-3.5 h-3.5" /> IMPRIMIR COZINHA
                      </button>
                      <button
                        onClick={() => {
                          handlePhysicalPrint(selectedReceiptOrder, "motoboy");
                        }}
                        className="bg-slate-900 hover:bg-black text-white font-black py-3 text-[10.5px] rounded uppercase transition flex items-center justify-center gap-1.5 cursor-pointer shadow-lg active:scale-[0.99] border-2 border-slate-950"
                      >
                        <Printer className="w-3.5 h-3.5 text-amber-400 font-bold" /> IMPRIMIR MOTOBOY
                      </button>
                    </div>
                  )}
                </div>
              </div>

          )}

          {pedidosSubTab === "historico" && (
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 flex-grow min-h-[450px] text-left">
              {/* Left Side: Today vs Older lists (take parts 3 of cols) */}
              <div className="lg:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* column 1: Completed today */}
                <div className="bg-green-50/20 p-3.5 rounded-xl border border-green-200/30 flex flex-col h-[520px]">
                  <div className="border-b border-green-200 pb-2 mb-3 flex items-center justify-between">
                    <h3 className="text-xs font-black text-green-800 uppercase tracking-wider flex items-center gap-1.5">
                      ✓ Pedidos Entregues do Dia ({ordersCompletedToday.length})
                    </h3>
                    <span className="text-[9px] bg-green-100 text-green-800 font-black px-1.5 py-0.5 rounded uppercase tracking-wider border border-green-200">Hoje</span>
                  </div>
                  
                  <div className="space-y-2.5 flex-grow overflow-y-auto pr-1">
                    {ordersCompletedToday.length === 0 ? (
                      <div className="text-slate-400 text-center py-24 italic text-xs">
                        Nenhum pedido entregue hoje até o momento.
                      </div>
                    ) : (
                       ordersCompletedToday.map(order => {
                         const isCancelled = order.status === "cancelled";
                         return (
                           <div 
                             key={order.id} 
                             onClick={() => setSelectedReceiptOrder(order)}
                             className={`p-3 rounded-xl border relative flex flex-col justify-between transition animate-fade-in text-[11px] cursor-pointer hover:shadow-md ${selectedReceiptOrder?.id === order.id ? 'bg-amber-50 border-amber-400 ring-2 ring-amber-100 shadow-sm' : 'bg-white border-slate-200 shadow-xs hover:border-slate-350'}`}
                           >
                            <div>
                              <div className="flex justify-between items-center mb-1.5 font-sans">
                                <span className="font-extrabold text-slate-800 text-[11px]">Pedido #{order.orderNumber}</span>
                                <span className={`px-1.5 py-0.5 rounded text-[8px] uppercase font-black tracking-widest ${
                                  isCancelled ? "bg-red-100 text-red-700 border border-red-200" : "bg-green-100 text-green-700 border border-green-200"
                                }`}>
                                  {isCancelled ? "CANCELADO" : "CONCLUÍDO"}
                                </span>
                              </div>
                              
                              <div className="text-slate-500 space-y-0.5 leading-tight text-[10px]">
                                <p><strong>Cliente:</strong> {order.address?.clientName || "Não informado"}</p>
                                <p><strong>Bairro:</strong> {order.address?.neighborhood || "N/A"}</p>
                                <p><strong>Endereço:</strong> {order.address?.street || "Balcão (Consumo Local)"}, {order.address?.number || ""}</p>
                                {order.assignedMotoboy && (
                                  <p className="text-slate-600 font-semibold flex items-center gap-1 mt-1 text-[9.5px]">
                                    Entregador: <span className="text-slate-800 font-black underline">{order.assignedMotoboy}</span>
                                  </p>
                                )}
                              </div>
                              
                              <div className="bg-slate-50 p-1 rounded-lg border border-slate-100 text-[9px] mt-2 font-mono flex justify-between items-center">
                                <span className="text-slate-400">
                                  {new Date(order.createdAt).toLocaleTimeString("pt-BR", {hour: "2-digit", minute: "2-digit"})}
                                </span>
                                <span className="text-red-655 font-black font-sans">R$ {order.total.toFixed(2)}</span>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* column 2: Historical orders of some other day */}
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 flex flex-col h-[520px]">
                  <div className="border-b border-slate-250 pb-2 mb-3 flex items-center justify-between">
                    <h3 className="text-xs font-black text-slate-700 uppercase tracking-wider flex items-center gap-1.5 font-sans">
                      Arquivos de Outros Dias ({ordersCompletedOlder.length})
                    </h3>
                    <span className="text-[9px] bg-slate-200 text-slate-700 font-black px-1.5 py-0.5 rounded uppercase tracking-wider border border-slate-300">Histórico</span>
                  </div>
                  
                  <div className="space-y-2.5 flex-grow overflow-y-auto pr-1">
                    {ordersCompletedOlder.length === 0 ? (
                      <div className="text-slate-400 text-center py-24 italic text-xs">
                        Nenhum registro de dias passados arquivado.
                      </div>
                    ) : (
                       ordersCompletedOlder.map(order => {
                         const isCancelled = order.status === "cancelled";
                         return (
                           <div 
                             key={order.id} 
                             onClick={() => setSelectedReceiptOrder(order)}
                             className={`p-3 rounded-xl border relative flex flex-col justify-between transition animate-fade-in text-[11px] cursor-pointer hover:shadow-md ${selectedReceiptOrder?.id === order.id ? 'bg-amber-50 border-amber-400 ring-2 ring-amber-100 shadow-sm' : 'bg-white border-slate-200 shadow-xs hover:border-slate-350'}`}
                           >
                            <div>
                              <div className="flex justify-between items-center mb-1.5 font-sans font-sans">
                                <span className="font-extrabold text-slate-800 text-[11px]">Pedido #{order.orderNumber}</span>
                                <span className={`px-1.5 py-0.5 rounded text-[8px] uppercase font-black tracking-widest ${
                                  isCancelled ? "bg-red-100 text-red-700 border border-red-200" : "bg-green-100 text-green-700 border border-green-200"
                                }`}>
                                  {isCancelled ? "CANCELADO" : "CONCLUÍDO"}
                                </span>
                              </div>
                              
                              <div className="text-slate-500 space-y-0.5 leading-tight text-[10px]">
                                <p><strong>Cliente:</strong> {order.address?.clientName || "Não informado"}</p>
                                <p><strong>Bairro:</strong> {order.address?.neighborhood || "N/A"}</p>
                                <p><strong>Endereço:</strong> {order.address?.street || "Balcão (Consumo Local)"}, {order.address?.number || ""}</p>
                                {order.assignedMotoboy && (
                                  <p className="text-slate-600 font-semibold flex items-center gap-1 mt-1 text-[9.5px]">
                                    Entregador: <span className="text-slate-800 font-black underline">{order.assignedMotoboy}</span>
                                  </p>
                                )}
                              </div>
                              
                              <div className="bg-slate-50 p-1 rounded-lg border border-slate-100 text-[9px] mt-2 font-mono flex justify-between items-center">
                                <span className="text-slate-400 font-sans">
                                  {new Date(order.createdAt).toLocaleDateString("pt-BR")}
                                </span>
                                <span className="text-red-655 font-black font-sans">R$ {order.total.toFixed(2)}</span>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

              </div>

              {/* Right Side: Reusable Thermal Printer Preview Screen (occupies 1 grid col) */}
              <div className="bg-slate-900 border border-slate-800 rounded-xl text-slate-100 p-3 flex flex-col justify-start h-[520px]">
                <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-3">
                  <h3 className="text-xs font-black text-slate-300 uppercase tracking-wider flex items-center gap-1 font-sans">
                    <Printer className="w-3.5 h-3.5 text-red-500 animate-pulse" /> Cupom Reimobilizado
                  </h3>
                  <span className="text-[8px] bg-slate-800 text-slate-400 font-mono border border-slate-700 rounded px-1">Histórico</span>
                </div>

                <div className="flex-grow bg-[#fafaf0] text-black p-2.5 rounded-lg overflow-y-auto max-h-[380px] text-[8.5px] font-mono leading-relaxed select-text border-2 border-dashed border-slate-400 scrollbar-thin">
                  {selectedReceiptOrder ? (
                    <div className="space-y-1 text-black">
                      {selectedReceiptOrder.orderType === "estufa" ? (
                        <div className="bg-white p-1.5 border-2 border-black border-double text-center mb-1">
                          <p className="text-[10px] font-black tracking-widest text-black uppercase">ESTUFA</p>
                        </div>
                      ) : selectedReceiptOrder.orderType === "mesa" ? (
                        <div className="bg-white p-1 border border-black border-dashed text-center mb-1">
                          <p className="text-[10px] font-black tracking-widest text-black">MESA: {selectedReceiptOrder.address?.number || "CONSUMO"}</p>
                          <p className="text-[8px] font-black text-black mt-0.5">CLIENTE: {(selectedReceiptOrder.address?.clientName || selectedReceiptOrder.clientName || "CONSUMO").toUpperCase()}</p>
                        </div>
                      ) : selectedReceiptOrder.orderType === "retirada" ? (
                        <div className="bg-white p-1 border border-black text-center mb-1">
                          <p className="text-[10px] font-black tracking-widest text-black">VIAGEM</p>
                          <p className="text-[8px] font-black text-black mt-0.5">CLIENTE: {(selectedReceiptOrder.address?.clientName || selectedReceiptOrder.clientName || "BALCÃO").toUpperCase()}</p>
                        </div>
                      ) : null}

                      <div className="text-center font-bold text-black">
                        <p className="text-[10px] uppercase font-black text-black">PIZZA BAR COZINHA</p>
                        <p className="text-[8px] italic text-slate-800">O Sabor Que Conecta</p>
                        <p className="text-black font-bold">----------------------------</p>
                        <p className="text-xs font-sans font-black text-black">PEDIDO #{selectedReceiptOrder.orderNumber}</p>
                        {selectedReceiptOrder.orderType && (
                          <p className="text-[8.5px] font-black uppercase text-black">
                            MODALIDADE: {selectedReceiptOrder.orderType === "retirada" ? "RETIRADA" : selectedReceiptOrder.orderType.toUpperCase()}
                            {selectedReceiptOrder.isScheduled && " (PROGRAMADA)"}
                          </p>
                        )}
                        {selectedReceiptOrder.isScheduled && (
                          <p className="text-[9px] font-black uppercase text-black bg-white border border-black p-0.5 mt-0.5">
                            📅 INÍCIO PREPARO: {selectedReceiptOrder.scheduledDate} às {selectedReceiptOrder.scheduledTime}
                          </p>
                        )}
                        <p className="text-[8px] text-black font-bold">{new Date(selectedReceiptOrder.createdAt).toLocaleString("pt-BR")}</p>
                        {selectedReceiptOrder.paymentStatus ? (
                          <p className={`font-black uppercase text-[9px] tracking-wide mt-1 p-0.5 border border-black text-center bg-white text-black`}>
                            PAGAMENTO: {selectedReceiptOrder.paymentStatus === "pago" ? "JÁ FOI PAGO (OK)" : "DEVE SER COBRADO"}
                          </p>
                        ) : null}
                        <p className="text-black font-bold">----------------------------</p>
                      </div>

                      <p className="font-black text-black text-[9px] border-b border-black pb-0.5 mb-1">DETALHAMENTO DE ITENS:</p>
                      <ul className="list-none space-y-1.5 pl-0">
                        {selectedReceiptOrder.items.map((it, i) => (
                          <li key={i} className="border-b border-dashed border-black/25 pb-1">
                            <div className="flex justify-between items-start font-bold">
                              <span className="text-black font-black">
                                {it.quantity}x{" "}
                                {it.type === "pizza_multi" ? (
                                  <span>
                                    PIZZA{" "}
                                    <strong className="text-[15px] font-black bg-black text-white px-1.5 py-0.2 font-sans select-none leading-none inline-block mx-0.5">
                                      {it.size === "30cm" ? "30" : "40"}
                                    </strong>
                                    CM
                                  </span>
                                ) : (
                                  it.menuItem?.name?.toUpperCase() || "ITEM"
                                )}
                              </span>
                              <span className="text-[8.5px] font-mono text-black">
                                R$ {typeof it.price === "number" ? it.price.toFixed(2) : (typeof it.menuItem?.price === "number" ? it.menuItem.price.toFixed(2) : "0.00")}
                              </span>
                            </div>
                            {it.type === "pizza_multi" && (
                              <div className="text-[12px] text-black font-black uppercase pl-2 mt-0.5 space-y-0.5 font-sans">
                                {it.flavors?.map((fl, f) => (
                                  <div key={f} className="font-black">• {fl.name?.toUpperCase() || ""}</div>
                                ))}
                              </div>
                            )}
                            {it.selectedBorder && it.selectedBorder !== "Sem Borda Recheada" && it.selectedBorder !== "Sem Borda" && (
                              <div className="text-[20px] bg-zinc-100 p-1 border-l-4 border-black text-black font-black uppercase mt-1 leading-none">
                                BORDA: {it.selectedBorder.toUpperCase()}
                              </div>
                            )}
                            {it.observations && (
                              <div className="bg-white text-[8.5px] p-1 border border-dashed border-black rounded font-sans italic mt-1 text-black font-extrabold">
                                OBS: "{it.observations.toUpperCase()}"
                              </div>
                            )}
                          </li>
                        ))}
                      </ul>

                      <p className="text-black font-bold">----------------------------</p>
                      {/* Pricing with smaller font values */}
                      <div className="space-y-0.5 font-bold text-black text-[8.5px] border-b border-dashed border-black pb-1">
                        <div className="flex justify-between">
                          <span>SUBTOTAL:</span>
                          <span>R$ {(selectedReceiptOrder.subtotal !== undefined && selectedReceiptOrder.subtotal !== null ? selectedReceiptOrder.subtotal : (selectedReceiptOrder.total || 0)).toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>DESCONTO:</span>
                          <span>- R$ {(selectedReceiptOrder.discount || 0).toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>TAXA ENTREGA:</span>
                          <span>R$ {(selectedReceiptOrder.deliveryFee || 0).toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between border-t border-black pt-1 text-[11px] text-black font-black">
                          <span>TOTAL DEVIDO:</span>
                          <span className="text-xs">R$ {(selectedReceiptOrder.total || 0).toFixed(2)}</span>
                        </div>
                      </div>

                      <p className="text-black font-bold">----------------------------</p>
                      {selectedReceiptOrder.orderType === "estufa" ? (
                        <div className="text-black">
                          <p className="font-extrabold text-[9px]">DIRETÓRIO ESTUFA:</p>
                          <p>Balcão de Vidro / Salgados Quentes</p>
                        </div>
                      ) : selectedReceiptOrder.orderType === "mesa" ? (
                        <div className="bg-white border border-black p-1 text-black">
                          <p className="font-extrabold text-[9px]">LOCALIDADE CONSUMO:</p>
                          <p className="font-black text-center text-xs bg-black text-white py-0.5 uppercase mt-0.5">MESA: {selectedReceiptOrder.address?.number || "Geral"}</p>
                          <p className="font-black text-[11px] uppercase mt-1">CLIENTE: {(selectedReceiptOrder.address?.clientName || selectedReceiptOrder.clientName || "CLIENTE").toUpperCase()}</p>
                        </div>
                      ) : selectedReceiptOrder.orderType === "retirada" ? (
                        <div className="bg-white border border-black p-1 text-black">
                          <p className="font-extrabold text-[9px]">LOCALIDADE RETIRADA:</p>
                          <p className="font-black text-center text-[10px] bg-black text-white py-0.5 uppercase mt-0.5">EXPEDIÇÃO</p>
                          <p className="font-black text-[11px] uppercase mt-1">CLIENTE: {(selectedReceiptOrder.address?.clientName || selectedReceiptOrder.clientName || "CLIENTE").toUpperCase()}</p>
                        </div>
                      ) : (
                        <div className="border border-black p-1.5 space-y-1.5 bg-white text-black">
                          <p className="font-black text-[9.5px] bg-black text-white text-center p-0.5 uppercase tracking-wide">ENTREGA DOMICÍLIO</p>
                          <div className="text-[10px] space-y-0.5 uppercase">
                            <p className="font-black text-[11px]">CLIENTE: {(selectedReceiptOrder.address?.clientName || selectedReceiptOrder.clientName || "CLIENTE").toUpperCase()}</p>
                            <p className="font-extrabold">FONE: {selectedReceiptOrder.address?.phone || "-"}</p>
                            <div className="border border-dashed border-black p-1">
                              <p className="font-semibold text-[10.5px]">RUA: {(selectedReceiptOrder.address?.street || "").toUpperCase()}, {selectedReceiptOrder.address?.number || ""}</p>
                              <p className="font-bold">BAIRRO: {(selectedReceiptOrder.address?.neighborhood || "").toUpperCase()}</p>
                            </div>
                            {selectedReceiptOrder.address?.reference && (
                              <p className="italic text-[9px]">REF: "{selectedReceiptOrder.address?.reference.toUpperCase()}"</p>
                            )}
                          </div>
                        </div>
                      )}

                      <p className="text-black font-bold">----------------------------</p>
                      <div className="border border-black p-1.5 text-center bg-white text-black">
                        <p className="font-extrabold text-[9px]">FORMA DE PAGAMENTO:</p>
                        <p className="uppercase text-[12px] font-black tracking-widest bg-black text-white inline-block px-1.5 py-0.2 leading-none mt-0.5">
                          {selectedReceiptOrder.paymentMethod.replace("_", " ").toUpperCase()}
                        </p>
                        {selectedReceiptOrder.changeValue && (
                          <div className="mt-1 border-t border-dashed border-black/40 pt-1 text-[9px]">
                            <p>Troco para: R$ {selectedReceiptOrder.changeValue.toFixed(2)}</p>
                            <p className="text-black font-black">Leve: R$ {(selectedReceiptOrder.changeValue - selectedReceiptOrder.total).toFixed(2)}</p>
                          </div>
                        )}
                      </div>
                      <div className="text-center mt-3 scale-95">
                        <p className="p-1 border border-black text-black font-black text-[8px] uppercase bg-white">SISTEMA COZINHA INTEGRADO</p>
                      </div>
                    </div>
                  ) : (
                    <div className="text-slate-400 text-center py-20 italic font-sans text-xs">
                      Selecione um pedido (do Dia ou Arquivado anterior) para visualizar a fita de impressão.
                    </div>
                  )}
                </div>

                {selectedReceiptOrder && (
                  <button
                    type="button"
                    onClick={() => {
                      playSound("print-beep");
                      triggerDirectPrint(selectedReceiptOrder);
                    }}
                    className="w-full mt-3 flex items-center justify-center gap-2 py-3 bg-yellow-400 hover:bg-yellow-300 text-slate-900 border-2 border-slate-950 font-black uppercase tracking-wider text-xs rounded-xl transition duration-150 shadow-md active:scale-95 cursor-pointer"
                  >
                    🖨️ REIMPRIMIR COMANDA
                  </button>
                )}
              </div>

            </div>
          )}

          {pedidosSubTab === "motoboys_fluxo" && (
            <div className="space-y-4 animate-fade-in text-slate-100 text-left">
              
              {/* TOP SELECTOR BAR */}
              <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] uppercase font-black tracking-wider text-yellow-400">MOTOBOY ATIVO EM OPERAÇÃO:</span>
                    <select
                      value={selectedFluxoMotoboy}
                      onChange={(e) => { playSound("click"); setSelectedFluxoMotoboy(e.target.value); }}
                      className="bg-slate-900 border border-slate-700 text-white font-sans text-xs font-black p-2 rounded-lg outline-none cursor-pointer focus:border-red-500"
                    >
                      <option value="all">Todos os Entregadores (Geral)</option>
                      {motoboys.map(name => (
                        <option key={name} value={name}>{name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[10px] uppercase font-bold text-slate-400 shrink-0">Contratar Rápido:</span>
                  <input
                    type="text"
                    placeholder="Nome do Entregador..."
                    value={fluxoMotoboyQuickName}
                    onChange={(e) => setFluxoMotoboyQuickName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && fluxoMotoboyQuickName.trim()) {
                        onAddMotoboy(fluxoMotoboyQuickName.trim());
                        setSelectedFluxoMotoboy(fluxoMotoboyQuickName.trim());
                        setFluxoMotoboyQuickName("");
                        playSound("status-change");
                      }
                    }}
                    className="bg-slate-900 border border-slate-750 text-white rounded text-xs px-2.5 py-1.5 outline-none max-w-[180px] focus:border-red-500"
                  />
                  <button
                    onClick={() => {
                      if (fluxoMotoboyQuickName.trim()) {
                        onAddMotoboy(fluxoMotoboyQuickName.trim());
                        setSelectedFluxoMotoboy(fluxoMotoboyQuickName.trim());
                        setFluxoMotoboyQuickName("");
                        playSound("status-change");
                      }
                    }}
                    className="bg-red-600 hover:bg-red-500 text-white font-extrabold text-xs px-3.5 py-1.5 rounded-lg transition"
                  >
                    + Adicionar
                  </button>
                </div>
              </div>

              {/* THREE COLUMN GRID */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                
                {/* COLUMN 1: PEDIDOS DISPONÍVEIS (Aguardando Motoboy) */}
                <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 flex flex-col min-h-[460px]">
                  <div className="border-b border-slate-800 pb-2.5 mb-3 flex items-center justify-between">
                    <h3 className="text-xs font-black uppercase text-yellow-500 tracking-wider flex items-center gap-1">
                      PIZZAS PRONTAS DA COZINHA ({
                        orders.filter(o => o.status === "preparing" && o.orderType === "entrega" && !o.assignedMotoboy).length
                      })
                    </h3>
                    <span className="h-2 w-2 rounded-full bg-yellow-500 animate-ping"></span>
                  </div>

                  <div className="space-y-3 flex-grow overflow-y-auto max-h-[500px] pr-1 scrollbar-thin">
                    {orders.filter(o => o.status === "preparing" && o.orderType === "entrega" && !o.assignedMotoboy).length === 0 ? (
                      <div className="text-slate-500 text-center py-16 text-xs italic">
                        Aguardando a cozinha preparar ou finalizar novas pizzas de entrega para despacho...
                      </div>
                    ) : (
                      orders.filter(o => o.status === "preparing" && o.orderType === "entrega" && !o.assignedMotoboy).map(order => (
                        <div key={order.id} className="bg-slate-900 border border-yellow-500/20 rounded-xl p-3 shadow space-y-2">
                          <div className="flex justify-between items-center font-bold font-mono text-xs text-yellow-400">
                            <span>#{order.orderNumber} • {order.address?.clientName || order.clientName || "Não informado"}</span>
                            <span>R$ {order.total.toFixed(2)}</span>
                          </div>
                          
                          <div className="text-[10px] text-slate-350 space-y-1">
                            <p><strong>Bairro:</strong> {order.address?.neighborhood || "N/A"} • {order.address?.street || "Balcão (Consumo Local)"}, {order.address?.number || ""}</p>
                            <p><strong>Taxa de Repasse:</strong> <span className="text-emerald-400 font-extrabold text-[11px]">R$ {(order.deliveryFee || 0).toFixed(2)}</span></p>
                            <p><strong>Forma de Pgto:</strong> {order.paymentMethod === "dinheiro" ? " Dinheiro (em mãos)" : order.paymentMethod === "cartao_credito" ? "Cartão Crédito" : order.paymentMethod === "cartao_debito" ? "Cartão Débito" : "PIX"}</p>
                          </div>

                          {selectedFluxoMotoboy === "all" ? (
                            <div className="bg-amber-950/20 border border-amber-900/40 p-2 rounded text-[9.5px] text-amber-500 text-center">
                              Selecione um motoboy específico acima para poder assumir esta corrida.
                            </div>
                          ) : (
                            <button
                              onClick={() => {
                                playSound("click");
                                onAssignMotoboy?.(order.id, selectedFluxoMotoboy);
                              }}
                              className="w-full bg-yellow-600 hover:bg-yellow-550 text-slate-950 font-black text-[10.5px] py-1.5 rounded-lg uppercase transition tracking-wider cursor-pointer text-center"
                            >
                              Assumir esta Corrida
                            </button>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* COLUMN 2: MINHAS CORRIDAS ATIVAS (assigned) */}
                <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 flex flex-col min-h-[460px]">
                  <div className="border-b border-slate-800 pb-2.5 mb-3 flex items-center justify-between">
                    <h3 className="text-xs font-black uppercase text-indigo-400 tracking-wider flex items-center gap-1">
                      MINHAS CORRIDAS EM ANDAMENTO ({
                        orders.filter(o => 
                          (o.status === "preparing" || o.status === "delivery") && 
                          (selectedFluxoMotoboy === "all" ? !!o.assignedMotoboy : o.assignedMotoboy === selectedFluxoMotoboy)
                        ).length
                      })
                    </h3>
                    <span className="h-2 w-2 rounded-full bg-indigo-400 animate-pulse"></span>
                  </div>

                  <div className="space-y-3.5 flex-grow overflow-y-auto max-h-[500px] pr-1 scrollbar-thin">
                    {orders.filter(o => 
                      (o.status === "preparing" || o.status === "delivery") && 
                      (selectedFluxoMotoboy === "all" ? !!o.assignedMotoboy : o.assignedMotoboy === selectedFluxoMotoboy)
                    ).length === 0 ? (
                      <div className="text-slate-500 text-center py-16 text-xs italic">
                        Nenhuma corrida em andamento no momento. Pegue um pedido da produção na coluna ao lado!
                      </div>
                    ) : (
                      orders.filter(o => 
                        (o.status === "preparing" || o.status === "delivery") && 
                        (selectedFluxoMotoboy === "all" ? !!o.assignedMotoboy : o.assignedMotoboy === selectedFluxoMotoboy)
                      ).map(order => {
                        const isEnRoute = order.status === "delivery";
                        return (
                          <div key={order.id} className={`rounded-xl p-3.5 border shadow space-y-3 ${
                            isEnRoute ? "bg-slate-900 border-green-500/30" : "bg-slate-900/60 border-slate-800"
                          }`}>
                            <div className="flex justify-between items-start font-mono border-b border-slate-800 pb-2">
                              <div>
                                <span className="bg-slate-800 text-slate-200 px-1.5 py-0.5 rounded text-[9.5px]">#{order.orderNumber}</span>
                                <h4 className="font-extrabold text-[11px] text-white mt-1 uppercase max-w-xs truncate">{order.address?.clientName || order.clientName || "Não informado"}</h4>
                              </div>
                              <div className="text-right">
                                <span className="text-[9.5px] uppercase font-sans font-black text-slate-500 block">PGTO</span>
                                <span className="text-yellow-400 font-extrabold text-xs">R$ {order.total.toFixed(2)}</span>
                              </div>
                            </div>

                            <div className="text-[10px] text-slate-300 space-y-1.5">
                              <p><strong>Destinatário:</strong> {order.address?.clientName || order.clientName || "Não informado"} ({order.address?.phone || ""})</p>
                              <p><strong>Endereço:</strong> {order.address?.street || "Balcão (Consumo Local)"}, {order.address?.number || ""}</p>
                              <p><strong>Bairro / Referência:</strong> {order.address?.neighborhood || "N/A"} {order.address?.reference ? `(${order.address?.reference})` : ""}</p>
                              <p className="flex items-center gap-1">
                                <strong>pgto:</strong> 
                                <span className="bg-slate-800 px-1.5 py-0.5 rounded text-[9px] uppercase font-black text-amber-400 font-mono">
                                  {order.paymentMethod === "dinheiro" ? "Dinheiro vivo" : order.paymentMethod?.replace("_", " ")}
                                </span>
                              </p>
                              {order.paymentMethod === "dinheiro" && order.changeValue && order.changeValue > order.total && (
                                <div className="bg-amber-950/40 border border-amber-900/40 p-2 rounded text-[10px]">
                                  <p className="text-slate-400">Levar troco de <span className="font-bold text-white font-mono">R$ {order.changeValue.toFixed(2)}</span></p>
                                  <p className="font-black text-amber-400">Troco a entregar: R$ {(order.changeValue - order.total).toFixed(2)}</p>
                                </div>
                              )}
                              <p className="pt-1.5 border-t border-slate-800/60 font-semibold text-emerald-400 text-xs">
                                Repasse delivery: R$ {(order.deliveryFee || 0).toFixed(2)}
                              </p>
                              {order.assignedMotoboy && (
                                <p className="text-[9.5px] text-slate-400 italic">
                                  Entregador escalado: <strong>{order.assignedMotoboy}</strong>
                                </p>
                              )}
                            </div>

                            {/* CHAT INLINE */}
                            <div className="bg-slate-950 p-2 rounded-lg border border-slate-850 space-y-1 text-[9.5px]">
                              <p className="text-slate-400 uppercase font-black tracking-wider text-[8px] flex items-center justify-between border-b border-slate-850 pb-1">
                                <span>Papo com Cliente</span>
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
                              </p>
                              
                              <div className="max-h-20 overflow-y-auto space-y-1 mb-1 font-sans">
                                {(!order.chatMessages || order.chatMessages.filter(m => m.sender === "motoboy" || m.to === "motoboy").length === 0) ? (
                                  <p className="text-slate-600 italic text-[8.5px] py-1 text-center">Nenhum aviso ativo com o cliente...</p>
                                ) : (
                                  order.chatMessages
                                    .filter(m => m.sender === "motoboy" || m.to === "motoboy")
                                    .map(msg => {
                                      const isMe = msg.sender === "motoboy";
                                      return (
                                        <div key={msg.id} className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}>
                                          <div className={`p-1 px-1.5 rounded max-w-[85%] leading-tight text-[9px] ${
                                            isMe ? "bg-slate-800 text-slate-100" : "bg-green-700 text-white font-semibold"
                                          }`}>
                                            {msg.text}
                                          </div>
                                        </div>
                                      );
                                    })
                                )}
                              </div>

                              <div className="flex gap-1">
                                <input
                                  type="text"
                                  id={`moto-text-inp-${order.id}`}
                                  placeholder="Digitar aviso..."
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter" && e.currentTarget.value.trim() && onSendOrderChatMessage) {
                                      onSendOrderChatMessage(order.id, "motoboy", e.currentTarget.value.trim(), "client");
                                      e.currentTarget.value = "";
                                      playSound("click");
                                    }
                                  }}
                                  className="flex-grow bg-slate-900 border border-slate-800 text-white rounded text-[9px] px-1.5 outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    const inp = document.getElementById(`moto-text-inp-${order.id}`) as HTMLInputElement;
                                    if (inp && inp.value.trim() && onSendOrderChatMessage) {
                                      onSendOrderChatMessage(order.id, "motoboy", inp.value.trim(), "client");
                                      inp.value = "";
                                      playSound("click");
                                    }
                                  }}
                                  className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-[8.5px] px-2 rounded"
                                >
                                  Mandar
                                </button>
                              </div>
                            </div>

                            {/* CONTROLS */}
                            <div className="space-y-1.5 pt-1.5 border-t border-slate-800/80">
                              {!isEnRoute ? (
                                <button
                                  onClick={() => {
                                    playSound("status-change");
                                    onUpdateOrderStatus(order.id, "delivery");
                                  }}
                                  className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-heavy font-sans text-[10.5px] py-1.5 rounded-lg uppercase tracking-wider font-extrabold transition text-center cursor-pointer flex items-center justify-center gap-1"
                                >
                                  INICIAR ENTREGA (SAIR EM ROTA)
                                </button>
                              ) : (
                                <div className="space-y-2">
                                  {/* GPS simulator */}
                                  <div className="bg-slate-950 p-2 rounded-lg border border-slate-850 text-[9.5px] space-y-1.5">
                                    <p className="text-[8px] uppercase tracking-wider text-slate-400 font-extrabold flex items-center justify-between">
                                      <span>Simulador Tracking GPS Ativo</span>
                                      <span className="text-green-500 font-bold font-mono">
                                        Lat: {order.motoboyLocation?.latitude?.toFixed(4) || "-25.4280"} / Lon: {order.motoboyLocation?.longitude?.toFixed(4) || "-49.2730"}
                                      </span>
                                    </p>
                                    <button
                                      onClick={() => {
                                        playSound("click");
                                        const baseLat = order.motoboyLocation?.latitude || -25.4284;
                                        const baseLon = order.motoboyLocation?.longitude || -49.2733;
                                        onUpdateMotoboyLocation(order.id, baseLat + (Math.random() - 0.5) * 0.003, baseLon + (Math.random() - 0.5) * 0.003);
                                      }}
                                      className="w-full bg-slate-900 border border-slate-800 hover:bg-slate-800 hover:border-slate-750 text-slate-300 py-1 rounded text-[8.5px] transition text-center cursor-pointer"
                                    >
                                      Simular Movimento GPS (Atualiza Mapa do Cliente)
                                    </button>
                                  </div>

                                  {/* CLIENT OR MOTOBOY CONFIRMED SCRATCHCARD SECTION */}
                                  {(order.motoboyConfirmedDelivery || order.clientConfirmedDelivery) && (
                                    <div className="bg-emerald-950/80 border border-emerald-500/40 p-2.5 rounded-lg text-[10px] space-y-2">
                                      <div className="flex flex-col gap-1">
                                        {order.clientConfirmedDelivery && (
                                          <p className="text-amber-400 font-extrabold uppercase flex items-center gap-1.5 animate-pulse">
                                            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 inline-block animate-ping shrink-0" />
                                            🙋 CLIENTE CONFIRMOU ENTREGA!
                                          </p>
                                        )}
                                        {order.motoboyConfirmedDelivery && (
                                          <p className="text-emerald-400 font-extrabold uppercase flex items-center gap-1.5">
                                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block animate-ping shrink-0" />
                                            🏍️ MOTOBOY CONFIRMOU ENTREGA!
                                          </p>
                                        )}
                                      </div>
                                      
                                      {!order.adminReleasedScratchcard ? (
                                        <button
                                          onClick={() => {
                                            playSound("click");
                                            onUpdateOrderFields?.(order.id, { adminReleasedScratchcard: true });
                                          }}
                                          className="w-full bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-slate-950 font-black text-[10px] py-1.5 rounded-md uppercase tracking-wide transition cursor-pointer shadow-md"
                                        >
                                          🔓 LIBERAR RASPADINHA (CONCLUIR)
                                        </button>
                                      ) : (
                                        <p className="text-amber-400 font-black uppercase text-[9px] flex items-center gap-1.5 bg-amber-950/20 p-1.5 rounded border border-amber-900/30">
                                          ✨ Raspadinha Liberada pela Administração!
                                        </p>
                                      )}
                                    </div>
                                  )}

                                  <div className="flex gap-1.5 text-[10px]">
                                    <button
                                      onClick={() => {
                                        playSound("click");
                                        onAssignMotoboy?.(order.id, undefined);
                                      }}
                                      className="bg-slate-800 hover:bg-slate-755 text-slate-300 py-1.5 text-[10px] px-2 rounded-lg transition text-center cursor-pointer font-bold"
                                      title="Desistir e devolver corrida para a esteira"
                                    >
                                      Devolver
                                    </button>
                                    <button
                                      onClick={() => {
                                        playSound("status-change");
                                        onUpdateOrderStatus(order.id, "completed");
                                      }}
                                      className="flex-grow bg-green-600 hover:bg-green-550 text-white font-heavy text-[10.5px] py-1.5 rounded-lg uppercase tracking-wider font-extrabold tracking-tight transition text-center cursor-pointer"
                                    >
                                      CONCLUÍDO (ENTREGUE!)
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* COLUMN 3: HISTÓRICO FINANCEIRO (Earnings/Extrato) */}
                <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 flex flex-col min-h-[460px]">
                  <div className="border-b border-slate-800 pb-2.5 mb-3">
                    <h3 className="text-xs font-black uppercase text-emerald-400 tracking-wider">
                      FECHAMENTO DE HOJE ({
                        orders.filter(o => 
                          (o.status === "completed") && 
                          (selectedFluxoMotoboy === "all" ? !!o.assignedMotoboy : o.assignedMotoboy === selectedFluxoMotoboy)
                        ).length
                      } entregas)
                    </h3>
                  </div>

                  <div className="space-y-4 flex-grow">
                    {/* STATS Renders */}
                    {(() => {
                      const completedExt = orders.filter(o => 
                        o.status === "completed" && 
                        (selectedFluxoMotoboy === "all" ? !!o.assignedMotoboy : o.assignedMotoboy === selectedFluxoMotoboy)
                      );
                      const pendingSettle = completedExt.filter(o => !o.motoboySettled);
                      const sumFees = completedExt.reduce((sum, o) => sum + (o.deliveryFee || 0), 0);
                      const activeFeesUnsettled = pendingSettle.reduce((sum, o) => sum + (o.deliveryFee || 0), 0);
                      const cashInHandsUnsettled = pendingSettle
                        .filter(o => o.paymentMethod === "dinheiro")
                        .reduce((sum, o) => sum + o.total, 0);

                      return (
                        <div className="space-y-3.5 text-left text-xs font-sans">
                          <div className="bg-slate-900 border border-slate-800 p-3 rounded-lg text-[11px] space-y-1.5 leading-normal">
                            <p className="text-slate-400 uppercase font-bold text-[9px] tracking-wide text-yellow-105 flex justify-between">
                              <span>Período Ativo</span>
                              <span>Filtro: {selectedFluxoMotoboy === "all" ? "Geral" : selectedFluxoMotoboy}</span>
                            </p>
                            <hr className="border-slate-850" />
                            <p className="flex justify-between"><span>Soma Total de Taxas Ganhas:</span> <span className="font-bold text-white font-mono">R$ {sumFees.toFixed(2)}</span></p>
                            <p className="flex justify-between text-yellow-405 font-extrabold rounded"><span>Saldo Pendente de Acerto:</span> <span className="font-black font-mono text-emerald-400">R$ {activeFeesUnsettled.toFixed(2)}</span></p>
                            <p className="flex justify-between text-amber-400"><span>Dinheiro vivo em mãos a prestar:</span> <span className="font-extrabold font-mono text-white">R$ {cashInHandsUnsettled.toFixed(2)}</span></p>
                          </div>

                          <div className="space-y-2">
                            <h4 className="text-[10px] uppercase tracking-wider font-extrabold text-slate-400">Fita de Entregas Realizadas:</h4>
                            <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1 text-[10px] font-mono scrollbar-thin">
                              {completedExt.length === 0 ? (
                                <p className="text-slate-500 italic text-[10px] text-center py-8">Nenhuma corrida concluída hoje...</p>
                              ) : (
                                completedExt.map(o => (
                                  <div key={o.id} className="bg-slate-900 p-2 rounded border border-slate-850 text-[10.5px] flex items-center justify-between">
                                    <div>
                                      <p className="font-bold text-slate-200">#{o.orderNumber} • Bairro: {o.address?.neighborhood || ""}</p>
                                      <p className="text-[9.5px] text-slate-500">{o.assignedMotoboy || "Motoboy"} • {o.paymentMethod === "dinheiro" ? "Dinheiro" : "Vias Digitais"}</p>
                                    </div>
                                    <div className="text-right">
                                      <p className="text-emerald-400 font-extrabold">Repasse R$ {(o.deliveryFee || 0).toFixed(2)}</p>
                                      {o.motoboySettled ? (
                                        <span className="text-[8px] bg-slate-800 text-slate-400 px-1 rounded uppercase">Acertado</span>
                                      ) : (
                                        <span className="text-[8px] bg-red-950 text-red-400 px-1 rounded uppercase">Em Aberto</span>
                                      )}
                                    </div>
                                  </div>
                                ))
                              )}
                            </div>
                          </div>

                          {pendingSettle.length > 0 && onSettleOrders && (
                            <button
                              onClick={() => {
                                playSound("status-change");
                                onSettleOrders(pendingSettle.map(o => o.id));
                                alert(`Acerto efetuado com sucesso! Saldo pendente zerado para ${selectedFluxoMotoboy === "all" ? "todos os motoboys" : selectedFluxoMotoboy}.`);
                              }}
                              className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-heavy text-xs py-2.5 rounded-lg uppercase tracking-wide font-extrabold transition text-center cursor-pointer"
                            >
                              ACERTAR CONTAS / PRESTAR HOJE
                            </button>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                </div>

              </div>

            </div>
          )}

          </div>
          )}

          {/* ========================================================
              TAB 2: GERENCIADOR DE CARDÁPIO COMPLETO
              ======================================================== */}
          {activeTab === "cardapio" && (
            <div className="bg-white rounded-2xl p-4 border border-slate-200">
              
              {/* Category selector subtabs */}
              <div className="flex border-b border-slate-200 pb-2 mb-4 gap-2 text-xs font-bold">
                <button
                  onClick={() => { playSound("click"); setCardapioSubtab("sabores"); }}
                  className={`px-4 py-2 rounded-lg transition shrink-0 cursor-pointer ${cardapioSubtab === "sabores" ? "bg-red-50 text-red-600 border border-red-200" : "text-slate-500 hover:bg-slate-100"}`}
                >
                  🍕 Sabores & Produtos
                </button>
                <button
                  onClick={() => { playSound("click"); setCardapioSubtab("categorias"); }}
                  className={`px-4 py-2 rounded-lg transition shrink-0 cursor-pointer ${cardapioSubtab === "categorias" ? "bg-red-50 text-red-600 border border-red-200" : "text-slate-500 hover:bg-slate-100"}`}
                >
                  📁 Categorias do Cardápio
                </button>
                <button
                  onClick={() => { playSound("click"); setCardapioSubtab("bordas"); }}
                  className={`px-4 py-2 rounded-lg transition shrink-0 cursor-pointer ${cardapioSubtab === "bordas" ? "bg-red-50 text-red-600 border border-red-200" : "text-slate-500 hover:bg-slate-100"}`}
                >
                  ✨ Bordas Opcionais
                </button>
                <button
                  onClick={() => { playSound("click"); setCardapioSubtab("componentes"); }}
                  className={`px-4 py-2 rounded-lg transition shrink-0 cursor-pointer ${cardapioSubtab === "componentes" ? "bg-red-50 text-red-600 border border-red-200" : "text-slate-500 hover:bg-slate-100"}`}
                >
                  🥦 Componentes (Ingredientes)
                </button>
              </div>

              {/* Cardapio Subtab: SABORES / PRODUTOS */}
              {cardapioSubtab === "sabores" && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    
                    {/* Left item list */}
                    <div className="lg:col-span-2 space-y-3">
                      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-slate-100 p-3 rounded-xl gap-2 font-sans border border-slate-200">
                        <div className="flex items-center gap-2 w-full sm:w-auto">
                          <input
                            type="text"
                            placeholder="Buscar sabor ou bebida..."
                            value={cardapioSearch}
                            onChange={(e) => setCardapioSearch(e.target.value)}
                            className="bg-white text-slate-800 border border-slate-300 rounded-lg px-2.5 py-1 text-xs w-full sm:w-48 outline-none focus:border-red-500 font-medium"
                          />
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {[
                            { id: "all", label: "TUDO" },
                            { id: "pizza", label: "Pizzas 🍕" },
                            { id: "combos", label: "Combos & Promos 🎁" },
                            { id: "refri", label: "Refri 🥤" },
                            { id: "suco", label: "Sucos 🧃" },
                            { id: "cerveja", label: "Cerveja 🍺" }
                          ].map(opt => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                playSound("click");
                                const filterId = opt.id as any;
                                setCardapioFilter(filterId);
                                if (filterId === "refri") {
                                  const targetCat = categories.find(c => c.id === "cat_refri" || c.name.toLowerCase().includes("refri") || c.name.toLowerCase().includes("refrigerante") || c.type === "bebida");
                                  if (targetCat) setNewItemCategoryId(targetCat.id);
                                } else if (filterId === "suco") {
                                  const targetCat = categories.find(c => c.id === "cat_suco" || c.name.toLowerCase().includes("suco"));
                                  if (targetCat) setNewItemCategoryId(targetCat.id);
                                } else if (filterId === "cerveja") {
                                  const targetCat = categories.find(c => c.id === "cat_cerveja" || c.name.toLowerCase().includes("cerveja"));
                                  if (targetCat) setNewItemCategoryId(targetCat.id);
                                } else if (filterId === "pizza") {
                                  const targetCat = categories.find(c => c.type === "pizza" || c.id === "cat_salgada");
                                  if (targetCat) setNewItemCategoryId(targetCat.id);
                                } else if (filterId === "combos") {
                                  const targetCat = categories.find(c => c.id === "cat_combos" || (c.type as string) === "combo" || c.name.toLowerCase().includes("combo"));
                                  if (targetCat) setNewItemCategoryId(targetCat.id);
                                }
                              }}
                              className={`px-2 py-1 rounded text-[10px] font-extrabold uppercase transition cursor-pointer ${
                                cardapioFilter === opt.id
                                  ? "bg-red-600 text-white shadow-xs"
                                  : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex justify-between items-center bg-slate-50 p-2 rounded-md border border-slate-200">
                        <span className="text-xs text-slate-500 uppercase font-black tracking-wider">Produtos Cadastrados</span>
                        <span className="text-xs font-bold text-slate-600 bg-white px-2 py-0.5 rounded shadow-xs">
                          {
                            (menuItems || []).filter(item => {
                              const s = (cardapioSearch || "").toLowerCase();
                              const matchesSearch = (item.name || "").toLowerCase().includes(s) || 
                                                    (item.description || "").toLowerCase().includes(s);
                              if (!matchesSearch) return false;

                              const cat = (categories || []).find(c => c.id === item.categoryId);
                              const typeStr = (cat?.type || "").toLowerCase();
                              const catName = (cat?.name || "").toLowerCase();
                              const itemName = (item.name || "").toLowerCase();
                              const itemDesc = (item.description || "").toLowerCase();
                              const itemId = (item.id || "").toLowerCase();

                              const isDrinkCat = (cat && (cat.id === "cat_refri" || cat.id === "cat_suco" || cat.id === "cat_cerveja" || typeStr === "bebida" || catName.includes("refri") || catName.includes("refrigerante") || catName.includes("bebida")));
                              const isPizza = !isDrinkCat && (typeStr === "pizza" || catName.includes("pizza") || isPizzaName(item.name));
                              const isCombo = (cat && (cat.id === "cat_combos" || (cat.type as string) === "combo" || catName.includes("combo") || catName.includes("promo"))) ||
                                              (item.includedSodas && item.includedSodas.length > 0) ||
                                              (item.allowedFlavorCategories && item.allowedFlavorCategories.length > 0) ||
                                              itemId.includes("combo") ||
                                              itemId.includes("promo") ||
                                              itemName.includes("combo") ||
                                              itemName.includes("promo");

                              if (cardapioFilter === "pizza") {
                                return isPizza;
                              }
                              if (cardapioFilter === "combos") {
                                return isCombo;
                              }
                              if (cardapioFilter === "refri") {
                                if (isPizza || isCombo) return false;
                                const isBeer = catName.includes("cerveja") || catName.includes("chopp") || itemName.includes("cerveja") || itemName.includes("heineken") || itemName.includes("brahma") || itemName.includes("skol") || itemName.includes("amstel") || itemName.includes("budweiser") || itemName.includes("stella") || itemName.includes("corona");
                                const isJuice = catName.includes("suco") || (itemName.includes("suco") && !itemName.includes("refri"));
                                if (isBeer || isJuice) return false;
                                return true;
                              }
                              if (cardapioFilter === "suco") {
                                if (isPizza || isCombo) return false;
                                return catName.includes("suco") || itemName.includes("suco") || itemName.includes("del valle") || itemName.includes("prats") || itemDesc.includes("suco");
                              }
                              if (cardapioFilter === "cerveja") {
                                if (isPizza || isCombo) return false;
                                return catName.includes("cerveja") || catName.includes("chopp") || itemName.includes("cerveja") || itemName.includes("chopp") || itemName.includes("heineken") || itemName.includes("brahma") || itemName.includes("skol") || itemName.includes("amstel") || itemName.includes("budweiser") || itemName.includes("stella") || itemName.includes("corona");
                              }
                              return true;
                            }).length
                          } Sabores Encontrados
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[380px] overflow-y-auto pr-1">
                        {(() => {
                          const { rankings, counts } = getMenuItemRankings();
                          return (menuItems || [])
                            .filter(item => {
                              const s = (cardapioSearch || "").toLowerCase();
                              const matchesSearch = (item.name || "").toLowerCase().includes(s) || 
                                                    (item.description || "").toLowerCase().includes(s);
                              if (!matchesSearch) return false;

                              const cat = (categories || []).find(c => c.id === item.categoryId);
                              const typeStr = (cat?.type || "").toLowerCase();
                              const catName = (cat?.name || "").toLowerCase();
                              const itemName = (item.name || "").toLowerCase();
                              const itemDesc = (item.description || "").toLowerCase();
                              const itemId = (item.id || "").toLowerCase();

                              const isDrinkCat = (cat && (cat.id === "cat_refri" || cat.id === "cat_suco" || cat.id === "cat_cerveja" || typeStr === "bebida" || catName.includes("refri") || catName.includes("refrigerante") || catName.includes("bebida")));
                              const isPizza = !isDrinkCat && (typeStr === "pizza" || catName.includes("pizza") || isPizzaName(item.name));
                              const isCombo = (cat && (cat.id === "cat_combos" || (cat.type as string) === "combo" || catName.includes("combo") || catName.includes("promo"))) ||
                                              (item.includedSodas && item.includedSodas.length > 0) ||
                                              (item.allowedFlavorCategories && item.allowedFlavorCategories.length > 0) ||
                                              itemId.includes("combo") ||
                                              itemId.includes("promo") ||
                                              itemName.includes("combo") ||
                                              itemName.includes("promo");

                              if (cardapioFilter === "pizza") {
                                return isPizza;
                              }
                              if (cardapioFilter === "combos") {
                                return isCombo;
                              }
                              if (cardapioFilter === "refri") {
                                if (isPizza || isCombo) return false;
                                const isBeer = catName.includes("cerveja") || catName.includes("chopp") || itemName.includes("cerveja") || itemName.includes("heineken") || itemName.includes("brahma") || itemName.includes("skol") || itemName.includes("amstel") || itemName.includes("budweiser") || itemName.includes("stella") || itemName.includes("corona");
                                const isJuice = catName.includes("suco") || (itemName.includes("suco") && !itemName.includes("refri"));
                                if (isBeer || isJuice) return false;
                                return true;
                              }
                              if (cardapioFilter === "suco") {
                                if (isPizza || isCombo) return false;
                                return catName.includes("suco") || itemName.includes("suco") || itemName.includes("del valle") || itemName.includes("prats") || itemDesc.includes("suco");
                              }
                              if (cardapioFilter === "cerveja") {
                                if (isPizza || isCombo) return false;
                                return catName.includes("cerveja") || catName.includes("chopp") || itemName.includes("cerveja") || itemName.includes("chopp") || itemName.includes("heineken") || itemName.includes("brahma") || itemName.includes("skol") || itemName.includes("amstel") || itemName.includes("budweiser") || itemName.includes("stella") || itemName.includes("corona");
                              }
                              return true;
                            })
                            .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
                            .map(item => {
                              const cat = categories.find(c => c.id === item.categoryId);
                              const catName = cat?.name || "N/D";
                              const isPizza = cat?.type === "pizza" || (cat?.name || "").toLowerCase().includes("pizza");

                              // Values for Balcão
                              let balcao30 = 0;
                              let balcao40 = item.price;
                              if (isPizza) {
                                const type = getFixedPizzaFlavorType(item.name);
                                if (type === "promocional") {
                                  balcao30 = pizzaCategoryPrices.promocional30cm ?? 39.90;
                                  balcao40 = pizzaCategoryPrices.promocional40cm ?? 44.90;
                                } else if (type === "especial") {
                                  balcao30 = pizzaCategoryPrices.especial30cm ?? 56.90;
                                  balcao40 = pizzaCategoryPrices.especial40cm ?? 69.90;
                                } else {
                                  balcao30 = pizzaCategoryPrices.tradicional30cm ?? 44.90;
                                  balcao40 = pizzaCategoryPrices.tradicional40cm ?? 49.90;
                                }
                              }

                              // Values for Delivery
                              let delivery30 = item.deliveryPrice30cm || (item.price * 0.8);
                              let delivery40 = item.deliveryPrice || item.price;
                              if (isPizza) {
                                const type = getFixedPizzaFlavorType(item.name);
                                if (type === "promocional") {
                                  delivery30 = 49.90;
                                  delivery40 = 41.90;
                                } else if (type === "especial") {
                                  delivery30 = 58.90;
                                  delivery40 = 73.90;
                                } else {
                                  delivery30 = 54.90;
                                  delivery40 = 46.90;
                                }
                              }

                              const itemRank = rankings[item.id] || 1;
                              const itemOrdersCount = counts[item.id] || 0;

                              return (
                                <div key={item.id} className="bg-white rounded-xl p-3 select-text border border-slate-200 flex gap-3 shadow-xs hover:border-slate-350 relative justify-between transition-all">
                                  <div className="flex gap-3 min-w-0 flex-1">
                                    {/* Image block container with Upload Button above the image */}
                                    {!isNoImageProduct(item.name, item.id) && (
                                      <div className="flex flex-col items-center gap-1 shrink-0 select-none">
                                        <label className="text-[8px] font-black uppercase text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 rounded px-1.5 py-0.5 cursor-pointer text-center select-none transition-all duration-150 active:scale-95 flex items-center justify-center gap-0.5 w-14" title="Upload foto">
                                          <Camera className="w-2.5 h-2.5 shrink-0" />
                                          <span>FOTO</span>
                                          <input
                                            type="file"
                                            accept="image/*"
                                            className="hidden"
                                            onChange={async (e) => {
                                              const file = e.target.files?.[0];
                                              if (file) {
                                                try {
                                                  const compressed = await compressImage(file, 600, 0.82);
                                                  if (compressed) {
                                                    onUpdateMenuItem(item.id, { ...item, image: compressed });
                                                    playSound("status-change");
                                                  }
                                                } catch (err) {
                                                  console.error("Error compressing image:", err);
                                                }
                                              }
                                            }}
                                          />
                                        </label>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const url = prompt("Cole a URL ou link da foto para " + item.name + ":", item.image || "");
                                            if (url !== null && url.trim() !== "") {
                                              onUpdateMenuItem(item.id, { ...item, image: url.trim() });
                                              playSound("status-change");
                                            }
                                          }}
                                          title="Clique para alterar foto colando uma URL"
                                          className="group relative cursor-pointer"
                                        >
                                          <img src={item.image} alt={item.name} className="w-14 h-14 rounded-lg object-cover bg-slate-100 border border-slate-200 self-center hover:opacity-80 transition-opacity" referrerPolicy="no-referrer" />
                                          <span className="absolute bottom-0 inset-x-0 bg-black/75 text-white text-[7px] font-bold text-center py-0.5 rounded-b-lg opacity-0 group-hover:opacity-100 transition-opacity">ALTERAR 🔗</span>
                                        </button>
                                      </div>
                                    )}

                                    <div className="min-w-0 flex-1 space-y-1.5 text-left">
                                      {/* Badges line: Availability select & Classification select */}
                                      <div className="flex flex-wrap items-center gap-1.5 select-none">
                                        <select
                                          value={item.isAvailable ? "disponivel" : "pausado"}
                                          onChange={(e) => {
                                            const available = e.target.value === "disponivel";
                                            onUpdateMenuItem(item.id, { ...item, isAvailable: available });
                                            playSound("status-change");
                                          }}
                                          className={`px-1.5 py-0.5 text-[9px] font-black rounded cursor-pointer border tracking-wider outline-none ${
                                            item.isAvailable
                                              ? "bg-green-50 text-green-700 border-green-200"
                                              : "bg-red-50 text-red-600 border-red-200"
                                          }`}
                                        >
                                          <option value="disponivel">DISPONÍVEL</option>
                                          <option value="pausado">PAUSADO</option>
                                        </select>

                                        {isPizza ? (
                                          (() => {
                                            const fixedType = getFixedPizzaFlavorType(item.name);
                                            return (
                                              <span className={`px-1.5 py-0.5 text-[9px] font-black rounded border tracking-wider uppercase select-none ${
                                                fixedType === "promocional"
                                                  ? "bg-amber-50 text-amber-600 border-amber-200"
                                                  : fixedType === "especial"
                                                  ? "bg-purple-50 text-purple-600 border-purple-200"
                                                  : isSweetPizzaName(item.name)
                                                  ? "bg-fuchsia-50 text-fuchsia-800 border-fuchsia-200"
                                                  : "bg-teal-50 text-teal-600 border-teal-200"
                                              }`}>
                                                Fixo: {fixedType}{isSweetPizzaName(item.name) ? " (doce)" : ""}
                                              </span>
                                            );
                                          })()
                                        ) : (
                                          <select
                                            value={item.categoryId}
                                            onChange={(e) => {
                                              onUpdateMenuItem(item.id, { ...item, categoryId: e.target.value });
                                              playSound("click");
                                            }}
                                            className="text-[9px] text-slate-700 font-bold bg-slate-50 border border-slate-200 px-1.5 py-0.5 rounded uppercase outline-none cursor-pointer"
                                          >
                                            {categories.map(c => (
                                              <option key={c.id} value={c.id}>{c.name}</option>
                                            ))}
                                          </select>
                                        )}
                                      </div>

                                      {/* Flavor / Product name in entire layout height with Delete button directly next to it */}
                                      <div className="flex items-start gap-1.5 w-full">
                                        <textarea
                                          value={item.name}
                                          onChange={(e) => {
                                            onUpdateMenuItem(item.id, { ...item, name: e.target.value });
                                          }}
                                          rows={2}
                                          className="font-extrabold text-[12px] uppercase text-slate-900 border border-slate-200 focus:border-red-500 focus:bg-slate-50 rounded px-2 py-1 w-full outline-none transition-all resize-none leading-tight"
                                          placeholder="Nome do Sabor"
                                          title="Clique para editar o nome diretamente. Use as linhas que desejar."
                                        />
                                        <button
                                          onClick={() => {
                                            handleEditItemClick(item);
                                            window.scrollTo({ top: 300, behavior: "smooth" });
                                          }}
                                          className="p-1 px-2 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition shrink-0 border border-slate-200 hover:border-blue-200 cursor-pointer"
                                          title="Editar produto no formulário acima"
                                        >
                                          <Edit className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          onClick={() => {
                                            if (confirm(`Deseja realmente remover o sabor ${item.name}?`)) {
                                              onDeleteMenuItem(item.id);
                                              playSound("error");
                                            }
                                          }}
                                          className="p-1 px-2 text-slate-400 hover:text-red-500 hover:bg-rose-50 rounded-lg transition shrink-0 border border-slate-200 hover:border-red-200 cursor-pointer"
                                          title="Remover sabor"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>

                                      {/* Prices edit block - Increased layout width significantly */}
                                      <div className="flex flex-col gap-1.5 mt-2 font-mono text-[10px] text-slate-600 border-t border-slate-100 pt-2 text-left">
                                        {isPizza ? (
                                          <>
                                            <div className="flex flex-col sm:flex-row sm:items-center gap-1">
                                              <span className="font-extrabold text-slate-700 text-[9px] uppercase min-w-[55px]">BALCÃO:</span>
                                              <div className="flex flex-wrap items-center gap-2">
                                                <div className="flex items-center gap-0.5">
                                                  <span className="text-slate-400 text-[9px] font-bold">30cm R$</span>
                                                  <input
                                                    type="number"
                                                    step="0.01"
                                                    value={balcao30}
                                                    onChange={(e) => {
                                                      const val = parseFloat(e.target.value) || 0;
                                                      onUpdateMenuItem(item.id, { ...item, price30cm: val });
                                                    }}
                                                    className="w-24 text-[10px] font-black text-[#f43f5e] bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5 text-center outline-none focus:border-red-500 focus:bg-white"
                                                  />
                                                </div>
                                                <div className="flex items-center gap-0.5">
                                                  <span className="text-slate-400 text-[9px] font-bold">40cm R$</span>
                                                  <input
                                                    type="number"
                                                    step="0.01"
                                                    value={balcao40}
                                                    onChange={(e) => {
                                                      const val = parseFloat(e.target.value) || 0;
                                                      onUpdateMenuItem(item.id, { ...item, price: val });
                                                    }}
                                                    className="w-24 text-[10px] font-black text-[#f43f5e] bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5 text-center outline-none focus:border-red-500 focus:bg-white"
                                                  />
                                                </div>
                                              </div>
                                            </div>

                                            <div className="flex flex-col sm:flex-row sm:items-center gap-1">
                                              <span className="font-extrabold text-slate-700 text-[9px] uppercase min-w-[55px]">DELIVERY:</span>
                                              <div className="flex flex-wrap items-center gap-2">
                                                <div className="flex items-center gap-0.5">
                                                  <span className="text-slate-400 text-[9px] font-bold">30cm R$</span>
                                                  <input
                                                    type="number"
                                                    step="0.01"
                                                    value={delivery30}
                                                    onChange={(e) => {
                                                      const val = parseFloat(e.target.value) || 0;
                                                      onUpdateMenuItem(item.id, { ...item, deliveryPrice30cm: val });
                                                    }}
                                                    className="w-24 text-[10px] font-black text-[#f43f5e] bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5 text-center outline-none focus:border-red-500 focus:bg-white"
                                                  />
                                                </div>
                                                <div className="flex items-center gap-0.5">
                                                  <span className="text-slate-400 text-[9px] font-bold">40cm R$</span>
                                                  <input
                                                    type="number"
                                                    step="0.01"
                                                    value={delivery40}
                                                    onChange={(e) => {
                                                      const val = parseFloat(e.target.value) || 0;
                                                      onUpdateMenuItem(item.id, { ...item, deliveryPrice: val });
                                                    }}
                                                    className="w-24 text-[10px] font-black text-[#f43f5e] bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5 text-center outline-none focus:border-red-500 focus:bg-white"
                                                  />
                                                </div>
                                              </div>
                                            </div>
                                          </>
                                        ) : (
                                          <>
                                            <div className="flex items-center gap-1.5">
                                              <span className="font-extrabold text-slate-700 text-[9px] uppercase min-w-[55px]">BALCÃO:</span>
                                              <div className="flex items-center gap-1">
                                                <span className="text-slate-400 text-[9px] font-bold">R$</span>
                                                <input
                                                  type="number"
                                                  step="0.01"
                                                  value={item.price}
                                                  onChange={(e) => {
                                                    const val = parseFloat(e.target.value) || 0;
                                                    onUpdateMenuItem(item.id, { ...item, price: val });
                                                  }}
                                                  className="w-28 text-[10px] font-black text-slate-800 bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5 text-center outline-none focus:border-red-500 focus:bg-white"
                                                />
                                              </div>
                                            </div>

                                            <div className="flex items-center gap-1.5">
                                              <span className="font-extrabold text-[#f43f5e] text-[9px] uppercase min-w-[55px]">DELIVERY:</span>
                                              <div className="flex items-center gap-1">
                                                <span className="text-[#f43f5e] text-[9px] font-bold">R$</span>
                                                <input
                                                  type="number"
                                                  step="0.01"
                                                  value={item.deliveryPrice ?? item.price}
                                                  onChange={(e) => {
                                                    const val = parseFloat(e.target.value) || 0;
                                                    onUpdateMenuItem(item.id, { ...item, deliveryPrice: val });
                                                  }}
                                                  className="w-28 text-[10px] font-black text-[#f43f5e] bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5 text-center outline-none focus:border-red-500 focus:bg-white"
                                                />
                                              </div>
                                            </div>
                                          </>
                                        )}
                                      </div>

                                      {/* Dynamic Popularity Ranking inside Card content */}
                                      <div className="text-[10px] text-slate-500 font-extrabold mt-2 uppercase flex items-center gap-1 pt-1.5 border-t border-dashed border-slate-100 leading-none">
                                        🏆 RANKING: 
                                        <span className="text-amber-500 font-black">
                                          #{itemRank}º lugar {itemOrdersCount > 0 ? `(${itemOrdersCount} ${itemOrdersCount === 1 ? 'pedido' : 'pedidos'})` : '(sem pedidos)'}
                                        </span>
                                      </div>

                                    </div>
                                  </div>
                                </div>
                              );
                            });
                        })()}
                      </div>
                    </div>

                    {/* Right add / edit form */}
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 h-fit">
                      <div className="flex justify-between items-center border-b border-slate-200 pb-1.5 mb-3">
                        <h4 className="font-extrabold text-xs text-slate-800 flex items-center gap-1">
                          {editingMenuItemId ? "✏️ Editar Sabor" : "➕ Adicionar Sabor / Produto"}
                        </h4>
                        {editingMenuItemId && (
                          <button onClick={handleCancelEditItem} className="text-xs text-red-500 hover:underline">
                            Cancelar
                          </button>
                        )}
                      </div>

                      <form onSubmit={handleSaveMenuItem} className="space-y-3 text-xs">
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 uppercase block mb-0.5">Nome do sabor ou Bebida</label>
                          <input
                            type="text"
                            required
                            placeholder="Ex: Frango com Requeijão, Coca lata"
                            value={newItemName}
                            onChange={(e) => setNewItemName(e.target.value)}
                            className="w-full bg-white text-slate-800 border border-slate-200 rounded px-2.5 py-1.5 outline-none focus:ring-1 focus:ring-red-500 font-medium"
                          />
                        </div>

                        <div>
                          <label className="text-[10px] font-bold text-slate-500 uppercase block mb-0.5">Categoria Pertencente</label>
                          <select
                            required
                            value={newItemCategoryId}
                            onChange={(e) => setNewItemCategoryId(e.target.value)}
                            className="w-full bg-white text-slate-800 border border-slate-200 rounded px-2.5 py-1.5 outline-none font-medium"
                          >
                            <option value="">Selecione categoria...</option>
                            {categories.map(cat => (
                              <option key={cat.id} value={cat.id}>{cat.name} ({cat.type === "pizza" ? "Pizza 🍕" : "Bebida/Outro 🥤"})</option>
                            ))}
                          </select>
                        </div>

                        {/* Dynamic category-specific pricing settings */}
                        {(() => {
                          const catObj = categories.find(c => c.id === newItemCategoryId);
                          const isPizza = catObj?.type === "pizza" || (catObj?.name || "").toLowerCase().includes("pizza");

                          if (isPizza) {
                            return (
                              <div className="space-y-2.5 border-t border-slate-200 pt-2.5">
                                <div>
                                  <label className="text-[10px] font-bold text-slate-500 uppercase block mb-0.5">Tipo do Sabor (Classificação)</label>
                                  <select
                                    value={newItemFlavorType || "tradicional"}
                                    onChange={(e) => setNewItemFlavorType(e.target.value as any)}
                                    className="w-full bg-white text-slate-800 border border-slate-200 rounded px-2.5 py-1.5 outline-none font-bold"
                                  >
                                    <option value="promocional">PROMOCIONAIS</option>
                                    <option value="tradicional">TRADICIONAIS</option>
                                    <option value="especial">ESPECIAIS</option>
                                  </select>
                                </div>

                                <div className="bg-amber-50 border border-amber-200 p-2.5 rounded-lg text-[10.5px] text-amber-900 space-y-1 font-sans">
                                  <p className="font-extrabold text-[11px] text-amber-950">💰 Valores Fixos de Venda Balcão / Viagem:</p>
                                  {newItemFlavorType === "promocional" && (
                                    <>
                                      <p>• Pizza 30cm (Média): <strong className="text-red-700">R$ 39,90</strong></p>
                                      <p>• Pizza 40cm (Grande): <strong className="text-red-700">R$ 44,90</strong></p>
                                    </>
                                  )}
                                  {newItemFlavorType === "especial" && (
                                    <>
                                      <p>• Pizza 30cm (Média): <strong className="text-red-700">R$ 56,90</strong></p>
                                      <p>• Pizza 40cm (Grande): <strong className="text-red-700">R$ 69,90</strong></p>
                                    </>
                                  )}
                                  {(newItemFlavorType === "tradicional" || !newItemFlavorType) && (
                                    <>
                                      <p>• Pizza 30cm (Média): <strong className="text-red-700">R$ 44,90</strong></p>
                                      <p>• Pizza 40cm (Grande): <strong className="text-red-700">R$ 49,90</strong></p>
                                    </>
                                  )}
                                </div>

                                <div className="space-y-2 border-t border-slate-200 pt-2 pb-1">
                                  <p className="text-[10px] font-black uppercase text-slate-500">Configuração de Valores Delivery / Site Cliente</p>
                                  <div className="grid grid-cols-2 gap-2">
                                    <div>
                                      <label className="text-[9px] font-bold text-slate-400 uppercase block mb-0.5">🌐 Site 30cm (R$)</label>
                                      <input
                                        type="text"
                                        placeholder="Ex: 44.90"
                                        value={newItemDeliveryPrice30cm}
                                        onChange={(e) => setNewItemDeliveryPrice30cm(e.target.value)}
                                        className="w-full bg-white text-slate-800 border border-slate-200 rounded px-2 py-1 outline-none font-bold"
                                      />
                                    </div>
                                    <div>
                                      <label className="text-[9px] font-bold text-slate-400 uppercase block mb-0.5">🌐 Site 40cm (R$)</label>
                                      <input
                                        type="text"
                                        placeholder="Ex: 52.90"
                                        value={newItemDeliveryPrice}
                                        onChange={(e) => setNewItemDeliveryPrice(e.target.value)}
                                        className="w-full bg-white text-slate-800 border border-slate-200 rounded px-2 py-1 outline-none font-bold"
                                      />
                                    </div>
                                  </div>
                                  <p className="text-[9px] text-slate-400 leading-snug">Se deixado em branco, o sistema usará automaticamente os valores fixos de Balcão correspondente ao tipo do sabor.</p>
                                </div>
                              </div>
                            );
                          } else {
                            const isCombo = catObj?.id === "cat_combos" || 
                                            (catObj?.name || "").toLowerCase().includes("combo") || 
                                            (catObj?.name || "").toLowerCase().includes("promo");
                            
                            // Get all active beverages/drinks to select for includedSodas
                            const registeredBeverages = menuItems.filter(item => {
                              const cat = categories.find(c => c.id === item.categoryId);
                              const isPizza = cat ? (cat.type === "pizza" || cat.name.toLowerCase().includes("pizza")) : isPizzaName(item.name);
                              const isCombo = cat ? (cat.id === "cat_combos" || (cat.type as string) === "combo" || cat.name.toLowerCase().includes("combo")) : false;
                              return !isPizza && !isCombo;
                            });

                            return (
                              <div className="space-y-3 border-t border-slate-200 pt-2.5">
                                {isCombo ? (
                                  <div className="space-y-2">
                                    <div className="grid grid-cols-2 gap-2">
                                      <div>
                                        <label className="text-[10px] font-bold text-slate-500 uppercase block mb-0.5">💰 Preço Combo 30cm (R$)</label>
                                        <input
                                          type="text"
                                          placeholder="Ex: 54.90"
                                          value={newItemPrice30cm}
                                          onChange={(e) => {
                                            setNewItemPrice30cm(e.target.value);
                                            setNewItemDeliveryPrice30cm(e.target.value);
                                          }}
                                          className="w-full bg-white text-slate-800 border border-slate-200 rounded px-2.5 py-1.5 outline-none font-bold text-emerald-600 animate-pulse-subtle"
                                        />
                                      </div>
                                      <div>
                                        <label className="text-[10px] font-bold text-slate-500 uppercase block mb-0.5">💰 Preço Combo 40cm (R$)</label>
                                        <input
                                          type="text"
                                          required={!isPizza}
                                          placeholder="Ex: 64.90"
                                          value={newItemPrice}
                                          onChange={(e) => {
                                            setNewItemPrice(e.target.value);
                                            setNewItemDeliveryPrice(e.target.value);
                                          }}
                                          className="w-full bg-white text-slate-800 border border-slate-200 rounded px-2.5 py-1.5 outline-none font-bold text-emerald-600"
                                        />
                                      </div>
                                    </div>
                                    <p className="text-[9px] text-slate-400 leading-snug">Preço único do combo (válido tanto para Balcão quanto para Delivery).</p>
                                  </div>
                                ) : (
                                  <div>
                                    <div className="grid grid-cols-2 gap-2">
                                      <div className="col-span-2">
                                        <label className="text-[10px] font-bold text-slate-500 uppercase block mb-0.5">Preço Único (R$)</label>
                                        <input
                                          type="text"
                                          required={!isPizza}
                                          placeholder="Ex: 6.50"
                                          value={newItemPrice}
                                          onChange={(e) => {
                                            setNewItemPrice(e.target.value);
                                            setNewItemDeliveryPrice(e.target.value);
                                          }}
                                          className="w-full bg-white text-slate-800 border border-slate-200 rounded px-2.5 py-1.5 outline-none font-bold text-red-600"
                                        />
                                      </div>
                                    </div>
                                    <p className="text-[9px] text-slate-400 leading-snug">Preço único do item (válido tanto para Balcão quanto para Delivery).</p>
                                  </div>
                                )}

                                {isCombo && (
                                  <div className="bg-red-50/50 border border-red-100 p-2.5 rounded-lg space-y-3 text-[10.5px]">
                                    <p className="font-extrabold text-[11px] text-red-950 uppercase tracking-wide">⚙️ Configurações Adicionais do Combo</p>
                                    
                                    {/* Types of flavors allowed */}
                                    <div className="space-y-1">
                                      <span className="font-bold text-slate-700 block">🍕 Sabores de Pizza Permitidos:</span>
                                      <div className="flex flex-wrap gap-2.5">
                                        {[
                                          { id: "promocional", label: "Promocionais" },
                                          { id: "tradicional", label: "Tradicionais" },
                                          { id: "especial", label: "Especiais" }
                                        ].map(type => {
                                          const isChecked = newItemAllowedFlavorCategories.includes(type.id);
                                          return (
                                            <label key={type.id} className="flex items-center gap-1 cursor-pointer select-none">
                                              <input
                                                type="checkbox"
                                                checked={isChecked}
                                                onChange={(e) => {
                                                  playSound("click");
                                                  if (e.target.checked) {
                                                    setNewItemAllowedFlavorCategories([...newItemAllowedFlavorCategories, type.id]);
                                                  } else {
                                                    setNewItemAllowedFlavorCategories(newItemAllowedFlavorCategories.filter(t => t !== type.id));
                                                  }
                                                }}
                                                className="rounded text-red-600 focus:ring-red-555 border-slate-300 w-3.5 h-3.5"
                                              />
                                              <span className="font-medium text-slate-700 text-[10px]">{type.label}</span>
                                            </label>
                                          );
                                        })}
                                      </div>
                                    </div>

                                    {/* Pizza sizes allowed */}
                                    <div className="space-y-1">
                                      <span className="font-bold text-slate-700 block">📏 Tamanhos de Pizza Permitidos:</span>
                                      <div className="flex gap-4">
                                        {["30cm", "40cm"].map(size => {
                                          const isChecked = newItemComboSizes.includes(size);
                                          return (
                                            <label key={size} className="flex items-center gap-1 cursor-pointer select-none">
                                              <input
                                                type="checkbox"
                                                checked={isChecked}
                                                onChange={(e) => {
                                                  playSound("click");
                                                  if (e.target.checked) {
                                                    setNewItemComboSizes([...newItemComboSizes, size]);
                                                  } else {
                                                    setNewItemComboSizes(newItemComboSizes.filter(s => s !== size));
                                                  }
                                                }}
                                                className="rounded text-red-600 focus:ring-red-555 border-slate-300 w-3.5 h-3.5"
                                              />
                                              <span className="font-medium text-slate-700 text-[10px]">{size}</span>
                                            </label>
                                          );
                                        })}
                                      </div>
                                    </div>

                                    {/* Available days of the week */}
                                    <div className="space-y-1">
                                      <span className="font-bold text-slate-700 block">📅 Dias da Semana no Cardápio:</span>
                                      <div className="grid grid-cols-4 gap-1.5">
                                        {[
                                          { id: "seg", label: "Seg" },
                                          { id: "ter", label: "Ter" },
                                          { id: "qua", label: "Qua" },
                                          { id: "qui", label: "Qui" },
                                          { id: "sex", label: "Sex" },
                                          { id: "sab", label: "Sáb" },
                                          { id: "dom", label: "Dom" }
                                        ].map(day => {
                                          const isChecked = newItemAvailableDays.includes(day.id);
                                          return (
                                            <label key={day.id} className="flex items-center gap-1 cursor-pointer select-none">
                                              <input
                                                type="checkbox"
                                                checked={isChecked}
                                                onChange={(e) => {
                                                  playSound("click");
                                                  if (e.target.checked) {
                                                    setNewItemAvailableDays([...newItemAvailableDays, day.id]);
                                                  } else {
                                                    setNewItemAvailableDays(newItemAvailableDays.filter(d => d !== day.id));
                                                  }
                                                }}
                                                className="rounded text-red-600 focus:ring-red-555 border-slate-300 w-3 h-3"
                                              />
                                              <span className="text-[10px] font-medium text-slate-700">{day.label}</span>
                                            </label>
                                          );
                                        })}
                                      </div>
                                    </div>

                                    {/* Sabor/Tipo de refrigerante / bebida inclusa */}
                                    <div className="space-y-1.5 border-t border-red-100 pt-2">
                                      <span className="font-bold text-slate-700 block flex items-center gap-1">🥤 Bebidas Inclusas Escolhíveis:</span>
                                      {registeredBeverages.length === 0 ? (
                                        <p className="text-[9px] text-slate-400 italic">Nenhuma bebida cadastrada no sistema.</p>
                                      ) : (
                                        <div className="grid grid-cols-1 gap-1 max-h-[110px] overflow-y-auto border border-red-100/50 bg-white p-1.5 rounded pr-1">
                                          {registeredBeverages.map(bev => {
                                            const isChecked = newItemIncludedSodas.includes(bev.id);
                                            return (
                                              <label key={bev.id} className="flex items-center gap-1.5 cursor-pointer select-none py-0.5 border-b border-slate-50 last:border-0">
                                                <input
                                                  type="checkbox"
                                                  checked={isChecked}
                                                  onChange={(e) => {
                                                    playSound("click");
                                                    if (e.target.checked) {
                                                      setNewItemIncludedSodas([...newItemIncludedSodas, bev.id]);
                                                    } else {
                                                      setNewItemIncludedSodas(newItemIncludedSodas.filter(id => id !== bev.id));
                                                    }
                                                  }}
                                                  className="rounded text-red-600 focus:ring-red-555 border-slate-300 w-3.5 h-3.5"
                                                />
                                                <span className="text-[9px] text-slate-700 font-bold truncate">{bev.name}</span>
                                              </label>
                                            );
                                          })}
                                        </div>
                                      )}
                                      <p className="text-[9px] text-slate-400 leading-snug">Selecione quais das bebidas cadastradas o cliente poderá escolher ao comprar este combo.</p>
                                    </div>

                                    {/* Bordas inclusas / disponíveis no combo */}
                                    <div className="space-y-1.5 border-t border-red-100 pt-2">
                                      <span className="font-bold text-slate-700 block flex items-center gap-1">🥯 Bordas Inclusas Escolhíveis:</span>
                                      {borders.length === 0 ? (
                                        <p className="text-[9px] text-slate-400 italic">Nenhuma borda cadastrada no sistema.</p>
                                      ) : (
                                        <div className="grid grid-cols-1 gap-1 max-h-[110px] overflow-y-auto border border-red-100/50 bg-white p-1.5 rounded pr-1">
                                          {borders.map(bor => {
                                            const isChecked = newItemIncludedBorders.includes(bor.id);
                                            return (
                                              <label key={bor.id} className="flex items-center gap-1.5 cursor-pointer select-none py-0.5 border-b border-slate-50 last:border-0">
                                                <input
                                                  type="checkbox"
                                                  checked={isChecked}
                                                  onChange={(e) => {
                                                    playSound("click");
                                                    if (e.target.checked) {
                                                      setNewItemIncludedBorders([...newItemIncludedBorders, bor.id]);
                                                    } else {
                                                      setNewItemIncludedBorders(newItemIncludedBorders.filter(id => id !== bor.id));
                                                    }
                                                  }}
                                                  className="rounded text-red-600 focus:ring-red-555 border-slate-300 w-3.5 h-3.5"
                                                />
                                                <span className="text-[9px] text-slate-700 font-bold truncate">{bor.name}</span>
                                              </label>
                                            );
                                          })}
                                        </div>
                                      )}
                                      <p className="text-[9px] text-slate-400 leading-snug">Selecione quais das bordas cadastradas o cliente poderá escolher ao comprar este combo.</p>
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          }
                        })()}

                        <div>
                          <label className="text-[10px] font-bold text-slate-500 uppercase block mb-0.5">Foto do Produto (URL ou Arquivo)</label>
                          <div className="flex gap-2 items-center">
                            <input
                              type="text"
                              placeholder="Link https://... ou selecione um arquivo"
                              value={newItemImage}
                              onChange={(e) => setNewItemImage(e.target.value)}
                              className="flex-1 bg-white text-slate-800 border border-slate-200 rounded px-2.5 py-1.5 outline-none text-[10px]"
                            />
                            <label className="bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 rounded px-2.5 py-1.5 text-[10px] font-bold flex items-center gap-1 cursor-pointer shrink-0 transition-all">
                              <Camera className="w-3 h-3" />
                              <span>Enviar Foto</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                    try {
                                      const compressed = await compressImage(file, 600, 0.82);
                                      if (compressed) {
                                        setNewItemImage(compressed);
                                        playSound("status-change");
                                      }
                                    } catch (err) {
                                      console.error("Error compressing image:", err);
                                    }
                                  }
                                }}
                              />
                            </label>
                          </div>
                          {newItemImage && (
                            <div className="mt-1.5 flex items-center gap-2">
                              <img src={newItemImage} alt="Prévia" className="w-10 h-10 rounded object-cover border border-slate-200" referrerPolicy="no-referrer" />
                              <span className="text-[9px] text-slate-500 font-medium">Prévia da foto selecionada</span>
                            </div>
                          )}
                        </div>

                        <div>
                          <label className="text-[10px] font-bold text-slate-500 uppercase block mb-0.5">Descrição Detalhada</label>
                          <textarea
                            placeholder="Ingredientes e detalhes adicionais de preparo..."
                            value={newItemDescription}
                            onChange={(e) => setNewItemDescription(e.target.value)}
                            className="w-full bg-white text-slate-800 border border-slate-200 rounded px-2.5 py-1.5 outline-none min-h-[50px] font-medium"
                          ></textarea>
                        </div>

                        {/* Checkbox list of components / ingredients for pizza items */}
                        {(() => {
                          const catObj = categories.find(c => c.id === newItemCategoryId);
                          const isPizza = catObj?.type === "pizza" || (catObj?.name || "").toLowerCase().includes("pizza");
                          if (isPizza) {
                            return (
                              <div className="border border-slate-200 bg-white p-2.5 rounded-lg space-y-1.5">
                                <label className="text-[10px] font-black text-slate-500 uppercase block tracking-wider">🥦 Componentes de Sabores (Ingredientes)</label>
                                <div className="grid grid-cols-2 gap-1.5 max-h-[140px] overflow-y-auto pr-1">
                                  {ingredients.map(ing => {
                                    const isChecked = selectedNewItemIngredients.includes(ing.id);
                                    return (
                                      <label key={ing.id} className="flex items-center gap-1.5 text-[10.5px] font-bold text-slate-700 cursor-pointer select-none">
                                        <input
                                          type="checkbox"
                                          checked={isChecked}
                                          onChange={(e) => {
                                            playSound("click");
                                            if (e.target.checked) {
                                              setSelectedNewItemIngredients([...selectedNewItemIngredients, ing.id]);
                                            } else {
                                              setSelectedNewItemIngredients(selectedNewItemIngredients.filter(id => id !== ing.id));
                                            }
                                          }}
                                          className="rounded text-red-600 focus:ring-red-550 border-slate-300 w-3.5 h-3.5"
                                        />
                                        <span className={!ing.isAvailable ? "line-through text-slate-400 font-medium" : ""}>{ing.name}</span>
                                        {!ing.isAvailable && <span className="text-[7.5px] font-black uppercase text-red-500 bg-red-100 px-1 rounded">Pausado</span>}
                                      </label>
                                    );
                                  })}
                                </div>
                                <p className="text-[9px] text-slate-400 leading-snug">Marque os componentes deste sabor. Se qualquer item for pausado, o sabor pausará automaticamente!</p>
                              </div>
                            );
                          }
                          return null;
                        })()}

                        <button
                          type="submit"
                          className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-2 rounded uppercase transition cursor-pointer"
                        >
                          {editingMenuItemId ? "Salvar Alterações 💾" : "Cadastrar Item 🍕"}
                        </button>
                      </form>
                    </div>

                  </div>
                </div>
              )}

              {/* Cardapio Subtab: CATEGORIAS */}
              {cardapioSubtab === "categorias" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                  
                  {/* Left categories panel */}
                  <div className="space-y-3">
                    <span className="text-[10px] uppercase font-black text-slate-400 tracking-wider block">Categorias Cadastradas</span>
                    
                    <div className="space-y-2">
                      {categories.map(category => (
                        <div key={category.id} className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                          <div>
                            <span className="font-bold text-slate-900">{category.name}</span>
                            <span className="ml-2 bg-slate-200 text-slate-700 px-2 py-0.5 rounded-full text-[9px] uppercase font-bold">
                              {category.type === "pizza" ? "🍕 Pizza" : "🥤 Bebida / Outros"}
                            </span>
                          </div>
                          
                          <div className="flex items-center gap-2">
                            {/* Toggle category availability */}
                            <button
                              onClick={() => {
                                playSound("status-change");
                                onUpdateCategory(category.id, {
                                  ...category,
                                  isAvailable: !category.isAvailable
                                });
                              }}
                              className={`p-1 px-2 text-[9px] font-extrabold rounded cursor-pointer ${
                                category.isAvailable ? "bg-green-100 text-green-700" : "bg-red-100 text-red-600"
                              }`}
                            >
                              {category.isAvailable ? "ATIVO" : "PAUSADO"}
                            </button>

                            <button
                              onClick={() => {
                                if (confirm("Deseja realmente remover esta categoria?")) {
                                  onDeleteCategory(category.id);
                                  playSound("error");
                                }
                              }}
                              className="p-1.5 text-slate-400 hover:text-red-500 rounded transition cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Right form category creator & custom classification prices */}
                  <div className="space-y-4">
                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 h-fit">
                      <h4 className="font-black border-b border-slate-200 pb-1.5 mb-3 text-slate-800">
                        📂 Criar Nova Categoria Customizada
                      </h4>

                      <form onSubmit={handleCreateCategory} className="space-y-3">
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Nome da Categoria</label>
                          <input
                            type="text"
                            required
                            placeholder="Ex: Cervejas Artesanais, Pizza Vegetariana"
                            value={newCatName}
                            onChange={(e) => setNewCatName(e.target.value)}
                            className="w-full bg-white text-slate-800 border border-slate-200 rounded px-3 py-1.5 outline-none focus:ring-1 focus:ring-red-500 text-xs"
                          />
                        </div>

                        <div>
                          <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Tipo de Customizador</label>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => { playSound("click"); setNewCatType("pizza"); }}
                              className={`p-2 rounded-lg border text-center transition cursor-pointer ${
                                newCatType === "pizza" ? "bg-red-50 border-red-500 text-red-700 font-bold" : "bg-white border-slate-200 text-slate-600"
                              }`}
                            >
                              🍕 Pizza (Possui tamanhos de 30/40cm com multi-sabores)
                            </button>
                            <button
                              type="button"
                              onClick={() => { playSound("click"); setNewCatType("bebida"); }}
                              className={`p-2 rounded-lg border text-center transition cursor-pointer ${
                                newCatType === "bebida" ? "bg-red-50 border-red-500 text-red-700 font-bold" : "bg-white border-slate-200 text-slate-600"
                              }`}
                            >
                              🥤 Outros / Bebida em Geral
                            </button>
                          </div>
                        </div>

                        <button
                          type="submit"
                          className="w-full bg-slate-900 hover:bg-black text-white font-bold py-2 rounded transition uppercase cursor-pointer"
                        >
                          Cadastrar Categoria 💾
                        </button>
                      </form>
                    </div>

                    {/* Dynamic Classification Pricing card */}
                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 h-fit">
                      <h4 className="font-black border-b border-slate-200 pb-1.5 mb-2 text-slate-800 flex items-center gap-1.5">
                        💰 Valores Básicos das Pizzas (Média/Grande)
                      </h4>
                      <p className="text-[10px] text-slate-400 mb-3 leading-relaxed">
                        Defina os preços padrão para as pizzas de 30cm (Média) e 40cm (Grande) de cada classificação. Sabores individuais herdarão estes valores caso não possuam preços customizados.
                      </p>
                      
                      <div className="space-y-3">
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-[9px] font-bold text-slate-400 uppercase block mb-1">Promocional 30cm</label>
                            <div className="relative">
                              <span className="absolute left-2.5 top-1.5 text-[10px] font-bold text-slate-400">R$</span>
                              <input
                                type="number"
                                step="0.10"
                                value={pizzaCategoryPrices.promocional30cm ?? 39.90}
                                onChange={(e) => {
                                  const val = parseFloat(e.target.value) || 0;
                                  onUpdatePizzaCategoryPrices({ ...pizzaCategoryPrices, promocional30cm: val });
                                }}
                                className="w-full bg-white text-slate-800 border border-slate-200 rounded pl-7 pr-2 py-1 outline-none focus:ring-1 focus:ring-red-500 font-bold text-xs"
                              />
                            </div>
                          </div>
                          <div>
                            <label className="text-[9px] font-bold text-slate-400 uppercase block mb-1">Promocional 40cm</label>
                            <div className="relative">
                              <span className="absolute left-2.5 top-1.5 text-[10px] font-bold text-slate-400">R$</span>
                              <input
                                type="number"
                                step="0.10"
                                value={pizzaCategoryPrices.promocional40cm ?? 44.90}
                                onChange={(e) => {
                                  const val = parseFloat(e.target.value) || 0;
                                  onUpdatePizzaCategoryPrices({ ...pizzaCategoryPrices, promocional40cm: val });
                                }}
                                className="w-full bg-white text-slate-800 border border-slate-200 rounded pl-7 pr-2 py-1 outline-none focus:ring-1 focus:ring-red-500 font-bold text-xs"
                              />
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-[9px] font-bold text-slate-400 uppercase block mb-1">Tradicional 30cm</label>
                            <div className="relative">
                              <span className="absolute left-2.5 top-1.5 text-[10px] font-bold text-slate-400">R$</span>
                              <input
                                type="number"
                                step="0.10"
                                value={pizzaCategoryPrices.tradicional30cm ?? 44.90}
                                onChange={(e) => {
                                  const val = parseFloat(e.target.value) || 0;
                                  onUpdatePizzaCategoryPrices({ ...pizzaCategoryPrices, tradicional30cm: val });
                                }}
                                className="w-full bg-white text-slate-800 border border-slate-200 rounded pl-7 pr-2 py-1 outline-none focus:ring-1 focus:ring-red-500 font-bold text-xs"
                              />
                            </div>
                          </div>
                          <div>
                            <label className="text-[9px] font-bold text-slate-400 uppercase block mb-1">Tradicional 40cm</label>
                            <div className="relative">
                              <span className="absolute left-2.5 top-1.5 text-[10px] font-bold text-slate-400">R$</span>
                              <input
                                type="number"
                                step="0.10"
                                value={pizzaCategoryPrices.tradicional40cm ?? 49.90}
                                onChange={(e) => {
                                  const val = parseFloat(e.target.value) || 0;
                                  onUpdatePizzaCategoryPrices({ ...pizzaCategoryPrices, tradicional40cm: val });
                                }}
                                className="w-full bg-white text-slate-800 border border-slate-200 rounded pl-7 pr-2 py-1 outline-none focus:ring-1 focus:ring-red-500 font-bold text-xs"
                              />
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-[9px] font-bold text-slate-400 uppercase block mb-1">Especial 30cm</label>
                            <div className="relative">
                              <span className="absolute left-2.5 top-1.5 text-[10px] font-bold text-slate-400">R$</span>
                              <input
                                type="number"
                                step="0.10"
                                value={pizzaCategoryPrices.especial30cm ?? 56.90}
                                onChange={(e) => {
                                  const val = parseFloat(e.target.value) || 0;
                                  onUpdatePizzaCategoryPrices({ ...pizzaCategoryPrices, especial30cm: val });
                                }}
                                className="w-full bg-white text-slate-800 border border-slate-200 rounded pl-7 pr-2 py-1 outline-none focus:ring-1 focus:ring-red-500 font-bold text-xs"
                              />
                            </div>
                          </div>
                          <div>
                            <label className="text-[9px] font-bold text-slate-400 uppercase block mb-1">Especial 40cm</label>
                            <div className="relative">
                              <span className="absolute left-2.5 top-1.5 text-[10px] font-bold text-slate-400">R$</span>
                              <input
                                type="number"
                                step="0.10"
                                value={pizzaCategoryPrices.especial40cm ?? 69.90}
                                onChange={(e) => {
                                  const val = parseFloat(e.target.value) || 0;
                                  onUpdatePizzaCategoryPrices({ ...pizzaCategoryPrices, especial40cm: val });
                                }}
                                className="w-full bg-white text-slate-800 border border-slate-200 rounded pl-7 pr-2 py-1 outline-none focus:ring-1 focus:ring-red-500 font-bold text-xs"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                </div>
              )}

              {/* Cardapio Subtab: BORDAS RECHEADAS */}
              {cardapioSubtab === "bordas" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                  
                  {/* Left borders panel */}
                  <div className="space-y-3">
                    <span className="text-[10px] uppercase font-black text-slate-400 tracking-wider block">Bordas de Pizza Cadastradas</span>
                    
                    <div className="space-y-2">
                      {borders.map(border => {
                        const isEditing = editingBorderId === border.id;
                        
                        return (
                          <div key={border.id} className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                            {isEditing ? (
                              <div className="space-y-2">
                                <div>
                                  <label className="text-[9px] font-black uppercase text-slate-400 block mb-0.5">Nome da Borda</label>
                                  <input
                                    type="text"
                                    required
                                    value={editingBorderName}
                                    onChange={(e) => setEditingBorderName(e.target.value)}
                                    className="w-full bg-white text-slate-800 border border-slate-250 rounded px-2.5 py-1 outline-none text-xs font-bold"
                                  />
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                  <div>
                                    <label className="text-[9px] font-black uppercase text-slate-400 block mb-0.5">Preço 30cm (R$)</label>
                                    <input
                                      type="text"
                                      required
                                      value={editingBorderPrice30cm}
                                      onChange={(e) => setEditingBorderPrice30cm(e.target.value)}
                                      className="w-full bg-white text-slate-800 border border-slate-250 rounded px-2 py-1 outline-none text-xs font-mono"
                                    />
                                  </div>
                                  <div>
                                    <label className="text-[9px] font-black uppercase text-slate-400 block mb-0.5">Preço 40cm (R$)</label>
                                    <input
                                      type="text"
                                      required
                                      value={editingBorderPrice40cm}
                                      onChange={(e) => setEditingBorderPrice40cm(e.target.value)}
                                      className="w-full bg-white text-slate-800 border border-slate-250 rounded px-2 py-1 outline-none text-xs font-mono"
                                    />
                                  </div>
                                </div>
                                <div className="flex gap-1.5 justify-end pt-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingBorderId(null);
                                      playSound("click");
                                    }}
                                    className="px-2 py-1 bg-slate-200 hover:bg-slate-300 rounded font-black text-[9px] uppercase text-slate-700 cursor-pointer"
                                  >
                                    Cancelar ✖️
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const p30 = parseFloat(editingBorderPrice30cm.replace(",", "."));
                                      const p40 = parseFloat(editingBorderPrice40cm.replace(",", "."));
                                      if (!editingBorderName.trim() || isNaN(p30) || isNaN(p40)) {
                                        alert("Preencha valores válidos!");
                                        return;
                                      }
                                      onUpdateBorder(border.id, {
                                        ...border,
                                        name: editingBorderName.trim(),
                                        price: p30,
                                        price30cm: p30,
                                        price40cm: p40,
                                      });
                                      setEditingBorderId(null);
                                      playSound("status-change");
                                    }}
                                    className="px-2.5 py-1 bg-green-600 hover:bg-green-700 text-white rounded font-black text-[9px] uppercase cursor-pointer"
                                  >
                                    Salvar 💾
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-center justify-between">
                                <div>
                                  <span className="font-bold text-slate-900 block text-[13px]">{border.name}</span>
                                  {border.id === "b0" ? (
                                    <span className="text-slate-400 font-extrabold text-[10px]">Sem custo</span>
                                  ) : (
                                    <div className="flex items-center gap-2 mt-0.5">
                                      <span className="text-slate-500">
                                        30cm: <strong className="text-red-600">R$ {(border.price30cm !== undefined ? border.price30cm : border.price).toFixed(2)}</strong>
                                      </span>
                                      <span className="text-slate-300">|</span>
                                      <span className="text-slate-500">
                                        40cm: <strong className="text-red-600">R$ {(border.price40cm !== undefined ? border.price40cm : border.price).toFixed(2)}</strong>
                                      </span>
                                    </div>
                                  )}
                                </div>
                                
                                <div className="flex items-center gap-1.5 shrink-0">
                                  {/* Toggle border availability */}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      playSound("status-change");
                                      onUpdateBorder(border.id, {
                                        ...border,
                                        isAvailable: !border.isAvailable
                                      });
                                    }}
                                    className={`p-1 px-1.5 text-[9px] font-extrabold rounded cursor-pointer ${
                                      border.isAvailable ? "bg-green-100 text-green-700" : "bg-red-100 text-red-600"
                                    }`}
                                    title="Pausar Borda ativa"
                                  >
                                    {border.isAvailable ? "🟢 DISPONÍVEL" : "⏸️ PAUSADO"}
                                  </button>

                                  {border.id !== "b0" && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingBorderId(border.id);
                                        setEditingBorderName(border.name);
                                        setEditingBorderPrice30cm(String(border.price30cm !== undefined ? border.price30cm : border.price));
                                        setEditingBorderPrice40cm(String(border.price40cm !== undefined ? border.price40cm : border.price));
                                        playSound("click");
                                      }}
                                      className="p-1 px-1.5 text-[9px] font-bold bg-slate-100 text-slate-600 hover:bg-slate-200 rounded cursor-pointer uppercase"
                                      title="Editar valores da Borda"
                                    >
                                      ✏️ Editar
                                    </button>
                                  )}

                                  {border.id !== "b0" && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (confirm(`Deseja remover a opção de borda: ${border.name}?`)) {
                                          onDeleteBorder(border.id);
                                          playSound("error");
                                        }
                                      }}
                                      className="p-1.5 text-slate-400 hover:text-red-500 rounded transition cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Right border creator */}
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 h-fit">
                    <h4 className="font-black border-b border-slate-200 pb-1.5 mb-3 text-slate-800">
                      ✨ Adicionar Nova Borda Recheada
                    </h4>

                    <form onSubmit={handleSaveBorder} className="space-y-3">
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Nome da Borda</label>
                        <input
                          type="text"
                          required
                          placeholder="Ex: Borda de Catupiry Artesanal"
                          value={newBorderName}
                          onChange={(e) => setNewBorderName(e.target.value)}
                          className="w-full bg-white text-slate-800 border border-slate-200 rounded px-3 py-1.5 outline-none focus:ring-1 focus:ring-red-500 text-xs"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Preço 30cm (R$)</label>
                          <input
                            type="text"
                            required
                            placeholder="Ex: 12.00"
                            value={newBorderPrice30cm}
                            onChange={(e) => setNewBorderPrice30cm(e.target.value)}
                            className="w-full bg-white text-slate-800 border border-slate-200 rounded px-3 py-1.5 outline-none focus:ring-1 focus:ring-red-500 font-mono text-xs"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Preço 40cm (R$)</label>
                          <input
                            type="text"
                            required
                            placeholder="Ex: 15.00"
                            value={newBorderPrice40cm}
                            onChange={(e) => setNewBorderPrice40cm(e.target.value)}
                            className="w-full bg-white text-slate-800 border border-slate-200 rounded px-3 py-1.5 outline-none focus:ring-1 focus:ring-red-500 font-mono text-xs"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        className="w-full bg-slate-900 hover:bg-black text-white font-bold py-2 rounded transition uppercase cursor-pointer"
                      >
                        Cadastrar Opção de Borda 💾
                      </button>
                    </form>
                  </div>

                </div>
              )}

              {/* Cardapio Subtab: COMPONENTES & PAUSAMENTOS */}
              {cardapioSubtab === "componentes" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                  
                  {/* Left ingredients panel */}
                  <div className="space-y-3">
                    <span className="text-[10px] uppercase font-black text-slate-400 tracking-wider block">Componentes (Ingredientes) de Sabores</span>
                    
                    <div className="space-y-2 border border-slate-100 bg-slate-50/50 p-3 rounded-xl max-h-[450px] overflow-y-auto">
                      {ingredients.map(ing => {
                        // Let's find how many pizza items use this ingredient
                        const affectedPizzas = menuItems.filter(item => {
                          const catObj = categories.find(c => c.id === item.categoryId);
                          const isPizza = catObj?.type === "pizza" || (catObj?.name || "").toLowerCase().includes("pizza");
                          return isPizza && item.ingredients?.includes(ing.id);
                        });

                        return (
                          <div key={ing.id} className="p-3 bg-white rounded-xl border border-slate-200 flex items-center justify-between shadow-sm">
                            <div>
                              <span className="font-extrabold text-slate-900 text-sm flex items-center gap-1">
                                🥦 {ing.name}
                                {!ing.isAvailable && (
                                  <span className="text-[9px] font-black uppercase text-red-650 bg-red-105 px-1.5 py-0.5 rounded">
                                    PAUSADO (INDISPONÍVEL)
                                  </span>
                                )}
                              </span>
                              <p className="text-[10px] text-slate-500 font-medium mt-1">
                                Vinculado a {affectedPizzas.length === 1 ? "1 sabor" : `${affectedPizzas.length} sabores de pizza`}.
                                {affectedPizzas.length > 0 && !ing.isAvailable && (
                                  <span className="text-red-500 block font-bold">⚠️ Todas estas pizzas estão pausadas!</span>
                                )}
                              </p>
                            </div>
                            
                            <div className="flex items-center gap-2">
                              {/* Toggle ingredient availability */}
                              <button
                                onClick={() => {
                                  playSound("status-change");
                                  onUpdateIngredient(ing.id, {
                                    ...ing,
                                    isAvailable: !ing.isAvailable
                                  });
                                }}
                                className={`p-1 px-3 py-1.5 text-[10px] font-extrabold rounded cursor-pointer transition flex items-center gap-1 ${
                                  ing.isAvailable 
                                    ? "bg-green-100 hover:bg-green-200 text-green-700 border border-green-200" 
                                    : "bg-red-105 text-red-650 border border-red-200 hover:opacity-90"
                                }`}
                                title={ing.isAvailable ? "Pausar este item e todos os sabores vinculados" : "Disponibilizar este item e reativar os sabores vinculados"}
                              >
                                {ing.isAvailable ? "🟢 DISPONÍVEL" : "⏸️ PAUSADO"}
                              </button>

                              <button
                                onClick={() => {
                                  if (confirm(`Deseja remover o componente "${ing.name}" do sistema? Todos os sabores continuarão existindo sem este componente.`)) {
                                    onDeleteIngredient(ing.id);
                                    playSound("error");
                                  }
                                }}
                                className="p-1.5 text-slate-400 hover:text-red-500 rounded transition cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Right ingredient creator */}
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 h-fit">
                    <h4 className="font-black border-b border-slate-200 pb-1.5 mb-3 text-slate-800 flex items-center gap-1">
                      🥦 Adicionar Novo Componente (Ingrediente)
                    </h4>

                    <form onSubmit={(e) => {
                      e.preventDefault();
                      if (!newIngredientName.trim()) return;
                      onAddIngredient({
                        name: newIngredientName.trim(),
                        isAvailable: true
                      });
                      setNewIngredientName("");
                      playSound("status-change");
                    }} className="space-y-3">
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Nome do Componente/Ingrediente</label>
                        <input
                          type="text"
                          required
                          placeholder="Ex: Tomate Seco, Cream Cheese"
                          value={newIngredientName}
                          onChange={(e) => setNewIngredientName(e.target.value)}
                          className="w-full bg-white text-slate-800 border border-slate-200 rounded px-3 py-1.5 outline-none focus:ring-1 focus:ring-red-500 text-xs font-bold"
                        />
                      </div>

                      <button
                        type="submit"
                        className="w-full bg-slate-900 hover:bg-black text-white font-bold py-2 rounded transition uppercase cursor-pointer"
                      >
                        Cadastrar Componente 💾
                      </button>
                    </form>
                    
                    <div className="mt-4 bg-amber-50 border border-amber-200 rounded-lg p-3 text-amber-950 text-[11px] font-medium leading-relaxed">
                      <p className="font-extrabold text-[12px] text-amber-950 mb-1 leading-normal">💡 Como funciona o Pausamento Automático?</p>
                      Se você desativar/pausar qualquer um dos componentes acima (por exemplo, "Tomate"), o sistema **pausará imediatamente** todos os sabores do cardápio que dependem deste ingrediente! Assim, o sabor ficará indisponível automaticamente no site do cliente e no salão até que você reative o ingrediente.
                    </div>
                  </div>

                </div>
              )}

            </div>
          )}

          {/* ========================================================
              TAB 3: CONFIGURAÇÃO DE BAIRROS E CUPONS DE DESCONTO
              ======================================================== */}
          {activeTab === "bairros_cupons" && (
            <div className="space-y-6">
              {/* Box 0: CONTROLE DA RASPADINHA DA SORTE (Global Promotion Card) */}
              <div className="bg-gradient-to-r from-amber-600 via-orange-600 to-red-650 text-white p-5 rounded-2xl shadow-md space-y-4 text-left animate-fade-in">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/20 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">🎰</span>
                    <div>
                      <h3 className="font-extrabold text-sm uppercase text-white">Configuração da Raspadinha da Sorte & Loteria</h3>
                      <p className="text-[10px] text-amber-100 font-semibold">Defina as chances de sorteio e controle o limite diário de brindes!</p>
                    </div>
                  </div>
                  <span className={`font-mono text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider ${
                    scratchCardEnabled 
                      ? "bg-emerald-950/65 text-emerald-300 border border-emerald-550/20" 
                      : "bg-red-950/65 text-red-350 border border-red-550/20"
                  }`}>
                    {scratchCardEnabled ? `🟢 Ativo (${scratchCardWinProbability}%)` : "⏸️ Pausado"}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs font-sans">
                  {/* Column 0: Ligar / Desligar switcher */}
                  <div className="bg-black/20 p-4 rounded-xl border border-white/5 space-y-3 flex flex-col justify-between">
                    <div>
                      <span className="text-[10px] uppercase font-black text-amber-200 block mb-1">Status da Promoção</span>
                      <p className="text-[11.5px] font-extrabold text-white flex items-center gap-1.5 uppercase leading-none">
                        {scratchCardEnabled ? "🟢 Funcionando" : "⏸️ Desativado / Pausado"}
                      </p>
                      <p className="text-[9.5px] text-amber-100/80 leading-normal mt-1.5 font-medium">
                        Liga ou desliga globalmente as raspadinhas premiadas de fidelidade para todos os clientes em finalização de pedidos.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        playSound("click");
                        if (onUpdateScratchCardSettings) {
                          onUpdateScratchCardSettings(scratchCardWinProbability, scratchCardDailyLimit, !scratchCardEnabled, scratchCardEnabledDelivery, scratchCardEnabledRetirada, scratchCardEnabledMesa);
                        }
                      }}
                      className={`w-full text-slate-950 font-black text-[9.5px] py-2 rounded-xl uppercase tracking-wider transition duration-300 cursor-pointer shadow-sm text-center ${
                        scratchCardEnabled 
                          ? "bg-red-400 hover:bg-red-500 hover:text-white"
                          : "bg-emerald-400 hover:bg-emerald-500"
                      }`}
                    >
                      {scratchCardEnabled ? "⏸️ Pausar Sorteios" : "▶️ Retomar Sorteios"}
                    </button>
                  </div>

                  {/* Column 1: Config Probability */}
                  <div className="bg-black/20 p-4 rounded-xl border border-white/5 space-y-2 flex flex-col justify-between">
                    <div>
                      <label className="text-[10px] uppercase font-black text-amber-200 block">
                        Probabilidade de Ganhar: <span className="text-yellow-300 font-extrabold text-xs">{scratchCardWinProbability}%</span>
                      </label>
                      <input 
                        type="range"
                        min="0"
                        max="100"
                        step="5"
                        value={scratchCardWinProbability}
                        onChange={(e) => {
                          if (onUpdateScratchCardSettings) {
                            onUpdateScratchCardSettings(parseInt(e.target.value), scratchCardDailyLimit, scratchCardEnabled, scratchCardEnabledDelivery, scratchCardEnabledRetirada, scratchCardEnabledMesa);
                          }
                        }}
                        className="w-full accent-yellow-400 cursor-pointer mt-1"
                      />
                    </div>
                    <p className="text-[9.5px] text-amber-100/80 leading-normal font-medium mt-1">
                      A chance base do cliente tirar uma figurinha premiada. Clientes mais fiéis recebem um bônus adicional de fidelidade automaticamente.
                    </p>
                  </div>

                  {/* Column 2: Daily Limit */}
                  <div className="bg-black/20 p-4 rounded-xl border border-white/5 space-y-2 font-sans text-left">
                    <label className="text-[10px] uppercase font-black text-amber-200 block">
                      Limite de Prêmios p/ Dia:
                    </label>
                    <div className="flex items-center gap-2 mt-1">
                      <input 
                        type="number"
                        min="1"
                        max="1000"
                        value={scratchCardDailyLimit}
                        onChange={(e) => {
                          const n = parseInt(e.target.value) || 5;
                          if (onUpdateScratchCardSettings) {
                            onUpdateScratchCardSettings(scratchCardWinProbability, n, scratchCardEnabled, scratchCardEnabledDelivery, scratchCardEnabledRetirada, scratchCardEnabledMesa);
                          }
                        }}
                        className="w-20 bg-white text-slate-950 font-bold px-2 py-1 rounded text-center text-xs border border-slate-300 outline-none"
                      />
                      <span className="text-[10px] text-amber-150 font-semibold">prêmios diários</span>
                    </div>
                    <p className="text-[9.5px] text-amber-100/80 leading-normal mt-1.5">
                      O número máximo de cupons promocionais que o sistema poderá sortear hoje no total. Após atingido, os clientes recebem raspadinhas com mensagens animadas para tentar novamente.
                    </p>
                  </div>

                  {/* Column 3: Stats of the day */}
                  <div className="bg-black/20 p-4 rounded-xl border border-white/5 flex flex-col justify-between gap-2 text-left">
                    <div>
                      <span className="text-[10px] uppercase font-black text-amber-200 block">Controle de Sorteios Hoje</span>
                      <div className="flex items-baseline gap-1 mt-1">
                        <span className="text-xl font-extrabold text-yellow-300">
                          {scratchCardPrizesWonToday}
                        </span>
                        <span className="text-[10px] text-amber-100 font-sans">de {scratchCardDailyLimit} distribuídos</span>
                      </div>
                      <p className="text-[9px] text-amber-100/70 italic mt-1 leading-snug">
                        Último prêmio hoje registrado em: {scratchCardLastPrizeDate || "Sem registros hoje"}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        playSound("click");
                        if (confirm("Deseja zerar manualmente as estatísticas de sorteio de hoje?")) {
                          if (onUpdateScratchCardSettings) {
                            onUpdateScratchCardSettings(scratchCardWinProbability, scratchCardDailyLimit, scratchCardEnabled, scratchCardEnabledDelivery, scratchCardEnabledRetirada, scratchCardEnabledMesa);
                            alert("Contador de prêmios de hoje redefinido para zero!");
                          }
                        }
                      }}
                      className="bg-yellow-400 hover:bg-yellow-500 text-red-950 font-black uppercase text-[8.5px] py-1.5 px-3 rounded-lg transition self-start cursor-pointer shadow-sm"
                    >
                      🔄 Resetar Contador Diário
                    </button>
                  </div>
                </div>

                {/* Sub Box: Raspadinha por Modalidade de Pedido (Wording: "Crie um campo para ativa ou desativar raspadinhas para pedidos para retirada e para consumo na mesa") */}
                <div className="bg-black/25 p-3.5 rounded-xl border border-white/10 space-y-3 text-left">
                  <div className="flex items-center gap-1.5">
                    <span className="text-lg">⚙️</span>
                    <div>
                      <h4 className="text-[10.5px] uppercase font-black text-amber-200 leading-tight">Configurações Específicas por Tipo de Pedido</h4>
                      <p className="text-[9px] text-amber-100/70">Ative ou desative se os clientes nestas modalidades de pedidos receberão raspadinhas da sorte na conclusão:</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <label className="flex items-center justify-between bg-black/15 px-3 py-1.5 rounded-lg border border-white/5 cursor-pointer hover:bg-black/30 transition select-none">
                      <span className="text-[10.5px] text-white font-bold flex items-center gap-1.5">🛵 Delivery (Entrega)</span>
                      <input 
                        type="checkbox"
                        checked={scratchCardEnabledDelivery}
                        onChange={(e) => {
                          playSound("click");
                          onUpdateScratchCardSettings?.(scratchCardWinProbability, scratchCardDailyLimit, scratchCardEnabled, e.target.checked, scratchCardEnabledRetirada, scratchCardEnabledMesa);
                        }}
                        className="w-4 h-4 accent-amber-500 cursor-pointer"
                      />
                    </label>

                    <label className="flex items-center justify-between bg-black/15 px-3 py-1.5 rounded-lg border border-white/5 cursor-pointer hover:bg-black/30 transition select-none">
                      <span className="text-[10.5px] text-white font-bold flex items-center gap-1.5">🥡 Retirada (Balcão)</span>
                      <input 
                        type="checkbox"
                        checked={scratchCardEnabledRetirada}
                        onChange={(e) => {
                          playSound("click");
                          onUpdateScratchCardSettings?.(scratchCardWinProbability, scratchCardDailyLimit, scratchCardEnabled, scratchCardEnabledDelivery, e.target.checked, scratchCardEnabledMesa);
                        }}
                        className="w-4 h-4 accent-amber-500 cursor-pointer"
                      />
                    </label>

                    <label className="flex items-center justify-between bg-black/15 px-3 py-1.5 rounded-lg border border-white/5 cursor-pointer hover:bg-black/30 transition select-none">
                      <span className="text-[10.5px] text-white font-bold flex items-center gap-1.5">🍽️ Consumo na Mesa</span>
                      <input 
                        type="checkbox"
                        checked={scratchCardEnabledMesa}
                        onChange={(e) => {
                          playSound("click");
                          onUpdateScratchCardSettings?.(scratchCardWinProbability, scratchCardDailyLimit, scratchCardEnabled, scratchCardEnabledDelivery, scratchCardEnabledRetirada, e.target.checked);
                        }}
                        className="w-4 h-4 accent-amber-500 cursor-pointer"
                      />
                    </label>
                  </div>
                </div>

                {/* Pool of Available prizes list */}
                <div className="bg-black/35 p-3 rounded-xl space-y-1.5 text-xs text-left font-mono">
                  <p className="font-extrabold uppercase text-[9px] text-yellow-300 tracking-wide">🎯 Cupons Atualmente Marcados como Prêmios Potenciais:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {coupons.filter(c => c.isScratchReward).length === 0 ? (
                      <p className="text-[9px] text-red-200 font-bold italic">
                        ⚠️ Nenhum cupom marcado como prêmio da raspadinha de hoje! Cadastre um cupom abaixo e marque a opção "🏆 Usar como prêmio na raspadinha"!
                      </p>
                    ) : (
                      coupons.filter(c => c.isScratchReward).map(c => (
                        <span key={c.code} className="bg-yellow-400 text-red-950 px-2 py-0.5 rounded font-mono text-[9px] font-black uppercase tracking-tight shadow-xs">
                          🎁 {c.code} ({c.description})
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              
              {/* Box 1: Cupons de Desconto */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-4 animate-fade-in text-left">
                <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider border-b border-slate-100 pb-2 flex items-center gap-1.5">
                  <Tag className="w-4 h-4 text-red-500" /> Cupons de Desconto Configurados
                </h3>

                <div className="space-y-2 max-h-[220px] overflow-y-auto">
                  {coupons.map(coupon => (
                    <div key={coupon.code} className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                      <div className="text-xs space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="font-bold text-amber-700 font-mono text-sm uppercase leading-none">{coupon.code}</p>
                          <span className="bg-slate-200 text-slate-700 font-bold px-1.5 py-0.5 rounded uppercase font-mono text-[8.5px]">
                            {coupon.discountType === "percentage" && "Porcentagem (%)"}
                            {coupon.discountType === "fixed" && "Fixo (R$)"}
                            {coupon.discountType === "free_delivery" && "Entrega Grátis"}
                            {coupon.discountType === "free_border" && "Borda Grátis 🍕"}
                            {coupon.discountType === "free_item" && "Item Grátis 🥤"}
                            {coupon.discountType === "custom" && "Personalizado ⚙️"}
                          </span>
                          {coupon.isScratchReward && (
                            <span className="bg-amber-100 text-amber-800 font-black px-1.5 py-0.5 rounded uppercase text-[8px] border border-amber-200 flex items-center gap-0.5">
                              🏆 Raspadinha
                            </span>
                          )}
                          {coupon.isSingleUse && (
                            <span className="bg-purple-100 text-purple-800 font-black px-1.5 py-0.5 rounded uppercase text-[8px] border border-purple-200 flex items-center gap-0.5">
                              ✨ Uso Único (Auto-Deletável)
                            </span>
                          )}
                        </div>
                        <p className="text-slate-500 font-sans italic">{coupon.description}</p>
                        <div className="flex flex-wrap gap-2 text-[10px] text-slate-400 font-semibold font-mono">
                          <span>Valor: {coupon.value ? `${coupon.discountType === "percentage" ? `${coupon.value}%` : `R$ ${coupon.value}`}` : "Brinde"}</span>
                          <span>•</span>
                          <span>Mín. Pedido: R$ {coupon.minOrderValue?.toFixed(2) || "0.00"}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onAddCoupon({
                              ...coupon,
                              isActive: !coupon.isActive
                            });
                            playSound("click");
                          }}
                          className={`px-2 py-0.5 rounded font-bold text-[9px] uppercase transition cursor-pointer border ${
                            coupon.isActive 
                              ? "bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-200" 
                              : "bg-red-105 text-red-800 border-red-200 hover:bg-red-200"
                          }`}
                          title={coupon.isActive ? "Clique para desativar este cupom" : "Clique para ativar este cupom"}
                        >
                          {coupon.isActive ? "🟢 Ativo" : "🔴 Inativo"}
                        </button>
                        <button
                          onClick={() => {
                            onDeleteCoupon(coupon.code);
                            playSound("error");
                          }}
                          className="text-slate-400 hover:text-red-500 transition p-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 mt-2 text-xs">
                  <h4 className="font-bold mb-2 uppercase text-red-600 flex items-center gap-1">
                    <span>➕</span> Criar Novo Cupom Personalizado
                  </h4>
                  <form onSubmit={handleSaveCoupon} className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[9px] uppercase font-bold text-slate-400">Código</label>
                        <input
                          type="text"
                          required
                          placeholder="PIZZA20"
                          value={newCouponCode}
                          onChange={(e) => setNewCouponCode(e.target.value)}
                          className="w-full bg-white text-slate-800 border border-slate-200 rounded px-2.5 py-1 uppercase outline-none font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-[9px] uppercase font-bold text-slate-400">Desconto Tipo</label>
                        <select
                          value={newCouponType}
                          onChange={(e) => {
                            playSound("click");
                            setNewCouponType(e.target.value as any);
                          }}
                          className="w-full bg-white text-slate-800 border border-slate-200 rounded px-2.5 py-1 text-xs"
                        >
                          <option value="percentage">Porcentagem (%)</option>
                          <option value="fixed">Valor Fixo (R$)</option>
                          <option value="free_delivery">Entrega Grátis 🛵</option>
                          <option value="free_border">Borda Especial Grátis 🍕</option>
                          <option value="free_item">Item Grátis (Não-Pizza) 🥤</option>
                          <option value="custom">Texto Totalmente Personalizado ⚙️</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[9px] uppercase font-bold text-slate-400">
                          {newCouponType === "percentage" || newCouponType === "fixed" ? "Dedução / Valor *" : "Dedução / Valor (Opcional)"}
                        </label>
                        <input
                          type="text"
                          required={newCouponType === "percentage" || newCouponType === "fixed"}
                          placeholder={newCouponType === "percentage" || newCouponType === "fixed" ? "Ex: 10 ou 15.00" : "N/A ou Opcional"}
                          value={newCouponValue}
                          onChange={(e) => setNewCouponValue(e.target.value)}
                          className="w-full bg-white text-slate-800 border border-slate-200 rounded px-2.5 py-1 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-[9px] uppercase font-bold text-slate-400">Mín. Pedido (Opcional)</label>
                        <input
                          type="text"
                          placeholder="Ex: 50.00"
                          value={newCouponMinVal}
                          onChange={(e) => setNewCouponMinVal(e.target.value)}
                          className="w-full bg-white text-slate-800 border border-slate-200 rounded px-2.5 py-1 font-mono text-xs"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[9px] uppercase font-bold text-slate-400">Descrição do Brinde/Cupom (Opcional)</label>
                      <input
                        type="text"
                        placeholder="Ex: Ganhe uma borda recheada grátis!"
                        value={newCouponDesc}
                        onChange={(e) => setNewCouponDesc(e.target.value)}
                        className="w-full bg-white text-slate-800 border border-slate-200 rounded px-2.5 py-1 text-xs"
                      />
                    </div>

                    {/* Checkbox for Scratch reward integration */}
                    <div className="flex flex-col gap-2 bg-white/50 p-2.5 rounded border border-slate-150">
                      <div className="flex items-center gap-2">
                        <input 
                          type="checkbox"
                          id="chk-scratch-reward"
                          checked={newCouponIsScratchReward}
                          onChange={(e) => {
                            playSound("click");
                            setNewCouponIsScratchReward(e.target.checked);
                          }}
                          className="w-4 h-4 accent-amber-500 cursor-pointer"
                        />
                        <label htmlFor="chk-scratch-reward" className="text-[10px] font-bold text-slate-600 select-none cursor-pointer text-left">
                          🏆 Usar este cupom como prêmio na raspadinha
                        </label>
                      </div>

                      <div className="flex items-center gap-2 border-t border-slate-200/60 pt-2">
                        <input 
                          type="checkbox"
                          id="chk-single-use"
                          checked={newCouponIsSingleUse}
                          onChange={(e) => {
                            playSound("click");
                            setNewCouponIsSingleUse(e.target.checked);
                          }}
                          className="w-4 h-4 accent-purple-650 cursor-pointer"
                        />
                        <label htmlFor="chk-single-use" className="text-[10px] font-bold text-slate-600 select-none cursor-pointer text-left">
                          ✨ Cupom de Uso Único (Apagar após o cliente utilizar)
                        </label>
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full bg-slate-900 hover:bg-black text-white font-bold py-1.5 rounded transition font-sans text-[11px] uppercase cursor-pointer"
                    >
                      Cadastrar Cupom 💾
                    </button>
                  </form>
                </div>
              </div>
            </div>

            {/* Box 2: Bairros & Taxas de Entrega - iFood Style Delivery Regions & Circular Map Manager */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-5 shadow-xs mt-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3 text-left">
                  <div>
                    <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5 leading-tight">
                      <MapPin className="w-4 h-4 text-red-500 animate-bounce-subtle" /> Configuração do Frete (Mapa e Bairros)
                    </h3>
                    <p className="text-[10px] text-zinc-500 font-medium">Configure taxas de entrega manualmente gerando círculos a partir do centro (Trajano Reis, 289) ou defina bairros tradicionalmente.</p>
                  </div>
                  
                  {/* Internal subtabs mode selector */}
                  <div className="flex gap-1.5 bg-slate-100 p-1.5 rounded-xl self-start sm:self-center">
                    <button
                      type="button"
                      onClick={() => { setDeliveryConfigMode("map"); playSound("click"); }}
                      className={`px-3 py-1 text-[10px] font-black uppercase rounded-lg transition ${
                        deliveryConfigMode === "map"
                          ? "bg-white text-red-650 shadow-xs"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      🗺️ Mapa e Raios (Sugerido)
                    </button>
                    <button
                      type="button"
                      onClick={() => { setDeliveryConfigMode("neighborhoods"); playSound("click"); }}
                      className={`px-3 py-1 text-[10px] font-black uppercase rounded-lg transition ${
                        deliveryConfigMode === "neighborhoods"
                          ? "bg-white text-red-650 shadow-xs font-bold"
                          : "text-slate-600 hover:text-slate-900 font-bold"
                      }`}
                    >
                      📍 Bairros iFood
                    </button>
                  </div>
                </div>

                {deliveryConfigMode === "map" && (
                  <div className="space-y-4 animate-fade-in text-left">
                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                      <p className="font-extrabold text-slate-800 text-[11px] uppercase tracking-wide flex items-center gap-1.5 mb-1">
                        <span>📡</span> Sistema de Taxa de Entrega Automática (Raios Concéntricos)
                      </p>
                      <p className="text-[10px] text-zinc-500 font-medium leading-relaxed font-bold">
                        Configure e teste taxas estimadas em linha reta a partir da rua Trajano Reis, 289. Use o painel lateral ao lado do mapa para Adicionar, Editar e Excluir os raios de atendimento manualmente!
                      </p>
                    </div>

                    <DeliveryAreaMap
                      deliveryCircles={deliveryCircles}
                      onUpdateCircles={onUpdateDeliveryCircles}
                      editable={true}
                      excludedNeighborhoods={excludedNeighborhoods}
                      onUpdateExclusions={onUpdateExcludedNeighborhoods}
                    />
                  </div>
                )}

                {deliveryConfigMode === "neighborhoods" && (
                  <>
                    {/* iFood style Metrics Stats Banner */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="bg-red-50/60 border border-red-100 p-2.5 rounded-xl text-center">
                    <p className="text-[8px] uppercase font-black text-red-700 tracking-wide">🗺️ Regiões</p>
                    <p className="text-base font-extrabold text-red-950 mt-0.5">
                      {neighborhoods.filter(n => n.isActive !== false).length} <span className="text-[10px] text-red-700/70 font-semibold">de {neighborhoods.length}</span>
                    </p>
                  </div>
                  <div className="bg-amber-50/60 border border-amber-100 p-2.5 rounded-xl text-center">
                    <p className="text-[8px] uppercase font-black text-amber-700 tracking-wide">⏱️ Tempo Médio</p>
                    <p className="text-base font-extrabold text-amber-950 mt-0.5">~35 min</p>
                  </div>
                  <div className="bg-zinc-50 border border-zinc-200 p-2.5 rounded-xl text-center">
                    <p className="text-[8px] uppercase font-black text-zinc-600 tracking-wide">💰 Frete Limites</p>
                    <p className="text-xs font-extrabold text-zinc-800 mt-1 uppercase">
                      {(() => {
                        const fees = neighborhoods.map(n => n.fee);
                        const min = fees.length > 0 ? Math.min(...fees) : 0;
                        const max = fees.length > 0 ? Math.max(...fees) : 0;
                        return `R$ ${min.toFixed(0)} - R$ ${max.toFixed(0)}`;
                      })()}
                    </p>
                  </div>
                </div>

                <div className="space-y-2.5 max-h-[310px] overflow-y-auto pr-1">
                  {filteredNeighborhoods.length === 0 ? (
                    <div className="p-8 bg-slate-50 text-center rounded-xl border border-dashed border-slate-200 text-zinc-400 font-medium">
                      Nenhuma região ou bairro coincide com a busca.
                    </div>
                  ) : (
                    filteredNeighborhoods.map(fee => {
                      const sanitName = fee.name.replace(/\s+/g, "-");
                      return (
                        <div key={fee.name} className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4 text-left hover:border-slate-300 transition duration-150">
                          <div className="flex-grow space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="text-zinc-400">📍</span>
                              <span className="font-extrabold text-slate-800 text-[13.5px] leading-tight">{fee.name}</span>
                              <span className={`text-[8.5px] font-black px-1.5 py-0.5 rounded uppercase ${
                                fee.isActive !== false 
                                  ? "bg-red-100 text-red-700" 
                                  : "bg-slate-200 text-zinc-500"
                              }`}>
                                {fee.isActive !== false ? "Ativa" : "Inativa"}
                              </span>
                            </div>
                            
                            {/* Detailed metrics & Inline editing form row */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
                              <div>
                                <label className="text-[8px] uppercase font-black text-zinc-400 block mb-0.5">Taxa de Entrega</label>
                                <div className="relative">
                                  <span className="absolute left-1.5 top-0.5 text-[9px] font-bold text-zinc-400">R$</span>
                                  <input
                                    type="number"
                                    step="0.50"
                                    min="0"
                                    className="bg-white text-slate-800 font-mono text-[10px] font-black border border-slate-300 rounded px-1 py-0.5 pl-5 w-full outline-none focus:border-red-400 focus:ring-1 focus:ring-red-200"
                                    defaultValue={fee.fee}
                                    id={`neigh-fee-input-${sanitName}`}
                                  />
                                </div>
                              </div>

                              <div>
                                <label className="text-[8px] uppercase font-black text-zinc-400 block mb-0.5">Tempo Estimado</label>
                                <input
                                  type="text"
                                  className="bg-white text-slate-800 font-bold text-[10px] border border-slate-300 rounded px-1.5 py-0.5 w-full outline-none focus:border-red-400 focus:ring-1 focus:ring-red-200"
                                  defaultValue={fee.deliveryTime || "30-45 min"}
                                  id={`neigh-time-input-${sanitName}`}
                                  placeholder="30-45 min"
                                />
                              </div>

                              <div>
                                <label className="text-[8px] uppercase font-black text-zinc-400 block mb-0.5">Distância (Km)</label>
                                <input
                                  type="number"
                                  step="0.1"
                                  min="0"
                                  className="bg-white text-slate-800 font-mono text-[10px] font-bold border border-slate-300 rounded px-1.5 py-0.5 w-full outline-none focus:border-red-400 focus:ring-1 focus:ring-red-200"
                                  defaultValue={fee.distanceKm !== undefined ? fee.distanceKm : 3.0}
                                  id={`neigh-dist-input-${sanitName}`}
                                  placeholder="Ex: 2.5"
                                />
                              </div>

                              <div className="flex items-center justify-between">
                                <div className="text-left">
                                  <label className="text-[8px] uppercase font-black text-zinc-400 block mb-0.5">Ativo iFood</label>
                                  <input
                                    type="checkbox"
                                    className="w-4 h-4 accent-red-600 block cursor-pointer"
                                    defaultChecked={fee.isActive !== false}
                                    id={`neigh-active-input-${sanitName}`}
                                  />
                                </div>
                              </div>
                            </div>
                          </div>

                          <div className="flex sm:flex-col gap-2 shrink-0 justify-end">
                            <button
                              onClick={() => {
                                const feeIn = document.getElementById(`neigh-fee-input-${sanitName}`) as HTMLInputElement;
                                const timeIn = document.getElementById(`neigh-time-input-${sanitName}`) as HTMLInputElement;
                                const distIn = document.getElementById(`neigh-dist-input-${sanitName}`) as HTMLInputElement;
                                const activeIn = document.getElementById(`neigh-active-input-${sanitName}`) as HTMLInputElement;
                                
                                if (feeIn) {
                                  const feeVal = parseFloat(feeIn.value);
                                  const timeVal = timeIn ? timeIn.value : (fee.deliveryTime || "30-45 min");
                                  const distVal = distIn ? parseFloat(distIn.value) : (fee.distanceKm ?? 3.0);
                                  const activeVal = activeIn ? activeIn.checked : (fee.isActive !== false);

                                  if (!isNaN(feeVal)) {
                                    onAddNeighborhood({
                                      name: fee.name,
                                      fee: feeVal,
                                      deliveryTime: timeVal,
                                      distanceKm: isNaN(distVal) ? 3.0 : distVal,
                                      isActive: activeVal
                                    });
                                    playSound("click");
                                    alert(`Região "${fee.name}" atualizada com sucesso no iFood!`);
                                  }
                                }
                              }}
                              className="bg-zinc-900 hover:bg-black text-[9px] text-white px-3 py-1.5 rounded-lg font-extrabold uppercase cursor-pointer flex items-center justify-center gap-1 transition active:scale-95 flex-grow sm:flex-grow-0 shadow-xs"
                              title="Salvar alterações estilo iFood"
                            >
                              💾 Salvar
                            </button>
                            <button
                              onClick={() => {
                                if (confirm(`Remover permanentemente a região de entrega "${fee.name}"?`)) {
                                  onDeleteNeighborhood(fee.name);
                                  playSound("error");
                                }
                              }}
                              className="bg-red-50 hover:bg-red-100 border border-red-200 text-red-600 text-[10px] px-2.5 py-1.5 rounded-lg transition cursor-pointer flex items-center justify-center gap-1"
                              title="Excluir região"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Excluir
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Create New iFood Region Form Layout */}
                <div className="bg-red-50/40 p-4 rounded-xl border border-red-100 text-xs">
                  <h4 className="font-extrabold text-red-950 uppercase text-[10px] mb-3 flex items-center gap-1">
                    <span>➕</span> Incluir e Mapear Nova Região de Atendimento iFood
                  </h4>
                  <form onSubmit={handleSaveNeighborhood} className="space-y-3.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                      <div>
                        <label className="text-[9px] uppercase font-bold text-slate-500 block mb-1">Nome da Região / Bairro</label>
                        <input
                          type="text"
                          required
                          placeholder="Ex: Portão, Bigorrilho"
                          value={newNeighName}
                          onChange={(e) => setNewNeighName(e.target.value)}
                          className="w-full bg-white text-slate-800 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-red-400"
                        />
                      </div>
                      <div>
                        <label className="text-[9px] uppercase font-bold text-slate-500 block mb-1">Valor da Taxa (R$)</label>
                        <input
                          type="text"
                          required
                          placeholder="Ex: 7.50"
                          value={newNeighFee}
                          onChange={(e) => setNewNeighFee(e.target.value)}
                          className="w-full bg-white text-slate-800 border border-slate-300 rounded-lg px-2.5 py-1.5 font-mono text-xs focus:outline-none focus:border-red-400"
                        />
                      </div>
                      <div>
                        <label className="text-[9px] uppercase font-bold text-slate-500 block mb-1">Prazo de Entrega Estimado</label>
                        <input
                          type="text"
                          placeholder="Ex: 30-40 min"
                          value={newNeighDeliveryTime}
                          onChange={(e) => setNewNeighDeliveryTime(e.target.value)}
                          className="w-full bg-white text-slate-800 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-red-400"
                        />
                      </div>
                      <div>
                        <label className="text-[9px] uppercase font-bold text-slate-500 block mb-1">Distância Estimada (Km)</label>
                        <input
                          type="text"
                          placeholder="Ex: 4.2"
                          value={newNeighDistance}
                          onChange={(e) => setNewNeighDistance(e.target.value)}
                          className="w-full bg-white text-slate-800 border border-slate-300 rounded-lg px-2.5 py-1.5 font-mono text-xs focus:outline-none focus:border-red-400"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-red-100/50 pt-2.5">
                      <label className="flex items-center gap-1.5 cursor-pointer text-slate-700 select-none">
                        <input 
                          type="checkbox"
                          checked={newNeighIsActive}
                          onChange={(e) => setNewNeighIsActive(e.target.checked)}
                          className="w-4 h-4 accent-red-600"
                        />
                        <span className="text-[10px] font-bold">Marcar como região ativa de frete no iFood</span>
                      </label>
                      
                      <button
                        type="submit"
                        className="bg-red-650 hover:bg-red-700 text-white font-black py-2 px-5 rounded-lg transition font-sans text-[10px] uppercase cursor-pointer flex items-center gap-1.5 shadow-sm shadow-red-600/10 active:scale-95 text-center"
                      >
                        💾 Mapear e Salvar Região
                      </button>
                    </div>
                  </form>
                </div>
              </>)}
            </div>

            {/* Box 2.4: MODO SIMULAÇÃO DELIVERY (REQUISITO: SIMULAÇÃO DINÂMICA DE ENTREGAS EM CURITIBA) */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 mt-6 text-left animate-fade-in shadow-xs space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="space-y-1">
                  <h3 className="text-sm font-black text-rose-650 uppercase tracking-wider flex items-center gap-2">
                    <span className="relative flex h-3 w-3">
                      {isSimulationActive && (
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      )}
                      <span className={`relative inline-flex rounded-full h-3 w-3 ${isSimulationActive ? 'bg-emerald-500' : 'bg-slate-350'}`}></span>
                    </span>
                    🚨 Painel de Simulação de Entregas (Real-Time Delivery Simulator)
                  </h3>
                  <p className="text-[10px] text-zinc-500 font-medium">Instancie e teste as regras de frete (círculos e bairros) gerando pedidos automáticos com endereços reais de Curitiba.</p>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      playSound("click");
                      setIsSimulationActive(!isSimulationActive);
                      addSimLog("info", isSimulationActive ? "Simulador desativado pelo administrador" : "Simulador ativo pelo administrador. Buscando localizações de Curitiba...");
                    }}
                    className={`px-4 py-2 text-[10px] font-black uppercase tracking-wider rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-xs ${
                      isSimulationActive 
                        ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-500/10" 
                        : "bg-slate-100 hover:bg-slate-200 text-slate-700"
                    }`}
                  >
                    {isSimulationActive ? "🟢 MODO SIMULAÇÃO ATIVO" : "🔴 MODO SIMULAÇÃO INATIVO"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playSound("click");
                      triggerSingleDeliverySimulation();
                    }}
                    className="bg-red-650 hover:bg-red-700 text-white px-4 py-2 text-[10px] font-heavy font-sans uppercase rounded-xl transition cursor-pointer flex items-center gap-1.5 shadow-sm active:scale-95"
                  >
                    ⚡ Simular Pedido Agora
                  </button>
                </div>
              </div>

              {/* Controls and Stats Row */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 leading-normal">
                {/* Simulator Rules Configuration */}
                <div className="lg:col-span-5 bg-slate-50 p-4 rounded-xl border border-slate-200/60 flex flex-col justify-between">
                  <div className="space-y-4">
                    <p className="text-[11px] font-extrabold uppercase text-slate-700 tracking-wide flex items-center gap-1">
                      ⏱️ Configuração de Intervalos
                    </p>
                    <p className="text-[10px] text-slate-500 leading-normal">
                      Defina a faixa de tempo no qual o sistema fará novos pedidos aleatórios em Curitiba. O intervalo varia dinamicamente entre o mínimo e o máximo estipulados.
                    </p>

                    <div className="grid grid-cols-2 gap-3.5 pt-1">
                      <div className="space-y-1">
                        <label className="text-[9px] uppercase font-bold text-slate-500 block">Tempo Mínimo (segundos)</label>
                        <input
                          type="number"
                          min="2"
                          max={simMaxInterval}
                          value={simMinInterval}
                          onChange={(e) => {
                            const val = Math.max(2, parseInt(e.target.value, 10) || 2);
                            setSimMinInterval(val);
                          }}
                          className="w-full bg-white text-slate-800 border border-slate-300 rounded-lg px-2.5 py-1.5 font-mono text-xs focus:outline-none focus:border-red-400"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[9px] uppercase font-bold text-slate-500 block">Tempo Máximo (segundos)</label>
                        <input
                          type="number"
                          min={simMinInterval}
                          max="600"
                          value={simMaxInterval}
                          onChange={(e) => {
                            const val = Math.max(simMinInterval, parseInt(e.target.value, 10) || simMinInterval);
                            setSimMaxInterval(val);
                          }}
                          className="w-full bg-white text-slate-800 border border-slate-300 rounded-lg px-2.5 py-1.5 font-mono text-xs focus:outline-none focus:border-red-400"
                        />
                      </div>
                    </div>

                    <div className="pt-2">
                      <span className="text-[9.5px] font-semibold text-rose-700 bg-rose-50 border border-rose-100 rounded px-2 py-1 block leading-relaxed">
                        🎯 <strong>Regras do Simulador:</strong> Escolhe sabores de pizza multissabores (tamanhos 30cm/40cm), adiciona bebidas, testa cupons fiscais cadastrados, determina preços baseados nos custos dos bairros/raios e preenche nomes e contatos simulados em endereços 100% autênticos!
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-slate-200/50">
                    <div className="bg-white p-2.5 rounded-lg border border-slate-200 text-center">
                      <p className="text-[8px] uppercase tracking-wider font-extrabold text-slate-500">Total Simulado</p>
                      <p className="text-sm font-black text-slate-800 mt-0.5">{simulationLogs.length}</p>
                    </div>
                    <div className="bg-emerald-50/40 p-2.5 rounded-lg border border-emerald-100/60 text-center">
                      <p className="text-[8px] uppercase tracking-wider font-extrabold text-emerald-700">Entregues</p>
                      <p className="text-sm font-black text-emerald-800 mt-0.5">
                        {simulationLogs.filter(l => l.type === "success").length}
                      </p>
                    </div>
                    <div className="bg-amber-50/40 p-2.5 rounded-lg border border-amber-100/60 text-center">
                      <p className="text-[8px] uppercase tracking-wider font-extrabold text-amber-700">Fora do Raio</p>
                      <p className="text-sm font-black text-amber-800 mt-0.5">
                        {simulationLogs.filter(l => l.type === "warning").length}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Console Log Outputs Screen */}
                <div className="lg:col-span-7 bg-slate-950 text-slate-100 p-4 rounded-xl flex flex-col border border-slate-850 h-[320px]">
                  <div className="flex items-center justify-between border-b border-slate-850 pb-2 mb-2">
                    <span className="text-[9.5px] font-mono text-slate-400 font-bold tracking-wider uppercase flex items-center gap-1.5">
                      <span className="inline-block w-2 h-2 rounded-full bg-red-650"></span>
                      Console de Atividades do Simulador
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        playSound("click");
                        setSimulationLogs([]);
                        localStorage.removeItem("delivery_sim_logs");
                      }}
                      className="text-slate-400 hover:text-white font-mono text-[9px] uppercase tracking-widest hover:underline whitespace-nowrap cursor-pointer"
                    >
                      🗑️ Limpar Terminais
                    </button>
                  </div>

                  <div className="flex-grow overflow-y-auto pr-1 space-y-2.5 font-mono text-[9.5px] leading-relaxed scrollbar-thin">
                    {simulationLogs.length === 0 ? (
                      <div className="h-full flex flex-col justify-center items-center text-slate-500 py-12 space-y-2 select-none">
                        <span className="text-sm">⏸️ Simulador aguardando início</span>
                        <p className="text-[8.5px] text-zinc-400 max-w-xs text-center font-normal">Tivemos regras de taxas modificadas? Ative o simulador acima ou gere um pedido pontual para ver os resultados.</p>
                      </div>
                    ) : (
                      simulationLogs.map((log) => (
                        <div key={log.id} className="border-b border-slate-900/60 pb-2">
                          <div className="flex items-start justify-between gap-2.5">
                            <span className="text-slate-500 shrink-0 select-none">[{log.timestamp}]</span>
                            <span className="flex-grow font-semibold text-slate-200">{log.message}</span>
                            <span className={`px-1.5 py-0.2 px-1 rounded text-[7.5px] font-bold shrink-0 uppercase tracking-widest ${
                              log.type === "success" 
                                ? "bg-emerald-950/80 text-emerald-400 border border-emerald-900/50" 
                                : log.type === "warning" 
                                  ? "bg-amber-950/80 text-amber-400 border border-amber-900/50" 
                                  : log.type === "error"
                                    ? "bg-rose-950/80 text-rose-400 border border-rose-900/50"
                                    : "bg-slate-900 text-slate-400 border border-slate-800"
                            }`}>
                              {log.type}
                            </span>
                          </div>
                          {log.description && (
                            <p className="text-slate-400 text-[8.5px] mt-1 pl-4 border-l border-slate-800 leading-normal font-sans">
                              {log.description}
                            </p>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Box 2.5: Link Exclusivo para Clientes */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-4 text-left mt-6 animate-fade-in shadow-xs">
              <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider border-b border-slate-100 pb-2.5 flex items-center gap-1.5">
                <span className="text-lg">📱</span> Link de Autoatendimento Exclusivo para Clientes (Sem Painéis)
              </h3>

              <div className="bg-blue-50/50 border border-blue-100 p-4 rounded-xl flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="font-extrabold text-blue-900 text-xs uppercase tracking-wide">Link 100% Protegido (Esconde Painel Admin e Motoboy)</p>
                  <p className="text-slate-500 text-[11.5px] leading-relaxed max-w-2xl">
                    Utilize este link para divulgar em suas redes sociais ou colocar no seu link da bio (Instagram, WhatsApp).
                    Este link força o aplicativo a abrir **somente na tela do cliente**, ocultando o botão da Cozinha, Atalhos Administrativos e a Área do Motoboy no rodapé.
                  </p>
                  <p className="text-[10px] text-red-600 font-bold flex items-center gap-1 mt-1">
                    <span>💡</span> <span>Dica de segurança: Para voltar do modo cliente para o painel de administrador, acesse a URL adicionando <code className="bg-red-50 px-1 py-0.5 rounded font-mono text-[9.5px]">?admin=true</code></span>
                  </p>
                </div>

                <div className="w-full lg:w-auto shrink-0 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5 font-mono text-[10px] text-slate-600 truncate max-w-xs select-all">
                    {`${window.location.origin}${window.location.pathname}?clientOnly=true`}
                  </div>
                  <button
                    onClick={() => {
                      const clientLink = `${window.location.origin}${window.location.pathname}?clientOnly=true`;
                      navigator.clipboard.writeText(clientLink);
                      playSound("click");
                      alert("Link exclusivo de autoatendimento copiado! Compartilhe com seus clientes.");
                    }}
                    className="bg-blue-600 hover:bg-blue-700 text-white font-heavy font-sans text-[10px] px-4 py-2.5 uppercase rounded-lg transition cursor-pointer flex items-center justify-center gap-1.5 shadow-sm font-bold"
                  >
                    COPIAR LINK DO CLIENTE 📋
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

          {/* ========================================================
              TAB 3.5: CONTROLE EXCLUSIVO DE MOTOBOYS
              ======================================================== */}
          {activeTab === "motoboys" && (
            <div className="space-y-6 animate-fade-in text-slate-800">
              {/* Header Stats */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs text-left">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Total Repasses Devidos</span>
                  <div className="flex items-baseline gap-1 mt-1">
                    <span className="text-xl font-black text-emerald-600">
                      R$ {orders.filter(o => o.status === "completed" && !o.motoboySettled).reduce((sum, o) => sum + (o.deliveryFee || 0), 0).toFixed(2)}
                    </span>
                  </div>
                  <span className="text-[9px] text-slate-500 font-mono">
                    Soma de taxas de entregas concluídas
                  </span>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs text-left">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Entregas em Rota</span>
                  <div className="flex items-baseline gap-1 mt-1">
                    <span className="text-xl font-black text-orange-500">
                      {orders.filter(o => o.status === "delivery").length} Ativas
                    </span>
                  </div>
                  <span className="text-[9px] text-slate-500 font-mono">
                    Motoboys na rua no momento
                  </span>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs text-left">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Dinheiro em Mãos (Prestar)</span>
                  <div className="flex items-baseline gap-1 mt-1">
                    <span className="text-xl font-black text-amber-600">
                      R$ {orders.filter(o => o.status === "completed" && !o.motoboySettled && o.paymentMethod === "dinheiro").reduce((sum, o) => sum + o.total, 0).toFixed(2)}
                    </span>
                  </div>
                  <span className="text-[9px] text-slate-500 font-mono">
                    Dinheiro vivo com entregadores
                  </span>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs text-left">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Créditos/Cartão/Pix</span>
                  <div className="flex items-baseline gap-1 mt-1">
                    <span className="text-xl font-black text-cyan-600">
                      R$ {orders.filter(o => o.status === "completed" && !o.motoboySettled && o.paymentMethod !== "dinheiro").reduce((sum, o) => sum + o.total, 0).toFixed(2)}
                    </span>
                  </div>
                  <span className="text-[9px] text-slate-500 font-mono">
                    Recebidos por vias digitais
                  </span>
                </div>
              </div>

              {/* Box 1: Link do Portal Geral de Motoboys */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 text-left space-y-4">
                <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-xl flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
                  <div className="space-y-1 block">
                    <p className="font-extrabold text-emerald-950 text-xs uppercase tracking-wide flex items-center gap-1.5 font-sans">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                      🔗 PORTAL INDEPENDENTE DO MOTOBOY (ACESSO ISOLADO)
                    </p>
                    <p className="text-slate-650 text-[11px] leading-relaxed max-w-2xl font-sans">
                      Este link permite que os entregadores acessem a Área do Motoboy de forma 100% isolada. Eles podem se registrar na hora por lá, ver suas entregas ativas e históricas, ou gerenciar finanças sem visualizar o painel admin ou cardápio! Copie e envie no grupo de WhatsApp com sua equipe de entregas.
                    </p>
                  </div>

                  <div className="w-full lg:w-auto shrink-0 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 font-mono text-[10px] text-slate-600 truncate max-w-xs select-all">
                      {`${window.location.origin}${window.location.pathname}?motoboy=portal`}
                    </div>
                    <div className="flex gap-1.5 shrink-0">
                      <button
                        onClick={() => {
                          const link = `${window.location.origin}${window.location.pathname}?motoboy=portal`;
                          navigator.clipboard.writeText(link);
                          playSound("click");
                          alert("Link do Portal Geral de Motoboys copiado! Envie no grupo de entregadores do WhatsApp.");
                        }}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-heavy font-sans text-[10px] px-3.5 py-2.5 uppercase rounded-lg transition cursor-pointer flex items-center justify-center gap-1 shadow-sm font-bold"
                      >
                        Copiar Link 📋
                      </button>
                      <a
                        href={`${window.location.origin}${window.location.pathname}?motoboy=portal`}
                        target="_blank"
                        rel="noreferrer"
                        onClick={() => playSound("click")}
                        className="bg-slate-900 hover:bg-black text-white font-heavy font-sans text-[10px] px-3.5 py-2.5 uppercase rounded-lg transition inline-flex items-center justify-center gap-1 shadow-sm font-bold text-center"
                      >
                        Abrir Canhão 🌎
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              {/* BOX 2: Cadastrar e Listar */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-left">
                {/* Cadastrar form */}
                <div className="bg-white p-5 rounded-2xl border border-slate-200 text-xs space-y-4 h-fit">
                  <div>
                    <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider border-b border-slate-100 pb-2 flex items-center gap-1.5 mb-1">
                      <Plus className="w-4 h-4 text-orange-500" /> Cadastrar Novo Motoboy
                    </h3>
                    <p className="text-slate-400 text-[10.5px] leading-relaxed">
                      Insira o nome completo ou apelido do entregador para gerar seu link exclusivo.
                    </p>
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const f = e.currentTarget;
                      const nameInput = f.elements.namedItem("motoboyName") as HTMLInputElement;
                      if (nameInput && nameInput.value.trim()) {
                        onAddMotoboy(nameInput.value.trim());
                        playSound("click");
                        nameInput.value = "";
                      }
                    }}
                    className="space-y-3"
                  >
                    <div>
                      <label className="text-[9px] uppercase font-bold text-slate-400 block mb-1">Apelido do Entregador</label>
                      <input
                        type="text"
                        name="motoboyName"
                        required
                        placeholder="Ex: Augusto Raposo"
                        className="w-full bg-white text-slate-800 border border-slate-200 rounded-lg px-2.5 py-2 text-xs outline-none focus:ring-1 focus:ring-red-500"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full bg-slate-900 hover:bg-black text-white font-heavy font-sans text-[10px] py-1.5 uppercase rounded-lg transition cursor-pointer font-bold shadow-sm"
                    >
                      Criar e Gerar Link 💾
                    </button>
                  </form>
                </div>

                {/* List and Links */}
                <div className="lg:col-span-2 bg-white p-5 rounded-2xl border border-slate-200 text-xs space-y-4">
                  <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider border-b border-slate-100 pb-2 flex items-center gap-1.5">
                    <Bike className="w-4 h-4 text-orange-500" /> Entregadores Ativos e Fechamento de Caixa (Acerto)
                  </h3>

                  {/* Informações de Motoboy Fixo */}
                  <div className="bg-amber-50/50 border border-amber-200/80 p-3 rounded-xl space-y-1 block">
                    <p className="font-extrabold text-amber-950 text-[10px] uppercase tracking-wide flex items-center gap-1 font-sans">
                      📌 CONFIGURAÇÃO DE MOTOBOY FIXO / PADRÃO
                    </p>
                    <p className="text-slate-650 text-[10.5px] leading-relaxed font-sans">
                      Se você tem apenas 1 motoboy ou prefere que o mesmo entregador atenda todas as corridas, defina-o como <strong>Fixo</strong> abaixo. O sistema atribuirá <strong>automaticamente</strong> todas as novas entregas de Delivery a ele quando passarem para a Produção ou Saída, poupando o trabalho de escolher manualmente um motoboy para cada novo pedido!
                    </p>
                  </div>

                  <div className="space-y-2.5 max-h-[350px] overflow-y-auto pr-1">
                    {motoboys.length === 0 ? (
                      <div className="text-center py-12 text-slate-400 italic text-xs bg-slate-50 rounded-xl border border-dashed border-slate-250">
                        Nenhum entregador cadastrado no sistema. Cadastre ao lado.
                      </div>
                    ) : (
                      motoboys.map(name => {
                        const driverLink = `${window.location.origin}${window.location.pathname}?motoboy=${encodeURIComponent(name)}`;
                        const unpaidOrders = orders.filter(
                          o => o.assignedMotoboy === name && o.status === "completed" && !o.motoboySettled
                        );
                        const unpaidEarnings = unpaidOrders.reduce((sum, o) => sum + o.deliveryFee, 0);

                        return (
                          <div key={name} className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs animate-fade-in hover:bg-white transition">
                            <div className="space-y-1 truncate flex-grow">
                              <p className="font-extrabold text-slate-850 text-[11.5px] flex items-center gap-1.5 flex-wrap">
                                <span>🏍️ {name}</span>
                                {fixedMotoboy === name && (
                                  <span className="text-[8.5px] text-amber-805 bg-amber-100 border border-amber-300 px-1.5 py-0.2 font-heavy rounded uppercase tracking-wider font-sans font-bold">
                                    📌 Fixo
                                  </span>
                                )}
                              </p>
                              <p className="text-slate-400 font-mono text-[9px] truncate select-all">{driverLink}</p>
                              <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                <span className={`px-2 py-0.5 rounded-full font-black text-[9px] ${
                                  unpaidEarnings > 0 
                                    ? "bg-emerald-100 text-emerald-800 border border-emerald-250" 
                                    : "bg-slate-100 text-slate-500 border border-slate-200"
                                }`}>
                                  Repasse Coletará: R$ {unpaidEarnings.toFixed(2)}
                                </span>
                                {unpaidOrders.length > 0 && (
                                  <span className="text-slate-500 font-mono text-[9px]">({unpaidOrders.length} {unpaidOrders.length === 1 ? "corrida" : "corridas"})</span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {unpaidEarnings > 0 && (
                                <button
                                  onClick={() => {
                                    playSound("click");
                                    setSettlingMotoboy(name);
                                  }}
                                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-[9px] px-2 py-1.5 rounded-md uppercase transition cursor-pointer flex items-center gap-0.5 shadow-sm font-bold"
                                  title="Fechar caixa e emitir recibo"
                                >
                                  💵 Acerto
                                </button>
                              )}
                              <button
                                onClick={() => {
                                  playSound("click");
                                  if (onSetFixedMotoboy) {
                                    onSetFixedMotoboy(fixedMotoboy === name ? null : name);
                                  }
                                }}
                                className={`font-heavy text-[9.5px] px-2 py-1.5 rounded-md uppercase transition cursor-pointer font-bold ${
                                  fixedMotoboy === name
                                    ? "bg-amber-500 hover:bg-amber-600 text-white shadow-xs"
                                    : "bg-slate-250 hover:bg-slate-300 text-slate-700"
                                }`}
                                title={fixedMotoboy === name ? "Retirar fixação geral" : "Definir como motoboy fixo para todas as entregas"}
                              >
                                {fixedMotoboy === name ? "📌 Fixo Ativo" : "📌 Deixar Fixo"}
                              </button>
                              <button
                                onClick={() => {
                                  navigator.clipboard.writeText(driverLink);
                                  playSound("click");
                                  alert(`Link de acesso copiado do motoboy ${name}! Cole na conversa com seu WhatsApp p/ ele.`);
                                }}
                                className="bg-orange-500 hover:bg-orange-600 text-white font-heavy text-[9px] px-2 py-1.5 rounded-md uppercase transition cursor-pointer font-bold"
                              >
                                Copiar Link 📋
                              </button>
                              <button
                                onClick={() => {
                                  onDeleteMotoboy(name);
                                  playSound("error");
                                }}
                                className="text-slate-400 hover:text-red-500 hover:bg-red-50 p-1.5 rounded-md transition cursor-pointer"
                                title="Excluir entregador"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              {/* BOX 3: Monitor de Fluxo de Entregas Ativo */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 text-left space-y-4 shadow-xs">
                <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider border-b border-slate-100 pb-2 flex items-center gap-1.5">
                  <Navigation className="w-4 h-4 text-blue-500" /> Monitor e Atribuição de Entregas em Tempo Real
                </h3>

                <p className="text-slate-500 text-[10.5px] leading-relaxed font-sans">
                  Gerencie o status de entrega e a designação do profissional diretamente abaixo. Pedidos em <strong>mãos do entregador</strong> (Em Rota) ou em <strong>preparação</strong> aguardam envio rápido.
                </p>

                <div className="overflow-x-auto border border-slate-150 rounded-xl">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-400 uppercase tracking-wider text-[9px] font-black pointer-events-none">
                        <th className="px-4 py-3">Código/Cliente</th>
                        <th className="px-4 py-3">Endereço / Bairro</th>
                        <th className="px-4 py-3">Cobrança Total</th>
                        <th className="px-4 py-3">Taxa Repasse</th>
                        <th className="px-4 py-3">Entregador Designado</th>
                        <th className="px-4 py-3">Ações rápidas</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {orders.filter(o => o.status === "preparing" || o.status === "delivery" || (o.status === "completed" && !o.motoboySettled)).length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-12 text-center text-slate-400 italic font-medium">
                            Nenhum pedido em preparação, expedição ou aguardando acerto no momento.
                          </td>
                        </tr>
                      ) : (
                        orders.filter(o => o.status === "preparing" || o.status === "delivery" || (o.status === "completed" && !o.motoboySettled)).map(order => {
                          return (
                            <tr key={order.id} className="hover:bg-slate-50/50 transition font-sans text-slate-700 text-xs">
                              <td className="px-4 py-3.5">
                                <span className="font-mono font-black text-slate-800 block">#{order.id.slice(-4).toUpperCase()}</span>
                                <span className="text-[10px] text-slate-500 block max-w-[120px] truncate font-bold">{order.address?.clientName || order.clientName || "Não informado"}</span>
                              </td>
                              <td className="px-4 py-3.5">
                                <div className="max-w-[200px] truncate font-medium text-slate-800" title={`${order.address?.street || "Balcão (Consumo Local)"}, ${order.address?.number || ""}`}>
                                  {order.address?.street || "Balcão (Consumo Local)"}{order.address?.number ? `, ${order.address?.number}` : ""}
                                </div>
                                <span className="text-[9.5px] bg-slate-200 text-slate-700 px-1.5 py-0.2 rounded font-extrabold">{order.address?.neighborhood || "N/A"}</span>
                              </td>
                              <td className="px-4 py-3.5 font-mono text-slate-800 font-bold">
                                R$ {order.total.toFixed(2)}
                                <span className="text-[9px] text-slate-400 block lowercase font-sans font-normal">({order.paymentMethod === "dinheiro" ? "💰 Dinheiro" : "💳 Cartão/PIX"})</span>
                              </td>
                              <td className="px-4 py-3.5 font-mono text-teal-600 font-extrabold bg-teal-50/30">
                                R$ {order.deliveryFee.toFixed(2)}
                              </td>
                              <td className="px-4 py-3.5">
                                {(() => {
                                  const isMes = order.orderType === "mesa" || (order.address?.neighborhood || "").toLowerCase().includes("mesa") || (order.address?.street || "").toLowerCase().includes("mesa");
                                  const isRet = order.orderType === "retirada" || (order.address?.neighborhood || "").toLowerCase().includes("retirada") || (order.address?.street || "").toLowerCase().includes("retirada");
                                  if (isMes) {
                                    const tableText = order.address?.number && order.address?.number !== "N/A" ? `Mesa ${order.address?.number}` : "Na Mesa";
                                    return <span className="bg-teal-100 text-teal-800 text-[10px] font-extrabold px-2 py-1 rounded border border-teal-300 block text-center uppercase tracking-tight">🍽️ {tableText}</span>;
                                  }
                                  if (isRet) {
                                    return <span className="bg-amber-100 text-amber-800 text-[10px] font-extrabold px-2 py-1 rounded border border-amber-300 block text-center uppercase tracking-tight">🏪 Balcão</span>;
                                  }
                                  return (
                                    <select
                                      value={order.assignedMotoboy || ""}
                                      onChange={(e) => {
                                        const mVal = e.target.value;
                                        onAssignMotoboy?.(order.id, mVal ? mVal : undefined);
                                        playSound("click");
                                      }}
                                      className="bg-white border border-slate-250 text-slate-700 text-[11px] rounded px-1.5 py-1 outline-none font-bold focus:ring-1 focus:ring-orange-500 cursor-pointer w-full"
                                    >
                                      <option value="">🚫 Sem Entregador</option>
                                      {motoboys.map(m => (
                                        <option key={m} value={m}>🏍️ {m}</option>
                                      ))}
                                    </select>
                                  );
                                })()}
                              </td>
                              <td className="px-4 py-3.5">
                                <div className="flex items-center gap-1.5">
                                  {order.status === "preparing" && (
                                    <button
                                      onClick={() => {
                                        onUpdateOrderStatus(order.id, "delivery");
                                        playSound("status-change");
                                      }}
                                      className="px-2 py-1 bg-amber-500 hover:bg-amber-600 text-white font-black text-[9px] rounded uppercase transition cursor-pointer"
                                    >
                                      Expedir 🚀
                                    </button>
                                  )}
                                  {order.status === "delivery" && (
                                    <button
                                      onClick={() => {
                                        onUpdateOrderStatus(order.id, "completed");
                                        playSound("status-change");
                                      }}
                                      className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[9px] rounded uppercase transition cursor-pointer"
                                    >
                                      Concluir ✓
                                    </button>
                                  )}
                                  <button
                                    onClick={() => handlePrintReceipt(order)}
                                    className="p-1 px-1.5 bg-slate-100 hover:bg-slate-200 hover:text-slate-900 text-slate-500 rounded transition border border-slate-200 cursor-pointer"
                                    title="Imprimir Cupom de Viagem"
                                  >
                                    <Printer className="w-3.5 h-3.5" />
                                  </button>
                                  {order.chatMessages && order.chatMessages.length > 0 && (
                                    <button
                                      onClick={() => {
                                        playSound("click");
                                        setOpenChatOrderId(order.id);
                                      }}
                                      className="relative p-1 px-1.5 bg-red-150 hover:bg-red-200 text-red-600 border border-red-300 rounded transition cursor-pointer"
                                      title="Abrir Chat do Pedido"
                                    >
                                      <MessageSquare className="w-3.5 h-3.5" />
                                      <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-red-600 animate-pulse" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================
              TAB 4: CONFIGURAÇÕES DE HORÁRIOS E FUNCIONAMENTO
              ======================================================== */}
          {activeTab === "banco" && (
            <div className="space-y-6 animate-fade-in text-left">
              <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl flex flex-col md:flex-row justify-between items-center gap-4 shadow-xl">
                <div>
                  <h2 className="text-xl font-black text-white uppercase tracking-tight flex items-center gap-2 font-mono">
                    <Clock className="text-emerald-400 w-6 h-6" /> Controle de Horários & Funcionamento
                  </h2>
                  <p className="text-xs text-slate-400 font-sans">Gerencie os horários de fechamento automático e ligue ou desligue as lojas individualmente.</p>
                </div>
              </div>

              {/* CARD DE CONEXÃO AO BANCO E CONTINGÊNCIA */}
              <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-xl text-slate-100 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
                  <div>
                    <h3 className="text-sm font-black text-emerald-400 uppercase tracking-wider flex items-center gap-2 font-mono">
                      <Database className="text-emerald-400 w-4.5 h-4.5" /> BANCO DE DADOS EM NUVEM (SINC DE PEDIDOS)
                    </h3>
                    <p className="text-xs text-slate-400 mt-1 font-sans">
                      O sistema opera 100% integrado com o Firebase Cloud de forma segura e em tempo real.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="bg-emerald-950 text-emerald-300 border border-emerald-600 font-mono text-[10px] uppercase font-extrabold px-3 py-1 rounded-full flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span> Sincronização em Nuvem Ativa (Online)
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
                  <div className="lg:col-span-8 space-y-2.5">
                    <p className="text-xs text-slate-350 leading-relaxed font-sans">
                      Para evitar conflitos, problemas com cache e garantir que <strong>todos os pedidos criados pelos seus clientes no celular cheguem instantaneamente</strong> no seu painel, o antigo Modo de Contingência Local (Offline) foi completamente desativado.
                    </p>
                    <p className="text-xs text-emerald-400 font-medium font-sans leading-relaxed">
                      💡 <strong>Sincronização Direta e Segura:</strong> Com faturamento ativado no console do Google Firebase (Blaze), o limite diário gratuito é expandido infinitamente, garantindo que a sua pizzaria funcione ininterruptamente sem risco de travamentos ou suspensões.
                    </p>
                    {lastFirebaseError && (
                      <div className="text-[10px] bg-red-950/45 text-red-350 border border-red-900/60 p-2.5 rounded-xl font-mono break-all leading-tight">
                        <strong>⚠️ Último registro de aviso reportado:</strong> {lastFirebaseError}
                      </div>
                    )}
                  </div>

                  <div className="lg:col-span-4 bg-slate-950 border border-slate-850 p-4.5 rounded-xl flex flex-col gap-3 justify-center">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono text-center">Garantia de Sincronização</span>
                    
                    <button
                      type="button"
                      onClick={() => {
                        playSound("click");
                        localStorage.removeItem("pizza_contingency_local_only");
                        localStorage.setItem("pizza_auto_contingency_disabled", "true");
                        alert("Forçando limpeza de caches e reestabelecendo conexão limpa com o Firebase... A página será recarregada.");
                        window.location.reload();
                      }}
                      className="w-full py-2.5 px-4 font-black uppercase text-xs rounded-xl tracking-wider transition cursor-pointer flex items-center justify-center gap-2 active:scale-[0.98] bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-900/20"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      FORÇAR ATUALIZAÇÃO / RECONECTAR
                    </button>

                    <div className="text-[9px] text-slate-500 font-sans text-center leading-snug">
                      Clique para limpar eventuais resquícios de cache de contingência offline e sincronizar com segurança todo o fluxo de pedidos em tempo real.
                    </div>
                  </div>
                </div>
              </div>

              {/* Overrides / Quick Switches Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl shadow-lg text-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-widest font-mono block">🛵 LOJA ONLINE DELIVERY</span>
                    <span className="text-sm font-extrabold font-sans block">
                      {isDeliveryOpen ? "🟢 Aberto e Recebendo" : "🔴 Fechado no momento"}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1 shrink-0">
                    <span className="text-[9px] text-slate-400 font-bold uppercase text-left sm:text-right">Controle Manual:</span>
                    <div className="flex gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800">
                      <button
                        onClick={() => {
                          playSound("click");
                          onUpdateDeliveryManualOpen?.("auto");
                        }}
                        className={`px-3 py-1 text-[9px] font-black rounded uppercase tracking-wider transition cursor-pointer ${
                          deliveryManualOpen === "auto" || deliveryManualOpen === true
                            ? "bg-sky-600 text-white"
                            : "text-slate-400 hover:text-white"
                        }`}
                      >
                        Auto (Agenda)
                      </button>
                      <button
                        onClick={() => {
                          playSound("click");
                          onUpdateDeliveryManualOpen?.("open");
                        }}
                        className={`px-3 py-1 text-[9px] font-black rounded uppercase tracking-wider transition cursor-pointer ${
                          deliveryManualOpen === "open"
                            ? "bg-green-600 text-white"
                            : "text-slate-400 hover:text-white"
                        }`}
                      >
                        Aberto
                      </button>
                      <button
                        onClick={() => {
                          playSound("click");
                          onUpdateDeliveryManualOpen?.("closed");
                        }}
                        className={`px-3 py-1 text-[9px] font-black rounded uppercase tracking-wider transition cursor-pointer ${
                          deliveryManualOpen === "closed" || deliveryManualOpen === false
                            ? "bg-red-600 text-white"
                            : "text-slate-400 hover:text-white"
                        }`}
                      >
                        Fechado
                      </button>
                    </div>
                  </div>
                </div>

                <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl shadow-lg text-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-widest font-mono block">🏪 LOJA BALCÃO E CONSUMO</span>
                    <span className="text-sm font-extrabold font-sans block">
                      {isBalcaoOpen ? "🟢 Aberto e Recebendo" : "🔴 Fechado no momento"}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1 shrink-0">
                    <span className="text-[9px] text-slate-400 font-bold uppercase text-left sm:text-right">Controle Manual:</span>
                    <div className="flex gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800">
                      <button
                        onClick={() => {
                          playSound("click");
                          onUpdateBalcaoManualOpen?.("auto");
                        }}
                        className={`px-3 py-1 text-[9px] font-black rounded uppercase tracking-wider transition cursor-pointer ${
                          balcaoManualOpen === "auto" || balcaoManualOpen === true
                            ? "bg-sky-600 text-white"
                            : "text-slate-400 hover:text-white"
                        }`}
                      >
                        Auto (Agenda)
                      </button>
                      <button
                        onClick={() => {
                          playSound("click");
                          onUpdateBalcaoManualOpen?.("open");
                        }}
                        className={`px-3 py-1 text-[9px] font-black rounded uppercase tracking-wider transition cursor-pointer ${
                          balcaoManualOpen === "open"
                            ? "bg-green-600 text-white"
                            : "text-slate-400 hover:text-white"
                        }`}
                      >
                        Aberto
                      </button>
                      <button
                        onClick={() => {
                          playSound("click");
                          onUpdateBalcaoManualOpen?.("closed");
                        }}
                        className={`px-3 py-1 text-[9px] font-black rounded uppercase tracking-wider transition cursor-pointer ${
                          balcaoManualOpen === "closed" || balcaoManualOpen === false
                            ? "bg-red-600 text-white"
                            : "text-slate-400 hover:text-white"
                        }`}
                      >
                        Fechado
                      </button>
                    </div>
                  </div>
                </div>

                {/* Modo de Contingência: Apenas Retirada */}
                <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl shadow-lg text-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4 mt-4 animate-fade-in">
                  <div className="space-y-1 md:max-w-xl text-left">
                    <span className="text-xs font-bold text-amber-400 uppercase tracking-widest font-mono block">🛍️ MODO CONTINGÊNCIA: APENAS RETIRADA / CONSUMO ATIVO (SEM MOTOBOY)</span>
                    <p className="text-sm font-extrabold font-sans">
                      {retiradaOnlyMode 
                        ? "🟢 ATIVADO: Somente pedidos de Retirada / Consumo Local estão habilitados" 
                        : "⚪ DESATIVADO: Funcionamento normal conforme agenda de Delivery/Balcão"}
                    </p>
                    <p className="text-[10px] text-slate-400 font-sans leading-normal">
                      Use esta opção quando estiver sem motoboys para entrega, mas ainda desejar receber pedidos para os clientes buscarem no balcão ou consumirem no local. Isso desativa automaticamente a opção de Entrega (Delivery) para o cliente, exibindo um aviso informativo claro no site.
                    </p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <button
                      onClick={() => {
                        playSound("click");
                        onUpdateRetiradaOnlyMode?.(true);
                      }}
                      className={`px-4 py-2 text-xs font-black rounded-lg uppercase tracking-wider transition cursor-pointer ${
                        retiradaOnlyMode
                          ? "bg-amber-600 text-white shadow-md shadow-amber-900/40 border border-amber-500"
                          : "bg-slate-950 text-slate-400 border border-slate-800 hover:text-white hover:bg-slate-900"
                      }`}
                    >
                      Ativar Apenas Retirada
                    </button>
                    <button
                      onClick={() => {
                        playSound("click");
                        onUpdateRetiradaOnlyMode?.(false);
                      }}
                      className={`px-4 py-2 text-xs font-black rounded-lg uppercase tracking-wider transition cursor-pointer ${
                        !retiradaOnlyMode
                          ? "bg-slate-800 text-slate-300 border border-slate-750"
                          : "bg-slate-950 text-slate-400 border border-slate-800 hover:text-white hover:bg-slate-900"
                      }`}
                    >
                      Desativar
                    </button>
                  </div>
                </div>
              </div>

              {/* Main Scheduler Grid */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 pb-6">
                
                {/* COLUMN 1: DELIVERY WEEKLY SCHEDULE */}
                <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl space-y-4 shadow-xl text-slate-100">
                  <h3 className="text-sm font-black text-emerald-400 uppercase tracking-wider mb-2 flex items-center gap-2 font-mono border-b border-slate-800 pb-2">
                    🛵 Horários Semanais do Delivery
                  </h3>
                  
                  <div className="space-y-3">
                    {[
                      { index: 1, label: "Segunda-feira" },
                      { index: 2, label: "Terça-feira" },
                      { index: 3, label: "Quarta-feira" },
                      { index: 4, label: "Quinta-feira" },
                      { index: 5, label: "Sexta-feira" },
                      { index: 6, label: "Sábado" },
                      { index: 0, label: "Domingo" },
                    ].map((d) => {
                      const sched = deliverySchedule[d.index] || { status: "open" as const, openTime: "18:00", closeTime: "23:59" };
                      return (
                        <div key={`del-day-${d.index}`} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-slate-950/60 rounded-xl border border-slate-850">
                          <div className="sm:w-1/3">
                            <span className="text-xs font-black uppercase text-slate-300 font-mono tracking-wide">{d.label}</span>
                          </div>
                          
                          <div className="flex flex-wrap items-center gap-2 sm:w-2/3 justify-end">
                            <select
                              value={sched.status}
                              onChange={(e) => {
                                playSound("click");
                                const current = deliverySchedule[d.index] || { status: "open", openTime: "18:00", closeTime: "23:59" };
                                onUpdateDeliverySchedule({
                                  ...deliverySchedule,
                                  [d.index]: { ...current, status: e.target.value as "open" | "closed" | "never" }
                                });
                              }}
                              className="text-xs bg-slate-900 border border-slate-850 rounded px-2 py-1.5 font-bold outline-none text-slate-200 cursor-pointer"
                            >
                              <option value="open">Aberto</option>
                              <option value="closed">Fechado</option>
                              <option value="never">Nunca Abre</option>
                            </select>

                            {sched.status === "open" && (
                              <div className="flex items-center gap-1">
                                <input
                                  type="time"
                                  value={sched.openTime || "18:00"}
                                  onChange={(e) => {
                                    const current = deliverySchedule[d.index] || { status: "open", openTime: "18:00", closeTime: "23:59" };
                                    onUpdateDeliverySchedule({
                                      ...deliverySchedule,
                                      [d.index]: { ...current, openTime: e.target.value }
                                    });
                                  }}
                                  className="text-xs bg-slate-900 border border-slate-850 rounded px-1.5 py-1 text-slate-100 outline-none w-20"
                                />
                                <span className="text-slate-500 font-bold text-[10px]">as</span>
                                <input
                                  type="time"
                                  value={sched.closeTime || "23:59"}
                                  onChange={(e) => {
                                    const current = deliverySchedule[d.index] || { status: "open", openTime: "18:00", closeTime: "23:59" };
                                    onUpdateDeliverySchedule({
                                      ...deliverySchedule,
                                      [d.index]: { ...current, closeTime: e.target.value }
                                    });
                                  }}
                                  className="text-xs bg-slate-900 border border-slate-850 rounded px-1.5 py-1 text-slate-100 outline-none w-20"
                                />
                              </div>
                            )}

                            {sched.status === "closed" && (
                              <span className="text-[10px] uppercase font-mono px-2 py-1 border border-red-950 bg-red-950/20 text-red-500 rounded font-black leading-none">
                                Temporariamente Fechado
                              </span>
                            )}

                            {sched.status === "never" && (
                              <span className="text-[10px] uppercase font-mono px-2 py-1 border border-slate-850 bg-slate-800/40 text-slate-500 rounded font-black leading-none">
                                Folga (Nunca Abre)
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* COLUMN 2: BALCAO WEEKLY SCHEDULE */}
                <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl space-y-4 shadow-xl text-slate-100 font-sans">
                  <h3 className="text-sm font-black text-emerald-400 uppercase tracking-wider mb-2 flex items-center gap-2 font-mono border-b border-slate-800 pb-2">
                    🏪 Horários Semanais do Balcão
                  </h3>
                  
                  <div className="space-y-3">
                    {[
                      { index: 1, label: "Segunda-feira" },
                      { index: 2, label: "Terça-feira" },
                      { index: 3, label: "Quarta-feira" },
                      { index: 4, label: "Quinta-feira" },
                      { index: 5, label: "Sexta-feira" },
                      { index: 6, label: "Sábado" },
                      { index: 0, label: "Domingo" },
                    ].map((d) => {
                      const sched = balcaoSchedule[d.index] || { status: "open" as const, openTime: "18:00", closeTime: "23:59" };
                      return (
                        <div key={`bal-day-${d.index}`} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-slate-950/60 rounded-xl border border-slate-850">
                          <div className="sm:w-1/3">
                            <span className="text-xs font-black uppercase text-slate-300 font-mono tracking-wide">{d.label}</span>
                          </div>
                          
                          <div className="flex flex-wrap items-center gap-2 sm:w-2/3 justify-end">
                            <select
                              value={sched.status}
                              onChange={(e) => {
                                playSound("click");
                                const current = balcaoSchedule[d.index] || { status: "open", openTime: "18:00", closeTime: "23:59" };
                                onUpdateBalcaoSchedule({
                                  ...balcaoSchedule,
                                  [d.index]: { ...current, status: e.target.value as "open" | "closed" | "never" }
                                });
                              }}
                              className="text-xs bg-slate-900 border border-slate-850 rounded px-2 py-1.5 font-bold outline-none text-slate-200 cursor-pointer"
                            >
                              <option value="open">Aberto</option>
                              <option value="closed">Fechado</option>
                              <option value="never">Nunca Abre</option>
                            </select>

                            {sched.status === "open" && (
                              <div className="flex items-center gap-1">
                                <input
                                  type="time"
                                  value={sched.openTime || "18:00"}
                                  onChange={(e) => {
                                    const current = balcaoSchedule[d.index] || { status: "open", openTime: "18:00", closeTime: "23:59" };
                                    onUpdateBalcaoSchedule({
                                      ...balcaoSchedule,
                                      [d.index]: { ...current, openTime: e.target.value }
                                    });
                                  }}
                                  className="text-xs bg-slate-900 border border-slate-850 rounded px-1.5 py-1 text-slate-100 outline-none w-20"
                                />
                                <span className="text-slate-500 font-bold text-[10px]">as</span>
                                <input
                                  type="time"
                                  value={sched.closeTime || "23:59"}
                                  onChange={(e) => {
                                    const current = balcaoSchedule[d.index] || { status: "open", openTime: "18:00", closeTime: "23:59" };
                                    onUpdateBalcaoSchedule({
                                      ...balcaoSchedule,
                                      [d.index]: { ...current, closeTime: e.target.value }
                                    });
                                  }}
                                  className="text-xs bg-slate-900 border border-slate-850 rounded px-1.5 py-1 text-slate-100 outline-none w-20"
                                />
                              </div>
                            )}

                            {sched.status === "closed" && (
                              <span className="text-[10px] uppercase font-mono px-2 py-1 border border-red-950 bg-red-950/20 text-red-500 rounded font-black leading-none">
                                Temporariamente Fechado
                              </span>
                            )}

                            {sched.status === "never" && (
                              <span className="text-[10px] uppercase font-mono px-2 py-1 border border-slate-850 bg-slate-800/40 text-slate-500 rounded font-black leading-none">
                                Folga (Nunca Abre)
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

              </div>
            </div>
          )}

          {/* ========================================================
              TAB: CONFIGURAÇÕES DE IMPRESSÃO (THERMAL PRINT ENGINE)
              ======================================================== */}
          {activeTab === "config_impressao" && (
            <div className="space-y-6 animate-fade-in text-left">
              <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl flex flex-col md:flex-row justify-between items-center gap-4 shadow-xl">
                <div>
                  <h2 className="text-xl font-black text-white uppercase tracking-tight flex items-center gap-2 font-mono">
                    <Printer className="text-emerald-400 w-6 h-6" /> CONFIGURAÇÕES GERAIS, IMPRESSÃO E SONS
                  </h2>
                  <p className="text-xs text-slate-400 font-bold text-slate-300">Personalize o layout dos seus cupons e configure os alertas sonoros automáticos de novos pedidos.</p>
                </div>
              </div>

              {/* SEÇÃO DE SONS E ALERTAS DA PIZZARIA */}
              <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-xl space-y-6">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-4 border-b border-slate-800">
                  <div>
                    <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2 font-mono">
                      <Volume2 className="text-red-500 w-5 h-5" /> ALERTAS SONOROS DA PIZZARIA (MESA/BALCÃO/DELIVERY)
                    </h3>
                    <p className="text-xs text-slate-400">
                      Escolha o som de alerta que toca automaticamente sempre que um novo pedido de cliente chega ou quando você recebe novas mensagens no chat.
                    </p>
                  </div>
                  <div className="bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800 flex items-center gap-2 text-[10px] text-slate-400 font-mono">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    </span>
                    <span>Monitoramento Ativo de Pedidos</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {/* Escolha do toque */}
                  <div className="space-y-2 text-left">
                    <label className="text-xs font-bold text-slate-300 block">Tipo de Alerta / Toque</label>
                    <select
                      value={adminSoundTone}
                      onChange={(e) => {
                        const val = e.target.value;
                        setAdminSoundTone(val);
                        localStorage.setItem("pizza_sound_config_admin", val);
                        playPresetTone(val, adminSoundVolume, getCustomSound("admin") || undefined);
                      }}
                      className="w-full bg-slate-950 text-white border border-slate-800 rounded-xl px-3 py-2 text-sm focus:border-red-600 outline-none"
                    >
                      <option value="default">Padrão do Sistema 🔊</option>
                      <option value="chime">Sino Alegre 🍕</option>
                      <option value="retro_ring">Telefone Retrô ☎️</option>
                      <option value="alarm">Alerta Urgente 🚨</option>
                      <option value="bubble">Bolha / Pop 💬</option>
                      <option value="classic">Bip Clássico 🔔</option>
                      <option value="custom">Som Personalizado (.mp3 / .wav) 📁</option>
                    </select>
                    <span className="text-[10px] text-slate-500 block leading-tight">
                      {adminSoundTone === 'default' && "Sons básicos gerados por síntese de onda de rádio."}
                      {adminSoundTone === 'chime' && "O badalar melódico de um sino duplo limpo."}
                      {adminSoundTone === 'retro_ring' && "Trinado de telefone antigo, ideal para ambientes ruidosos."}
                      {adminSoundTone === 'alarm' && "Alarme curto de duplo disparo, impossível de ignorar."}
                      {adminSoundTone === 'bubble' && "Notificação curta, moderna e sutil tipo bolha de conversa."}
                      {adminSoundTone === 'classic' && "Bip eletrônico puro e focado de alta audibilidade."}
                      {adminSoundTone === 'custom' && "Seu próprio arquivo carregado localmente."}
                    </span>
                  </div>

                  {/* Controle de Volume */}
                  <div className="space-y-2 text-left">
                    <label className="text-xs font-bold text-slate-300 block flex justify-between items-center">
                      <span>Volume de Alerta</span>
                      <span className="text-emerald-400 font-mono">{Math.round(adminSoundVolume * 100)}%</span>
                    </label>
                    <div className="flex items-center gap-3">
                      <Volume2 className="text-slate-400 w-4 h-4 shrink-0" />
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.05"
                        value={adminSoundVolume}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          setAdminSoundVolume(val);
                          localStorage.setItem("pizza_sound_volume_admin", String(val));
                        }}
                        className="w-full accent-red-600 bg-slate-950 rounded-lg h-2 cursor-pointer"
                      />
                    </div>
                    <span className="text-[10px] text-slate-500 block leading-tight">
                      Ajuste o volume geral de todos os alertas da pizzaria.
                    </span>
                  </div>

                  {/* Upload de som customizado */}
                  <div className="space-y-2 text-left">
                    <label className="text-xs font-bold text-slate-300 block">Enviar Toque Próprio (.mp3, .wav, .ogg)</label>
                    <div className="relative">
                      <input
                        type="file"
                        accept="audio/*,audio/mp3,audio/mpeg,audio/wav,audio/ogg,audio/x-wav,.mp3,.wav,.ogg"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;

                          if (file.size > 8.0 * 1024 * 1024) {
                            alert("⚠️ Arquivo muito grande! Por favor, escolha um som de até 8.0 MB para garantir o correto salvamento em nosso banco de áudio.");
                            return;
                          }

                          const reader = new FileReader();
                          reader.onload = (event) => {
                            const result = event.target?.result as string;
                            if (result) {
                              try {
                                saveCustomSound("admin", result);
                                localStorage.setItem("pizza_sound_custom_name_admin", file.name);
                                setAdminCustomSoundName(file.name);
                                
                                // Automaticamente seleciona "custom" e toca para testar
                                setAdminSoundTone("custom");
                                localStorage.setItem("pizza_sound_config_admin", "custom");
                                playPresetTone("custom", adminSoundVolume, result);
                              } catch (storageErr) {
                                console.error(storageErr);
                                alert("Erro ao salvar o áudio! Tente um arquivo menor ou compactado.");
                              }
                            }
                          };
                          reader.readAsDataURL(file);
                        }}
                        className="hidden"
                        id="admin-sound-file-upload"
                      />
                      <label
                        htmlFor="admin-sound-file-upload"
                        className="w-full bg-slate-950 border border-slate-800 hover:border-slate-700 text-slate-300 hover:text-white rounded-xl px-3 py-2 text-xs flex items-center justify-center gap-2 cursor-pointer transition h-[38px] font-bold"
                      >
                        📁 Enviar Toque Customizado
                      </label>
                    </div>
                    <span className="text-[10px] text-emerald-400 font-mono block truncate" title={adminCustomSoundName}>
                      Ativo: {adminCustomSoundName}
                    </span>
                  </div>
                </div>

                <div className="bg-slate-950/40 p-3.5 rounded-xl border border-slate-800/60 flex flex-col sm:flex-row justify-between items-center gap-3">
                  <div className="text-left">
                    <p className="text-[11px] text-slate-300 leading-normal">
                      💡 <strong>Dica de compatibilidade mobile:</strong> No celular (iOS/Android), os navegadores bloqueiam som automático até que haja um primeiro toque na tela. Clique no botão de testar som abaixo para realizar o desbloqueio definitivo no seu aparelho!
                    </p>
                  </div>
                  <div className="flex gap-2 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={() => {
                        // Force play the sound
                        const customData = getCustomSound("admin") || "";
                        playPresetTone(adminSoundTone, adminSoundVolume, customData);
                      }}
                      className="bg-red-600 hover:bg-red-700 active:scale-95 transform text-white text-xs font-black px-4 py-2.5 rounded-xl transition cursor-pointer shrink-0 flex items-center gap-1.5 shadow-md justify-center flex-1 sm:flex-initial"
                    >
                      🔔 Testar Toque Selecionado
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        stopCustomAudio();
                        stopOrderAlarm();
                      }}
                      className="bg-slate-800 hover:bg-slate-700 active:scale-95 transform text-slate-300 hover:text-white text-xs font-black px-4 py-2.5 rounded-xl transition cursor-pointer shrink-0 flex items-center gap-1.5 shadow-md justify-center flex-1 sm:flex-initial"
                    >
                      🛑 Parar / Silenciar
                    </button>
                  </div>
                </div>
              </div>

              {/* Grid 2 Columns */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                
                {/* COLUMN 1: Settings Form (xl:span-7) */}
                <div className="xl:col-span-7 bg-slate-900 border border-slate-800 p-6 rounded-2xl space-y-6 shadow-xl text-slate-100">
                  
                  {/* Seção 1: Papel e Tipografia */}
                  <div>
                    <h3 className="text-sm font-black text-emerald-400 uppercase tracking-wider mb-4 flex items-center gap-2 font-mono">
                      📁 Papel e Tipografia
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Largura da bobina */}
                      <div className="space-y-1.5">
                        <label className="text-xs text-slate-300 font-bold block">Largura da Bobina (Papel)</label>
                        <select
                          value={printSettings.paperWidth}
                          onChange={(e) => {
                            playSound("click");
                            onUpdatePrintSettings({
                              ...printSettings,
                              paperWidth: parseInt(e.target.value, 10)
                            });
                          }}
                          className="w-full bg-slate-950 text-white border border-slate-800 rounded-xl px-3 py-2 text-sm focus:border-red-600 outline-none"
                        >
                          <option value={58}>58mm (Salgados / Compacta)</option>
                          <option value={76}>76mm (Padrão Curitiba / Térmica)</option>
                          <option value={80}>80mm (Larga / Industrial)</option>
                        </select>
                      </div>

                      {/* Nome da Pizzaria */}
                      <div className="space-y-1.5">
                        <label className="text-xs text-slate-300 font-bold block">Nome da Pizzaria</label>
                        <input
                          type="text"
                          value={printSettings.storeName}
                          onChange={(e) => {
                            onUpdatePrintSettings({
                              ...printSettings,
                              storeName: e.target.value
                            });
                          }}
                          className="w-full bg-slate-950 text-white border border-slate-800 rounded-xl px-3 py-2 text-sm focus:border-red-600 outline-none uppercase font-bold"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 mt-4">
                      {/* Subtítulo header */}
                      <div className="space-y-1.5">
                        <label className="text-xs text-slate-300 font-bold block">Subtítulo (Endereço, CNPJ, etc.)</label>
                        <input
                          type="text"
                          value={printSettings.storeAddress}
                          onChange={(e) => {
                            onUpdatePrintSettings({
                              ...printSettings,
                              storeAddress: e.target.value
                            });
                          }}
                          className="w-full bg-slate-950 text-white border border-slate-800 rounded-xl px-3 py-2 text-sm focus:border-red-600 outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 mt-4">
                      {/* WhatsApp da Loja */}
                      <div className="space-y-1.5">
                        <label className="text-xs text-slate-300 font-bold block">WhatsApp da Loja (Recebimento de Contingência)</label>
                        <input
                          type="text"
                          placeholder="Ex: 41999999999 (apenas números com DDD)"
                          value={printSettings.storeWhatsApp || ""}
                          onChange={(e) => {
                            onUpdatePrintSettings({
                              ...printSettings,
                              storeWhatsApp: e.target.value.replace(/\D/g, "")
                            });
                          }}
                          className="w-full bg-slate-950 text-white border border-slate-800 rounded-xl px-3 py-2 text-sm focus:border-red-600 outline-none font-mono"
                        />
                        <p className="text-[10px] text-slate-500 leading-normal">
                          Insira apenas números com o DDD (ex: 41991234567). Este número será usado pelos clientes para enviar pedidos via WhatsApp caso o banco de dados online do Google esteja instável, offline ou com cota de leitura/gravação esgotada.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-slate-800 pt-6">
                    <div className="space-y-1.5">
                      <label className="text-xs text-slate-300 font-bold block">Texto Legal / Rodapé da Comanda</label>
                      <input
                        type="text"
                        value={printSettings.footerMessage || ""}
                        onChange={(e) => {
                          onUpdatePrintSettings({
                            ...printSettings,
                            footerMessage: e.target.value
                          });
                        }}
                        placeholder="Mensagem de agradecimento no rodapé..."
                        className="w-full bg-slate-950 text-white border border-slate-800 rounded-xl px-3 py-2 text-sm focus:border-red-655 outline-none"
                      />
                    </div>
                  </div>

                  <div className="bg-yellow-500/10 border border-yellow-500/20 p-4 rounded-xl text-yellow-300 text-xs leading-relaxed font-sans">
                    💡 <strong>Layout de Impressão Simplificado:</strong> As configurações complexas de blocos, tamanhos manuais de pixel e imagem de logotipo foram removidas para evitar quebras de margem em impressoras térmicas físicas. O sistema agora imprime um layout padrão limpo, otimizado e econômico para bobinas de 58mm, 76mm ou 80mm.
                  </div>

                  <div className="bg-yellow-500/10 border border-yellow-500/20 p-4 rounded-xl text-yellow-300 text-xs leading-relaxed font-sans">
                    💡 <strong>Dica do Provedor Térmico:</strong> Bobinas de 58mm são ideais para mini-impressoras Bluetooth de aplicativo. 76mm ou 80mm são as impressoras de balcão Bematech ou Epson USB que operam em canais EPSON estándar.
                  </div>
                </div>

                {/* COLUMN 2: Thermal Printer Mouth Roll Mockup Preview (xl:span-5) */}
                <div className="xl:col-span-5 bg-slate-950 border border-slate-850 p-6 rounded-2xl flex flex-col items-center justify-start space-y-6 shadow-2xl relative select-none">
                  <div className="text-center w-full">
                    <span className="text-[10px] font-black uppercase text-slate-500 tracking-wider block">Simulador Térmico (Tempo Real)</span>
                    <span className="text-[9.5px] text-slate-600 font-sans mt-0.5 block font-medium">Visualize instantaneamente como o comando sairá na bobina</span>
                    
                    {/* Toggle Simulator Layout */}
                    <div className="mt-2.5 inline-flex bg-slate-900 border border-slate-800 p-0.5 rounded-lg select-none">
                      <button
                        type="button"
                        onClick={() => { playSound("click"); setSimulatedOrderType("entrega"); }}
                        className={`px-3 py-1 text-[9.5px] font-black uppercase tracking-wider rounded-md transition cursor-pointer ${
                          simulatedOrderType === "entrega" ? "bg-red-600 text-white shadow" : "text-slate-400 hover:text-white"
                        }`}
                      >
                        Padrão (Entrega)
                      </button>
                      <button
                        type="button"
                        onClick={() => { playSound("click"); setSimulatedOrderType("estufa"); }}
                        className={`px-3 py-1 text-[9.5px] font-black uppercase tracking-wider rounded-md transition cursor-pointer ${
                          simulatedOrderType === "estufa" ? "bg-emerald-600 text-white shadow" : "text-slate-400 hover:text-white"
                        }`}
                      >
                        Estufa Custom
                      </button>
                    </div>
                  </div>

                  {/* Physical Printer Mouth Frame */}
                  <div className="relative w-full max-w-[420px] bg-slate-900 border-4 border-slate-800 rounded-t-3xl pt-8 pb-3 px-4 shadow-inner flex flex-col items-center">
                    {/* Metal Laser Cut Mouth Line */}
                    <div className="absolute top-0 left-0 right-0 h-4 bg-slate-950 rounded-t-2xl border-b border-zinc-800 flex items-center justify-between px-10 shadow-md">
                      <div className="w-16 h-1 bg-yellow-400/20 rounded"></div>
                      <div className="w-4 h-1 bg-emerald-500/50 rounded-full"></div>
                    </div>

                    {/* Paper roll extrusion wrapping */}
                    <div 
                      className="bg-white text-black p-3.5 shadow-2xl font-mono relative leading-tight text-left"
                      style={{
                        width: `${printSettings.paperWidth === 58 ? "260px" : printSettings.paperWidth === 76 ? "330px" : "370px"}`,
                        borderBottom: "3px dashed #bbb"
                      }}
                    >
                      {simulatedOrderType === "estufa" ? (
                        renderUniversalComandaMarkup({
                          orderNumber: "ESTUFA",
                          createdAt: new Date(),
                          clientName: "REPOSIÇÃO DE ESTUFA",
                          orderType: "estufa",
                          items: [
                            {
                              type: "pizza_multi",
                              size: "40cm",
                              flavors: [{ name: "FRANGO CATUPIRY" }, { name: "CALABRESA" }],
                              selectedBorder: "Sem Borda",
                              quantity: 1,
                              observations: "REPOSIÇÃO DE VITRINE"
                            }
                          ]
                        })
                      ) : (
                        renderUniversalComandaMarkup({
                          orderNumber: "1245",
                          createdAt: new Date(),
                          clientName: "CARLOS AUGUSTO",
                          orderType: "entrega",
                          items: [
                            {
                              type: "pizza_multi",
                              size: "40cm",
                              flavors: [{ name: "CALABRESA" }, { name: "QUATRO QUEIJOS" }],
                              selectedBorder: "Sem Borda",
                              quantity: 1,
                              observations: "ASSAR BEM"
                            },
                            {
                              type: "simple",
                              quantity: 2,
                              menuItem: { name: "COCA-COLA LATA" }
                            }
                          ],
                          observations: "PORTÃO BRANCO DE MADEIRA"
                        })
                      )}
                    </div>
                  </div>
                </div>

              </div>

              {/* BEMATECH KIOSK MODE AUTO-PRINT OFFICIAL CONFIGURATION GUIDE */}
              <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-xl mt-6 space-y-6 text-slate-100">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xl">🖨️</span>
                      <h3 className="text-base font-black text-rose-500 uppercase tracking-wider font-mono">
                        Configuração de Impressão Automática & Silenciosa (Bematech)
                      </h3>
                    </div>
                    <p className="text-xs text-slate-400">
                      Siga o guia abaixo para configurar sua impressora Bematech (ou similar) para imprimir comandas instantâneas sem abrir nenhuma janela do navegador!
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        playSound("click");
                        // Trigger a demo test comanda print
                        const demoOrder = {
                          orderNumber: "TEST-BM",
                          createdAt: new Date().toISOString(),
                          clientName: "CLIENTE TESTE BEMATECH",
                          orderType: "entrega",
                          items: [
                            {
                              type: "pizza_multi",
                              size: "30cm",
                              flavors: [{ name: "CALABRESA" }, { name: "PORTUGUESA" }],
                              selectedBorder: "Sem Borda",
                              quantity: 1,
                              observations: "IMPRESSÃO DE TESTE AUTO-PRINT"
                            }
                          ],
                          address: {
                            street: "Rua das Flores (Configuração)",
                            number: "123",
                            neighborhood: "Centro",
                            reference: "Proximo ao Computador"
                          },
                          subtotal: 45.00,
                          deliveryFee: 5.00,
                          discount: 0.00,
                          total: 50.00,
                          paymentMethod: "pix"
                        };
                        triggerDirectPrint(demoOrder);
                      }}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] font-black uppercase tracking-wider px-4 py-2.5 rounded-xl transition shadow-xs cursor-pointer flex items-center gap-2"
                    >
                      <span>⚡ Testar Impressão Agora</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-sm">
                  {/* Passo 1 & 2 */}
                  <div className="bg-slate-950 p-4 rounded-xl border border-slate-800/60 space-y-3">
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest block">ETAPA 1</span>
                    <h4 className="font-extrabold text-white text-xs uppercase flex items-center gap-1.5">
                      <span className="text-emerald-450 text-sm">1.</span> Driver & Padrão do Sistema
                    </h4>
                    <p className="text-[11px] text-slate-400 leading-normal">
                      Certifique-se de que a impressora Bematech (ex: MP-4200 TH, MP-2500) ou similar esteja instalada no sistema operacional.
                    </p>
                    <div className="text-[10px] text-amber-300 bg-amber-500/10 border border-amber-500/20 p-2.5 rounded-lg leading-relaxed font-sans">
                      ⚠️ <strong>REQUISITO:</strong> Defina a Bematech como a <strong>Impressora Padrão</strong> nas configurações do Windows/Linux/Mac. O Google Chrome usará ela automaticamente.
                    </div>
                  </div>

                  {/* Passo 3 */}
                  <div className="bg-slate-950 p-4 rounded-xl border border-slate-800/60 space-y-3">
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest block">ETAPA 2</span>
                    <h4 className="font-extrabold text-white text-xs uppercase flex items-center gap-1.5">
                      <span className="text-emerald-450 text-sm">2.</span> Configurar o Google Chrome
                    </h4>
                    <p className="text-[11px] text-slate-400 leading-normal">
                      Para imprimir silenciosamente sem que o navegador mostre a janela de confirmação de impressão toda vez, utilizaremos o <strong>Modo Kiosk</strong> do Chrome.
                    </p>
                    <ol className="text-[10px] text-slate-300 space-y-1.5 list-decimal pl-4 leading-normal">
                      <li>Feche completamente todas as janelas do Chrome.</li>
                      <li>Clique com o botão direito no seu atalho do Chrome na Área de Trabalho e selecione <strong>Propriedades</strong>.</li>
                      <li>No campo <strong>Destino</strong>, adicione ao final da linha (com espaço): <code className="bg-slate-900 border border-slate-800 text-yellow-300 px-1 py-0.5 rounded font-mono break-all font-bold">--kiosk --kiosk-printing</code></li>
                    </ol>
                  </div>

                  {/* Passo 4 */}
                  <div className="bg-slate-950 p-4 rounded-xl border border-slate-800/60 space-y-3">
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest block">ETAPA 3</span>
                    <h4 className="font-extrabold text-white text-xs uppercase flex items-center gap-1.5">
                      <span className="text-emerald-450 text-sm">3.</span> Configurações de Margem/Cabeçalho
                    </h4>
                    <p className="text-[11px] text-slate-400 leading-normal">
                      Ao rodar a primeira impressão de teste (usando o botão ao lado):
                    </p>
                    <ul className="text-[10px] text-slate-300 space-y-1.5 list-disc pl-4 leading-normal">
                      <li>Use a largura correspondente ao seu papel (estipulada no formulário de papel acima, ex: <strong>76mm</strong> ou <strong>80mm</strong>).</li>
                      <li>Nas opções de impressão, desmarque <strong>Cabeçalhos e Rodapés</strong>.</li>
                      <li>Defina as <strong>Margens como "Nenhuma" (None)</strong>.</li>
                      <li><em>O navegador memorizará estas escolhas para todas as impressões de comanda automáticas seguintes!</em></li>
                    </ul>
                  </div>
                </div>

                <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-850 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="text-lg">💡</span>
                    <div>
                      <p className="font-bold text-slate-200">Como funciona o fluxo operacional automatizado no Pizza Bar?</p>
                      <p className="text-[11.5px] text-slate-400 font-medium">Sempre que o cliente envia um pedido pelo app, o Pizza Bar aceita o pedido automaticamente na cozinha (mudando para "Em Preparo") e manda o layout completo do pedido para a fita da Bematech sem que você precise tocar no mouse ou no teclado!</p>
                    </div>
                  </div>
                </div>
              </div>

            </div>
          )}

          {/* ========================================================
              TAB: VENDAS PRESENCIAIS (BALCÃO, MESA, ESTUFA PDV)
              ======================================================== */}
          {activeTab === "vendas_presenciais" && (
            <div className="space-y-6">
              
              {/* TWO COLUMN GRID LAYOUT (12 cols) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                
                {/* LEFT CONSTRUCTING PANEL - 6 cols */}
                <div className="lg:col-span-6 bg-slate-900 border border-slate-800 p-6 rounded-2xl space-y-6 shadow-xl">
                  
                  {/* ATENDENTE DE PEDIDOS - BALCÃO & ESTUFA */}
                  <div className="bg-gradient-to-br from-slate-950 to-slate-900 border border-slate-800 p-4 rounded-xl relative overflow-hidden">
                    <div className="absolute top-0 right-0 -mt-3 -mr-3 w-12 h-12 bg-emerald-500/10 rounded-full blur-xl pointer-events-none" />
                    
                    <div className="flex items-center gap-2 mb-2">
                      <span className="p-1.5 bg-emerald-500/20 rounded-lg text-emerald-400 text-xs">⚡</span>
                      <div>
                        <h3 className="text-xs font-black uppercase tracking-wider text-emerald-400">Monte o Pedido com Voz ou Texto (Offline)</h3>
                        <p className="text-[9px] text-slate-400">Processamento local e instantâneo, sem riscos de quedas de conexão!</p>
                      </div>
                    </div>

                    <div className="space-y-2 mt-2.5">
                      <div className="flex items-center gap-2 bg-slate-950 p-2 rounded-lg border border-slate-800">
                        <textarea
                          rows={2}
                          placeholder="Diga ou digite o pedido do balcão aqui... ex: 'Uma lombo acebolado 40cm, borda cheddar e guaraná 2l'"
                          value={aiText}
                          onChange={(e) => setAiText(e.target.value)}
                          className="flex-grow bg-transparent text-[11px] text-white border-0 focus:ring-0 outline-none resize-none font-medium placeholder-slate-500"
                        />
                        <div className="flex flex-col gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={startVoiceRecognition}
                            className={`p-2 rounded-lg cursor-pointer transition active:scale-95 flex items-center justify-center ${
                              isListening
                                ? "bg-red-600 text-white animate-pulse"
                                : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                            }`}
                            title="Gravar por Voz"
                          >
                            {isListening ? (
                              <MicOff className="w-3.5 h-3.5" />
                            ) : (
                              <Mic className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={isAiProcessing || !aiText.trim()}
                            onClick={handleProcessAiOrder}
                            className={`p-2 rounded-lg cursor-pointer transition active:scale-95 flex items-center justify-center ${
                              isAiProcessing || !aiText.trim()
                                ? "bg-slate-850 text-slate-600 cursor-not-allowed"
                                : "bg-emerald-600 text-white hover:bg-emerald-500"
                            }`}
                            title="Processar Pedido"
                          >
                            <Send className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Feedbacks */}
                      {isListening && (
                        <div className="flex items-center gap-1.5 text-[9px] text-red-500 animate-pulse font-bold font-mono pl-1">
                          <span className="w-2 h-2 rounded-full bg-red-600 inline-block animate-ping" />
                          🎤 ESCUTANDO PEDIDO DO CLIENTE... PODE FALAR!
                        </div>
                      )}

                      {isAiProcessing && (
                        <div className="flex items-center gap-1.5 text-[9px] text-emerald-400 animate-pulse font-bold font-mono pl-1">
                          <span className="w-2 h-2 border-2 border-slate-500 border-t-emerald-500 rounded-full inline-block animate-spin mr-1" />
                          📞 PROCESSANDO E MAPEANDO COM O ATENDENTE...
                        </div>
                      )}

                      {voiceError && (
                        <p className="text-[9.5px] text-red-400 font-semibold pl-1">
                          ⚠️ {voiceError}
                        </p>
                      )}

                      {/* Warnings Display Section */}
                      {aiWarnings.length > 0 && (
                        <div className="bg-amber-950/40 border border-amber-600/30 p-2.5 rounded-lg text-left space-y-1 mt-2">
                          <span className="text-[9px] font-black text-amber-400 uppercase tracking-widest block font-mono">
                            ⚠️ RETORNO DE ATENDENTE / DETALHES FALTANDO:
                          </span>
                          <ul className="list-disc list-inside space-y-0.5">
                            {aiWarnings.map((warn, i) => (
                              <li key={i} className="text-[9px] text-amber-200 font-medium leading-relaxed">
                                {warn}
                              </li>
                            ))}
                          </ul>
                          <span className="text-[8px] text-slate-400 block pt-0.5 font-mono">
                            *Os itens compreendidos foram adicionados à comanda ao lado.
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Only Balcão mode available now - Sector toggles and Estufa button removed to simplify */}

                  {presencialType === "retirada" ? (
                    /* DYNAMIC BALCÃO SELECT VIEW */
                    <div className="space-y-5">
                      
                      {/* Customer info & Live dynamic date timer */}
                      <div className="space-y-2.5">
                        <input
                          type="text"
                          placeholder="DIGITE O NOME DO CLIENTE..."
                          value={presencialClientName}
                          onChange={(e) => setPresencialClientName(e.target.value)}
                          list="balcao-clients-datalist"
                          className="w-full bg-slate-950 border border-slate-800 hover:border-slate-700 text-white p-3 rounded-xl outline-none focus:border-emerald-500 text-sm font-mono tracking-wide uppercase"
                        />
                        <datalist id="balcao-clients-datalist">
                          {getMostUsedBalcaoClients().map(name => (
                            <option key={name} value={name} />
                          ))}
                        </datalist>
                      </div>

                      {/* Compact Travel & Size Toggles - stacked closely */}
                      <div className="space-y-2 font-mono">
                        <div className="grid grid-cols-2 gap-2.5">
                          {(() => {
                            const computedParsed = getParsedBalcaoData(presencialClientName);
                            const isViagemActive = computedParsed.orderType === "retirada";
                            const isMesaActive = computedParsed.orderType === "mesa";

                            return (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    playSound("click");
                                    setBalcaoOption("VIAGEM");
                                    const name = computedParsed.clientName === "NÃO INFORMADO" ? "" : computedParsed.clientName;
                                    setPresencialClientName(name ? `${name} VIAGEM` : "VIAGEM");
                                  }}
                                  className={`p-3 transition-all rounded-xl border font-black text-xs uppercase tracking-wider cursor-pointer flex items-center justify-center gap-1.5 ${
                                    isViagemActive
                                      ? "bg-emerald-950 border-emerald-500 text-emerald-400 scale-[1.01] shadow"
                                      : "bg-slate-950 border-slate-800 text-slate-500 hover:text-slate-400"
                                  }`}
                                >
                                  🥡 PARA VIAGEM
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    playSound("click");
                                    setBalcaoOption("MESA");
                                    const name = computedParsed.clientName === "NÃO INFORMADO" ? "" : computedParsed.clientName;
                                    const tbl = computedParsed.tableNumber || presencialTableNumber || "1";
                                    setPresencialClientName(name ? `${name} MESA ${tbl}` : `MESA ${tbl}`);
                                  }}
                                  className={`p-3 transition-all rounded-xl border font-black text-xs uppercase tracking-wider cursor-pointer flex items-center justify-center gap-1.5 ${
                                    isMesaActive
                                      ? "bg-emerald-950 border-emerald-500 text-emerald-400 scale-[1.01] shadow"
                                      : "bg-slate-950 border-slate-800 text-slate-500 hover:text-slate-400"
                                  }`}
                                >
                                  🍽️ CONSUMO NA MESA
                                </button>
                              </>
                            );
                          })()}
                        </div>



                        <div className="grid grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            onClick={() => { playSound("click"); setPizzaBuilderSize("30cm"); setPizzaBuilderFlavors([]); }}
                            className={`p-3 rounded-xl border font-black text-xs transition-all uppercase tracking-wider cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                              pizzaBuilderSize === "30cm"
                                ? "bg-amber-950/70 border-amber-500 text-amber-400 scale-[1.01] shadow-md ring-1 ring-amber-550/30"
                                : "bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-300"
                            }`}
                          >
                            <span>🍕 MÉDIA 30cm</span>
                            <span className="text-[9px] text-slate-500 font-normal capitalize">Até 2 sabores</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => { playSound("click"); setPizzaBuilderSize("40cm"); setPizzaBuilderFlavors([]); }}
                            className={`p-3 rounded-xl border font-black text-xs transition-all uppercase tracking-wider cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                              pizzaBuilderSize === "40cm"
                                ? "bg-amber-950/70 border-amber-500 text-amber-400 scale-[1.01] shadow-md ring-1 ring-amber-550/30"
                                : "bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-300"
                            }`}
                          >
                            <span>🍕 GRANDE 40cm</span>
                            <span className="text-[9px] text-slate-500 font-normal capitalize">Até 3 sabores</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* DYNAMIC ESTUFA SELECT REPLENISH VIEWER */
                    <div className="space-y-4">
                      <label className="text-[10.5px] font-black uppercase text-slate-400 tracking-wider block font-mono">
                        Selecione os Sabores para a Pizza da Estufa (Inteira):
                      </label>
                      <p className="text-[10px] text-amber-500 font-bold font-mono">
                        Escolha quantos sabores únicos desejar abaixo para gerar a comanda de reposição da estufa.
                      </p>

                      {/* 14 Predefined standard flavors with responsive inline portion controls */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        {[
                          "CALABRESA", "FRANGO", "BACON", "LOMBO", "ESPECIAL",
                          "PORTUGUESA", "BOLONHESA", "BRÓCOLIS", "4 QUEIJOS",
                          "MUSSARELA", "MARGUERITA", "PALMITO/MILHO", "ALHO", "DOCE"
                        ].map(flavor => {
                          const isSelected = selectedEstufaFlavors.includes(flavor);
                          return (
                            <button
                              key={flavor}
                              type="button"
                              onClick={() => {
                                playSound("click");
                                if (isSelected) {
                                  setSelectedEstufaFlavors(prev => prev.filter(f => f !== flavor));
                                } else {
                                  setSelectedEstufaFlavors(prev => [...prev, flavor]);
                                }
                              }}
                              className={`p-3 rounded-xl border flex flex-col justify-between items-center text-center transition-all min-h-[96px] select-none cursor-pointer w-full ${
                                isSelected
                                  ? "bg-amber-950/70 border-amber-500 text-white shadow-md ring-1 ring-amber-500/30 scale-[1.01]"
                                  : "bg-slate-950 border-slate-850 text-slate-400 hover:text-slate-300 hover:border-slate-700"
                              }`}
                            >
                              {/* Main flavor Label */}
                              <div className="flex-grow flex items-center justify-center font-black font-sans text-xs tracking-wide uppercase leading-tight">
                                🍕 {flavor}
                              </div>

                              {/* Controls pill below flavor label */}
                              <div className="w-full mt-2 pt-1.5 border-t border-slate-800/40">
                                {isSelected ? (
                                  <span className="font-extrabold text-[10px] font-mono text-emerald-400 uppercase tracking-wider block">
                                    ⭐ SELECIONADO
                                  </span>
                                ) : (
                                  <span className="font-extrabold text-[9.5px] font-mono text-slate-500 uppercase tracking-wider block">
                                    SELECIONAR
                                  </span>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {/* Observations */}
                      <div className="space-y-1.5 font-mono">
                        <label className="text-[10px] font-bold uppercase text-slate-400 block">Observação:</label>
                        <input
                          type="text"
                          placeholder="Ex: caprichar no queijo, bem assada..."
                          value={estufaObs}
                          onChange={(e) => setEstufaObs(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-850 text-white p-2.5 rounded-xl outline-none focus:border-amber-500 text-xs"
                        />
                      </div>
                    </div>
                  )}

                  {/* MODIFIED CONTROLS FOR BALCÃO STREAMLINED FLOW */}
                  {presencialType === "retirada" ? (
                    <div className="space-y-4 pt-1">
                      
                      {/* Pizza Flavors Selection */}
                      <div className="space-y-2">
                        {(() => {
                          const currentBasePrice = calculatePresencialPizzaPrice(pizzaBuilderFlavors, pizzaBuilderSize);
                          const currentBorderItem = borders.find(b => b.name === pizzaBuilderBorder);
                          const currentBorderPrice = currentBorderItem 
                            ? (pizzaBuilderSize === "30cm" 
                                ? (currentBorderItem.price30cm !== undefined ? currentBorderItem.price30cm : currentBorderItem.price) 
                                : (currentBorderItem.price40cm !== undefined ? currentBorderItem.price40cm : currentBorderItem.price))
                            : 0;
                          const currentTotalPizzaPrice = (currentBasePrice + currentBorderPrice) * pizzaBuilderQuantity;

                          return (
                            <div className="bg-slate-950 p-3 rounded-xl border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-2.5 shadow-md">
                              <div className="space-y-0.5">
                                <span className="text-[10px] font-bold text-slate-400 block font-mono uppercase tracking-wider">SOMA CORRENTE DA PIZZA:</span>
                                <div className="flex items-baseline gap-1.5">
                                  <span className="text-xl font-extrabold text-amber-400 font-mono">
                                    R$ {currentTotalPizzaPrice.toFixed(2)}
                                  </span>
                                  {pizzaBuilderFlavors.length > 0 && (
                                    <span className="text-[10px] text-slate-400 font-mono">
                                      ({pizzaBuilderQuantity}x de R$ {(currentBasePrice + currentBorderPrice).toFixed(2)})
                                    </span>
                                  )}
                                </div>
                              </div>
                              <div className="text-[10px] sm:text-right font-mono space-y-0.5">
                                <span className="text-slate-300 block font-bold">
                                  🍕 Base ({pizzaBuilderSize}): R$ {currentBasePrice.toFixed(2)}
                                </span>
                                {currentBorderPrice > 0 && (
                                  <span className="text-emerald-400 block font-bold">
                                    🛡️ Borda ({pizzaBuilderBorder}): +R$ {currentBorderPrice.toFixed(2)}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })()}

                        <div className="flex justify-between items-center text-[10.5px] font-black uppercase text-slate-400 font-mono tracking-wider mb-1">
                          <span>SABORES ({pizzaBuilderFlavors.length} selecionados):</span>
                          <span className="text-amber-500 font-bold">Limite: {pizzaBuilderSize === "30cm" ? "Max 2" : "Max 3"}</span>
                        </div>

                        {(() => {
                          const excludedFlavorsList: string[] = [];

                          const candidateItems = menuItems
                            .filter(i => {
                              const cat = categories.find(c => c.id === i.categoryId);
                              return cat && (cat.type === "pizza" || cat.name.toLowerCase().includes("pizza"));
                            })
                            .filter(item => !excludedFlavorsList.includes(item.name));

                          const doces = candidateItems.filter(i => isSweetPizzaName(i.name)).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
                          const nonSweetPizzas = candidateItems.filter(i => !isSweetPizzaName(i.name));

                          const promocionais = nonSweetPizzas.filter(i => getFixedPizzaFlavorType(i.name) === "promocional").sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
                          const especiais = nonSweetPizzas.filter(i => getFixedPizzaFlavorType(i.name) === "especial").sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
                          const tradicionais = nonSweetPizzas.filter(i => getFixedPizzaFlavorType(i.name) === "tradicional").sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));

                          const sections = [
                            {
                              id: "promo",
                              title: "🏷️ Sabores Promocionais",
                              items: promocionais,
                              uncheckedClass: "bg-rose-50 hover:bg-rose-100 text-rose-950 border-rose-300",
                              checkedClass: "bg-rose-200 text-rose-950 border-[3.5px] border-rose-600 shadow-md scale-[1.01]",
                              borderColor: "border-rose-500"
                            },
                            {
                              id: "tradicional",
                              title: "🍕 Sabores Tradicionais",
                              items: tradicionais,
                              uncheckedClass: "bg-amber-50 hover:bg-amber-100 text-amber-950 border-amber-300",
                              checkedClass: "bg-amber-200 text-amber-950 border-[3.5px] border-emerald-600 shadow-md scale-[1.01]",
                              borderColor: "border-amber-500"
                            },
                            {
                              id: "especial",
                              title: "⭐ Sabores Especiais",
                              items: especiais,
                              uncheckedClass: "bg-indigo-50 hover:bg-indigo-100 text-indigo-950 border-indigo-300",
                              checkedClass: "bg-indigo-200 text-indigo-950 border-[3.5px] border-indigo-600 shadow-md scale-[1.01]",
                              borderColor: "border-indigo-500"
                            },
                            {
                              id: "doce",
                              title: "🍫 Pizzas Doces",
                              items: doces,
                              uncheckedClass: "bg-fuchsia-50 hover:bg-fuchsia-100 text-fuchsia-950 border-fuchsia-300",
                              checkedClass: "bg-fuchsia-200 text-fuchsia-950 border-[3.5px] border-fuchsia-600 shadow-md scale-[1.01]",
                              borderColor: "border-fuchsia-500"
                            }
                          ].filter(sec => sec.items.length > 0);

                          return (
                            <div className="space-y-5">
                              {sections.map(sec => (
                                <div key={sec.id} className={`space-y-2 border-l-4 ${sec.borderColor} pl-3 py-1 bg-slate-900/40 rounded-r-xl pr-1`}>
                                  <div className="text-[10.5px] font-black uppercase text-slate-300 font-mono tracking-wider mb-2 flex items-center gap-1">
                                    {sec.title}
                                  </div>
                                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                    {sec.items.map(item => {
                                      const countInList = pizzaBuilderFlavors.filter(f => f === item.name).length;
                                      const isChecked = countInList > 0;

                                      return (
                                        <button
                                          key={item.id}
                                          type="button"
                                          onClick={(e) => {
                                            playSound("click");
                                            if (isChecked) {
                                              setPizzaBuilderFlavors(prev => {
                                                const copy = [...prev];
                                                const idx = copy.indexOf(item.name);
                                                if (idx > -1) {
                                                  copy.splice(idx, 1);
                                                }
                                                return copy;
                                              });
                                            } else {
                                              const computedParsed = getParsedBalcaoData(presencialClientName);
                                              const isEstufaOrder = computedParsed.orderType === "estufa";
                                              if (!isEstufaOrder) {
                                                const limit = pizzaBuilderSize === "30cm" ? 2 : 3;
                                                if (pizzaBuilderFlavors.length >= limit) {
                                                  alert(`A pizza de ${pizzaBuilderSize} aceita no máximo ${limit} sabores! Remova algum sabor no simulador antes de adicionar outro.`);
                                                  return;
                                                }
                                              }
                                              setPizzaBuilderFlavors(prev => [...prev, item.name]);
                                            }
                                          }}
                                          className={`relative group overflow-visible p-3 rounded-xl text-left text-xs transition-all flex items-center justify-between border cursor-pointer font-black h-full outline-none select-none ${
                                            isChecked
                                              ? sec.checkedClass
                                              : `${sec.uncheckedClass} border shadow-sm`
                                          }`}
                                        >
                                          <span className="truncate text-[12px] sm:text-[13px] font-black flex items-center gap-1">
                                            🍕 {item.name}
                                          </span>
                                          {isChecked && (
                                            <span className="shrink-0 bg-emerald-700 text-white font-mono font-black rounded-md px-1.5 py-0.5 text-[9.5px] ml-1 leading-none shadow-sm">
                                              ATIVO
                                            </span>
                                          )}

                                          {/* Floating Tooltip Letters */}
                                          <div className="absolute bottom-[108%] left-1/2 -translate-x-1/2 bg-slate-900 border border-amber-500 text-white font-extrabold text-xs sm:text-sm px-3 py-2 rounded-xl shadow-2xl pointer-events-none opacity-0 scale-75 group-hover:opacity-100 group-hover:scale-100 transition-all duration-200 z-[999] whitespace-nowrap hidden group-hover:flex items-center gap-1.5 min-w-max">
                                            <span className="text-amber-400">✨</span> {item.name}
                                            <div className="absolute top-[96%] left-1/2 -translate-x-1/2 border-[6px] border-transparent border-t-slate-900"></div>
                                          </div>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              ))}
                            </div>
                          );
                        })()}
                      </div>

                      {/* Border selector */}
                      <div className="space-y-1 font-sans">
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                          {borders.map(b => {
                            const isSelected = pizzaBuilderBorder === b.name;
                            return (
                              <button
                                key={b.id}
                                type="button"
                                onClick={() => {
                                  playSound("click");
                                  if (isSelected) {
                                    setPizzaBuilderBorder("Sem Borda Recheada");
                                  } else {
                                    setPizzaBuilderBorder(b.name);
                                  }
                                }}
                                className={`p-2 rounded text-center text-[10px] font-black border transition cursor-pointer uppercase ${
                                  isSelected
                                    ? "bg-amber-950 border-amber-600 text-amber-300"
                                    : "bg-slate-950 border-slate-850 text-slate-400 hover:text-slate-300"
                                }`}
                              >
                                {b.name} (+R$ {b.price.toFixed(2)})
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Observations */}
                      <div className="space-y-1 font-sans">
                        <span className="text-[10px] font-black uppercase text-slate-400 block tracking-wider uppercase">Observações da Pizza</span>
                        <input
                          type="text"
                          placeholder="Ex: sem cebola, massa bem passada"
                          value={pizzaBuilderObs}
                          onChange={(e) => setPizzaBuilderObs(e.target.value)}
                          className="bg-slate-950 text-white border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs w-full outline-none focus:border-red-500"
                        />
                      </div>

                      {/* OTHER SINGLE ITEMS SELECT AREA */}
                      <div className="border-t border-slate-800/80 pt-4 space-y-2.5">
                        <span className="text-[10.5px] text-slate-400 font-bold uppercase tracking-tight block font-sans">🥤 Bebidas, Sobremesas & Outros Itens</span>
                        <div className="flex flex-col sm:flex-row gap-2 font-sans">
                          <select
                            value={nonPizzaSelectedId}
                            onChange={(e) => setNonPizzaSelectedId(e.target.value)}
                            className="bg-slate-950 border border-slate-800 text-white text-xs p-2 rounded-lg outline-none focus:border-emerald-500 flex-grow"
                          >
                            <option value="">-- Escolha um item do Cardápio --</option>
                            {menuItems
                              .filter(i => {
                                const cat = categories.find(c => c.id === i.categoryId);
                                if (!cat) return false;
                                const isCombo = cat.id === "cat_combos" || 
                                                (cat.type as string) === "combo" ||
                                                cat.name.toLowerCase().includes("combo") || 
                                                cat.name.toLowerCase().includes("promo") ||
                                                (i.includedSodas && i.includedSodas.length > 0) ||
                                                (i.allowedFlavorCategories && i.allowedFlavorCategories.length > 0) ||
                                                i.id.toLowerCase().includes("combo") ||
                                                i.id.toLowerCase().includes("promo") ||
                                                i.name.toLowerCase().includes("combo") ||
                                                i.name.toLowerCase().includes("promo");
                                return isCombo || (cat.type !== "pizza" && !cat.name.toLowerCase().includes("pizza"));
                              })
                              .map(item => (
                                <option key={item.id} value={item.id}>
                                  {item.name} (R$ {item.price.toFixed(2)})
                                </option>
                              ))}
                          </select>
                          
                          <div className="flex gap-2">
                            <input
                              type="number"
                              min="1"
                              value={nonPizzaQuantity}
                              onChange={(e) => setNonPizzaQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                              className="bg-slate-955 bg-slate-950 border border-slate-800 text-white text-center font-mono text-xs p-2 rounded-lg w-16"
                            />
                            
                            <button
                              type="button"
                              onClick={() => {
                                if (!nonPizzaSelectedId) return;
                                playSound("click");
                                const item = menuItems.find(mi => mi.id === nonPizzaSelectedId);
                                if (!item) return;

                                const cat = categories.find(c => c.id === item.categoryId);
                                const isItemCombo = cat && (
                                  cat.id === "cat_combos" || 
                                  (cat.type as string) === "combo" ||
                                  cat.name.toLowerCase().includes("combo") || 
                                  cat.name.toLowerCase().includes("promo") ||
                                  (item.includedSodas && item.includedSodas.length > 0) ||
                                  (item.allowedFlavorCategories && item.allowedFlavorCategories.length > 0) ||
                                  item.id.toLowerCase().includes("combo") ||
                                  item.id.toLowerCase().includes("promo") ||
                                  item.name.toLowerCase().includes("combo") ||
                                  item.name.toLowerCase().includes("promo")
                                );

                                if (isItemCombo) {
                                  setPdvActiveCombo(item);
                                  const sizes = item.allowedSizes && item.allowedSizes.length > 0 ? item.allowedSizes : ["40cm"];
                                  setPdvComboSize(sizes[0] as any);
                                  setPdvComboFlavors([]);
                                  setPdvComboBorder("Sem Borda Recheada");
                                  const drinks = (item.includedSodas || [])
                                    .map((id: string) => menuItems.find(i => i.id === id))
                                    .filter(Boolean)
                                    .map((i: any) => i.name);
                                  setPdvComboDrink(drinks.length > 0 ? drinks[0] : "Coca-Cola Lata");
                                  setPdvComboObs("");
                                  setPdvComboQty(nonPizzaQuantity);
                                  setNonPizzaSelectedId("");
                                  return;
                                }

                                const newItem = {
                                  type: "simple",
                                  menuItem: item,
                                  quantity: nonPizzaQuantity,
                                  price: item.price,
                                  observations: ""
                                };

                                setPresencialCart(prev => [...prev, newItem]);
                                setNonPizzaSelectedId("");
                                setNonPizzaQuantity(1);
                              }}
                              className="bg-slate-800 hover:bg-slate-700 text-emerald-400 hover:text-emerald-300 px-4 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap cursor-pointer"
                            >
                              Adicionar Item
                            </button>
                          </div>
                        </div>
                      </div>

                    </div>
                  ) : null}

                </div>

                {presencialType === "retirada" ? (
                  <div className="lg:col-span-6 lg:sticky lg:top-6 self-start bg-white border border-slate-300 rounded-xl p-5 shadow-2xl relative font-mono overflow-hidden text-slate-900 animate-fade-in flex flex-col justify-between">
                    {/* Thermal Cut zigzag pattern header */}
                    <div className="absolute top-0 left-0 right-0 h-1.5 bg-slate-200 border-b border-dashed border-slate-400" />
                    
                    <div className="space-y-4 pt-2">
                      {/* Brand Header */}
                      <div className="text-center border-b border-dashed border-slate-300 pb-3">
                        <span className="text-2xl font-black uppercase tracking-wider block text-slate-900 font-sans">
                          🏪 BALCÃO 🏪
                        </span>
                        <span className="text-[10px] text-slate-500 font-bold block mt-0.5 tracking-wider uppercase font-sans">
                          SIMULAÇÃO DA COMANDA
                        </span>
                      </div>


                      {/* Realistic Thermal Comanda Simulation - 100% same style as Delivery */}
                      <div className="border border-dashed border-slate-300 p-2.5 rounded bg-[#fafaf0] text-black">
                        {(() => {
                           const parsed = getParsedBalcaoData(presencialClientName);
                           const combinedBuilderObs = [pizzaBuilderObs, parsed.extractedObs]
                             .filter(Boolean)
                             .join(", ");

                           const finalItemsForSim = [
                            ...presencialCart,
                            ...(pizzaBuilderFlavors.length > 0 ? [{
                              type: "pizza_multi",
                              size: pizzaBuilderSize,
                              flavors: pizzaBuilderFlavors.map(name => {
                                const mi = menuItems.find(x => x.name.toLowerCase() === name.toLowerCase()) || {
                                  id: "builder_" + name,
                                  name: name,
                                  price: 0,
                                  description: parsed.orderType === "mesa" ? "Personalizada para Mesa" : "Personalizada para Viagem",
                                  categoryId: "cat_salgada",
                                  isActive: true
                                };
                                return mi;
                              }),
                              selectedBorder: pizzaBuilderBorder || "Sem Borda",
                              selectedBorderPrice: (() => {
                                const b = borders.find(x => x.name === pizzaBuilderBorder);
                                if (!b) return 0;
                                return Number(pizzaBuilderSize === "30cm" 
                                  ? (b.price30cm !== undefined ? b.price30cm : b.price) 
                                  : (b.price40cm !== undefined ? b.price40cm : b.price));
                              })(),
                              quantity: pizzaBuilderQuantity,
                              price: calculatePresencialPizzaPrice(pizzaBuilderFlavors, pizzaBuilderSize) + (() => {
                                const b = borders.find(x => x.name === pizzaBuilderBorder);
                                if (!b) return 0;
                                return Number(pizzaBuilderSize === "30cm" 
                                  ? (b.price30cm !== undefined ? b.price30cm : b.price) 
                                  : (b.price40cm !== undefined ? b.price40cm : b.price));
                              })(),
                              observations: combinedBuilderObs,
                              isBuilderItem: true
                            }] : [])
                          ];
                          const orderSubtotal = finalItemsForSim.reduce((sum, it) => sum + ((it.price || 0) * (it.quantity || 1)), 0);

                          return renderUniversalComandaMarkup({
                            orderNumber: parsed.orderType === "mesa" ? "BALCÃO" : "VIAGEM",
                            createdAt: new Date(),
                            clientName: parsed.clientName,
                            orderType: parsed.orderType,
                            items: finalItemsForSim,
                            tableNumber: parsed.tableNumber,
                            total: orderSubtotal,
                            paymentMethod: "pix",
                            isInteractiveBuilder: true
                          });
                        })()}
                      </div>

                    </div>

                    {/* Action buttons section - placed directly below comanda simulation */}
                    <div className="pt-4 border-t border-slate-200 mt-4 font-sans space-y-3.5">
                      
                      {/* 1. BOTÃO IMPRIMIR E FINALIZAR (EMITIR E IMPRIMIR PEDIDO) - NOW AT THE VERY TOP */}
                      <button
                        type="button"
                        disabled={presencialCart.length === 0 && pizzaBuilderFlavors.length === 0}
                        onClick={async () => {
                          if (presencialCart.length === 0 && pizzaBuilderFlavors.length === 0) return;
                          
                          playSound("print-beep");

                          const parsed = getParsedBalcaoData(presencialClientName);
                          const combinedBuilderObs = [pizzaBuilderObs, parsed.extractedObs]
                            .filter(Boolean)
                            .join(", ");

                          // Compile full list combining pre-added cart items and active builder states
                          const finalItems = [
                            ...presencialCart,
                            ...(pizzaBuilderFlavors.length > 0 ? [{
                              type: "pizza_multi",
                              size: pizzaBuilderSize,
                              flavors: pizzaBuilderFlavors.map(name => {
                                const mi = menuItems.find(x => x.name.toLowerCase() === name.toLowerCase()) || {
                                  id: "builder_" + name,
                                  name: name,
                                  price: 0,
                                  description: parsed.orderType === "mesa" ? "Personalizada para Mesa" : "Personalizada para Viagem",
                                  categoryId: "cat_salgada",
                                  isActive: true
                                };
                                return mi;
                              }),
                              selectedBorder: pizzaBuilderBorder || "Sem Borda",
                              selectedBorderPrice: (() => {
                                const b = borders.find(x => x.name === pizzaBuilderBorder);
                                if (!b) return 0;
                                return Number(pizzaBuilderSize === "30cm" 
                                  ? (b.price30cm !== undefined ? b.price30cm : b.price) 
                                  : (b.price40cm !== undefined ? b.price40cm : b.price));
                              })(),
                              quantity: pizzaBuilderQuantity,
                              price: calculatePresencialPizzaPrice(pizzaBuilderFlavors, pizzaBuilderSize) + (() => {
                                const b = borders.find(x => x.name === pizzaBuilderBorder);
                                if (!b) return 0;
                                return Number(pizzaBuilderSize === "30cm" 
                                  ? (b.price30cm !== undefined ? b.price30cm : b.price) 
                                  : (b.price40cm !== undefined ? b.price40cm : b.price));
                              })(),
                              observations: combinedBuilderObs
                            }] : [])
                          ];

                          const orderSubtotal = finalItems.reduce((sum, it) => sum + (it.price * (it.quantity || 1)), 0);

                          const targetStreet = parsed.orderType === "mesa" ? "Consumo na Mesa" : "Atendimento para Viagem";
                          const targetNeigh = parsed.orderType === "mesa" ? "Na Mesa" : "Embalagem Viagem";

                          const orderObject: any = {
                            items: finalItems,
                            subtotal: orderSubtotal,
                            deliveryFee: 0,
                            discount: 0,
                            total: orderSubtotal,
                            paymentMethod: "pix",
                            orderType: parsed.orderType,
                            paymentStatus: "pago",
                            status: "preparing",
                            isLocalPDV: true,
                            address: {
                              clientName: parsed.clientName,
                              phone: "(41) 99999-9999",
                              street: targetStreet,
                              number: parsed.tableNumber || "Local",
                              neighborhood: targetNeigh,
                              reference: parsed.orderType === "mesa" ? "Mesa / Consumo Local" : "Balcão"
                            }
                          };

                          try {
                            if (onCreateOrder) {
                              await onCreateOrder(orderObject, false);
                            }
                            
                            const directPrintObj = {
                              orderNumber: parsed.orderType === "mesa" ? "BALCÃO" : "VIAGEM",
                              createdAt: new Date(),
                              clientName: parsed.clientName,
                              orderType: parsed.orderType,
                              items: finalItems,
                              tableNumber: parsed.tableNumber,
                              total: orderSubtotal,
                              paymentMethod: "pix"
                            };

                            // Seamless on-the-spot physical ticket printing bypass
                            triggerDirectPrint(directPrintObj);
                            setLastPrintedPresencialOrder(directPrintObj);

                            // Reset Interactive Builder state so it's fresh for next customer
                            setPresencialCart([]);
                            setPresencialClientName("");
                            setPresencialTableNumber("");
                            setPizzaBuilderFlavors([]);
                            setPizzaBuilderObs("");
                            setPizzaBuilderQuantity(1);
                            setPizzaBuilderBorder("Sem Borda Recheada");
                            setActiveComplementBase(null);

                            setTimeout(() => {
                              const matched = orders.find(o => o.orderType === parsed.orderType && o.address?.clientName === parsed.clientName);
                              if (matched) {
                                setSelectedReceiptOrder(matched);
                              } else {
                                if (orders.length > 0) {
                                  setSelectedReceiptOrder(orders[orders.length - 1]);
                                }
                              }
                            }, 600);
                          } catch (e: any) {
                            alert("Houve um erro para cadastrar: " + e.message);
                          }
                        }}
                        className={`w-full text-center py-4 rounded-xl font-extrabold uppercase transition tracking-widest text-xs flex items-center justify-center gap-2 cursor-pointer ${
                          presencialCart.length === 0 && pizzaBuilderFlavors.length === 0
                            ? "bg-slate-200 text-slate-400 cursor-not-allowed"
                            : "bg-amber-600 hover:bg-amber-500 text-white shadow-lg shadow-amber-600/10 active:scale-[0.99] border-2 border-amber-500 hover:border-amber-400"
                        }`}
                      >
                        🔥 EMITIR E IMPRIMIR PEDIDO
                      </button>

                      {/* 2. LIMPAR E INICIAR NOVO PEDIDO (Muito Destacado) */}
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm("Deseja realmente limpar todos os itens e iniciar um novo pedido?")) {
                            playSound("click");
                            setPresencialCart([]);
                            setPresencialClientName("");
                            setPresencialTableNumber("");
                            setPizzaBuilderFlavors([]);
                            setPizzaBuilderObs("");
                            setPizzaBuilderQuantity(1);
                            setPizzaBuilderBorder("Sem Borda Recheada");
                            setActiveComplementBase(null);
                          }
                        }}
                        className="w-full text-center py-3.5 bg-rose-700 hover:bg-rose-600 border-2 border-rose-500 hover:border-rose-400 text-white rounded-xl font-extrabold uppercase tracking-wider text-xs transition-all shadow-lg shadow-rose-900/30 active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer transition-all duration-150"
                      >
                        🧹 LIMPAR E INICIAR NOVO PEDIDO
                      </button>

                      {/* 3. ADICIONAR MAIS UMA PIZZA AO PEDIDO */}
                      <button
                        type="button"
                        onClick={() => {
                          if (pizzaBuilderFlavors.length === 0) {
                            alert("Selecione pelo menos 1 sabor da pizza para adicionar!");
                            return;
                          }
                          playSound("click");
                          
                          const parsed = getParsedBalcaoData(presencialClientName);
                          const combinedBuilderObs = [pizzaBuilderObs, parsed.extractedObs]
                            .filter(Boolean)
                            .join(", ");

                          const selectedFlavorItems = pizzaBuilderFlavors.map(name => {
                            const found = menuItems.find(mi => mi.name === name);
                            if (found) return found;
                            return { id: name, name: name, category: "Pizzas", price: 0 };
                          });
                          const calculatedBasePrice = calculatePresencialPizzaPrice(pizzaBuilderFlavors, pizzaBuilderSize);
                          
                          const borderItem = borders.find(b => b.name === pizzaBuilderBorder);
                          const borderPrice = borderItem 
                            ? (pizzaBuilderSize === "30cm" 
                                ? (borderItem.price30cm !== undefined ? borderItem.price30cm : borderItem.price) 
                                : (borderItem.price40cm !== undefined ? borderItem.price40cm : borderItem.price))
                            : 0;
                          const finalUnitPrice = calculatedBasePrice + borderPrice;

                          const newPizzaItem = {
                            type: "pizza_multi",
                            size: pizzaBuilderSize,
                            flavors: selectedFlavorItems,
                            selectedBorder: pizzaBuilderBorder,
                            selectedBorderPrice: borderPrice,
                            quantity: pizzaBuilderQuantity,
                            price: finalUnitPrice,
                            observations: combinedBuilderObs
                          };

                          setPresencialCart(prev => [...prev, newPizzaItem]);
                          setPizzaBuilderFlavors([]);
                          setPizzaBuilderObs("");
                          setPizzaBuilderQuantity(1); // resettled
                          setPizzaBuilderBorder("Sem Borda Recheada");
                          setActiveComplementBase(null); // closed
                        }}
                        className="w-full bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black uppercase tracking-widest py-3.5 rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5 shadow-md hover:shadow-emerald-600/20 active:scale-[0.99] border-2 border-emerald-500 hover:border-emerald-400"
                      >
                        ➕ ADICIONAR MAIS UMA PIZZA AO PEDIDO
                        {pizzaBuilderQuantity > 1 && (
                          <span className="bg-white/20 text-white px-2 py-0.5 rounded text-[10px] font-mono">({pizzaBuilderQuantity}x)</span>
                        )}
                      </button>

                      {/* 4. MAIS PIZZAS DESSE SABOR quantity picker */}
                      <div className="flex flex-col items-center justify-center space-y-2 p-3 bg-slate-100 hover:bg-slate-200/50 rounded-2xl border border-slate-300/80 shadow-inner transition duration-150">
                        <span className="text-[10px] text-slate-500 font-extrabold uppercase tracking-widest font-mono text-center">
                          MAIS PIZZAS DESSE SABOR
                        </span>
                        <div className="flex items-center border border-slate-400/80 rounded-full p-1 gap-4 bg-white shadow-md">
                          <button
                            type="button"
                            onClick={() => { playSound("click"); setPizzaBuilderQuantity(prev => Math.max(1, prev - 1)); }}
                            className="w-8 h-8 rounded-full bg-slate-900 border border-slate-700 hover:bg-slate-800 text-white font-extrabold flex items-center justify-center cursor-pointer text-base transition duration-150 active:scale-90"
                          >
                            -
                          </button>
                          <span className="text-slate-900 font-mono font-black text-xl px-2 min-w-[28px] text-center select-none">
                            {pizzaBuilderQuantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => { playSound("click"); setPizzaBuilderQuantity(prev => prev + 1); }}
                            className="w-8 h-8 rounded-full bg-slate-900 border border-slate-700 hover:bg-slate-800 text-white font-extrabold flex items-center justify-center cursor-pointer text-base transition duration-150 active:scale-90"
                          >
                            +
                          </button>
                        </div>
                      </div>

                    </div>

                  </div>
                ) : (
                  <div className="lg:col-span-6 lg:sticky lg:top-6 self-start bg-white border border-slate-300 rounded-xl p-5 shadow-2xl relative font-mono overflow-hidden text-slate-900 animate-fade-in">
                    {/* Thermal Cut zigzag pattern header */}
                    <div className="absolute top-0 left-0 right-0 h-1.5 bg-slate-200 border-b border-dashed border-slate-400" />
                    
                    <div className="space-y-4 pt-2">
                      {/* Brand Header */}
                      <div className="text-center border-b border-dashed border-slate-300 pb-3">
                        <span className="text-3xl font-black uppercase tracking-widest block text-slate-950 font-sans" style={{ fontWeight: 999 }}>
                          ESTUFA
                        </span>
                        <span className="text-[10px] text-slate-500 font-bold block mt-1 tracking-wider uppercase font-sans">
                          REPOSIÇÃO DE SABORES
                        </span>
                      </div>

                      {/* Selected Flavors List */}
                      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs font-sans text-left">
                        <p className="font-extrabold uppercase text-slate-800 border-b border-slate-200 pb-1 mb-2 tracking-wide text-[10px]">
                          🍕 Sabores Selecionados ({selectedEstufaFlavors.length})
                        </p>
                        {selectedEstufaFlavors.length === 0 ? (
                          <p className="text-slate-400 italic font-medium py-1">Nenhum sabor selecionado. Clique ao lado!</p>
                        ) : (
                          <div className="space-y-1.5 max-h-[140px] overflow-y-auto scrollbar-thin">
                            {selectedEstufaFlavors.map((flavor, index) => (
                              <div key={`${flavor}-${index}`} className="flex justify-between items-center bg-white border border-slate-200 p-2 rounded hover:shadow-xs transition">
                                <span className="font-extrabold text-black uppercase text-xs font-sans">
                                  {index + 1}. {flavor}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    playSound("click");
                                    setSelectedEstufaFlavors(prev => prev.filter((_, i) => i !== index));
                                  }}
                                  className="text-red-500 hover:text-red-700 hover:bg-red-50 text-[11px] font-black w-6 h-6 flex items-center justify-center rounded cursor-pointer border border-transparent hover:border-red-200"
                                >
                                  ✕
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Real Thermal Ticket Simulation */}
                      <div className="border border-dashed border-slate-300 p-2.5 rounded bg-[#fafaf0] text-black w-full text-left">
                        {renderUniversalComandaMarkup({
                          orderNumber: "ESTUFA",
                          createdAt: new Date(),
                          clientName: "REPOSIÇÃO DE ESTUFA",
                          orderType: "estufa",
                          items: selectedEstufaFlavors.length > 0 ? [
                            {
                              type: "pizza_multi",
                              size: "40cm",
                              flavors: selectedEstufaFlavors.map(name => ({ name })),
                              selectedBorder: "Sem Borda",
                              quantity: 1,
                              observations: estufaObs
                            }
                          ] : []
                        })}
                      </div>

                      {/* Legacy Details hidden to preserve active handlers */}
                      <div className="hidden">
                        {/* Selected Flavors List */}
                        <div className="space-y-2 py-1">
                          <span className="text-xs font-black uppercase text-slate-900 block tracking-wider font-sans">
                            🍕 Sabores Selecionados ({selectedEstufaFlavors.length}):
                          </span>
                          
                          {selectedEstufaFlavors.length === 0 ? (
                            <div className="text-center text-slate-400 py-10 border border-dashed border-slate-200 rounded text-xs italic font-sans animate-pulse">
                              Sem sabores selecionados.
                              <br />
                              <span className="text-[11px] text-amber-600 mt-1 block font-bold leading-normal">Clique nos sabores à esquerda!</span>
                            </div>
                          ) : (
                            <div className="space-y-1 max-h-[160px] overflow-y-auto pr-1">
                              {selectedEstufaFlavors.map((flavor, index) => (
                                <div key={`${flavor}-${index}`} className="flex justify-between items-center bg-slate-50 border border-slate-200 hover:border-slate-305 hover:border-slate-300 p-2 rounded text-xs transition duration-150">
                                  <span className="font-extrabold text-slate-900">
                                    ⚡ {index + 1}. {flavor}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      playSound("click");
                                      setSelectedEstufaFlavors(prev => prev.filter((_, i) => i !== index));
                                    }}
                                    className="text-red-500 hover:text-red-700 text-[11px] font-black px-1.5 py-0.5 cursor-pointer rounded transition hover:bg-red-50"
                                  >
                                    ✕
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Observations banner */}
                      {estufaObs.trim() ? (
                        <div className="bg-amber-50 border border-amber-200 p-2.5 rounded text-xs leading-normal">
                          <span className="font-extrabold text-amber-800 uppercase block tracking-wider text-[10px] font-sans">Observação:</span>
                          <p className="text-slate-800 italic mt-0.5">"{estufaObs}"</p>
                        </div>
                      ) : null}

                      {/* Previous dispatch history indicator */}
                      {lastEstufaSentTime && (
                        <div className="bg-emerald-50 border border-emerald-200/60 p-2.5 rounded text-xs text-center text-emerald-800 font-bold font-sans">
                          ✔️ Último envio feito em:<br />
                          <span className="font-mono text-[10px] text-emerald-950 font-extrabold">{lastEstufaSentTime}</span>
                        </div>
                      )}

                      {/* Ticket Cut line indicator */}
                      <div className="border-t border-dashed border-slate-300 pt-3 text-center text-[9px] text-slate-400 select-none">
                        <p className="tracking-widest uppercase font-sans">VIA - PRODUÇÃO COZINHA</p>
                        <p className="tracking-widest">--------------------------------</p>
                      </div>

                      {/* Estufa Actions Grid */}
                      <div className="grid grid-cols-2 gap-3.5">
                        <button
                          type="button"
                          disabled={selectedEstufaFlavors.length === 0}
                          onClick={async () => {
                            if (selectedEstufaFlavors.length === 0) return;
                            
                            // 1. Create Estufa Order payload
                            const orderObject: any = {
                              items: [
                                {
                                  type: "pizza_multi",
                                  size: "40cm",
                                  flavors: selectedEstufaFlavors.map(name => ({ name })),
                                  selectedBorder: "Sem Borda",
                                  quantity: 1,
                                  price: 0,
                                  observations: estufaObs || "REPOSIÇÃO DE ESTUFA"
                                }
                              ],
                              subtotal: 0,
                              deliveryFee: 0,
                              discount: 0,
                              total: 0,
                              paymentMethod: "pix",
                              orderType: "estufa",
                              paymentStatus: "pago",
                              status: "pending", // Starts as pending ("Enviado para a produção")
                              isLocalPDV: true,
                              address: {
                                clientName: "REPOSIÇÃO DE ESTUFA",
                                phone: "-",
                                street: "Setor de Estufa",
                                number: "N/A",
                                neighborhood: "Estufa",
                                reference: "REPOSIÇÃO"
                              }
                            };

                            try {
                              // Seamlessly trigger thermal receipt printout for Estufa production
                              triggerDirectPrint({
                                orderNumber: "ESTUFA",
                                createdAt: new Date(),
                                clientName: "REPOSIÇÃO DE ESTUFA",
                                orderType: "estufa",
                                items: [
                                  {
                                    type: "pizza_multi",
                                    size: "40cm",
                                    flavors: selectedEstufaFlavors.map(name => ({ name })),
                                    selectedBorder: "Sem Borda",
                                    quantity: 1,
                                    price: 0,
                                    observations: estufaObs || "REPOSIÇÃO DE ESTUFA"
                                  }
                                ]
                              });

                              // Add user's order to the central cloud synced Firestore & Local DB
                              if (onCreateOrder) {
                                await onCreateOrder(orderObject, false);
                              }

                              // Update audit tracker variable
                              setLastEstufaSentTime(new Date().toLocaleTimeString("pt-BR"));
                              
                              // Reset transient state
                              setSelectedEstufaFlavors([]);
                              setEstufaObs("");
                              playSound("click");
                            } catch (error: any) {
                              alert("Erro ao enviar reposição: " + error.message);
                            }
                          }}
                          className={`text-center py-3.5 rounded-xl font-extrabold uppercase transition tracking-wider text-xs flex items-center justify-center gap-1.5 cursor-pointer ${
                            selectedEstufaFlavors.length === 0
                              ? "bg-slate-200 text-slate-400 cursor-not-allowed"
                              : "bg-amber-600 hover:bg-amber-500 text-white shadow-lg shadow-amber-600/15"
                          }`}
                        >
                          🔥 ENVIAR E IMPRIMIR REPOSIÇÃO
                        </button>

                        <button
                          type="button"
                          disabled={selectedEstufaFlavors.length === 0}
                          onClick={() => {
                            playSound("click");
                            setSelectedEstufaFlavors([]);
                            setEstufaObs("");
                          }}
                          className={`text-center py-3 px-2 rounded-xl font-bold uppercase transition tracking-wider text-xs flex items-center justify-center gap-1 cursor-pointer border ${
                            selectedEstufaFlavors.length === 0
                              ? "bg-slate-100 text-slate-400 cursor-not-allowed border-slate-200"
                              : "bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-800 border-slate-300"
                          }`}
                        >
                          🧹 LIMPAR
                        </button>
                      </div>
                    </div>
                  </div>
                )}

              </div>

              {/* HISTÓRICO E MONITOR EM TEMPO REAL DO SETOR DA ESTUFA */}
              {presencialType === "estufa" && (
                <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-xl space-y-6 animate-fade-in font-sans">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-slate-850 pb-4 gap-2">
                    <div>
                      <h3 className="text-sm font-black text-amber-500 uppercase tracking-widest flex items-center gap-2">
                        🌡️ MONITOR DE REPOSIÇÕES DA ESTUFA
                      </h3>
                      <p className="text-slate-400 text-xs mt-1 font-sans">
                        Acompanhe reposições enviadas para a produção/cozinha
                      </p>
                    </div>
                    <div className="flex items-center gap-2 bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-850">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
                      <span className="text-[10px] text-emerald-400 font-mono font-bold uppercase">Sincronizado</span>
                    </div>
                  </div>

                  <div className="font-mono text-left bg-slate-950 p-6 rounded-xl border border-slate-800 relative flex flex-col">
                    <div className="absolute top-0 left-0 right-0 h-1 bg-amber-500 rounded-t-xl"></div>
                    <div className="flex items-center justify-between border-b border-slate-850 pb-3 mb-4">
                      <span className="text-xs font-black uppercase text-amber-400 tracking-wider flex items-center gap-1.5">
                        🍕 ÚLTIMAS PIZZAS ENVIADAS - COZINHA ({orders.filter(o => o.orderType === "estufa" && o.status !== "cancelled").length})
                      </span>
                      <span className="text-[10px] text-slate-400 font-bold uppercase">Fila ativa</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 max-h-[600px] overflow-y-auto pr-1 scrollbar-thin">
                      {orders.filter(o => o.orderType === "estufa" && o.status !== "cancelled").length === 0 ? (
                        <div className="col-span-full text-center py-24 text-slate-600 text-xs italic font-sans flex flex-col items-center justify-center">
                          <span>Nenhuma reposição ativa ou enviada no momento...</span>
                        </div>
                      ) : (
                        orders
                          .filter(o => o.orderType === "estufa" && o.status !== "cancelled")
                          .map(item => {
                            return (
                              <div 
                                key={item.id} 
                                className="p-4 rounded-xl border border-amber-900/40 bg-amber-950/20 hover:border-amber-800/60 transition space-y-3 relative"
                              >
                                <div className="flex justify-between items-center text-[10px]">
                                  <span className="bg-amber-500/10 text-amber-400 px-2.5 py-0.5 rounded font-extrabold uppercase tracking-wider text-[9px]">
                                    Ativa na Estufa
                                  </span>
                                  <span className="text-slate-400 text-[10px] font-bold">
                                    {item.createdAt ? new Date(item.createdAt).toLocaleTimeString("pt-BR", {hour: '2-digit', minute:'2-digit'}) : ""}
                                  </span>
                                </div>
 
                                <div className="space-y-1">
                                  {item.items.map((it, idx) => (
                                    <div key={idx} className="text-xs text-white">
                                      <p className="font-sans font-black uppercase text-[13px] tracking-wide text-zinc-100">
                                        🍕 {it.flavors?.map(f => f.name).join(" + ") || "Sabor Estufa"}
                                      </p>
                                      {it.observations && (
                                        <p className="text-[11px] text-amber-400/95 italic mt-1 font-sans">
                                          " {it.observations} "
                                        </p>
                                      )}
                                    </div>
                                  ))}
                                </div>
 
                                <div className="pt-2 border-t border-slate-800/65 flex flex-col gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      playSound("click");
                                      onUpdateOrderStatus(item.id, "cancelled");
                                    }}
                                    className="w-full px-2 py-2 bg-red-600 hover:bg-red-500 text-white font-black text-[11px] rounded-lg tracking-wider transition uppercase cursor-pointer text-center flex items-center justify-center gap-1 shadow-md shadow-red-600/10"
                                  >
                                    🧹 Retirar Sabores
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      playSound("click");
                                      triggerDirectPrint({
                                        orderNumber: "ESTUFA",
                                        createdAt: item.createdAt ? new Date(item.createdAt) : new Date(),
                                        clientName: "REPOSIÇÃO DE ESTUFA",
                                        orderType: "estufa",
                                        items: item.items
                                      });
                                    }}
                                    className="w-full px-2 py-1.5 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white font-bold text-[9px] rounded-lg tracking-wider transition uppercase cursor-pointer text-center border border-slate-800 flex items-center justify-center gap-1.5"
                                  >
                                    🖨️ Reimprimir Reposição
                                  </button>
                                </div>
                              </div>
                            );
                          })
                      )}
                    </div>
                  </div>
                </div>
              )}
              
              {/* INTERACTIVE COMBO BUILDER MODAL (PDV) */}
              {pdvActiveCombo && (() => {
                const sizes = pdvActiveCombo.allowedSizes && pdvActiveCombo.allowedSizes.length > 0 ? pdvActiveCombo.allowedSizes : ["40cm"];
                
                // Fetch eligible flavors based on category filter
                const eligibleFlavors = menuItems.filter(item => {
                  const cat = categories.find(c => c.id === item.categoryId);
                  if (!cat) return false;
                  const isPizzaCat = cat.type === "pizza" || cat.name.toLowerCase().includes("pizza") || cat.name.toLowerCase().includes("salgada") || cat.name.toLowerCase().includes("doce");
                  if (!isPizzaCat) return false;
                  
                  const fType = item.flavorType || "tradicional";
                  const allowedCats = pdvActiveCombo.allowedFlavorCategories || ["promocional", "tradicional", "especial"];
                  return allowedCats.includes(fType);
                });

                // Fetch eligible sodas / drinks
                const eligibleSodas = (pdvActiveCombo.includedSodas && pdvActiveCombo.includedSodas.length > 0)
                  ? menuItems.filter(i => pdvActiveCombo.includedSodas!.includes(i.id))
                  : menuItems.filter(i => {
                      const cat = categories.find(c => c.id === i.categoryId);
                      if (!cat) return false;
                      const catName = cat.name.toLowerCase();
                      const itemName = i.name.toLowerCase();
                      const typeStr = cat.type || "";
                      return (
                        typeStr === "bebida" ||
                        catName.includes("bebida") ||
                        catName.includes("refri") ||
                        catName.includes("suco") ||
                        catName.includes("cerveja") ||
                        catName.includes("cini") ||
                        catName.includes("refrigerante") ||
                        catName.includes("lata") ||
                        itemName.includes("coca") ||
                        itemName.includes("guaraná") ||
                        itemName.includes("guarana") ||
                        itemName.includes("pepsi") ||
                        itemName.includes("fanta") ||
                        itemName.includes("lata") ||
                        itemName.includes("refri") ||
                        itemName.includes("refrigerante") ||
                        itemName.includes("cini") ||
                        itemName.includes("suco") ||
                        itemName.includes("bebida") ||
                        itemName.includes("água") ||
                        itemName.includes("agua") ||
                        itemName.includes("cerveja") ||
                        itemName.includes("gengibirra")
                      );
                    });

                // Calculate current price
                const basePrice = pdvComboSize === "30cm"
                  ? (pdvActiveCombo.price30cm !== undefined ? pdvActiveCombo.price30cm : pdvActiveCombo.price)
                  : pdvActiveCombo.price;
                
                const borderItem = borders.find(b => b.name === pdvComboBorder);
                const borderPrice = borderItem 
                  ? (pdvComboSize === "30cm" 
                      ? (borderItem.price30cm !== undefined ? borderItem.price30cm : borderItem.price) 
                      : (borderItem.price40cm !== undefined ? borderItem.price40cm : borderItem.price))
                  : 0;

                const currentPrice = (basePrice + borderPrice) * pdvComboQty;

                const handleConfirmPdvCombo = () => {
                  if (pdvComboFlavors.length === 0) {
                    alert("Por favor, selecione pelo menos um sabor de pizza!");
                    return;
                  }

                  const cartItem = {
                    type: "combo",
                    menuItem: pdvActiveCombo,
                    quantity: pdvComboQty,
                    price: basePrice + borderPrice,
                    flavors: pdvComboFlavors,
                    border: pdvComboBorder,
                    drink: pdvComboDrink,
                    observations: pdvComboObs,
                    targetSize: pdvComboSize || "40cm"
                  };

                  setPresencialCart(prev => [...prev, cartItem]);
                  
                  // Reset combo states and close modal
                  setPdvActiveCombo(null);
                  setPdvComboFlavors([]);
                  setPdvComboBorder("Sem Borda Recheada");
                  setPdvComboDrink("");
                  setPdvComboObs("");
                  setPdvComboQty(1);
                  playSound("status-change");
                };

                return (
                  <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center z-50 p-4 font-sans animate-fade-in">
                    <div className="bg-slate-900 border border-slate-800 text-white rounded-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh] shadow-2xl animate-scale-up">
                      
                      {/* Modal Header */}
                      <div className="p-4 border-b border-slate-800 flex justify-between items-center bg-slate-950">
                        <div>
                          <h3 className="text-xs font-black uppercase text-amber-400 tracking-wider">🛠️ CONFIGURAR COMBO</h3>
                          <p className="text-[10px] text-slate-400 font-bold uppercase">{pdvActiveCombo.name}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPdvActiveCombo(null)}
                          className="text-slate-400 hover:text-white hover:bg-slate-850 p-1.5 rounded-lg cursor-pointer text-sm"
                        >
                          ✕
                        </button>
                      </div>

                      {/* Modal Body */}
                      <div className="p-4 overflow-y-auto space-y-4 text-xs text-slate-300">
                        
                        {/* Size Selection */}
                        {sizes.length > 1 ? (
                          <div className="space-y-1.5">
                            <span className="font-bold text-slate-300 block text-[10.5px] uppercase tracking-wide">🍕 Tamanho do Combo:</span>
                            <div className="flex gap-2.5">
                              {sizes.map(size => {
                                const isSelected = pdvComboSize === size;
                                return (
                                  <button
                                    key={size}
                                    type="button"
                                    onClick={() => {
                                      playSound("click");
                                      setPdvComboSize(size as any);
                                    }}
                                    className={`flex-grow py-2 px-3 border rounded-xl font-extrabold uppercase transition text-xs cursor-pointer ${
                                      isSelected 
                                        ? "bg-amber-600 border-amber-500 text-white font-black" 
                                        : "bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200"
                                    }`}
                                  >
                                    {size === "30cm" ? "Casal (30cm)" : "Família (40cm)"}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ) : (
                          <div className="bg-slate-950/50 border border-slate-850 p-2.5 rounded-xl">
                            <span className="font-bold text-slate-400 block text-[10px] uppercase">Tamanho único:</span>
                            <p className="font-black text-white text-xs uppercase">{pdvComboSize === "30cm" ? "Casal (30cm)" : "Família (40cm)"}</p>
                          </div>
                        )}

                        {/* Pizza Flavor Selectors */}
                        <div className="space-y-3 bg-slate-950/40 border border-slate-800/80 p-3 rounded-xl">
                          <span className="font-bold text-slate-200 block text-[10.5px] uppercase tracking-wide">🍕 Sabores da Pizza (Máx. 2):</span>
                          
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {/* Flavor 1 */}
                            <div className="space-y-1">
                              <label className="text-[10px] text-slate-400 uppercase font-bold block">Sabor Metade 1 *</label>
                              <select
                                value={pdvComboFlavors[0] || ""}
                                onChange={(e) => {
                                  playSound("click");
                                  const val = e.target.value;
                                  const newFlavors = [...pdvComboFlavors];
                                  newFlavors[0] = val;
                                  setPdvComboFlavors(newFlavors.filter(Boolean));
                                }}
                                className="w-full bg-slate-950 border border-slate-800 text-white text-xs p-2 rounded-lg outline-none focus:border-amber-500 font-bold uppercase"
                              >
                                <option value="">-- Escolha o sabor --</option>
                                {eligibleFlavors.map(f => (
                                  <option key={f.id} value={f.name}>{f.name.toUpperCase()}</option>
                                ))}
                              </select>
                            </div>

                            {/* Flavor 2 */}
                            <div className="space-y-1">
                              <label className="text-[10px] text-slate-400 uppercase font-bold block">Sabor Metade 2 (Opcional)</label>
                              <select
                                value={pdvComboFlavors[1] || ""}
                                onChange={(e) => {
                                  playSound("click");
                                  const val = e.target.value;
                                  const newFlavors = [...pdvComboFlavors];
                                  if (val) {
                                    newFlavors[1] = val;
                                  } else {
                                    newFlavors.splice(1, 1);
                                  }
                                  setPdvComboFlavors(newFlavors.filter(Boolean));
                                }}
                                className="w-full bg-slate-950 border border-slate-800 text-white text-xs p-2 rounded-lg outline-none focus:border-amber-500 font-bold uppercase"
                              >
                                <option value="">-- Inteira (Sem 2º sabor) --</option>
                                {eligibleFlavors.map(f => (
                                  <option key={f.id} value={f.name}>{f.name.toUpperCase()}</option>
                                ))}
                              </select>
                            </div>
                          </div>
                        </div>

                        {/* Border Selection */}
                        <div className="space-y-1.5">
                          <span className="font-bold text-slate-300 block text-[10.5px] uppercase tracking-wide">🧀 Borda Recheada:</span>
                          <select
                            value={pdvComboBorder}
                            onChange={(e) => {
                              playSound("click");
                              setPdvComboBorder(e.target.value);
                            }}
                            className="w-full bg-slate-950 border border-slate-800 text-white text-xs p-2 rounded-lg outline-none focus:border-amber-500 font-bold uppercase"
                          >
                            <option value="Sem Borda Recheada">SEM BORDA RECHEADA</option>
                            {borders.map(b => {
                              const borderP = pdvComboSize === "30cm" 
                                ? (b.price30cm !== undefined ? b.price30cm : b.price) 
                                : (b.price40cm !== undefined ? b.price40cm : b.price);
                              return (
                                <option key={b.id} value={b.name}>
                                  {b.name.toUpperCase()} (+ R$ {borderP.toFixed(2)})
                                </option>
                              );
                            })}
                          </select>
                        </div>

                        {/* Beverage Selection */}
                        <div className="space-y-1.5">
                          <span className="font-bold text-slate-300 block text-[10.5px] uppercase tracking-wide">🥤 Bebida do Combo:</span>
                          <select
                            value={pdvComboDrink}
                            onChange={(e) => {
                              playSound("click");
                              setPdvComboDrink(e.target.value);
                            }}
                            className="w-full bg-slate-950 border border-slate-800 text-white text-xs p-2 rounded-lg outline-none focus:border-amber-500 font-bold uppercase"
                          >
                            {eligibleSodas.map(s => (
                              <option key={s.id} value={s.name}>{s.name.toUpperCase()}</option>
                            ))}
                            {eligibleSodas.length === 0 && (
                              <option value="Coca-Cola 2L">COCA-COLA 2L</option>
                            )}
                          </select>
                        </div>

                        {/* Custom Observations */}
                        <div className="space-y-1.5">
                          <span className="font-bold text-slate-300 block text-[10.5px] uppercase tracking-wide">✏️ Observações:</span>
                          <input
                            type="text"
                            placeholder="Ex: sem cebola, refrigerante gelado"
                            value={pdvComboObs}
                            onChange={(e) => setPdvComboObs(e.target.value)}
                            className="w-full bg-slate-950 border border-slate-800 text-white text-xs p-2 rounded-lg outline-none focus:border-amber-500"
                          />
                        </div>

                        {/* Quantity Spinner */}
                        <div className="flex items-center justify-between bg-slate-950/40 p-3 rounded-xl border border-slate-800/60">
                          <div>
                            <span className="font-bold text-slate-300 block text-[10.5px] uppercase font-sans">Quantidade do Combo:</span>
                            <p className="text-[10px] text-slate-500 font-sans">Adicione múltiplas unidades se desejar</p>
                          </div>
                          
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                playSound("click");
                                setPdvComboQty(q => Math.max(1, q - 1));
                              }}
                              className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-black text-sm flex items-center justify-center cursor-pointer"
                            >
                              -
                            </button>
                            <span className="w-8 text-center font-mono font-black text-sm text-white">{pdvComboQty}</span>
                            <button
                              type="button"
                              onClick={() => {
                                playSound("click");
                                setPdvComboQty(q => q + 1);
                              }}
                              className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-black text-sm flex items-center justify-center cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </div>

                      </div>

                      {/* Modal Footer */}
                      <div className="p-4 border-t border-slate-800 flex justify-between items-center bg-slate-950">
                        <div>
                          <span className="text-[9px] text-slate-500 block font-bold uppercase tracking-wide">Valor Total do Combo:</span>
                          <span className="text-lg font-black text-emerald-400">R$ {currentPrice.toFixed(2)}</span>
                        </div>
                        
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setPdvActiveCombo(null)}
                            className="px-3 py-2 bg-slate-800 hover:bg-slate-750 text-slate-300 hover:text-white font-bold rounded-xl text-xs transition cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={handleConfirmPdvCombo}
                            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold uppercase rounded-xl text-xs transition shadow-lg shadow-emerald-600/10 cursor-pointer active:scale-95 animate-pulse"
                          >
                            Adicionar ao Pedido 🛒
                          </button>
                        </div>
                      </div>

                    </div>
                  </div>
                );
              })()}

            </div>
          )}

        </div>

      </div>

      {/* ========================================================
         ADMIN SIDES: STABLY PRINT THERMAL RECEIPTS FOR MOTOBOY
         ======================================================== */}
      {settlingMotoboy && (() => {
        const name = settlingMotoboy;
        const unpaidOrders = orders.filter(
          o => o.assignedMotoboy === name && o.status === "completed" && !o.motoboySettled
        );
        const unpaidEarnings = unpaidOrders.reduce((sum, o) => sum + o.deliveryFee, 0);

        return (
          <div className="fixed inset-0 bg-black/95 z-50 flex flex-col justify-center items-center p-4 overflow-y-auto animate-fade-in font-sans">
            {/* Modal Card wrapper - Styled like a genuine thermal receipt but with elegant preview */}
            <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-sm p-4 text-slate-100 flex flex-col space-y-4 shadow-2xl relative max-h-[90vh] overflow-y-auto no-print">
              
              {/* Modal Title bar */}
              <div className="flex justify-between items-center border-b border-slate-850 pb-2">
                <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Fechamento (Administrativo)</span>
                <button 
                  onClick={() => { playSound("click"); setSettlingMotoboy(null); }} 
                  className="text-slate-400 hover:text-white font-mono text-sm p-1 cursor-pointer"
                >
                  ✕ Cancelar
                </button>
              </div>

              {/* Simulated thermal receipt body page - ON SCREEN ONLY (no-print) */}
              <div id="receipt-screen-preview" className="bg-white text-slate-900 p-5 rounded-2xl border-4 border-slate-300 shadow-inner space-y-4 font-mono text-xs leading-normal relative select-all selection:bg-slate-300 animate-fade-in no-print">
                
                {/* Thermal paper header styling */}
                <div className="text-center space-y-1">
                  <p className="font-extrabold text-[#000] text-sm uppercase tracking-widest border-b-2 border-black border-dashed pb-2">PIZZA BAR CURITIBA</p>
                  <p className="text-[10px] font-bold text-gray-700">Trajano Reis, 289 • Curitiba - PR</p>
                  <p className="text-[10px] font-bold text-gray-700">CNPJ: 12.345.678/0001-99</p>
                  <p className="text-[10px] font-mono border-b border-black border-dashed py-1 text-gray-700">
                    {new Date().toLocaleDateString("pt-BR")} — {new Date().toLocaleTimeString("pt-BR")}
                  </p>
                </div>

                {/* Receipt metadata content */}
                <div className="space-y-1 border-b border-black border-dashed pb-2.5">
                  <p className="font-black uppercase text-black text-[13px]">ACERTO DE CONTAS (CAIXA)</p>
                  <p className="text-[11px] font-bold text-gray-800">MOTOBOY: <span className="underline uppercase">{name}</span></p>
                  <p className="text-[10px] text-gray-600">ID SESSÃO: ADM-{name.substring(0,3).toUpperCase()}-{Date.now().toString().substring(7)}</p>
                </div>

                {/* Orders listed */}
                <div className="space-y-2 border-b border-black border-dashed pb-3 text-[11px]">
                  <div className="flex justify-between font-bold border-b border-black pb-1 mb-1 text-black">
                    <span>PEDIDO / DATA</span>
                    <span className="text-right">TAXA REPASSE</span>
                  </div>
                  {unpaidOrders.map(order => (
                    <div key={order.id} className="flex justify-between text-gray-800 font-medium pb-1.5 border-b border-gray-100 last:border-0 last:pb-0">
                      <div>
                        <p className="font-bold text-black">Pedido #{order.orderNumber}</p>
                        <p className="text-[9.5px] font-mono text-gray-600">{order.address?.neighborhood || "N/A"}</p>
                      </div>
                      <span className="font-bold text-black whitespace-nowrap">R$ {order.deliveryFee.toFixed(2)}</span>
                    </div>
                  ))}
                </div>

                {/* Total payout values section */}
                <div className="space-y-1.5 pt-1.5">
                  <div className="flex justify-between text-[11px] font-bold text-gray-700">
                    <span>QTD ENTREGAS:</span>
                    <span>{unpaidOrders.length}</span>
                  </div>
                  <div className="flex justify-between text-[13px] font-black uppercase text-[#000] border-t border-black pt-1">
                    <span>VALOR REPASSE:</span>
                    <span>R$ {unpaidEarnings.toFixed(2)}</span>
                  </div>
                </div>

                {/* Legal confirmation terms banner on thermal roll */}
                <div className="text-[9.5px] text-center text-gray-500 pt-5 space-y-6 border-t border-black border-dashed mt-4">
                  <p className="">Declaro para os devidos fins que recebi a quantia acima descrita referente aos repasses das corridas deste turno.</p>
                  
                  <div className="space-y-2">
                    <div className="border-b border-black w-36 mx-auto"></div>
                    <p className="font-black uppercase text-black text-[9px]">Assinatura do Entregador</p>
                  </div>
                </div>
              </div>

              {/* Actions for modal */}
              <div className="space-y-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    playSound("print-beep");
                    try {
                      executeIsolatedThermalPrint();
                    } catch (err) {
                      console.warn("Impossível acionar a impressão física neste dispositivo/navegador:", err);
                    }
                  }}
                  className="w-full bg-blue-600 hover:bg-blue-500 text-white font-black text-xs py-2.5 rounded-xl transition cursor-pointer flex items-center justify-center gap-2 shadow-lg shadow-blue-600/10 hover:scale-[1.01]"
                >
                  🖨️ Imprimir Recibo Térmico (Físico)
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (onSettleOrders) {
                      onSettleOrders(unpaidOrders.map(o => o.id));
                    }
                    playSound("new-order"); // play joyous chime!
                    setSettlingMotoboy(null);
                    alert("Acerto realizado com sucesso! Os ganhos em aberto de " + name + " foram zerados no sistema.");
                  }}
                  className="w-full bg-green-500 hover:bg-green-400 text-slate-950 font-black text-xs py-3 rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5 shadow-lg shadow-green-500/20 hover:scale-[1.01]"
                >
                  ✅ Confirmar Pagamento & ZERAR SALDO
                </button>
                
                <div className="text-center text-[10px] text-slate-500 font-mono">
                  Uma vez verificado, o saldo será limpo. Imprima o cupom do motoboy antes!
                </div>
              </div>

            </div>
          </div>
        );
      })()}

       {/* ========================================================
         UNIFIED HIGH-ACCURACY THERMAL PRINT ENGINE & STYLE
         ======================================================== */}
      <style dangerouslySetInnerHTML={{__html: `
        @media screen {
          #receipt-print-root {
            display: none !important;
          }
        }
        @page {
          margin: 0 !important;
          size: auto;
        }
        @media print {
          .no-print, .no-print * {
            display: none !important;
            height: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
            overflow: hidden !important;
            border: none !important;
          }
          html, body {
            background: white !important;
            color: black !important;
            margin: 0 !important;
            padding: 0 !important;
            height: auto !important;
            min-height: 0 !important;
            overflow: visible !important;
          }
          #root, #root > div, .max-w-6xl, #portal-root-layout {
            height: auto !important;
            min-height: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
            border: none !important;
            max-width: none !important;
            width: auto !important;
            box-shadow: none !important;
            background: transparent !important;
            overflow: visible !important;
          }
          #admin-panel-root {
            display: block !important;
            position: relative !important;
            border: none !important;
            box-shadow: none !important;
            margin: 0 !important;
            padding: 0 !important;
            height: auto !important;
            min-height: 0 !important;
            overflow: visible !important;
            background: white !important;
          }
          #admin-panel-root > *:not(#receipt-print-root):not(style) {
            display: none !important;
            height: 0 !important;
            overflow: hidden !important;
          }
          body * {
            visibility: hidden !important;
          }
          #receipt-print-root, #receipt-print-root * {
            visibility: visible !important;
          }
          #receipt-print-root {
            display: block !important;
            position: relative !important;
            width: ${printSettings.paperWidth || 76}mm !important;
            margin: 0 auto !important;
            padding: 4mm !important;
            padding-bottom: 20mm !important;
            font-family: 'Courier New', Courier, monospace !important;
            font-size: 26px !important;
            line-height: 1.35 !important;
            background: white !important;
            color: black !important;
            font-weight: 900 !important;
            text-align: center !important;
          }
          /* Override helper classes for perfect print legibility and contrast */
          #receipt-print-root p, 
          #receipt-print-root span, 
          #receipt-print-root div, 
          #receipt-print-root li,
          #receipt-print-root strong {
            font-weight: 950 !important;
            color: black !important;
          }
          #receipt-print-root .print-title {
            font-size: 34px !important;
            font-weight: 1000 !important;
            text-align: center !important;
          }
          #receipt-print-root .print-header-badge {
            font-size: 32px !important;
            font-weight: 1000 !important;
          }
          #receipt-print-root .print-item-title {
            font-size: 30px !important;
            font-weight: 950 !important;
          }
          #receipt-print-root .print-total {
            font-size: 38px !important;
            font-weight: 1000 !important;
          }
          #receipt-print-root .print-mini {
            font-size: 24px !important;
            font-weight: normal !important;
          }
          #receipt-print-root .print-pizza-item {
            padding-top: 25px !important;
            padding-bottom: 35px !important;
            margin-top: 15px !important;
            margin-bottom: 20px !important;
            border-left: 8px dotted black !important;
            border-bottom: 6px dashed black !important;
            border-top: none !important;
            border-right: none !important;
            display: block !important;
            width: 100% !important;
            padding-left: 25px !important;
            box-sizing: border-box !important;
          }
          #receipt-print-root .print-pizza-flavors {
            display: block !important;
            text-align: left !important;
            width: 100% !important;
            padding-left: 10px !important;
            margin: 35px 0 !important;
          }
          #receipt-print-root .print-flavor-item {
            display: block !important;
            text-align: left !important;
            padding-top: 15px !important;
            padding-bottom: 15px !important;
            margin-top: 12px !important;
            margin-bottom: 12px !important;
            border-bottom: none !important;
            width: 100% !important;
          }
          #receipt-print-root .print-flavor-item span,
          #receipt-print-root .print-flavor-item strong {
            font-family: 'Courier New', Courier, monospace !important;
            font-size: 38px !important;
            font-weight: 1000 !important;
            text-align: left !important;
            letter-spacing: 0.05em !important;
            color: black !important;
            display: inline-block !important;
            width: 100% !important;
          }
          #receipt-print-root .print-pizza-size-circle {
            border: 15px solid black !important;
            border-radius: 9999px !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            background-color: transparent !important;
            width: 280px !important;
            height: 160px !important;
            min-width: 280px !important;
            min-height: 160px !important;
            box-sizing: border-box !important;
            margin: 35px auto !important;
          }
          #receipt-print-root .print-pizza-size-circle span {
            font-size: 90px !important;
            font-weight: 1000 !important;
            color: black !important;
            line-height: 1 !important;
            text-align: center !important;
          }
          #receipt-print-root .print-pizza-size-circle span .cm-unit {
            display: none !important;
          }
          #receipt-print-root .print-order-info {
            border-top: 5px dashed black !important;
            border-left: 5px dashed black !important;
            border-right: 5px dashed black !important;
            border-bottom: 12px double black !important;
            padding: 25px 20px !important;
            margin: 30px 0 !important;
            text-align: center !important;
            display: block !important;
            background-color: transparent !important;
            border-radius: 0px !important;
          }
          #receipt-print-root .print-order-info p {
            font-size: 36px !important;
            font-weight: 1000 !important;
            letter-spacing: 0.03em !important;
            line-height: 1.4 !important;
          }
          #receipt-print-root .print-totals-block {
            border: none !important;
            padding-top: 10px !important;
            padding-bottom: 10px !important;
            margin-top: 15px !important;
            margin-bottom: 15px !important;
          }
          #receipt-print-root .print-final-total-box {
            padding: 15px 25px !important;
            margin: 20px 0 !important;
            border: 4px solid black !important;
            border-radius: 12px !important;
            background-color: white !important;
            color: black !important;
            display: flex !important;
            align-items: center !important;
            justify-content: space-between !important;
            width: 100% !important;
            box-sizing: border-box !important;
          }
          #receipt-print-root .print-final-total-box span {
            font-size: 38px !important;
            font-weight: 1000 !important;
            color: black !important;
            letter-spacing: 0.02em !important;
          }
          
          /* Huge boxed header for comanda (VIAGEM/MESA/ESTUFA) */
          #receipt-print-root .print-title-box {
            border: 10px solid black !important;
            background-color: transparent !important;
            color: black !important;
            font-size: 75px !important;
            font-weight: 1000 !important;
            letter-spacing: 4px !important;
            padding: 25px 45px !important;
            display: inline-block !important;
            margin: 30px auto !important;
            text-transform: uppercase !important;
            line-height: 1.1 !important;
            text-align: center !important;
            border-radius: 0px !important;
          }
          
          /* Centered Date */
          #receipt-print-root .print-date-text {
            font-size: 32px !important;
            font-weight: 1000 !important;
            text-align: center !important;
            margin: 25px 0 !important;
            display: block !important;
          }
          
          /* Boxed Client Informative block exactly like the mockup */
          #receipt-print-root .print-order-info::after {
            display: none !important;
          }
          
          /* Pizza item header and container scaling */
          #receipt-print-root .print-pizza-header {
            display: flex !important;
            flex-direction: column !important;
            align-items: center !important;
            justify-content: center !important;
            text-align: center !important;
            width: 100% !important;
            gap: 15px !important;
          }
          #receipt-print-root .print-pizza-header-left {
            align-items: center !important;
            text-align: center !important;
          }
          #receipt-print-root .print-pizza-title,
          #receipt-print-root .print-pizza-price {
            display: none !important;
          }
          
          /* Extra options and obs details scaling */
          #receipt-print-root .print-item-border-details {
            font-size: 30px !important;
            font-weight: 1000 !important;
            padding: 15px !important;
            margin-top: 15px !important;
            margin-bottom: 15px !important;
            text-align: center !important;
            border: 6px solid black !important;
            border-radius: 8px !important;
            background-color: white !important;
            color: black !important;
            display: block !important;
            width: 100% !important;
            box-sizing: border-box !important;
          }
          #receipt-print-root .print-item-obs-details {
            font-size: 32px !important;
            font-weight: 1000 !important;
            color: black !important;
            background-color: #eee !important;
            padding: 10px 20px !important;
            border: 4px solid black !important;
            margin-top: 20px !important;
            display: inline-block !important;
            text-align: left !important;
          }
          #receipt-print-root .print-item-unit-price {
            font-size: 26px !important;
            font-weight: 800 !important;
            padding-left: 10px !important;
            margin-top: 15px !important;
            text-align: left !important;
          }
          
          /* Non-pizza (simple items) print styling */
          #receipt-print-root .print-non-pizza-row {
            padding-top: 25px !important;
            padding-bottom: 25px !important;
            border-bottom: 4px dashed black !important;
            display: flex !important;
            align-items: center !important;
            justify-content: space-between !important;
            width: 100% !important;
          }
          #receipt-print-root .print-non-pizza-text {
            font-size: 34px !important;
            font-weight: 1000 !important;
            text-align: left !important;
          }
          #receipt-print-root .print-non-pizza-price {
            font-size: 34px !important;
            font-weight: 1000 !important;
            text-align: right !important;
          }
          #receipt-print-root .print-non-pizza-price span {
            font-size: 34px !important;
          }
          #receipt-print-root .print-non-pizza-obs {
            font-size: 28px !important;
            font-weight: 1000 !important;
            background-color: #eee !important;
            border: 3px solid black !important;
            padding: 8px 15px !important;
            display: inline-block !important;
            margin-top: 10px !important;
          }
          
          /* Details of subtotal lines */
          #receipt-print-root .print-totals-details-box {
            border: 4px dashed black !important;
            padding: 25px !important;
            margin: 20px 0 !important;
            background-color: transparent !important;
          }
          #receipt-print-root .print-totals-details-title {
            font-size: 26px !important;
            font-weight: 1000 !important;
            margin-bottom: 15px !important;
          }
          #receipt-print-root .print-totals-line {
            font-size: 32px !important;
            font-weight: 1000 !important;
            display: flex !important;
            justify-content: space-between !important;
            margin-bottom: 12px !important;
          }
          #receipt-print-root .print-totals-line span {
            font-size: 32px !important;
          }
          
          /* Delivery Addresses print format block */
          #receipt-print-root .print-address-block {
            border: 6px solid black !important;
            padding: 30px !important;
            margin: 35px 0 !important;
            text-align: left !important;
          }
          #receipt-print-root .print-address-block p,
          #receipt-print-root .print-address-block div {
            font-size: 32px !important;
            font-weight: 950 !important;
            line-height: 1.4 !important;
          }
          #receipt-print-root .print-address-block h4,
          #receipt-print-root .print-address-block strong {
            font-size: 32px !important;
            font-weight: 1000 !important;
          }

          /* Final de Impressão cut-line */
          #receipt-print-root .print-cut-line {
            font-size: 26px !important;
            font-weight: 1000 !important;
            margin-top: 50px !important;
            padding-top: 30px !important;
            border-top: 5px dashed black !important;
            letter-spacing: 0.1em !important;
            color: black !important;
            text-align: center !important;
          }
        }
      `}} />

      {/* Unified hidden print element rendered ONLY for print outputs */}
      {(() => {
        if (directPrintMarkup) {
          const isActualEstufa = directPrintMarkup.isEstufa || directPrintMarkup.orderType === "estufa";
          const otCleanPrint = (directPrintMarkup.orderType || "").toLowerCase().trim();
          const isViagemOrMesaOrEstufa = 
            otCleanPrint.includes("retirada") || 
            otCleanPrint.includes("mesa") || 
            otCleanPrint.includes("viagem") || 
            isActualEstufa;
          const isDelivery = directPrintMarkup.orderType === "entrega" || directPrintMarkup.orderType === "delivery";
          const onlyKitchen = isDelivery && !!printSettings.noCommandPrintForMotoboy;

          return (
            <div id="receipt-print-root" className="bg-white text-black p-2 font-mono text-center">
              {isActualEstufa || isViagemOrMesaOrEstufa ? (
                renderUniversalComandaMarkup(directPrintMarkup, false)
              ) : onlyKitchen ? (
                renderUniversalComandaMarkup(directPrintMarkup, true)
              ) : (
                <>
                  <div className="w-full">
                    {renderUniversalComandaMarkup(directPrintMarkup, true)}
                  </div>
                  <div className="my-[40px] border-t-4 border-dashed border-black w-full" style={{ pageBreakAfter: "always" }}></div>
                  <div className="w-full">
                    {renderUniversalComandaMarkup(directPrintMarkup, false)}
                  </div>
                </>
              )}
            </div>
          );
        } else if (settlingMotoboy) {
          const name = settlingMotoboy;
          const unpaidOrders = orders.filter(
            o => o.assignedMotoboy === name && o.status === "completed" && !o.motoboySettled
          );
          const unpaidEarnings = unpaidOrders.reduce((sum, o) => sum + o.deliveryFee, 0);

          return (
            <div id="receipt-print-root" className="bg-white text-black p-2 font-mono text-left">
              {printSettings.showStoreHeader && (
                <div className="text-center">
                  {printSettings.showLogo && <p className="text-center text-[22px] mb-0.5">🍕</p>}
                  <p className="print-title border-b border-black pb-1 uppercase">{printSettings.storeName || "PIZZA BAR"}</p>
                  <p className="print-mini">{printSettings.storeAddress || ""}</p>
                  <p className="print-mini border-b border-black border-dashed pb-1">
                    {new Date().toLocaleDateString("pt-BR")} - {new Date().toLocaleTimeString("pt-BR", {hour: "2-digit", minute: "2-digit"})}
                  </p>
                </div>
              )}

              <div className="my-1 py-1 border-b border-black text-center">
                <p className="print-header-badge uppercase font-black text-center">FECHAMENTO MOTOBOY</p>
                <p className="text-[14px]">MOTOBOY: <span className="underline uppercase">{name}</span></p>
              </div>

              <div className="my-1 border-b border-black border-dashed pb-1">
                <div className="flex justify-between font-bold border-b border-black pb-0.5 text-black">
                  <span>PEDIDO</span>
                  <span className="text-right">TAXA</span>
                </div>
                {unpaidOrders.map(order => (
                  <div key={order.id} className="flex justify-between text-black font-bold py-0.5 border-b border-gray-100 last:border-0">
                    <div>
                      <p>#{order.orderNumber} - {(order.address?.neighborhood || "CONG").toUpperCase()}</p>
                    </div>
                    <span className="font-extrabold whitespace-nowrap">R$ {order.deliveryFee.toFixed(2)}</span>
                  </div>
                ))}
              </div>

              <div className="py-1">
                <div className="flex justify-between text-[13px] font-bold">
                  <span>ENTREGAS: {unpaidOrders.length}</span>
                </div>
                <div className="flex justify-between print-title uppercase border-t border-black pt-1">
                  <span>TOTAL:</span>
                  <span>R$ {unpaidEarnings.toFixed(2)}</span>
                </div>
              </div>

              {printSettings.showMotoboySignature && (
                <div className="text-center text-[11px] pt-4 border-t border-black border-dashed mt-2 space-y-4">
                  <p className="print-mini">{printSettings.footerMessage || "Assinatura de recebimento."}</p>
                  <div className="border-b border-black w-24 mx-auto pt-2"></div>
                  <p className="uppercase font-bold text-[11px]">Assinatura de {name}</p>
                </div>
              )}
              {/* Generous blank space for physical tear-off/cutting on thermal printers */}
              <div className="h-32 print:block hidden" />
            </div>
          );
        } else if (selectedReceiptOrder) {
          const order = selectedReceiptOrder;
          return (
            <div id="receipt-print-root" className="bg-white text-black p-2 font-mono text-center">
              {renderUniversalComandaMarkup({
                orderNumber: order.orderNumber,
                createdAt: order.createdAt,
                clientName: order.address?.clientName || order.clientName,
                orderType: order.orderType,
                items: order.items,
                observations: order.observations,
                tableNumber: order.address?.number,
                total: order.total,
                paymentMethod: order.paymentMethod,
                changeValue: order.changeValue,
                address: order.address,
                deliveryFee: order.deliveryFee,
                discount: order.discount,
                subtotal: order.subtotal,
                couponCode: order.couponCode,
                assignedMotoboy: order.assignedMotoboy
              }, receiptPrintType === "cozinha")}
            </div>
          );
        }
        return null;
      })()}

      {/* Clean Clear Esteira Modal */}
      {showClearEsteiraModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-xs animate-fade-in font-sans">
          <div className="bg-slate-900 border border-slate-805 bg-slate-900 border-slate-800 rounded-3xl w-full max-w-md p-6 shadow-2xl animate-scale-in text-slate-100 space-y-6">
            
            {/* Header */}
            <div className="flex items-center gap-3 border-b border-slate-800 pb-4">
              <div className="w-10 h-10 rounded-xl bg-red-500/15 border border-red-500/20 text-red-500 flex items-center justify-center text-lg shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black uppercase tracking-wider text-white col-span-1">Limpar Esteira</h3>
                <p className="text-[10px] text-slate-400 font-medium mt-0.5">
                  Selecione uma ação para os pedidos ativos:
                </p>
              </div>
            </div>

            {/* Content / Info */}
            <div className="text-[11px] text-slate-350 leading-relaxed bg-slate-950/40 p-3 rounded-xl border border-slate-800">
              <p className="font-semibold text-white mb-1.5">Pedidos Ativos Atuais: {ordersByStatus.pending.length + ordersByStatus.preparing.length + ordersByStatus.delivery.length}</p>
              <p>A esteira de pedidos possui vendas em andamento ("Novos", "Na Produção" e "Roteados"). Escolha como prefere desocupar a esteira:</p>
            </div>

            {/* Actions Grid */}
            <div className="space-y-2.5">
              <button
                onClick={async () => {
                  playSound("click");
                  await onBulkClearActiveOrders?.("complete");
                  setShowClearEsteiraModal(false);
                }}
                className="w-full text-left p-3 rounded-xl border border-emerald-500/10 hover:border-emerald-500/20 hover:bg-emerald-500/5 transition flex items-center justify-between cursor-pointer group"
              >
                <div>
                  <p className="text-xs font-bold text-emerald-400 group-hover:text-emerald-350">🏆 Marcar todos como Concluídos</p>
                  <p className="text-[9.5px] text-slate-400 leading-normal">Arremata os pedidos ativos movendo para concluídos, faturando no relatório.</p>
                </div>
                <span className="text-emerald-400 text-xs font-bold font-mono">→</span>
              </button>

              <button
                onClick={async () => {
                  playSound("click");
                  await onBulkClearActiveOrders?.("cancel");
                  setShowClearEsteiraModal(false);
                }}
                className="w-full text-left p-3 rounded-xl border border-amber-500/10 hover:border-amber-500/20 hover:bg-amber-500/5 transition flex items-center justify-between cursor-pointer group"
              >
                <div>
                  <p className="text-xs font-bold text-amber-400 group-hover:text-amber-350">🚫 Marcar todos como Cancelados</p>
                  <p className="text-[9.5px] text-slate-400 leading-normal">Cancela e zera os pedidos ativos de uma vez sem apagar o histórico de cancelamento.</p>
                </div>
                <span className="text-amber-400 text-xs font-bold font-mono">→</span>
              </button>

              <button
                onClick={async () => {
                  playSound("click");
                  if (window.confirm("ATENÇÃO PERIGO ⚠️\nEsta ação apagará permanentemente todos os pedidos ativos do banco de dados (Firestore) de forma irreversível. Isso é recomendado apenas para limpar simulações / testes.\n\nDeseja realmente excluir permanentemente?")) {
                    await onBulkClearActiveOrders?.("delete");
                    setShowClearEsteiraModal(false);
                  }
                }}
                className="w-full text-left p-3 rounded-xl border border-red-500/10 hover:border-red-500/20 hover:bg-red-500/5 transition flex items-center justify-between cursor-pointer group"
              >
                <div>
                  <p className="text-xs font-bold text-red-500 group-hover:text-red-400">💀 Excluir Permanentemente (Reset)</p>
                  <p className="text-[9.5px] text-slate-400 leading-normal">Limpa e expurga os pedidos definitivamente do banco de dados.</p>
                </div>
                <span className="text-red-500 text-xs font-bold font-mono">→</span>
              </button>
            </div>

            {/* Footer Close */}
            <div className="flex justify-end pt-2 border-t border-slate-800">
              <button
                onClick={() => {
                  playSound("click");
                  setShowClearEsteiraModal(false);
                }}
                className="px-4 py-2 text-[10px] font-extrabold uppercase bg-slate-800 hover:bg-slate-750 text-slate-300 rounded-xl transition cursor-pointer"
              >
                Voltar
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ========================================================
          MODAL: INSTALAR APP DO PAINEL DA PIZZARIA (PWA)
          ======================================================== */}
      {isAppInstallModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 flex items-center justify-center p-4 z-[100] animate-fade-in backdrop-blur-sm text-slate-800">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-hidden border border-slate-100 flex flex-col">
            
            {/* Modal Header */}
            <div className="p-4 bg-gradient-to-r from-red-700 via-red-600 to-orange-600 text-white flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2.5 text-left">
                <div className="w-9 h-9 rounded-2xl bg-white/10 flex items-center justify-center border border-white/20 text-xl">
                  📱
                </div>
                <div>
                  <h3 className="font-extrabold text-sm uppercase text-yellow-300 tracking-wider leading-none font-mono">
                    Aplicativo do Painel da Pizzaria
                  </h3>
                  <p className="text-[10px] text-red-100 font-bold tracking-tight">
                    Gestão da Loja, Esteira de Pedidos & PDV Balcão
                  </p>
                </div>
              </div>
              <button 
                onClick={() => {
                  playSound("click");
                  setIsAppInstallModalOpen(false);
                }}
                className="p-1.5 hover:bg-white/10 rounded-full transition cursor-pointer"
              >
                <X className="w-5 h-5 text-white" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto space-y-4 flex-grow text-left">
              
              {/* Info Box */}
              <div className="bg-gradient-to-br from-slate-900 to-slate-950 text-white p-4 rounded-2xl shadow-md border border-slate-800 space-y-2">
                <div className="flex items-start gap-3">
                  <span className="text-3xl shrink-0">🍕</span>
                  <div>
                    <h4 className="font-extrabold text-xs text-yellow-300 uppercase tracking-wide">
                      Aplicativo do Operador da Pizzaria
                    </h4>
                    <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                      Instale o painel como um aplicativo independente para abrir com 1 clique no celular da cozinha, tablet ou computador do caixa sem barras do navegador!
                    </p>
                  </div>
                </div>
              </div>

              {/* PWA Direct Installation Box */}
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-3">
                <div className="flex items-center gap-2 text-amber-900 font-extrabold text-xs uppercase">
                  <span>📲</span>
                  <span>Instalar no Seu Dispositivo</span>
                </div>

                {adminDeferredPrompt ? (
                  <button
                    type="button"
                    onClick={async () => {
                      adminDeferredPrompt.prompt();
                      const choiceResult = await adminDeferredPrompt.userChoice;
                      if (choiceResult.outcome === "accepted") {
                        setAdminDeferredPrompt(null);
                        setIsAppInstallModalOpen(false);
                      }
                    }}
                    className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs py-3 px-4 rounded-xl shadow-lg transition cursor-pointer flex items-center justify-center gap-2 uppercase animate-bounce"
                  >
                    <span>📲</span> Clique Aqui Para Instalar o App Agora
                  </button>
                ) : (
                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={() => {
                        playSound("click");
                        window.open("/?mode=admin", "_blank");
                      }}
                      className="w-full bg-red-600 hover:bg-red-500 text-white font-extrabold text-xs py-3 px-4 rounded-xl shadow-md transition cursor-pointer flex items-center justify-center gap-2 uppercase tracking-wide border border-red-500"
                    >
                      <span>↗️</span> Abrir Painel em Nova Aba Para Instalar
                    </button>

                    <div className="space-y-2 bg-white/90 p-3.5 rounded-xl border border-amber-200 text-[10.5px] text-slate-700">
                      <p className="font-bold text-amber-900 uppercase text-[10px]">Ou instale pelo menu do seu navegador:</p>
                      <ul className="space-y-2 text-slate-800 font-medium">
                        <li className="flex items-start gap-1.5">
                          <span className="text-xs">🤖</span>
                          <span><strong>Android (Chrome):</strong> Toque nos 3 pontinhos no canto superior e selecione <strong>"Instalar aplicativo"</strong> ou <strong>"Adicionar à tela inicial"</strong>.</span>
                        </li>
                        <li className="flex items-start gap-1.5">
                          <span className="text-xs">🍏</span>
                          <span><strong>iPhone / iPad (Safari):</strong> Toque no ícone de <strong>Compartilhar</strong> (quadrado com seta pra cima) e selecione <strong>"Adicionar à Tela de Início"</strong>.</span>
                        </li>
                        <li className="flex items-start gap-1.5">
                          <span className="text-xs">💻</span>
                          <span><strong>Computador (Chrome/Edge):</strong> Clique no ícone de <strong>Instalar App</strong> (quadrado com seta no topo da barra de endereço) no seu navegador.</span>
                        </li>
                      </ul>
                    </div>
                  </div>
                )}
              </div>

              {/* Direct Link Info */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-1.5 text-[11px]">
                <p className="font-bold text-slate-800 uppercase text-[10px] flex items-center gap-1">
                  <span>🔗</span> Link Direto do Painel da Pizzaria:
                </p>
                <div className="bg-white p-2 rounded-xl border border-slate-200 font-mono text-[10px] text-slate-600 break-all select-all flex justify-between items-center gap-2">
                  <span>{window.location.origin}/?mode=admin</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(`${window.location.origin}/?mode=admin`);
                      alert("Link do Painel copiado para a área de transferência!");
                    }}
                    className="bg-slate-800 text-white text-[9px] font-bold uppercase px-2 py-1 rounded hover:bg-slate-900 cursor-pointer shrink-0"
                  >
                    Copiar
                  </button>
                </div>
              </div>

            </div>

            {/* Modal Footer */}
            <div className="p-3.5 bg-slate-50 border-t border-slate-100 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setIsAppInstallModalOpen(false)}
                className="bg-slate-900 text-white font-bold uppercase text-[10.5px] py-2 px-5 rounded-xl cursor-pointer hover:bg-black transition"
              >
                Fechar
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
    </div>
  );
}
