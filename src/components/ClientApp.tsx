/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect, useRef } from "react";
import { 
  Pizza, 
  ShoppingBag, 
  Search, 
  MapPin, 
  Plus, 
  Minus, 
  Trash2, 
  Check, 
  Bike, 
  Phone, 
  User, 
  Tag, 
  Clock, 
  Sparkles, 
  ArrowLeft,
  DollarSign,
  CreditCard,
  ChevronRight,
  Info,
  Layers,
  HeartOff,
  AlertCircle,
  MessageSquare,
  HelpCircle,
  X,
  Mic,
  MicOff,
  Send,
  Volume2
} from "lucide-react";
import { Category, MenuItem, Border, Coupon, NeighborhoodFee, PaymentMethod, Order, OrderItem, Ingredient, WeeklySchedule, DaySchedule, DeliveryCircle, getFixedPizzaFlavorType, isSweetPizzaName, formatPizzaName, isDrinkItem, isComboItem, isPizzaItem } from "../types";
import { playSound, playPresetTone, saveCustomSound, getCustomSound, stopCustomAudio } from "../sound";
import PizzaBarLogo from "./PizzaBarLogo";
import FacebookFeedMenu from "./FacebookFeedMenu";

// Safe confirmation helper to prevent silent drops/errors in iframe-sandboxed environments
const safeConfirm = (message: string): boolean => {
  return true; // Return true immediately so critical client-side actions (clear cart, cancel order) always proceed without browser-blocked popups
};

const BUILTIN_PROMO_COUPONS: Record<string, Coupon> = {
  PIZZA10: {
    code: "PIZZA10",
    discountType: "fixed",
    value: 10,
    isActive: true,
    description: "Desconto de R$ 10,00 em pedidos a partir de R$ 45,00",
    minOrderValue: 45
  },
  PIZZA15: {
    code: "PIZZA15",
    discountType: "fixed",
    value: 15,
    isActive: true,
    description: "Desconto de R$ 15,00 em pedidos a partir de R$ 60,00",
    minOrderValue: 60
  },
  PIZZA20: {
    code: "PIZZA20",
    discountType: "fixed",
    value: 20,
    isActive: true,
    description: "Desconto de R$ 20,00 em pedidos a partir de R$ 75,00",
    minOrderValue: 75
  }
};

const isNoImageProduct = (_name?: string, _id?: string): boolean => {
  return false;
};

export function formatItemDisplayName(name: string, isPizza: boolean): string {
  if (!name) return "";
  if (isPizza) {
    return formatPizzaName(name); // Always UPPERCASE
  } else {
    // For combos, promos, refri, etc. we format as sentence case:
    // e.g. "Combo pizza calabresa 40cm + refrigerante 2L"
    const lower = name.toLowerCase();
    const sentenceCase = lower.charAt(0).toUpperCase() + lower.slice(1);
    // Replace standard patterns to be neat
    return sentenceCase
      .replace(/\b2l\b/g, "2L")
      .replace(/\b350ml\b/g, "350ml")
      .replace(/\b600ml\b/g, "600ml")
      .replace(/\b30cm\b/g, "30cm")
      .replace(/\b40cm\b/g, "40cm");
  }
}

export const getFormattedFlavorsList = (flavors: { name: string }[]) => {
  if (!flavors || flavors.length === 0) return "";
  const counts: { [name: string]: number } = {};
  flavors.forEach(f => {
    const name = f.name.toUpperCase();
    counts[name] = (counts[name] || 0) + 1;
  });
  const total = flavors.length;
  return Object.keys(counts).map(name => {
    const count = counts[name];
    const fraction = count === total ? "1/1" : `${count}/${total}`;
    return `(${fraction}) ${name}`;
  }).join(" e ");
};

interface ClientAppProps {
  categories: Category[];
  menuItems: MenuItem[];
  borders: Border[];
  coupons: Coupon[];
  neighborhoods: NeighborhoodFee[];
  activeOrderId: string | null;
  orders: Order[];
  isStoreOpen?: boolean;
  isDeliveryOpen?: boolean;
  isBalcaoOpen?: boolean;
  retiradaOnlyMode?: boolean;
  scheduledDeliveryMode?: boolean;
  deliverySchedule?: WeeklySchedule;
  balcaoSchedule?: WeeklySchedule;
  deliveryManualOpen?: any;
  balcaoManualOpen?: any;
  onCreateOrder: (order: Omit<Order, "id" | "orderNumber" | "status" | "createdAt" | "updatedAt" | "printed">, setAsActive?: boolean, onOrderNumber?: (orderNumber: string) => void) => void | Promise<void | { ok: boolean; orderId: string; orderNumber: string; error?: string; errorCode?: string; diagnostic?: string }>;
  onCancelActiveOrder: (orderId: string) => void;
  onClearActiveOrder?: (orderIdToClear?: string) => void;
  onSendOrderChatMessage?: (orderId: string, sender: "admin" | "motoboy" | "client", text: string, to?: "admin" | "motoboy" | "client") => void;
  onBackToPortal: () => void;
  isClientRestricted?: boolean;
  deliveryTimeEstimate?: string;
  preparationTimeEstimate?: string;
  ingredients: Ingredient[];
  onUpdateOrderStatus?: (orderId: string, status: Order["status"]) => void;
  onUpdateOrderFields?: (orderId: string, fields: Partial<Order>) => void;
  onUpdateMenuItem?: (id: string, updatedItem: MenuItem) => void;
  onDeleteMenuItem?: (id: string) => void;
  onAddMenuItem?: (item: Omit<MenuItem, "id">) => void;
  pizzaCategoryPrices?: any;
  deliveryCircles?: DeliveryCircle[];
  excludedNeighborhoods?: string[];
  printSettings?: any;
  cart?: OrderItem[];
  setCart?: React.Dispatch<React.SetStateAction<OrderItem[]>>;
  localOnlyMode?: boolean;
}

export default function ClientApp({
  categories,
  menuItems,
  borders,
  coupons,
  neighborhoods,
  activeOrderId,
  orders,
  isStoreOpen = true,
  isDeliveryOpen = true,
  isBalcaoOpen = true,
  retiradaOnlyMode = false,
  scheduledDeliveryMode = false,
  deliverySchedule = {},
  balcaoSchedule = {},
  deliveryManualOpen = "auto",
  balcaoManualOpen = "auto",
  onCreateOrder,
  onCancelActiveOrder,
  onClearActiveOrder,
  onSendOrderChatMessage,
  onBackToPortal,
  isClientRestricted = false,
  deliveryTimeEstimate = "35-50 min",
  preparationTimeEstimate = "20 a 30 minutos",
  ingredients,
  onUpdateOrderStatus,
  onUpdateOrderFields,
  onUpdateMenuItem,
  onDeleteMenuItem,
  onAddMenuItem,
  pizzaCategoryPrices = {
    promocional30cm: 41.90,
    promocional40cm: 49.90,
    tradicional30cm: 46.90,
    tradicional40cm: 54.90,
    especial30cm: 58.90,
    especial40cm: 73.90
  },
  deliveryCircles = [],
  excludedNeighborhoods = [],
  printSettings,
  cart: externalCart,
  setCart: externalSetCart,
  localOnlyMode = false
}: ClientAppProps) {
  
  const [toasts, setToasts] = useState<{ id: string; message: string; type: "success" | "warning" | "info" }[]>([]);

  useEffect(() => {
    // Intercept default browser alert to prevent sandbox DOMException in iframe
    window.alert = (msg: string) => {
      console.log("Safe Intercepted Alert:", msg);
      let type: "success" | "warning" | "info" = "info";
      const upper = msg.toUpperCase();
      if (upper.includes("SUCESSO") || upper.includes("🏁") || upper.includes("CONFIRMADO") || upper.includes("✓")) {
        type = "success";
      } else if (upper.includes("ATENÇÃO") || upper.includes("🚨") || upper.includes("ERRO") || upper.includes("CANCELADO") || upper.includes("RECUSADO") || upper.includes("LIMITE")) {
        type = "warning";
      }
      
      const event = new CustomEvent("app-toast", { detail: { message: msg, type } });
      window.dispatchEvent(event);
    };

    const handleToastEvent = (e: Event) => {
      const customEvent = e as CustomEvent<{ message: string; type?: string }>;
      const msg = customEvent.detail?.message || "";
      const type = customEvent.detail?.type || "info";
      
      const toastType: "info" | "success" | "warning" = (type === "success" || type === "warning") ? type : "info";
      const newToast = {
        id: "toast_" + Date.now() + "_" + Math.random().toString(36).substring(2, 5),
        message: msg,
        type: toastType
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

  // Navigation: "browse" | "cart" | "checkout"
  const [view, setView] = useState<"browse" | "cart" | "checkout">("browse");
  // FASE 1 UX: "Meus Pedidos Anteriores" recolhido por padrão.
  const [showPastOrders, setShowPastOrders] = useState(false);
  const [showHoursHover, setShowHoursHover] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  
  // Filter by dynamic categories
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("all");
  const [menuViewMode, setMenuViewMode] = useState<"grid" | "facebook_feed">(() => {
    return (localStorage.getItem("pizza_menu_view_mode") as any) || "grid";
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
  
  // Cart state - shared from parent or managed locally with reliable localStorage sync
  const [internalCart, setInternalCart] = useState<OrderItem[]>(() => {
    try {
      const saved = localStorage.getItem("pizza_saved_cart");
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
    } catch {
      return [];
    }
  });

  const cart = Array.isArray(externalCart) ? externalCart : (Array.isArray(internalCart) ? internalCart : []);
  const setCart = externalSetCart !== undefined ? externalSetCart : setInternalCart;

  useEffect(() => {
    try {
      if (Array.isArray(cart)) {
        localStorage.setItem("pizza_saved_cart", JSON.stringify(cart));
      }
    } catch (e) {
      console.error("Error saving cart to localStorage:", e);
    }
  }, [cart]);

  const [appliedCouponCode, setAppliedCouponCode] = useState("");
  const [couponError, setCouponError] = useState("");
  const [couponSuccess, setCouponSuccess] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Anti-clique-duplo (12/12/2026): guard SÍNCRONO (ref), porque o
  // estado isSubmitting só muda no próximo render — dois toques rápidos
  // no celular passavam os dois e reservavam dois números no contador.
  const submitGuardRef = useRef(false);
  // Depois do sucesso, o botão NÃO volta a ficar verde ativo para o
  // mesmo carrinho: fica "PEDIDO ENVIADO" até o cliente montar um
  // carrinho novo (aí o efeito abaixo limpa este estado).
  const [submittedSuccess, setSubmittedSuccess] = useState<{ orderNumber?: string } | null>(null);
  // Modal pós-envio: avisa que o pedido foi para a plataforma (ou que
  // não confirmou) e abre o WhatsApp em seguida, com contagem curta.
  const [whatsAppRedirect, setWhatsAppRedirect] = useState<{ url: string; orderNumber?: string; platformOk: boolean; errorCode?: string } | null>(null);
  const [whatsAppCountdown, setWhatsAppCountdown] = useState(3);

  // Carrinho novo depois de um pedido enviado: libera o botão de novo.
  useEffect(() => {
    if (cart.length > 0 && submittedSuccess) {
      setSubmittedSuccess(null);
      submitGuardRef.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart.length]);

  // Contagem do modal pós-envio: ao fim, navega na MESMA aba para o
  // wa.me (window.open depois de await é bloqueado como popup no
  // celular; location.href não é). Tocar em "Abrir o WhatsApp agora"
  // vai na hora; "Ficar no site" cancela a contagem.
  useEffect(() => {
    if (!whatsAppRedirect) return;
    setWhatsAppCountdown(3);
    const interval = setInterval(() => {
      setWhatsAppCountdown((c) => Math.max(0, c - 1));
    }, 1000);
    const timeout = setTimeout(() => {
      window.location.href = whatsAppRedirect.url;
    }, 3000);
    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, [whatsAppRedirect]);

  // Status alert modal for order progress updates
  const [statusAlertModal, setStatusAlertModal] = useState<{
    title: string;
    message: string;
    type: "preparing" | "delivery" | "completed" | "cancelled";
  } | null>(null);
  const lastNotifiedStatusRef = useRef<{ orderId: string; status: string } | null>(null);

  // Scratchcard promotional coupon state
  const [isScratchModalOpen, setIsScratchModalOpen] = useState(false);
  const [scratchRewardClaimed, setScratchRewardClaimed] = useState(false);
  const [scratchChoice, setScratchChoice] = useState<"interactive" | "instant" | "save" | null>(null);
  const [activeScratchCoupon, setActiveScratchCoupon] = useState<{code: string, description: string} | null>(null);
  const [isCouponsModalOpen, setIsCouponsModalOpen] = useState(false);

  useEffect(() => {
    if (isScratchModalOpen) {
      setScratchChoice(null);
    }
  }, [isScratchModalOpen]);
  const [myClaimedCodes, setMyClaimedCodes] = useState<string[]>([]);

  useEffect(() => {
    try {
      localStorage.removeItem("minhas_raspadinhas_v2");
      localStorage.removeItem("minhas_raspadinhas");
    } catch (e) {
      // safe ignore
    }
  }, []);

  // AI Order Assistant States
  const [aiText, setAiText] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [isAiProcessing, setIsAiProcessing] = useState(false);
  const [aiWarnings, setAiWarnings] = useState<string[]>([]);
  const [voiceError, setVoiceError] = useState("");

  const addParsedOrderToCart = (parsedData: any) => {
    if (!parsedData || !parsedData.items || parsedData.items.length === 0) return false;
    
    const newItems: OrderItem[] = [];
    parsedData.items.forEach((item: any) => {
      // 1. beverage / simple
      if (item.type === "simple") {
        const dbItem = menuItems.find(m => m.id === item.menuItemId) || menuItems.find(m => m.name.toLowerCase() === item.name.toLowerCase());
        if (dbItem) {
          const activePrice = (dbItem.deliveryPrice !== undefined && dbItem.deliveryPrice > 0) ? dbItem.deliveryPrice : dbItem.price;
          newItems.push({
            id: "simple_" + Date.now().toString() + Math.random().toString(36).substring(2, 6),
            type: "simple",
            menuItem: dbItem,
            quantity: item.quantity || 1,
            price: activePrice,
            selectedBorder: "Sem Borda Recheada",
            selectedBorderPrice: 0,
            size: undefined
          });
        }
      } else {
        // 2. pizza_multi
        const size = item.size || "30cm";
        const matchedFlavors: MenuItem[] = [];
        if (item.flavors && item.flavors.length > 0) {
          item.flavors.forEach((flIdOrName: string) => {
            const fl = menuItems.find(m => m.id === flIdOrName) || menuItems.find(m => m.name.toLowerCase() === flIdOrName.toLowerCase());
            if (fl) matchedFlavors.push(fl);
          });
        }
        
        // If no matched flavors, fallback to first available pizza
        if (matchedFlavors.length === 0) {
          const pizzaItem = menuItems.find(m => m.categoryId === "cat_salgada" || m.categoryId === "cat_doce");
          if (pizzaItem) matchedFlavors.push(pizzaItem);
        }
        
        // Border
        const matchedBorder = borders.find(b => b.id === item.selectedBorderId) || borders.find(b => b.name.toLowerCase() === item.selectedBorderId?.toLowerCase()) || borders.find(b => b.name.toLowerCase() === item.selectedBorderId?.replace("b_","")?.toLowerCase());
        const borderPrice = matchedBorder 
          ? (size === "30cm" 
              ? (matchedBorder.price30cm !== undefined ? matchedBorder.price30cm : matchedBorder.price) 
              : (matchedBorder.price40cm !== undefined ? matchedBorder.price40cm : matchedBorder.price))
          : 0;

        // Price calculation
        const priceValues = matchedFlavors.map(fl => {
          const type = getFixedPizzaFlavorType(fl.name);
          if (size === "30cm") {
            // Valores fixos definitivos do cardápio do cliente de 30cm
            if (type === "promocional") return Number(pizzaCategoryPrices?.promocional30cm ?? 41.90);
            if (type === "especial") return Number(pizzaCategoryPrices?.especial30cm ?? 58.90);
            return Number(pizzaCategoryPrices?.tradicional30cm ?? 46.90);
          } else {
            // Valores fixos definitivos do cardápio do cliente de 40cm
            if (type === "promocional") return Number(pizzaCategoryPrices?.promocional40cm ?? 49.90);
            if (type === "especial") return Number(pizzaCategoryPrices?.especial40cm ?? 73.90);
            return Number(pizzaCategoryPrices?.tradicional40cm ?? 54.90);
          }
        });
        const avgBasePrice = priceValues.length > 0 
          ? priceValues.reduce((sum, val) => sum + val, 0) / priceValues.length
          : (size === "30cm" ? Number(pizzaCategoryPrices?.tradicional30cm ?? 46.90) : Number(pizzaCategoryPrices?.tradicional40cm ?? 54.90));
        
        const finalPrice = avgBasePrice + borderPrice;
        
        newItems.push({
          id: "multi_" + Date.now().toString() + Math.random().toString(36).substring(2, 6),
          type: "pizza_multi",
          size: size as "30cm" | "40cm",
          flavors: matchedFlavors,
          quantity: item.quantity || 1,
          selectedBorder: matchedBorder ? matchedBorder.name : "Sem Borda Recheada",
          selectedBorderPrice: borderPrice,
          price: finalPrice,
          observations: item.observations || undefined
        });
      }
    });

    if (newItems.length > 0) {
      setCart(prev => [...prev, ...newItems]);
      return true;
    }
    return false;
  };

  // Past orders history state and synchronization
  const [pastOrders, setPastOrders] = useState<Order[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("pizza_past_orders_client") || "[]");
    } catch {
      return [];
    }
  });

  // Sync past orders with live orders from props
  useEffect(() => {
    if (orders && orders.length > 0) {
      let storedIds: string[] = [];
      try {
        storedIds = JSON.parse(localStorage.getItem("pizza_past_order_ids") || "[]");
      } catch (e) {
        storedIds = [];
      }

      const currentActive = orders.find(o => o.id === activeOrderId);
      if (currentActive && !storedIds.includes(currentActive.id)) {
        storedIds = [currentActive.id, ...storedIds];
        try {
          localStorage.setItem("pizza_past_order_ids", JSON.stringify(storedIds));
        } catch (e) {}
      }

      const clientPast = orders.filter(o => storedIds.includes(o.id) || o.id === activeOrderId);
      if (clientPast.length > 0) {
        setPastOrders(clientPast);
        try {
          localStorage.setItem("pizza_past_orders_client", JSON.stringify(clientPast));
        } catch (e) {}
      }
    }
  }, [orders, activeOrderId]);

  const handleRepeatOrder = (pastOrder: Order) => {
    if (!pastOrder.items || pastOrder.items.length === 0) return;
    playSound("click");
    setCart(prev => [...prev, ...pastOrder.items]);
    setView("cart");
    setClientSuccessBanner(`🎉 ${pastOrder.items.length} item(ns) do pedido #${pastOrder.orderNumber} foram readicionados ao seu carrinho!`);
    setTimeout(() => setClientSuccessBanner(null), 4000);
  };

  const handleClearPastOrders = () => {
    if (safeConfirm("Tem certeza que deseja apagar o seu histórico de pedidos anteriores?")) {
      playSound("click");
      setPastOrders([]);
      localStorage.removeItem("pizza_past_orders_client");
      localStorage.removeItem("pizza_past_order_ids");
    }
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

    // Ensure client is logged in (has name & phone registered) so address is already captured
    if (!clientName.trim() || !phone.trim()) {
      alert("Para montar seu pedido por mensagem de texto ou voz, você precisa estar cadastrado/logado em seu Perfil para evitarmos pedir endereço novamente. Vamos abrir seu perfil para você preencher os dados rapidinho!");
      setIsProfileModalOpen(true);
      return;
    }

    setIsAiProcessing(true);
    setAiWarnings([]);
    
    try {
      const response = await fetch("/api/gemini/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: aiText, context: "client" })
      });
      
      let data: any = null;
      let parseError = false;
      const contentType = response.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        try {
          data = await response.json();
        } catch (e) {
          console.error("Erro ao fazer parse do JSON do pedido:", e);
          parseError = true;
        }
      }
      
      if (!response.ok || !data) {
        let errorText = "";
        if (response.status === 200 && !data) {
          errorText = "O servidor está inicializando ou sincronizando atualizações do cardápio de pizza. Por favor, aguarde de 5 a 10 segundos e tente enviar novamente!";
        } else {
          errorText = data?.error || (parseError ? "Resposta com formato inválido do servidor." : "Ocorreu uma instabilidade na rede local.");
        }
        setAiWarnings([
          `Ocorreu um problema no processamento com o Atendente (Status ${response.status}): ${errorText}`,
          "Por favor, tente enviar novamente por texto ou telefone ou adicione os itens direto na sua sacola de compras."
        ]);
        setIsAiProcessing(false);
        return;
      }

      const hasUnmatched = data.unmatchedItems && data.unmatchedItems.length > 0;
      let finalWarnings = [...(data.warnings || [])];

      if (hasUnmatched) {
        data.unmatchedItems.forEach((item: string) => {
          const warnMsg = `O item "${item}" solicitado não existe ou está esgotado no momento no cardápio do Pizza Bar!`;
          if (!finalWarnings.some(w => w.toLowerCase().includes(item.toLowerCase()))) {
            finalWarnings.push(warnMsg);
          }
        });
      }

      if (data.success && data.items && data.items.length > 0) {
        const itemsAdded = addParsedOrderToCart(data);
        if (itemsAdded) {
          playSound("click");
          if (finalWarnings.length > 0) {
            setAiWarnings(finalWarnings);
            // Don't fully clear input if we have warnings so user can correct
          } else {
            setAiText("");
            alert("Sucesso! Identificamos e adicionamos tudo diretamente ao seu Carrinho! 🛒🍕 Verifique agora.");
            setView("cart");
          }
        }
      } else {
        setAiWarnings(finalWarnings.length > 0 ? finalWarnings : ["Não conseguimos entender os sabores ou itens do pedido. Tente falar novamente usando nomes do cardápio!"]);
      }
    } catch (e: any) {
      console.error(e);
      setAiWarnings([
        "Instabilidade na rede ou erro na IA ao processar o áudio.",
        `Detalhes técnicos do erro: ${e.message || e.toString()}`
      ]);
    } finally {
      setIsAiProcessing(false);
    }
  };

  const handleClientConfirmDelivery = (order: any) => {
    if (onUpdateOrderFields) {
      onUpdateOrderFields(order.id, { clientConfirmedDelivery: true });
    }
  };

  const featuredCoupon = useMemo(() => {
    if (coupons && coupons.length > 0) {
      const activeCoupons = coupons.filter(c => c.isActive !== false);
      if (activeCoupons.length > 0) {
        return activeCoupons[0];
      }
    }
    return { code: "QUEROPIZZA", description: "10% de desconto no total dos itens" };
  }, [coupons]);

  // Pizzas/Beverages items that are currently active
  const availableCategories = useMemo(() => {
    const list = categories.filter(c => c.isAvailable);
    const hasAnyCombo = menuItems.some(item => {
      const cat = categories.find(c => c.id === item.categoryId);
      return cat && (cat.id === "cat_combos" || cat.name.toLowerCase().includes("combo") || cat.name.toLowerCase().includes("promo"));
    }) || coupons.some(c => c.isActive !== false && !c.isScratchReward);

    if (hasAnyCombo) {
      const listWithoutCombos = list.filter(c => c.id !== "cat_combos");
      return [
        { id: "cat_combos", name: "🔥 COMBOS E PROMOS", type: "combo", isAvailable: true },
        ...listWithoutCombos
      ];
    }
    return list;
  }, [categories, menuItems, coupons]);

  // Real-time Estufa/Counter Slice monitor for the beautiful customer banner
  const estufaActiveOrders = useMemo(() => {
    return (Array.isArray(orders) ? orders : []).filter(o => o && o.orderType === "estufa" && o.status !== "cancelled");
  }, [orders]);

  const proximasPizzasEstufa = useMemo(() => {
    const flavors = new Set<string>();
    // Sort all active estufa orders by createdAt descending to get the newest first
    const sortedOrders = [...estufaActiveOrders].sort(
      (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    );
    // Take only the 4 most recent orders
    const latest4Orders = sortedOrders.slice(0, 4);
    
    // Reverse them to display from oldest to newest of those 4 (maintaining logical order)
    const displayOrders = [...latest4Orders].reverse();
    
    displayOrders.forEach(o => {
      o.items?.forEach(it => {
        it.flavors?.forEach(f => {
          if (f && typeof f === "object" && f.name) {
            flavors.add(f.name);
          } else if (typeof f === "string" && f) {
            flavors.add(f);
          }
        });
      });
    });
    return Array.from(flavors);
  }, [estufaActiveOrders]);

  const [estufaNowDate, setEstufaNowDate] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setEstufaNowDate(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const latestEstufaOrder = useMemo(() => {
    const estufaList = (Array.isArray(orders) ? orders : []).filter(o => o && o.orderType === "estufa" && o.status !== "cancelled");
    if (estufaList.length === 0) return null;
    return [...estufaList].sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())[0];
  }, [orders]);

  const estufaTimeState = useMemo(() => {
    if (!latestEstufaOrder) return { showMain: false, showSmall: false, countdownStr: "15:00" };
    const orderTime = new Date(latestEstufaOrder.createdAt).getTime();
    const elapsedMs = Math.max(0, estufaNowDate.getTime() - orderTime);
    
    const showMain = elapsedMs <= 15 * 60 * 1000;
    const showSmall = false; // Disable showSmall completely as requested by the user
    
    const remainingMs = Math.max(0, (15 * 60 * 1000) - elapsedMs);
    const totalSecs = Math.floor(remainingMs / 1000);
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    const countdownStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    
    return { showMain, showSmall, countdownStr };
  }, [latestEstufaOrder, estufaNowDate]);

  // Active items list based on categories
  const filteredMenuItems = useMemo(() => {
    const normSelectedId = (selectedCategoryId || "").trim().toLowerCase();

    // Find the currently selected category object if any (case-insensitive by id or name)
    const selectedCat = categories.find(c => 
      c.id.toLowerCase() === normSelectedId || 
      c.name.toLowerCase() === normSelectedId
    );

    const isAllSelected = normSelectedId === "all" || normSelectedId === "";
    
    // Check if combo category is selected (case-insensitive)
    const isSelectedCatCombo = !isAllSelected && selectedCat && (
      selectedCat.id.toLowerCase() === "cat_combos" || 
      (selectedCat.type as string) === "combo" ||
      selectedCat.name.toLowerCase().includes("combo") || 
      selectedCat.name.toLowerCase().includes("promo")
    );
    const isCombosSelected = isAllSelected || normSelectedId === "cat_combos" || isSelectedCatCombo;
    
    const searchLower = searchTerm.trim().toLowerCase();
    const hasComboSearchMatch = searchLower === "" || 
                                 "combo".includes(searchLower) || 
                                 "promos".includes(searchLower) || 
                                 "refrigerante".includes(searchLower) ||
                                 "refri".includes(searchLower) ||
                                 "bebida".includes(searchLower);

    const daysMap = ["dom", "seg", "ter", "qua", "qui", "sex", "sab"];
    const todayDay = daysMap[new Date().getDay()];

    // 1. Formulate the combos list from items created in the Admin Panel
    const comboOptions: any[] = [];

    const comboItems = menuItems.filter(item => {
      // Visibility flag: true by default unless explicitly set to false
      if (item.isAvailable === false) return false;

      const cat = categories.find(c => c.id.toLowerCase() === (item.categoryId || "").toLowerCase());
      if (cat && cat.isAvailable === false) return false;

      const isComboCat = (cat && (cat.id.toLowerCase() === "cat_combos" || (cat.type as string) === "combo" || cat.name.toLowerCase().includes("combo") || cat.name.toLowerCase().includes("promo"))) ||
                         (item.includedSodas && item.includedSodas.length > 0) ||
                         (item.allowedFlavorCategories && item.allowedFlavorCategories.length > 0) ||
                         (item.id || "").toLowerCase().includes("combo") ||
                         (item.id || "").toLowerCase().includes("promo") ||
                         (item.name || "").toLowerCase().includes("combo") ||
                         (item.name || "").toLowerCase().includes("promo");

      if (!isComboCat) return false;

      // Category matching (case-insensitive)
      if (!isAllSelected && normSelectedId !== "cat_combos" && !isSelectedCatCombo) {
        const itemCatId = (item.categoryId || "").toLowerCase();
        const matchesCat = itemCatId === normSelectedId || 
                           (selectedCat && (itemCatId === selectedCat.id.toLowerCase() || (cat && cat.id.toLowerCase() === selectedCat.id.toLowerCase()) || (cat && cat.name.toLowerCase() === selectedCat.name.toLowerCase())));
        if (!matchesCat) return false;
      }

      // Filter by scheduled day
      if (item.availableDays && item.availableDays.length > 0) {
        if (!item.availableDays.includes(todayDay)) {
          return false;
        }
      }
      return true;
    });

    if (isCombosSelected && hasComboSearchMatch) {
      comboItems.forEach(item => {
        const sizes = item.allowedSizes && item.allowedSizes.length > 0 ? item.allowedSizes : ["40cm"];
        
        sizes.forEach(size => {
          const comboType = size === "40cm" ? "familia" : "casal";
          const resolvedPrice = size === "30cm"
            ? (item.deliveryPrice30cm !== undefined && item.deliveryPrice30cm > 0 ? item.deliveryPrice30cm : (item.price30cm || item.price))
            : (item.deliveryPrice !== undefined && item.deliveryPrice > 0 ? item.deliveryPrice : item.price);
          
          comboOptions.push({
            ...item,
            id: sizes.length > 1 ? `${item.id}_${size}` : item.id,
            isComboMarker: true,
            comboType,
            targetSize: size,
            price: resolvedPrice
          });
        });
      });
    }

    // If only combos is explicitly selected, return only combos!
    if (normSelectedId === "cat_combos" || isSelectedCatCombo) {
      return comboOptions;
    }

    // 2. Identify if Pizza category is selected
    const isPizzaSelected = isAllSelected || 
                            normSelectedId === "cat_salgada" || 
                            normSelectedId === "cat_doce" ||
                            normSelectedId === "pizza" ||
                            (selectedCat && (selectedCat.type === "pizza" || selectedCat.name.toLowerCase().includes("pizza")));

    // Check if search matches "pizza", sizes or custom keywords
    const hasSearchMatch = searchLower === "" || 
                           "pizza".includes(searchLower) || 
                           "30".includes(searchLower) || 
                           "40".includes(searchLower) ||
                           "sabor".includes(searchLower) ||
                           "salgada".includes(searchLower) ||
                           "doce".includes(searchLower) ||
                           "doces".includes(searchLower);

    // Formulate the customizable pizza options if matching
    const pizzaOptions: any[] = [];
    if (isPizzaSelected && hasSearchMatch) {
      pizzaOptions.push({
        id: "pizza_custom_30cm",
        name: "Pizza 30 cm (Até 2 Sabores)",
        description: "Pizza 30 cm cortada em 8 fatias, monte até 2 sabores da sua preferência",
        price: Number(pizzaCategoryPrices?.promocional30cm ?? 41.90), // menor valor da pizza: 41,90
        categoryId: "cat_salgada",
        image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
        isAvailable: true,
        isCustomPizzaMarker: true,
        targetSize: "30cm"
      });

      pizzaOptions.push({
        id: "pizza_custom_40cm",
        name: "Pizza 40 cm (Até 3 Sabores)",
        description: "Pizza 40 cm cortada em 12 fatias, monte até 3 sabores da sua preferência",
        price: Number(pizzaCategoryPrices?.promocional40cm ?? 49.90), // menor valor da pizza 40cm: 49,90
        categoryId: "cat_salgada",
        image: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=500&auto=format&fit=crop&q=80",
        isAvailable: true,
        isCustomPizzaMarker: true,
        targetSize: "40cm"
      });
    }

    // 3. Formulate individual pizza flavor items from menuItems
    const pizzaFlavorItems: any[] = [];
    if (isPizzaSelected) {
      const flavors = menuItems.filter(item => {
        if (item.isAvailable === false) return false;
        if (!isPizzaItem(item, categories)) return false;

        const isSweet = isSweetPizzaName(item.name);
        if (normSelectedId === "cat_salgada" && isSweet) return false;
        if (normSelectedId === "cat_doce" && !isSweet) return false;

        if (searchLower !== "") {
          const nameNorm = (item.name || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
          const descNorm = (item.description || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
          const searchNorm = searchLower.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
          if (!nameNorm.includes(searchNorm) && !descNorm.includes(searchNorm)) {
            return false;
          }
        }
        return true;
      });

      flavors.forEach(item => {
        const flavorType = item.flavorType || getFixedPizzaFlavorType(item.name);
        let base30 = 46.90;
        let base40 = 54.90;
        if (flavorType === "promocional") {
          base30 = Number(pizzaCategoryPrices?.promocional30cm ?? 41.90);
          base40 = Number(pizzaCategoryPrices?.promocional40cm ?? 49.90);
        } else if (flavorType === "especial") {
          base30 = Number(pizzaCategoryPrices?.especial30cm ?? 58.90);
          base40 = Number(pizzaCategoryPrices?.especial40cm ?? 73.90);
        } else {
          base30 = Number(pizzaCategoryPrices?.tradicional30cm ?? 46.90);
          base40 = Number(pizzaCategoryPrices?.tradicional40cm ?? 54.90);
        }

        const priceStartingAt = (item.price30cm && item.price30cm > 0) ? item.price30cm : base30;

        pizzaFlavorItems.push({
          ...item,
          isPizzaFlavorCard: true,
          flavorType,
          priceStartingAt,
          price30: base30,
          price40: base40
        });
      });
    }

    // 4. Get all active drinks / beverages and individual products (excluding combos and pizzas)
    const nonPizzaItems = menuItems.filter(item => {
      if (item.isAvailable === false) return false;
      if (isComboItem(item)) return false;
      if (isPizzaItem(item, categories)) return false;
      return true;
    });

    // Match search term and category for drinks & other items (case-insensitive)
    const matchedDrinks = nonPizzaItems.filter(item => {
      const nameLower = (item.name || "").toLowerCase();
      const descLower = (item.description || "").toLowerCase();
      
      const matchSearch = searchLower === "" || nameLower.includes(searchLower) || descLower.includes(searchLower);
      if (!matchSearch) return false;

      // Category matching
      if (isAllSelected) return true;

      const itemCatId = (item.categoryId || "").toLowerCase();
      const cat = categories.find(c => c.id.toLowerCase() === itemCatId);

      const normFilter = normSelectedId;
      const selectedIsBebida = normFilter === "cat_refri" ||
                               normFilter === "cat_cerveja" ||
                               normFilter === "cat_suco" ||
                               normFilter === "cat_sucos" ||
                               normFilter.includes("refri") ||
                               normFilter.includes("bebida") ||
                               (selectedCat && (selectedCat.type === "bebida" || selectedCat.name.toLowerCase().includes("refrigerante") || selectedCat.name.toLowerCase().includes("bebida") || selectedCat.name.toLowerCase().includes("cerveja") || selectedCat.name.toLowerCase().includes("suco")));

      if (selectedIsBebida) {
        if (!isDrinkItem(item.name, item.categoryId, categories)) return false;

        const isBeer = (cat && (cat.name.toLowerCase().includes("cerveja") || cat.name.toLowerCase().includes("chopp"))) || nameLower.includes("cerveja") || nameLower.includes("heineken") || nameLower.includes("brahma") || nameLower.includes("skol") || nameLower.includes("amstel");
        const isJuice = (cat && cat.name.toLowerCase().includes("suco")) || (nameLower.includes("suco") && !nameLower.includes("refri"));

        const targetName = (selectedCat?.name || normFilter).toLowerCase();
        if (targetName.includes("cerveja")) return isBeer;
        if (targetName.includes("suco")) return isJuice;
        // Refrigerantes / Bebidas geral
        return !isBeer && !isJuice;
      }

      return (
        itemCatId === normFilter ||
        (cat && cat.id.toLowerCase() === normFilter) ||
        (cat && cat.name.toLowerCase() === normFilter) ||
        (selectedCat && itemCatId === selectedCat.id.toLowerCase()) ||
        (selectedCat && cat && cat.id.toLowerCase() === selectedCat.id.toLowerCase())
      );
    });

    // Return combos, custom pizza items, all individual pizza flavors, and drinks/items
    return [...comboOptions, ...pizzaOptions, ...pizzaFlavorItems, ...matchedDrinks].filter(item => item && item.isAvailable !== false);
  }, [menuItems, searchTerm, selectedCategoryId, availableCategories, categories]);

  // Fase 2a — "Monte sua pizza" em destaque: os cards de montar (30/40 cm,
  // isCustomPizzaMarker) ficam numa seção própria no topo do cardápio; o
  // resto vai para "Sabores prontos". Só separação visual da mesma lista,
  // na mesma ordem — sem mudar preço, foto ou lógica de montagem.
  const customPizzaItems = useMemo(() => filteredMenuItems.filter(i => i.isCustomPizzaMarker), [filteredMenuItems]);
  const regularMenuItems = useMemo(() => filteredMenuItems.filter(i => !i.isCustomPizzaMarker), [filteredMenuItems]);

  // Separate Pizzas for the multi-flavor builder tool
  const availablePizzaFlavors = useMemo(() => {
    return menuItems.filter(item => {
      if (item.isAvailable === false) return false;
      const cat = categories.find(c => c.id.toLowerCase() === (item.categoryId || "").toLowerCase());
      if (cat && cat.isAvailable === false) return false;
      const isPizzaCat = cat && (cat.type === "pizza" || cat.name.toLowerCase().includes("pizza"));
      return isPizzaCat;
    }).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  }, [menuItems, categories]);

  // -------------------------------------------------------------
  // ADVANCED MULTI-FLAVOR PIZZA CREATOR STATES & COMPUTATIONS
  // -------------------------------------------------------------
  const [multiPizzaOpen, setMultiPizzaOpen] = useState(false);
  const [multiSize, setMultiSize] = useState<"30cm" | "40cm">("30cm");
  // Which flavor IDs are selected
  const [selectedFlavorIds, setSelectedFlavorIds] = useState<string[]>([]);
  // Border selection
  const [selectedBorderId, setSelectedBorderId] = useState("b0"); // Default code for no border
  const [multiObservations, setMultiObservations] = useState("");
  const [multiQty, setMultiQty] = useState(1);

  // -------------------------------------------------------------
  // ADVANCED COMBO BUILDER STATES & COMPUTATIONS
  // -------------------------------------------------------------
  const [comboModalOpen, setComboModalOpen] = useState(false);
  const [selectedCombo, setSelectedCombo] = useState<any | null>(null);
  const [comboSelectedFlavorIds, setComboSelectedFlavorIds] = useState<string[]>([]);
  const [comboSelectedBorderId, setComboSelectedBorderId] = useState("b0");
  const [comboSelectedDrink, setComboSelectedDrink] = useState("");
  const [comboObservations, setComboObservations] = useState("");
  const [comboQty, setComboQty] = useState(1);

  // Filter available borders (exclude paused ones)
  const activeBorders = useMemo(() => {
    return borders.filter(b => b.isAvailable);
  }, [borders]);

  // Compute flavor limits based on selected size (30cm allows 2, 40cm allows 3)
  const flavorMaxCount = multiSize === "30cm" ? 2 : 3;

  // Determine if the custom pizza is eligible for the free border promotion (40cm + traditional flavors + active free_border coupon)
  const isEligibleForFreeBorderPromo = useMemo(() => {
    if (multiSize !== "40cm") return false;
    if (selectedFlavorIds.length === 0) return false;
    
    // Check if there is an active coupon of type free_border in the system
    const hasFreeBorderPromoActive = coupons.some(c => c.isActive && c.discountType === "free_border");
    if (!hasFreeBorderPromoActive) return false;

    // Check if all selected flavors are of type traditional or promotional
    return selectedFlavorIds.every(fid => {
      const item = menuItems.find(m => m.id === fid);
      if (!item) return false;
      const type = getFixedPizzaFlavorType(item.name);
      return type === "tradicional" || type === "promocional";
    });
  }, [multiSize, selectedFlavorIds, menuItems, coupons]);

  // Compute interactive fractional price of multi pizza based on the average of selected flavors
  const computedMultiPizzaUnitPrice = useMemo(() => {
    if (selectedFlavorIds.length === 0) {
      return multiSize === "30cm" 
        ? Number(pizzaCategoryPrices?.promocional30cm ?? 41.90) 
        : Number(pizzaCategoryPrices?.promocional40cm ?? 49.90);
    }
    
    // Process price matching for each flavor ID, keeping counts (duplicates represent slices)
    const priceValues = selectedFlavorIds.map(fid => {
      const item = menuItems.find(m => m.id === fid);
      if (!item) return 0;
      const type = getFixedPizzaFlavorType(item.name);
      if (multiSize === "30cm") {
        if (type === "promocional") return Number(pizzaCategoryPrices?.promocional30cm ?? 41.90);
        if (type === "especial") return Number(pizzaCategoryPrices?.especial30cm ?? 58.90);
        return Number(pizzaCategoryPrices?.tradicional30cm ?? 46.90);
      } else { // 40cm
        if (type === "promocional") return Number(pizzaCategoryPrices?.promocional40cm ?? 49.90);
        if (type === "especial") return Number(pizzaCategoryPrices?.especial40cm ?? 73.90);
        return Number(pizzaCategoryPrices?.tradicional40cm ?? 54.90);
      }
    });

    const averageBasePrice = priceValues.length > 0 
      ? priceValues.reduce((sum, val) => sum + val, 0) / priceValues.length
      : (multiSize === "30cm" ? Number(pizzaCategoryPrices?.promocional30cm ?? 41.90) : Number(pizzaCategoryPrices?.promocional40cm ?? 49.90));
    
    // Add stuffed border price if selected
    const chosenBorder = borders.find(b => b.id === selectedBorderId);
    let borderExtra = 0;
    if (chosenBorder) {
      if (isEligibleForFreeBorderPromo) {
        borderExtra = 0;
      } else if (multiSize === "30cm") {
        borderExtra = chosenBorder.price30cm !== undefined ? chosenBorder.price30cm : chosenBorder.price;
      } else {
        borderExtra = chosenBorder.price40cm !== undefined ? chosenBorder.price40cm : chosenBorder.price;
      }
    }

    return Number((averageBasePrice + borderExtra).toFixed(2));
  }, [selectedFlavorIds, multiSize, selectedBorderId, menuItems, borders, isEligibleForFreeBorderPromo]);

  // -------------------------------------------------------------
  // OTHER CONTROLS
  // -------------------------------------------------------------
  const [dismissedOrderId, setDismissedOrderId] = useState<string | null>(null);

  const activeOrder = useMemo(() => {
    if (!activeOrderId || activeOrderId === dismissedOrderId) return null;
    try {
      if (localStorage.getItem(`pizza_dismissed_order_${activeOrderId}`) === "true") {
        return null;
      }
    } catch (e) {}
    return orders.find(o => o.id === activeOrderId) || null;
  }, [orders, activeOrderId, dismissedOrderId]);

  useEffect(() => {
    if (activeOrderId && activeOrderId !== dismissedOrderId) {
      try {
        if (localStorage.getItem(`pizza_dismissed_order_${activeOrderId}`) !== "true") {
          setDismissedOrderId(null);
        }
      } catch (e) {}
    }
  }, [activeOrderId]);

  const handleCloseActiveOrderTracking = (orderId?: string) => {
    playSound("click");
    const targetId = orderId || activeOrder?.id || activeOrderId;
    if (targetId) {
      setDismissedOrderId(targetId);
      try {
        localStorage.removeItem("pizza_active_order_id");
        localStorage.setItem(`pizza_dismissed_order_${targetId}`, "true");
      } catch (e) {}
    }
    if (onClearActiveOrder) {
      onClearActiveOrder(targetId || undefined);
    }
  };

  // Real-time tracking layout anchor (immediately hides once order is completed or cancelled as requested)
  const isTracking = !!activeOrder && activeOrder.status !== "completed" && activeOrder.status !== "cancelled";

  // Speech and Status alerts refs & state
  const spokenMsgKeys = useRef<Set<string>>(new Set());
  const lastStatusRef = useRef<string>("");
  const [clientChatTab, setClientChatTab] = useState<"admin" | "motoboy">("admin");

  // Curitiba - Pizza Bar Coordinates
  const RESTAURANT_COORDS = { lat: -25.426115, lng: -49.274154 };

  // Simulated coordinates of neighborhoods in Curitiba
  const NEIGHBORHOOD_COORDS: Record<string, { lat: number, lng: number }> = {
    "Centro": { lat: -25.4300, lng: -49.2700 },
    "São Francisco": { lat: -25.4248, lng: -49.2741 },
    "São francisco": { lat: -25.4248, lng: -49.2741 },
    "Centro Histórico": { lat: -25.4275, lng: -49.2715 },
    "Bairro Alto": { lat: -25.4120, lng: -49.2150 },
    "Vila Nova": { lat: -25.4450, lng: -49.2500 },
    "Jardim América": { lat: -25.4600, lng: -49.2900 },
    "Portão": { lat: -25.4750, lng: -49.2950 },
    "Água Verde": { lat: -25.4520, lng: -49.2820 },
    "Batel": { lat: -25.4430, lng: -49.2850 },
    "Santa Felicidade": { lat: -25.4050, lng: -49.3300 },
    "Cabral": { lat: -25.4100, lng: -49.2550 },
    "Mercês": { lat: -25.4240, lng: -49.2900 },
    "merces": { lat: -25.4240, lng: -49.2900 },
    "Vista Alegre": { lat: -25.4150, lng: -49.3000 },
    "vista alegre": { lat: -25.4150, lng: -49.3000 },
    "Rebouças": { lat: -25.4440, lng: -49.2680 },
    "Alto da XV": { lat: -25.4280, lng: -49.2480 },
    "Bom Retiro": { lat: -25.4180, lng: -49.2770 },
    "Centro Cívico": { lat: -25.4180, lng: -49.2680 },
    "Alto da Glória": { lat: -25.4210, lng: -49.2620 },
    "Juvevê": { lat: -25.4150, lng: -49.2600 },
    "Jardim Botânico": { lat: -25.4420, lng: -49.2400 },
  };

  const clientCoords = useMemo(() => {
    if (!activeOrder) return null;
    const n = activeOrder.address?.neighborhood;
    if (!n) return NEIGHBORHOOD_COORDS["Centro"];
    return NEIGHBORHOOD_COORDS[n] || NEIGHBORHOOD_COORDS["Centro"];
  }, [activeOrder]);

  const routeStats = useMemo(() => {
    if (!activeOrder || !clientCoords) return null;
    let riderLat = RESTAURANT_COORDS.lat;
    let riderLng = RESTAURANT_COORDS.lng;

    if (activeOrder.motoboyLocation) {
      riderLat = activeOrder.motoboyLocation.latitude;
      riderLng = activeOrder.motoboyLocation.longitude;
    }

    // Haversine formula
    const R = 6371; // Earth km
    const dLat = (clientCoords.lat - riderLat) * Math.PI / 180;
    const dLon = (clientCoords.lng - riderLng) * Math.PI / 180;
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(riderLat * Math.PI / 180) * Math.cos(clientCoords.lat * Math.PI / 180) * 
      Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    const distanceKm = R * c;

    const timeRemainingMin = activeOrder.status === "completed"
      ? 0
      : Math.max(1, Math.ceil(distanceKm * 1.5 + 2));

    return {
      distanceKm,
      timeRemainingMin
    };
  }, [activeOrder, clientCoords]);

  useEffect(() => {
    if (activeOrder) {
      if (activeOrder.orderType === "estufa") {
        return;
      }
      
      const currentStatus = activeOrder.status;
      const currentOrderId = activeOrder.id;
      const storageKey = `pizza_last_status_${currentOrderId}`;
      const notifiedKey = `pizza_notified_${currentOrderId}_${currentStatus}`;

      // Check what status was previously stored in localStorage
      const storedLastStatus = localStorage.getItem(storageKey);
      const isAlreadyNotified = localStorage.getItem(notifiedKey) === "true";

      // Initialize ref if empty or if order changed
      if (!lastNotifiedStatusRef.current || lastNotifiedStatusRef.current.orderId !== currentOrderId) {
        // Fluxo novo (11/12/2026): se o cliente recarregar/voltar DEPOIS
        // do aceite e ainda não tiver visto o aviso, o modal de aceite
        // TEM que aparecer — antes o código marcava como já notificado
        // na primeira carga e o cliente nunca via. Só vale para pedido
        // recente (criado há menos de 12h) em preparing/delivery e ainda
        // não notificado; pedido antigo/concluído/cancelado continua sem
        // disparar aviso histórico.
        const createdMs = Date.parse(activeOrder.createdAt || "");
        const isRecentOrder = !createdMs || (Date.now() - createdMs < 12 * 60 * 60 * 1000);
        const unseenAcceptance =
          isRecentOrder &&
          !isAlreadyNotified &&
          (currentStatus === "preparing" || currentStatus === "delivery");
        if (!unseenAcceptance) {
          lastNotifiedStatusRef.current = {
            orderId: currentOrderId,
            status: storedLastStatus || currentStatus
          };
          try {
            if (!storedLastStatus) {
              localStorage.setItem(storageKey, currentStatus);
            }
            if (currentStatus !== "pending") {
              localStorage.setItem(notifiedKey, "true");
            }
          } catch (e) {}
          return;
        }
        // Aceite ainda não visto: trata como transição pending -> atual
        // para o modal abaixo disparar normalmente (e marcar notified).
        lastNotifiedStatusRef.current = { orderId: currentOrderId, status: "pending" };
      }

      const prevStatus = lastNotifiedStatusRef.current.status;

      // Determina se uma notificação de mudança de status deve ser disparada:
      // Dispara ESTRITAMENTE quando há uma transição real de status (ex: pending -> preparing)
      // e que ainda não tenha sido notificada neste dispositivo.
      const isStatusChanged = prevStatus !== currentStatus;
      const isGenuineTransition = 
        (currentStatus === "preparing" && prevStatus === "pending") ||
        (currentStatus === "delivery" && (prevStatus === "pending" || prevStatus === "preparing")) ||
        (currentStatus === "completed" && prevStatus !== "completed") ||
        (currentStatus === "cancelled" && prevStatus !== "cancelled");

      const shouldNotify = isStatusChanged && isGenuineTransition && !isAlreadyNotified && (currentStatus as string) !== "pending";

      if (shouldNotify && !isAlreadyNotified) {
        console.log(`[REALTIME CLIENT NOTIFICATION] Order #${activeOrder.orderNumber}: transição de ${prevStatus} -> ${currentStatus}`);
        
        lastNotifiedStatusRef.current = { orderId: currentOrderId, status: currentStatus };
        try {
          localStorage.setItem(storageKey, currentStatus);
          localStorage.setItem(notifiedKey, "true");
        } catch (e) {}

        if (currentStatus === "preparing") {
          playSound("new-order");
          setStatusAlertModal({
            title: "✅ PEDIDO ACEITO!",
            message: `Chegou na pizzaria! Seu pedido #${activeOrder.orderNumber} foi aceito e já está em preparação na cozinha. 🍕\n\nSe quiser, agora você pode enviar também pelo WhatsApp no botão do acompanhamento.`,
            type: "preparing"
          });
          if ("speechSynthesis" in window) {
            try {
              window.speechSynthesis.cancel();
              const utterance = new SpeechSynthesisUtterance("Notícia boa! A pizzaria confirmou o seu pedido e ele já está em preparação!");
              utterance.lang = "pt-BR";
              utterance.rate = 1.0;
              window.speechSynthesis.speak(utterance);
            } catch (e) {}
          }
        } else if (currentStatus === "delivery") {
          playSound("new-order");
          setStatusAlertModal({
            title: "🏁 SEU PEDIDO SAIU PARA ENTREGA!",
            message: "O motoboy já está a caminho com o seu pedido quentinho... Fique atento(a)! 🏍️🍕",
            type: "delivery"
          });
          if ("speechSynthesis" in window) {
            try {
              window.speechSynthesis.cancel();
              const utterance = new SpeechSynthesisUtterance("Atenção! Seu pedido acabou de sair para entrega com o motoboy!");
              utterance.lang = "pt-BR";
              utterance.rate = 1.0;
              window.speechSynthesis.speak(utterance);
            } catch (e) {}
          }
        } else if (currentStatus === "completed") {
          playSound("new-order");
          const isRetirada = activeOrder.orderType === "retirada";
          const isMesa = activeOrder.orderType === "mesa";
          const title = isRetirada 
            ? "🛍️ PEDIDO PRONTO PARA RETIRADA!" 
            : isMesa 
            ? "🍽️ PEDIDO SERVIDO / PRONTO!" 
            : "🎉 PEDIDO ENTREGUE!";
          const message = isRetirada
            ? "Seu pedido está prontinho e embalado! Você já pode retirar no balcão da pizzaria. Bom apetite! 🍕🛍️"
            : isMesa
            ? "Seu pedido foi finalizado e servido. Bom apetite! 🍕🍽️"
            : "Sua pizza foi entregue com sucesso. Bom apetite! 🍕🍻";
          const speechText = isRetirada
            ? "Atenção! Seu pedido está pronto para retirada no balcão!"
            : isMesa
            ? "Seu pedido está pronto! Bom apetite!"
            : "Seu pedido foi entregue com sucesso! Bom apetite!";

          setStatusAlertModal({
            title,
            message,
            type: "completed"
          });
          if ("speechSynthesis" in window) {
            try {
              window.speechSynthesis.cancel();
              const utterance = new SpeechSynthesisUtterance(speechText);
              utterance.lang = "pt-BR";
              utterance.rate = 1.0;
              window.speechSynthesis.speak(utterance);
            } catch (e) {}
          }
        } else if (currentStatus === "cancelled") {
          playSound("error");
          const reason = activeOrder.cancelReason || "DIFICULDADES TÉCNICAS";
          setStatusAlertModal({
            title: "🚨 PEDIDO RECUSADO OU CANCELADO",
            message: `Seu pedido #${activeOrder.orderNumber} foi recusado.\n\nMotivo: ${reason}\n\nPedimos desculpas pelo ocorrido. Por favor, entre em contato via WhatsApp ou chat.`,
            type: "cancelled"
          });
        }
      } else {
        // Keep ref and storage in sync without re-notifying
        lastNotifiedStatusRef.current = { orderId: currentOrderId, status: currentStatus };
        try { localStorage.setItem(storageKey, currentStatus); } catch (e) {}
      }

      // 2. Client voice or sound announcements for chat messages
      if (activeOrder.chatMessages) {
        activeOrder.chatMessages.forEach(msg => {
          if (!spokenMsgKeys.current.has(msg.id)) {
            spokenMsgKeys.current.add(msg.id);
            
            // Audio alarm for incoming messages (sender !== client)
            if (msg.sender !== "client") {
              playSound("message-beep");
            }

            if (msg.sender === "motoboy") {
              const uppercaseText = msg.text.toUpperCase();
              if (uppercaseText.includes("CHEGOU") || uppercaseText.includes("AGUARDANDO")) {
                if ("speechSynthesis" in window) {
                  window.speechSynthesis.cancel();
                  const utterance = new SpeechSynthesisUtterance("MOTOBOY JÁ CHEGOU E ESTA AGUARDANDO");
                  utterance.lang = "pt-BR";
                  utterance.rate = 1.0;
                  window.speechSynthesis.speak(utterance);
                }
              } else if (uppercaseText.includes("PRÓXIMO") || uppercaseText.includes("PROXIMO")) {
                if ("speechSynthesis" in window) {
                  window.speechSynthesis.cancel();
                  const utterance = new SpeechSynthesisUtterance("O motoqueiro está próximo e está chegando!");
                  utterance.lang = "pt-BR";
                  window.speechSynthesis.speak(utterance);
                }
              }
            }
          }
        });
      }
    } else {
      lastStatusRef.current = "";
      lastNotifiedStatusRef.current = null;
    }
  }, [activeOrder, activeOrder?.status, activeOrder?.statusPing, activeOrder?.statusUpdatedAt, activeOrder?.updatedAt, activeOrder?.chatMessages]);

  // Checkout inputs (initialized from saved registration/localStorage for seamless ordering)
  const [clientName, setClientName] = useState(() => localStorage.getItem("pizza_saved_clientName") || "");
  const [phone, setPhone] = useState(() => localStorage.getItem("pizza_saved_phone") || "");
  const [street, setStreet] = useState(() => localStorage.getItem("pizza_saved_street") || "");
  const [number, setNumber] = useState(() => localStorage.getItem("pizza_saved_number") || "");
  const [reference, setReference] = useState(() => localStorage.getItem("pizza_saved_reference") || "");
  const [selectedNeighborhood, setSelectedNeighborhood] = useState(() => localStorage.getItem("pizza_saved_neighborhood") || "");
  const [neighborhoodInput, setNeighborhoodInput] = useState(() => localStorage.getItem("pizza_saved_neighborhoodInput") || "");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("dinheiro");
  const [cashChangeText, setCashChangeText] = useState("");
  const [orderType, setOrderType] = useState<"entrega" | "retirada" | "mesa">("entrega");
  const [isScheduled, setIsScheduled] = useState(false);
  const [scheduledDate, setScheduledDate] = useState("");
  const [scheduledTime, setScheduledTime] = useState("");

  // Clean simple order state handling
  useEffect(() => {
    if (!isStoreOpen && isScheduled) {
      setIsScheduled(false);
      setScheduledDate("");
      setScheduledTime("");
    }
  }, [isStoreOpen, isScheduled]);
  
  // Radial automated geocoding states for automatic circular delivery fees
  const [detectedDistance, setDetectedDistance] = useState<number | null>(null);
  const [detectedMatchedCircle, setDetectedMatchedCircle] = useState<DeliveryCircle | null>(null);
  const [detectedIsExcluded, setDetectedIsExcluded] = useState(false);
  const [customGeocodedFee, setCustomGeocodedFee] = useState<number | null>(null);
  const [isCalculatingDistance, setIsCalculatingDistance] = useState(false);
  const [addressFeedback, setAddressFeedback] = useState("");

  const [tableNumber, setTableNumber] = useState("");

  // 🌍 SISTEMA AUTOMÁTICO DE GEOLOCALIZAÇÃO E VALIDAÇÃO DE ENDEREÇO EM CURITIBA (ANTI-FRAUDE/ANTI-CHOPPING)
  const processGeocodingResult = (result: any, enteredNumber: string, userBairroHint: string = "") => {
    const lat = parseFloat(result.lat);
    const lon = parseFloat(result.lon);
    
    // Extraímos o bairro detectado pelo OSM (suburb, neighbourhood, quarter, etc.)
    let detectedBairro = (
      result.address?.suburb || 
      result.address?.neighbourhood || 
      result.address?.city_district || 
      result.address?.quarter || 
      ""
    ).trim();

    // Fallback inteligente: se o OpenStreetMap não devolver bairro, mas o usuário preencheu o bairro habitual/estimado, usamos este
    if (!detectedBairro && userBairroHint.trim()) {
      detectedBairro = userBairroHint.trim();
    }

    const RESTAURANT_LAT = -25.426115;
    const RESTAURANT_LNG = -49.274154;
    const R = 6371; // Raio da Terra em km
    const dLat = (lat - RESTAURANT_LAT) * Math.PI / 180;
    const dLon = (lon - RESTAURANT_LNG) * Math.PI / 180;
    const a = 
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(RESTAURANT_LAT * Math.PI / 180) * Math.cos(lat * Math.PI / 180) * 
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const cVal = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const distanceKm = R * cVal;

    // 1. Verificamos se o bairro está explicitamente excluído nas configurações do admin
    const isExcludedByNeighborhoodName = excludedNeighborhoods.some(
      nbh => nbh.trim().toLowerCase() === detectedBairro.toLowerCase()
    );

    if (isExcludedByNeighborhoodName) {
      setAddressFeedback(`❌ Desculpe, não entregamos no bairro "${detectedBairro || 'solicitado'}". Região fora de cobertura.`);
      setDetectedIsExcluded(true);
      setSelectedNeighborhood("");
      setCustomGeocodedFee(null);
      setIsCalculatingDistance(false);
      return;
    }

    // 2. Procuramos por correspondência de nome exata ou parcial nos bairros cadastrados
    const normalizeName = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
    const cleanDetected = normalizeName(detectedBairro);
    
    let matchedNeighborhood = neighborhoods.find(n => {
      const cleanName = normalizeName(n.name);
      return cleanName === cleanDetected || cleanName.includes(cleanDetected) || cleanDetected.includes(cleanName);
    });

    // Fallback: se não achar correspondência direta de bairro, busca se no display_name completo do geocoder há o nome de algum bairro do admin
    if (!matchedNeighborhood && result.display_name) {
      const cleanDisplay = normalizeName(result.display_name);
      matchedNeighborhood = neighborhoods.find(n => {
        const cleanName = normalizeName(n.name);
        return cleanDisplay.includes(cleanName);
      });
    }

    // 3. Verificamos raios de entrega concêntricos (circles) cadastrados
    const activeCircles = [...deliveryCircles]
      .filter(c => c.isActive !== false)
      .sort((aCircle, bCircle) => aCircle.maxDistanceKm - bCircle.maxDistanceKm);
    const matchedCircle = activeCircles.find(c => distanceKm <= c.maxDistanceKm);

    // REGRA DE OURO DA TAXA ZERO:
    // Se a distância for <= 2.0 km, OU se for São Francisco, Centro, Centro Histórico, OU se o bairro tiver taxa cadastrada 0:
    const isZeroZone = distanceKm <= 2.0 || 
      cleanDetected.includes("sao francisco") || 
      cleanDetected.includes("centro") || 
      cleanDetected.includes("largo da ordem") ||
      (matchedNeighborhood && (matchedNeighborhood.fee === 0 || normalizeName(matchedNeighborhood.name).includes("sao francisco") || normalizeName(matchedNeighborhood.name).includes("centro")));

    if (matchedNeighborhood && matchedNeighborhood.isActive !== false) {
      setDetectedIsExcluded(false);
      setDetectedDistance(distanceKm);
      const finalFee = isZeroZone ? 0.00 : matchedNeighborhood.fee;
      setCustomGeocodedFee(finalFee);
      setSelectedNeighborhood(matchedNeighborhood.name);
      localStorage.setItem("pizza_saved_neighborhood", matchedNeighborhood.name);
      setAddressFeedback(`✅ Endereço validado! Bairro: ${matchedNeighborhood.name} • Taxa de entrega: ${finalFee === 0 ? "Grátis (Taxa Zero)" : `R$ ${finalFee.toFixed(2)}`} (${distanceKm.toFixed(1)} km)`);
    } else if (matchedCircle) {
      setDetectedIsExcluded(false);
      setDetectedDistance(distanceKm);
      const finalFee = isZeroZone ? 0.00 : matchedCircle.fee;
      setCustomGeocodedFee(finalFee);
      const bName = detectedBairro || matchedCircle.name;
      setSelectedNeighborhood(bName);
      localStorage.setItem("pizza_saved_neighborhood", bName);
      setAddressFeedback(`✅ Endereço validado! Bairro: ${bName} • Taxa: ${finalFee === 0 ? "Grátis (Taxa Zero)" : `R$ ${finalFee.toFixed(2)}`} (${distanceKm.toFixed(1)} km)`);
    } else {
      setAddressFeedback(`❌ Endereço fora da área de entrega! Distância de ${distanceKm.toFixed(1)} km excede nosso limite máximo de ${activeCircles[activeCircles.length - 1]?.maxDistanceKm || 10} km.`);
      setDetectedIsExcluded(true);
      setSelectedNeighborhood("");
      setCustomGeocodedFee(null);
    }
    setIsCalculatingDistance(false);
  };

  const handleLocalFallbackValidation = (cleanSt: string, cleanNum: string, cleanNbh: string) => {
    const normalizeName = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
    const cleanNbhNorm = normalizeName(cleanNbh);
    const cleanStNorm = normalizeName(cleanSt);

    // 1. Try to find registered neighborhood directly
    let matchedNeigh = neighborhoods.find(n => {
      const c = normalizeName(n.name);
      return cleanNbhNorm && (c === cleanNbhNorm || c.includes(cleanNbhNorm) || cleanNbhNorm.includes(c));
    });

    // 2. If no neighborhood entered, check street for common Curitiba streets
    if (!matchedNeigh) {
      if (cleanStNorm.includes("trajano reis") || cleanStNorm.includes("paula gomes") || cleanStNorm.includes("duque de caxias") || cleanStNorm.includes("kellers") || cleanStNorm.includes("inacio lustosa") || cleanStNorm.includes("mateus leme")) {
        matchedNeigh = neighborhoods.find(n => normalizeName(n.name).includes("sao francisco")) || { name: "São Francisco", fee: 0, distanceKm: 0.5, deliveryTime: "20-30 min", isActive: true };
      } else if (cleanStNorm.includes("tiradentes") || cleanStNorm.includes("marechal deodoro") || cleanStNorm.includes("xv de novembro") || cleanStNorm.includes("emiliano perneta") || cleanStNorm.includes("carlos de carvalho") || cleanStNorm.includes("sete de setembro")) {
        matchedNeigh = neighborhoods.find(n => normalizeName(n.name).includes("centro")) || { name: "Centro", fee: 0, distanceKm: 1.5, deliveryTime: "25-35 min", isActive: true };
      } else if (cleanStNorm.includes("manoel ribas")) {
        matchedNeigh = neighborhoods.find(n => normalizeName(n.name).includes("merces")) || neighborhoods.find(n => normalizeName(n.name).includes("santa felicidade"));
      } else if (cleanStNorm.includes("batel")) {
        matchedNeigh = neighborhoods.find(n => normalizeName(n.name).includes("batel"));
      }
    }

    if (matchedNeigh) {
      const normN = normalizeName(matchedNeigh.name);
      const isZero = matchedNeigh.fee === 0 || normN.includes("sao francisco") || normN.includes("centro") || normN.includes("centro historico") || (matchedNeigh.distanceKm !== undefined && matchedNeigh.distanceKm <= 2.0);
      const fee = isZero ? 0.00 : matchedNeigh.fee;
      setDetectedIsExcluded(false);
      setDetectedDistance(matchedNeigh.distanceKm || 1.5);
      setCustomGeocodedFee(fee);
      setSelectedNeighborhood(matchedNeigh.name);
      localStorage.setItem("pizza_saved_neighborhood", matchedNeigh.name);
      setAddressFeedback(`✅ Endereço validado! Bairro: ${matchedNeigh.name} • Taxa de entrega: ${fee === 0 ? "Grátis (Taxa Zero)" : `R$ ${fee.toFixed(2)}`}`);
    } else {
      setAddressFeedback("📍 Selecione seu bairro na lista abaixo para confirmar a taxa de entrega.");
      setDetectedIsExcluded(false);
    }
    setIsCalculatingDistance(false);
  };

  const triggerAddressValidation = async (streetStr: string, numberStr: string, nbhStr: string = "") => {
    const cleanSt = streetStr.trim();
    const cleanNum = numberStr.trim();
    const cleanNbh = nbhStr.trim();
    if (!cleanSt || !cleanNum) {
      setAddressFeedback("✍️ Digite a rua e o número para validar a entrega.");
      setSelectedNeighborhood("");
      setDetectedDistance(null);
      setDetectedIsExcluded(false);
      setCustomGeocodedFee(null);
      return;
    }

    setIsCalculatingDistance(true);
    setAddressFeedback("🔍 Verificando endereço no mapa de Curitiba...");
    setDetectedIsExcluded(false);

    try {
      // Se tiver Bairro inserido pelo usuário, concatenamos na busca para guiar o geocodificador com precisão cirúrgica
      const queryPart = cleanNbh ? `${cleanSt}, ${cleanNum} - ${cleanNbh}` : `${cleanSt}, ${cleanNum}`;
      
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(queryPart)}`);
      if (!res.ok) {
        throw new Error("Erro na resposta do geocodificador");
      }
      
      const data = await res.json();
      if (!data || data.length === 0) {
        // Fallback sutil sem número (só rua e bairro se houver)
        const fallbackQueryPart = cleanNbh ? `${cleanSt} - ${cleanNbh}` : cleanSt;
        const fallbackRes = await fetch(`/api/geocode?q=${encodeURIComponent(fallbackQueryPart)}`);
        const fallbackData = await fallbackRes.json();
        if (!fallbackData || fallbackData.length === 0) {
          handleLocalFallbackValidation(cleanSt, cleanNum, cleanNbh);
          return;
        }
        processGeocodingResult(fallbackData[0], cleanNum, cleanNbh);
      } else {
        processGeocodingResult(data[0], cleanNum, cleanNbh);
      }
    } catch (error) {
      console.warn("Geocodificação via servidor lenta ou offline, acionando validação local:", error);
      handleLocalFallbackValidation(cleanSt, cleanNum, cleanNbh);
    }
  };

  // Efeito reativo para validar o endereço digitado com debounce de 1500ms
  useEffect(() => {
    if (orderType !== "entrega") return;
    const cleanSt = street.trim();
    const cleanNum = number.trim();
    const cleanNbh = neighborhoodInput.trim();
    if (!cleanSt || !cleanNum) {
      setAddressFeedback("✍️ Digite a rua e o número para validar a entrega.");
      setSelectedNeighborhood("");
      setCustomGeocodedFee(null);
      setDetectedIsExcluded(false);
      return;
    }

    const timer = setTimeout(() => {
      triggerAddressValidation(cleanSt, cleanNum, cleanNbh);
    }, 1500);

    return () => clearTimeout(timer);
  }, [street, number, neighborhoodInput, orderType]);

  // Customer registration and inline warning diagnostics
  const [saveUserDataOnOrder, setSaveUserDataOnOrder] = useState(() => localStorage.getItem("pizza_auto_save_profile") !== "false");
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isSoundModalOpen, setIsSoundModalOpen] = useState(false);
  const [clientSoundTone, setClientSoundTone] = useState<string>(() => {
    return localStorage.getItem("pizza_sound_config_client") || "default";
  });
  const [clientSoundVolume, setClientSoundVolume] = useState<number>(() => {
    return parseFloat(localStorage.getItem("pizza_sound_volume_client") || "0.8");
  });
  const [clientCustomSoundName, setClientCustomSoundName] = useState<string>(() => {
    return localStorage.getItem("pizza_sound_custom_name_client") || "Nenhum arquivo enviado";
  });
  const [clientErrorBanner, setClientErrorBanner] = useState<string | null>(null);
  const [clientSuccessBanner, setClientSuccessBanner] = useState<string | null>(null);
  // Rede de segurança: só é preenchido se a gravação na plataforma
  // falhar. O modal pós-envio abre o WhatsApp automaticamente; se o
  // cliente escolher ficar no site, o banner/caixa de erro continua
  // mostrando o botão manual "Enviar pelo WhatsApp". Guarda o número
  // do pedido, se houver.
  const [failedOrderWhatsApp, setFailedOrderWhatsApp] = useState<{ orderNumber?: string; diagnostic?: string } | null>(null);

  // Erros de validação do checkout, mostrados EM LINHA (borda vermelha +
  // mensagem curta embaixo do campo) em vez de alert() — Fase 2a.
  // As REGRAS são exatamente as mesmas de handleSubmitOrder; só muda
  // onde o erro aparece. A chave é o campo; o valor é a mensagem curta.
  const [checkoutErrors, setCheckoutErrors] = useState<Record<string, string>>({});
  const clearCheckoutFieldError = (key: string) => {
    setCheckoutErrors(prev => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };
  // Rola até o primeiro campo com erro (na ordem das validações) e dá
  // foco nele, para o cliente não ter que procurar o campo.
  const focusFirstCheckoutError = (errors: Record<string, string>) => {
    const order = ["clientName", "phone", "street", "number", "neighborhood", "tableNumber", "cashChange"];
    const firstKey = order.find(k => errors[k]);
    if (!firstKey) return;
    setTimeout(() => {
      const el = document.getElementById(`checkout-field-${firstKey}`) as HTMLElement | null;
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        if (typeof (el as HTMLInputElement).focus === "function") {
          try { (el as HTMLInputElement).focus({ preventScroll: true }); } catch (e) {}
        }
      }
    }, 60);
  };

  // Falha ao gravar na plataforma: rola até o aviso de erro que fica
  // JUNTO do botão Enviar pedido (#erro-envio-pedido). Antes o aviso
  // só existia no topo da página e o cliente/dono não via erro
  // nenhum — só o botão voltando a ficar verde (12/12/2026).
  const scrollToSubmitError = () => {
    setTimeout(() => {
      try {
        document.getElementById("erro-envio-pedido")?.scrollIntoView({ behavior: "smooth", block: "center" });
      } catch (e) {}
    }, 120);
  };

  // Loyalty Program States & Calculations
  const [selectedAccumulatedCoupons, setSelectedAccumulatedCoupons] = useState<string[]>([]);

  // Calculate client past completed orders based on matching phone number
  const clientCompletedOrders = useMemo(() => {
    const cleanPhone = phone.trim();
    if (!cleanPhone) return [];
    return (Array.isArray(orders) ? orders : []).filter(o => {
      if (!o) return false;
      const match = (o.address?.phone || "") === cleanPhone;
      return match && o.status === "completed";
    });
  }, [orders, phone]);

  // Sunday-to-Sunday Range computation
  const currentWeekRange = useMemo(() => {
    const now = new Date();
    const day = now.getDay(); // 0 is Sunday, 1 is Monday ... 6 is Saturday
    
    const start = new Date(now);
    start.setDate(now.getDate() - day);
    start.setHours(0, 0, 0, 0);

    const end = new Date(start);
    end.setDate(start.getDate() + 7);
    end.setHours(0, 0, 0, 0);

    return { start, end };
  }, [orders]); // update when orders load or tick

  // Filter actual weekly orders
  const weeklyOrdersCount = useMemo(() => {
    const { start, end } = currentWeekRange;
    return clientCompletedOrders.filter(o => {
      const orderDate = o.createdAt ? new Date(o.createdAt) : new Date();
      return orderDate >= start && orderDate < end;
    }).length;
  }, [clientCompletedOrders, currentWeekRange]);

  // Points based on orders this week
  const weeklyRewardPoints = useMemo(() => {
    // 5 points per order. If >= 2 orders, they get 10 points (or bonus).
    // Let's do: 1 order = 5 pts, 2 orders = 10 pts, 3 orders = 15 pts, etc.
    return weeklyOrdersCount * 5;
  }, [weeklyOrdersCount]);

  // Chance baseline increment
  const weeklyExtraChancePercent = useMemo(() => {
    if (weeklyOrdersCount === 0) return 0;
    if (weeklyOrdersCount === 1) return 5;
    return 10; // "se pedir 2x totaliza 10%"
  }, [weeklyOrdersCount]);

  // Accumulated cash vouchers values
  const selectedCashCouponsTotal = useMemo(() => {
    return selectedAccumulatedCoupons.reduce((sum, code) => {
      if (code === "VALE050") return sum + 0.5;
      if (code === "VALE100") return sum + 1.0;
      if (code === "VALE200") return sum + 2.0;
      return sum;
    }, 0);
  }, [selectedAccumulatedCoupons]);

  // Subtotal cart
  const cartSubtotal = useMemo(() => {
    return Number(cart.reduce((sum, item) => {
      return sum + (item.price * item.quantity);
    }, 0).toFixed(2));
  }, [cart]);

  const neighborhoodFeeObj = useMemo(() => {
    if (!selectedNeighborhood) return null;
    const cleanSel = selectedNeighborhood.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
    return neighborhoods.find(n => {
      const cleanN = n.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
      return cleanN === cleanSel;
    }) || neighborhoods.find(n => n.name === selectedNeighborhood) || null;
  }, [neighborhoods, selectedNeighborhood]);

  const deliveryFee = useMemo(() => {
    if (orderType === "retirada" || orderType === "mesa") return 0;
    if (selectedNeighborhood === "Retirada no Balcão") return 0;

    // TAXA LIVRE AUTOMÁTICA: Pedidos a partir de R$ 65,00 possuem taxa de entrega grátis (0.00)
    if (cartSubtotal >= 65.00) return 0;

    // Bairros vizinhos à pizzaria (Trajano Reis, 289) com taxa zero garantida:
    const norm = selectedNeighborhood ? selectedNeighborhood.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim() : "";
    if (norm === "centro" || norm === "sao francisco" || norm === "centro historico" || norm === "largo da ordem") {
      return 0;
    }

    // Se o raio calculado no mapa estiver dentro de 2.0 km -> TAXA ZERO
    if (detectedDistance !== null && detectedDistance <= 2.0) return 0;

    // Se o bairro cadastrado pelo admin tiver taxa 0.00 -> TAXA ZERO
    if (neighborhoodFeeObj && neighborhoodFeeObj.fee === 0) {
      return 0;
    }

    // Se houver taxa calculada por geocodificação circular ou bairro
    if (customGeocodedFee !== null) {
      if (neighborhoodFeeObj && neighborhoodFeeObj.fee === 0) return 0;
      return customGeocodedFee;
    }

    if (neighborhoodFeeObj) {
      if (neighborhoodFeeObj.distanceKm !== undefined && neighborhoodFeeObj.distanceKm <= 2.0) {
        return 0;
      }
      return neighborhoodFeeObj.fee;
    }
    return 0;
  }, [neighborhoodFeeObj, selectedNeighborhood, orderType, customGeocodedFee, detectedDistance, cartSubtotal]);

  const isScheduledTimeValid = useMemo(() => {
    if (!isScheduled) return true;
    if (!scheduledDate || !scheduledTime) return false;
    
    const now = new Date();
    let targetDayOfWeek = now.getDay();
    if (scheduledDate === "amanha") {
      targetDayOfWeek = (now.getDay() + 1) % 7;
    } else if (scheduledDate === "outro") {
      targetDayOfWeek = (now.getDay() + 2) % 7;
    }
    
    const daySchedule = (deliverySchedule && deliverySchedule[targetDayOfWeek]) || { status: "open", openTime: "18:00", closeTime: "23:59" };
    if (daySchedule.status !== "open") {
      return false;
    }
    
    const [openH, openM] = daySchedule.openTime.split(":").map(Number);
    const [closeH, closeM] = daySchedule.closeTime.split(":").map(Number);
    const [targetH, targetM] = scheduledTime.split(":").map(Number);
    
    const openMinutes = openH * 60 + openM;
    const closeMinutes = closeH * 60 + closeM;
    const targetMinutes = targetH * 60 + targetM;
    
    return targetMinutes >= openMinutes && targetMinutes <= closeMinutes;
  }, [isScheduled, scheduledDate, scheduledTime, deliverySchedule]);

  const scheduledDiscount = useMemo(() => {
    if (orderType === "entrega" && isScheduled) {
      if (scheduledDate === "amanha" || scheduledDate === "outro") {
        return 15.00;
      }
      if (scheduledDate === "hoje" && scheduledTime) {
        try {
          const now = new Date();
          const [hours, minutes] = scheduledTime.split(":").map(Number);
          const target = new Date();
          target.setHours(hours, minutes, 0, 0);
          const diffMs = target.getTime() - now.getTime();
          const diffHours = diffMs / (1000 * 60 * 60);
          if (diffHours >= 5) {
            return 15.00;
          }
        } catch (e) {
          console.error(e);
        }
      }
    }
    return 0;
  }, [orderType, isScheduled, scheduledDate, scheduledTime]);

  const activeCouponsList = useMemo(() => {
    const list = [...(coupons || [])];
    Object.values(BUILTIN_PROMO_COUPONS).forEach(builtin => {
      if (!list.some(c => (c.code || "").trim().toUpperCase() === builtin.code)) {
        list.push(builtin);
      }
    });
    return list.filter(c => c.isActive !== false);
  }, [coupons]);

  const activeCoupon = useMemo(() => {
    if (!couponSuccess || !appliedCouponCode) return null;
    const cleanApplied = appliedCouponCode.trim().toUpperCase().replace(/\s+/g, "");
    if (!cleanApplied) return null;
    const foundInState = coupons.find(c => {
      const cleanC = (c.code || "").trim().toUpperCase().replace(/\s+/g, "");
      return cleanC === cleanApplied && c.isActive !== false;
    });
    if (foundInState) return foundInState;
    if (BUILTIN_PROMO_COUPONS[cleanApplied]) return BUILTIN_PROMO_COUPONS[cleanApplied];
    return null;
  }, [coupons, couponSuccess, appliedCouponCode]);

  const couponDiscount = useMemo(() => {
    let baseDiscount = 0;
    if (isScheduled && scheduledDiscount > 0) {
      return 0;
    }
    if (activeCoupon) {
      const minVal = activeCoupon.minOrderValue || 0;
      if (cartSubtotal >= minVal) {
        if (activeCoupon.discountType === "free_delivery") {
          baseDiscount += deliveryFee;
        } else if (activeCoupon.discountType === "percentage") {
          baseDiscount += Number(((cartSubtotal * activeCoupon.value) / 100).toFixed(2));
        } else if (activeCoupon.discountType === "fixed") {
          baseDiscount += activeCoupon.value;
        } else if (activeCoupon.discountType === "free_border") {
          const totalBorderPrice = cart.reduce((sum, item) => {
            return sum + ((item.selectedBorderPrice || 0) * item.quantity);
          }, 0);
          baseDiscount += totalBorderPrice;
        }
      }
    }
    // Add cumulative cash vouchers
    baseDiscount += selectedCashCouponsTotal;
    return Number(Math.min(cartSubtotal, baseDiscount).toFixed(2));
  }, [activeCoupon, cartSubtotal, deliveryFee, selectedCashCouponsTotal, cart, isScheduled, scheduledDiscount]);

  const cartTotal = useMemo(() => {
    const total = (cartSubtotal + deliveryFee) - (couponDiscount + scheduledDiscount);
    return Number(Math.max(0, total).toFixed(2));
  }, [cartSubtotal, deliveryFee, couponDiscount, scheduledDiscount]);

  const discountLabel = useMemo(() => {
    if (activeCoupon) {
      const normalizedCode = activeCoupon.code.toUpperCase().replace(/\s+/g, "");
      if (activeCoupon.discountType === "free_delivery" || normalizedCode === "TAXALIVRE") {
        return "TAXA LIVRE";
      }
      return `CUPOM: ${activeCoupon.code.toUpperCase()} (${activeCoupon.description.toUpperCase()})`;
    }
    if (selectedCashCouponsTotal > 0) {
      return "Vales Acumulados";
    }
    return "Desconto Cupom";
  }, [activeCoupon, selectedCashCouponsTotal]);

  // Add 1-click single standard item to cart (beverages or basic single pizzas)
  const handleQuickAddSingle = (item: any) => {
    playSound("click");
    
    if (item.isCustomPizzaMarker) {
      setMultiSize(item.targetSize);
      setSelectedFlavorIds([]);
      setSelectedBorderId("b0");
      setMultiObservations("");
      setMultiQty(1);
      setMultiPizzaOpen(true);
      return;
    }
    
    // Check if pizza size is desired. If it's a pizza, route to the custom builder
    // Check if pizza size is desired. If it's a pizza, route to the custom builder
    const isPizza = !isDrinkItem(item.name, item.categoryId) && (categories.find(c => c.id === item.categoryId)?.type === "pizza" || item.categoryId === "cat_salgada" || item.categoryId === "cat_doce" || item.isPizzaFlavorCard || isPizzaItem(item));
    
    if (isPizza) {
      setMultiSize("30cm"); // Default inicial na pizza de 30cm (menor valor: 41,90 / 46,90 / 58,90)
      setSelectedFlavorIds([item.id, item.id]); // Pre-seleciona o sabor para as 2 fatias de 30cm
      setSelectedBorderId("b0");
      setMultiObservations("");
      setMultiQty(1);
      setMultiPizzaOpen(true);
      return;
    }
    
    const activePrice = (item.deliveryPrice !== undefined && item.deliveryPrice > 0) ? item.deliveryPrice : item.price;

    const newCartItem: OrderItem = {
      id: "simple_" + Date.now().toString() + Math.random().toString(36).substring(2, 6),
      type: "simple",
      menuItem: item,
      quantity: 1,
      price: activePrice,
      selectedBorder: "Sem Borda Recheada",
      selectedBorderPrice: 0,
      size: undefined
    };

    setCart(prev => {
      const current = Array.isArray(prev) ? prev : [];
      const existingIdx = current.findIndex(ci => ci.type === "simple" && ci.menuItem?.id === item.id);
      let updated: OrderItem[];
      if (existingIdx >= 0) {
        updated = current.map((ci, idx) => idx === existingIdx ? { ...ci, quantity: (ci.quantity || 1) + 1 } : ci);
      } else {
        updated = [...current, newCartItem];
      }
      try {
        localStorage.setItem("pizza_saved_cart", JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
    playSound("new-order");
  };

  const handleUpdateCartQty = (id: string, increment: number) => {
    playSound("click");
    setCart(prev => prev.map(item => {
      if (item.id === id) {
        const newQty = item.quantity + increment;
        return newQty > 0 ? { ...item, quantity: newQty } : null;
      }
      return item;
    }).filter(Boolean) as OrderItem[]);
  };

  // Toggle flavor checks inside the custom pizza builders
  const handleToggleFlavorSelection = (id: string) => {
    playSound("click");
    setSelectedFlavorIds(prev => {
      // Find how many times this flavor is already selected
      const count = prev.filter(fId => fId === id).length;
      if (count > 0) {
        // Decrement flavor (remove one occurrence)
        const idx = prev.indexOf(id);
        const next = [...prev];
        next.splice(idx, 1);
        return next;
      } else {
        // Add flavor
        if (prev.length >= flavorMaxCount) {
          alert(`Você já atingiu o limite de ${flavorMaxCount} sabores para essa pizza de ${multiSize}! Remova uma parte para adicionar outra.`);
          return prev;
        }
        return [...prev, id];
      }
    });
  };

  // Adjust flavor selected lists if size parameters changes (trim to max size instead of resetting completely!)
  React.useEffect(() => {
    const maxCount = multiSize === "30cm" ? 2 : 3;
    setSelectedFlavorIds(prev => {
      if (prev.length > maxCount) {
        return prev.slice(0, maxCount);
      }
      return prev;
    });
  }, [multiSize]);

  // Submit custom built pizza to cart
  const handleAddMultiPizzaToCart = () => {
    if (selectedFlavorIds.length === 0) {
      alert("Por favor selecione pelo menos 1 sabor para montar sua pizza.");
      return;
    }
    
    playSound("click");
    // Expand flavor IDs based on duplicates in selectedFlavorIds (proportions!)
    const chosenFlavors = selectedFlavorIds.map(fid => 
      menuItems.find(item => item.id === fid)
    ).filter(Boolean) as MenuItem[];
    
    const borderObj = activeBorders.find(b => b.id === selectedBorderId);
    
    const formattedFlavorsText = getFormattedFlavorsList(chosenFlavors);
    const nameRepresentation = `Pizza Personalizada ${multiSize} - ${formattedFlavorsText}`;

    const borderPrice = borderObj 
      ? (isEligibleForFreeBorderPromo
          ? 0
          : (multiSize === "30cm" 
              ? (borderObj.price30cm !== undefined ? borderObj.price30cm : borderObj.price) 
              : (borderObj.price40cm !== undefined ? borderObj.price40cm : borderObj.price)))
      : 0;

    const newCartItem: OrderItem = {
      id: "multi_" + Date.now().toString() + Math.random().toString(36).substring(2, 6),
      type: "pizza_multi",
      size: multiSize,
      flavors: chosenFlavors,
      quantity: multiQty,
      selectedBorder: borderObj ? borderObj.name : "Sem Borda Recheada",
      selectedBorderPrice: borderPrice,
      price: computedMultiPizzaUnitPrice, // since computedMultiPizzaUnitPrice already includes the appropriate borderExtra (0 if free)
      observations: multiObservations.trim() !== "" ? multiObservations.trim() : undefined
    };

    setCart(prev => {
      const current = Array.isArray(prev) ? prev : [];
      const updated = [...current, newCartItem];
      try {
        localStorage.setItem("pizza_saved_cart", JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
    setMultiPizzaOpen(false);
    
    // Reset modal
    setSelectedFlavorIds([]);
    setSelectedBorderId("b0");
    setMultiObservations("");
    setMultiQty(1);

    alert("Sua Pizza especial montada sob medida foi adicionada ao carrinho!");
  };

  const handleSaveComboToCart = () => {
    if (!selectedCombo) return;

    if (comboSelectedFlavorIds.length === 0) {
      playSound("error");
      alert("Por favor, selecione pelo menos 1 sabor para a pizza do seu combo.");
      return;
    }

    const chosenFlavors = comboSelectedFlavorIds.map(fid => 
      menuItems.find(item => item.id === fid)
    ).filter(Boolean) as MenuItem[];

    const borderObj = activeBorders.find(b => b.id === comboSelectedBorderId);
    
    const size = selectedCombo.targetSize as "30cm" | "40cm";
    const isBorderIncludedFree = borderObj && selectedCombo.includedBorders && selectedCombo.includedBorders.includes(borderObj.id);
    const borderPrice = borderObj 
      ? (isBorderIncludedFree
          ? 0
          : (size === "30cm" 
              ? (borderObj.price30cm !== undefined ? borderObj.price30cm : borderObj.price) 
              : (borderObj.price40cm !== undefined ? borderObj.price40cm : borderObj.price)))
      : 0;

    const baseComboPrice = selectedCombo.price;
    const finalComboPrice = baseComboPrice + borderPrice;
    
    const newCartItem: OrderItem = {
      id: "combo_" + Date.now().toString() + Math.random().toString(36).substring(2, 6),
      type: "combo",
      comboName: selectedCombo.name,
      size: size,
      flavors: chosenFlavors,
      selectedDrink: comboSelectedDrink,
      quantity: comboQty,
      selectedBorder: borderObj ? borderObj.name : "Sem Borda Recheada",
      selectedBorderPrice: borderPrice,
      price: finalComboPrice,
      observations: comboObservations.trim() !== "" ? comboObservations.trim() : undefined
    };

    setCart(prev => {
      const current = Array.isArray(prev) ? prev : [];
      const updated = [...current, newCartItem];
      try {
        localStorage.setItem("pizza_saved_cart", JSON.stringify(updated));
      } catch (e) {}
      return updated;
    });
    setComboModalOpen(false);

    // Reset
    setSelectedCombo(null);
    setComboSelectedFlavorIds([]);
    setComboSelectedBorderId("b0");
    setComboSelectedDrink("");
    setComboObservations("");
    setComboQty(1);

    playSound("status-change");
    alert(`O ${selectedCombo.name} foi adicionado ao seu carrinho! 🍕🥤`);
  };

  // Apply Coupon code
  const handleApplyCoupon = () => {
    playSound("click");
    setCouponError("");
    setCouponSuccess("");
    
    if (isScheduled && scheduledDiscount > 0) {
      setCouponError("Você já tem o desconto de Agendamento (R$ 15,00) ativo. Remova o agendamento para usar outro cupom.");
      return;
    }
    
    const code = appliedCouponCode.trim().toUpperCase().replace(/\s+/g, "");
    if (!code) {
      setCouponError("Por favor, digite um código de cupom.");
      return;
    }

    if (code === "TAXALIVRE" || code === "TAXALIVER" || code === "TAXALIVR") {
      if (cartSubtotal >= 65.00) {
        setCouponSuccess("A Entrega Grátis já está ativada automaticamente no seu pedido (acima de R$ 65,00)!");
        return;
      } else {
        setCouponError("A Entrega Grátis é ativada automaticamente para pedidos a partir de R$ 65,00!");
        return;
      }
    }

    const found = coupons.find(c => {
      const cmp = (c.code || "").trim().toUpperCase().replace(/\s+/g, "");
      return cmp === code;
    }) || BUILTIN_PROMO_COUPONS[code];

    if (!found) {
      setCouponError("Cupom inválido ou inexistente.");
      return;
    }
    
    if (found.isActive === false) {
      setCouponError("Este cupom já expirou ou está inativo.");
      return;
    }

    if (found.isBalcaoOnly) {
      setCouponError("Este cupom é exclusivo para consumo no balcão presencial e não pode ser ativado online.");
      return;
    }

    const minRequired = found.minOrderValue || 0;
    if (minRequired > 0 && cartSubtotal < minRequired) {
      setCouponError(`Este cupom requer um valor mínimo de compra de R$ ${minRequired.toFixed(2)} (seu subtotal atual é R$ ${cartSubtotal.toFixed(2)}).`);
      return;
    }

    setAppliedCouponCode(found.code);
    setCouponSuccess(`Cupom ${found.code} aplicado com sucesso!`);
  };

  const getCleanStorePhone = () => {
    const raw = printSettings?.storeWhatsApp || "4132338581";
    const digits = raw.replace(/\D/g, "");
    if (!digits || digits === "41991234567" || digits === "4191234567" || digits.includes("9123")) {
      return "4132338581";
    }
    return digits;
  };

  const getFormattedStorePhone = () => {
    const digits = getCleanStorePhone();
    if (digits === "4132338581") {
      return "(41) 3233-8581";
    }
    if (digits.length === 10) {
      return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
    }
    if (digits.length === 11) {
      return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
    }
    return "(41) 3233-8581";
  };

  const buildWhatsAppOrderText = (expectedOrderNum?: string, platformStatus?: "confirmed" | "failed", diagnostic?: string) => {
    const formattedNum = (val: number) => "R$ " + (val || 0).toFixed(2);
    const combinedCoupons = [
      couponSuccess ? appliedCouponCode.toUpperCase() : null,
      ...selectedAccumulatedCoupons
    ].filter(Boolean).join(" + ");

    let text = expectedOrderNum
      ? `🍕 *NOVO PEDIDO #${expectedOrderNum}* 🍕\n\n`
      : `🍕 *NOVO PEDIDO* 🍕\n\n`;

    text += `👤 *Cliente:* ${clientName.trim()}\n`;
    text += `📞 *WhatsApp:* ${phone.trim()}\n`;
    text += `📦 *Modalidade:* ${orderType === "entrega" ? "🚚 Delivery" : orderType === "retirada" ? "🛍️ Retirada no Balcão" : "🍽️ Consumo na Mesa"}\n`;

    if (isScheduled) {
      text += `📅 *Agendado para:* ${scheduledDate === "hoje" ? "Hoje" : scheduledDate === "amanha" ? "Amanhã" : "Próximo Dia Útil"} às ${scheduledTime}\n`;
    }

    if (orderType === "entrega") {
      text += `📍 *Endereço:* ${street.trim()}, ${number.trim()}\n`;
      if (selectedNeighborhood) text += `🏘️ *Bairro:* ${selectedNeighborhood}\n`;
      if (reference.trim()) text += `📌 *Referência:* ${reference.trim()}\n`;
    } else if (orderType === "mesa") {
      text += `🪑 *Mesa:* ${tableNumber.trim()}\n`;
    }

    text += `\n🛒 *ITENS DO PEDIDO:*\n`;
    cart.forEach((item, idx) => {
      text += `*${idx + 1}.* `;
      if (item.quantity > 1) {
        text += `${item.quantity}x `;
      }
      
      if (item.type === "combo") {
        text += `*${item.comboName}*\n`;
        text += `   ↳ Pizza: ${item.size === "30cm" ? "Média (30cm)" : "Gigante (40cm)"} (${item.flavors?.map(f => f.name).join(" / ")})`;
        text += `\n   ↳ Bebida: *${item.selectedDrink}*`;
      } else if (item.flavors && item.flavors.length > 0) {
        const sizeLabel = item.size === "30cm" ? "Média (30cm)" : "Gigante (40cm)";
        text += `Pizza ${sizeLabel} (${item.flavors.map(f => f.name).join(" / ")})`;
      } else {
        text += `${item.menuItem?.name || item.name || ""}`;
      }

      if (item.selectedBorder && item.selectedBorder !== "Sem Borda Recheada") {
        if ((item.selectedBorderPrice || 0) === 0) {
          text += `\n   ↳ Borda: *${item.selectedBorder}* (Grátis! 🎉)`;
        } else {
          text += `\n   ↳ Borda: *${item.selectedBorder}* (+R$ ${(item.selectedBorderPrice || 0).toFixed(2)})`;
        }
      }
      
      if (item.observations?.trim() || item.observation?.trim()) {
        text += `\n   ↳ Obs: _"${(item.observations || item.observation || "").trim()}"_`;
      }
      text += `\n   Valor: *${formattedNum(item.price * item.quantity)}*\n\n`;
    });

    text += `💰 *Subtotal:* ${formattedNum(cartSubtotal)}\n`;
    if (orderType === "entrega") {
      text += `🛵 *Taxa de Entrega:* ${formattedNum(deliveryFee)}\n`;
    }
    const combinedDiscount = couponDiscount + scheduledDiscount;
    if (combinedDiscount > 0) {
      text += `🏷️ *Desconto:* -${formattedNum(combinedDiscount)}\n`;
      if (combinedCoupons) text += `🎟️ *Cupom:* ${combinedCoupons}\n`;
    }
    text += `⭐ *TOTAL DO PEDIDO:* *${formattedNum(cartTotal)}*\n\n`;

    const paymentLabel = orderType === "entrega"
      ? (paymentMethod === "dinheiro" ? "💵 Dinheiro" : paymentMethod === "cartao_debito" ? "💳 Cartão de Débito" : paymentMethod === "cartao_credito" ? "💳 Cartão de Crédito" : "📱 Pix")
      : "💵 Pagamento na Retirada / Balcão";

    text += `💳 *Forma de Pagamento:* ${paymentLabel}\n`;
    
    if (orderType === "entrega" && paymentMethod === "dinheiro" && cashChangeText.trim()) {
      const changeNum = parseFloat(cashChangeText.replace(",", "."));
      if (!isNaN(changeNum)) {
        text += `💵 *Troco para:* ${formattedNum(changeNum)} (Troco: ${formattedNum(changeNum - cartTotal)})\n`;
      }
    }

    if (platformStatus === "confirmed") {
      text += `\n📲 Pedido já enviado para a plataforma da pizzaria. Estou confirmando por aqui também, para ter contato direto com a Pizza Bar. Por favor, confirme o recebimento! Obrigado!`;
    } else if (platformStatus === "failed") {
      text += `\n📲 Não consegui confirmar o pedido na plataforma, então estou enviando completo por aqui pelo WhatsApp para garantir que chegue. Por favor, confirme o recebimento! Obrigado!`;
      // Diagnóstico discreto (12/12/2026, pedido #126): sem isto, o
      // código do erro ficava só no modal do cliente e o dono não
      // tinha como repassar a causa. Ex.: [diagnóstico: timeout, 1,2 KB, 3 tentativas]
      if (diagnostic) {
        text += `\n[diagnóstico: ${diagnostic}]`;
      }
    } else {
      text += `\n📲 Envio pelo WhatsApp a pedido do cliente. Por favor, confirme o recebimento do meu pedido! Fico no aguardo por aqui. Obrigado!`;
    }

    return text;
  };

  // Envio MANUAL pelo WhatsApp (rede de segurança quando a plataforma
  // falha e o cliente escolhe ficar no site em vez de ir ao WhatsApp
  // pelo modal pós-envio). Só roda no clique do cliente.
  const handleSendWhatsAppContingency = (orderNumber?: string, diagnostic?: string) => {
    if (cart.length === 0) {
      alert("Seu carrinho está vazio!");
      return;
    }
    if (cartSubtotal < 35.00) {
      alert("O valor mínimo do pedido é de R$ 35,00 (sem contar a taxa de entrega). Adicione mais itens para prosseguir!");
      return;
    }
    if (!clientName.trim() || !phone.trim()) {
      alert("Por favor informe pelo menos o seu Nome e Celular antes de enviar.");
      return;
    }

    const text = diagnostic ? buildWhatsAppOrderText(orderNumber, "failed", diagnostic) : buildWhatsAppOrderText(orderNumber);
    const cleanPhone = getCleanStorePhone();
    const whatsappUrl = `https://wa.me/55${cleanPhone}?text=${encodeURIComponent(text)}`;
    
    // Abre em aba nova, no clique manual. Nunca redireciona esta aba:
    // o cliente não pode perder a tela de acompanhamento.
    try {
      const win = window.open(whatsappUrl, "_blank");
      if (!win || win.closed || typeof win.closed === "undefined") {
        alert("Não foi possível abrir o WhatsApp. Toque no botão novamente.");
      }
    } catch (e) {
      alert("Não foi possível abrir o WhatsApp. Toque no botão novamente.");
    }
  };

  const sendActiveOrderWhatsApp = (order: Order) => {
    const cleanStorePhone = getCleanStorePhone();
    const formattedNum = (val: number) => "R$ " + (val || 0).toFixed(2);
    
    let text = `🍕 *RESUMO DO PEDIDO #${order.orderNumber}* 🍕\n\n`;
    text += `👤 *Cliente:* ${order.address?.clientName || order.clientName || "Cliente"}\n`;
    if (order.address?.phone || (order as any).phone) {
      text += `📞 *Telefone:* ${order.address?.phone || (order as any).phone}\n`;
    }
    text += `📦 *Modalidade:* ${order.orderType === "entrega" ? "🚚 Delivery" : order.orderType === "retirada" ? "🛍️ Retirada no Balcão" : "🍽️ Consumo na Mesa"}\n`;
    
    if (order.orderType === "entrega") {
      text += `📍 *Endereço:* ${order.address?.street || ""}, ${order.address?.number || ""}\n`;
      if (order.address?.neighborhood) text += `🏘️ *Bairro:* ${order.address.neighborhood}\n`;
      if (order.address?.reference) text += `📌 *Referência:* ${order.address.reference}\n`;
    } else if (order.orderType === "mesa") {
      text += `🪑 *Mesa:* ${order.address?.number || "N/A"}\n`;
    }
    
    text += `\n🛒 *ITENS DO PEDIDO:*\n`;
    order.items?.forEach((item, idx) => {
      text += `*${idx + 1}.* ${item.quantity}x `;
      if (item.type === "combo") {
        text += `*${item.comboName}*\n`;
        text += `   ↳ Pizza: ${item.size === "30cm" ? "Média" : "Gigante"} (${item.flavors?.map(f => f.name).join(" / ")})`;
        if (item.selectedDrink) text += `\n   ↳ Bebida: *${item.selectedDrink}*`;
      } else if (item.flavors && item.flavors.length > 0) {
        text += `Pizza ${item.size === "30cm" ? "Média" : "Gigante"} (${item.flavors.map(f => f.name).join(" / ")})`;
      } else {
        text += `${item.menuItem?.name || (item as any).name || ""}`;
      }
      if (item.selectedBorder && item.selectedBorder !== "Sem Borda Recheada") {
        text += `\n   ↳ Borda: *${item.selectedBorder}*`;
      }
      if (item.observations?.trim() || (item as any).observation?.trim()) {
        text += `\n   ↳ Obs: _"${(item.observations || (item as any).observation || "").trim()}"_`;
      }
      text += `\n   Valor: *${formattedNum(item.price * item.quantity)}*\n\n`;
    });
    
    text += `💰 *Subtotal:* ${formattedNum(order.subtotal || order.total)}\n`;
    if (order.deliveryFee) text += `🛵 *Taxa de Entrega:* ${formattedNum(order.deliveryFee)}\n`;
    if (order.discount) text += `🏷️ *Desconto:* -${formattedNum(order.discount)}\n`;
    text += `⭐ *TOTAL DO PEDIDO:* *${formattedNum(order.total)}*\n\n`;
    
    const paymentLabel = order.paymentMethod === "dinheiro" ? "💵 Dinheiro" : order.paymentMethod === "cartao_debito" ? "💳 Cartão de Débito" : order.paymentMethod === "cartao_credito" ? "💳 Cartão de Crédito" : "📱 Pix";
    text += `💳 *Forma de Pagamento:* ${paymentLabel}\n`;
    if (order.changeValue) text += `💵 *Troco para:* R$ ${order.changeValue.toFixed(2)}\n`;
    text += `\n📌 *Confirmação do pedido #${order.orderNumber}. Fico no aguardo da confirmação pelo WhatsApp (${getFormattedStorePhone()}). Obrigado!*`;
    
    const url = `https://wa.me/55${cleanStorePhone}?text=${encodeURIComponent(text)}`;
    window.open(url, "_blank");
  };

  // Submit delivery form
  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    // Anti-clique-duplo: guard síncrono + botão desabilitado já no
    // clique. Sem isso, o cliente toca de novo enquanto o envio
    // demora e cada toque reserva um número no contador.
    if (submitGuardRef.current || isSubmitting || submittedSuccess) return;
    submitGuardRef.current = true;
    setIsSubmitting(true);

    // Validação inline (Fase 2a): as MESMAS regras de antes, na MESMA
    // ordem — mas em vez de um alert() por erro, os erros de campo são
    // reunidos em `fieldErrors` e mostrados embaixo de cada campo, com a
    // tela rolando até o primeiro. Erros que não são de um campo (loja
    // fechada, carrinho vazio, mínimo, fora da área) vão para o banner
    // de erro no topo, que já existe — também sem alert().
    const fieldErrors: Record<string, string> = {};
    const failValidation = (bannerMessage?: string) => {
      // Validação falhou: libera o botão para o cliente corrigir e
      // tentar de novo.
      submitGuardRef.current = false;
      setIsSubmitting(false);
      playSound("error");
      // Erro de validação não é falha da plataforma: sem botão de
      // WhatsApp de emergência junto ao Enviar pedido.
      setFailedOrderWhatsApp(null);
      if (bannerMessage) setClientErrorBanner(bannerMessage);
      setCheckoutErrors(fieldErrors);
      focusFirstCheckoutError(fieldErrors);
      console.timeEnd("envio_pedido");
    };

    if (!isStoreOpen) {
      failValidation("A loja está fechada no momento. Não é possível enviar novos pedidos!");
      return;
    }

    console.time("envio_pedido");
    try {
      console.timeLog("envio_pedido", "1. Clique em Enviar pedido recebido");
    } catch (err) {}
    
    if (cart.length === 0) {
      failValidation("Seu carrinho está vazio!");
      return;
    }

    if (cartSubtotal < 35.00) {
      failValidation("O valor mínimo do pedido na pizzaria é de R$ 35,00 (sem contar a taxa de entrega). Adicione mais itens para prosseguir!");
      return;
    }

    if (!clientName.trim()) {
      fieldErrors.clientName = "Informe o nome.";
    }

    if (!phone.trim()) {
      fieldErrors.phone = "Informe o seu WhatsApp / Celular para envio e confirmação.";
    }

    let cleanPhoneDigits = phone.replace(/\D/g, "");
    // Remove country code +55 if entered
    if (cleanPhoneDigits.startsWith("55") && (cleanPhoneDigits.length === 12 || cleanPhoneDigits.length === 13)) {
      cleanPhoneDigits = cleanPhoneDigits.slice(2);
    }
    // Remove leading 0 (e.g. 041) if entered
    if (cleanPhoneDigits.startsWith("0") && (cleanPhoneDigits.length === 11 || cleanPhoneDigits.length === 12)) {
      cleanPhoneDigits = cleanPhoneDigits.slice(1);
    }

    if (!fieldErrors.phone && (cleanPhoneDigits.length < 10 || cleanPhoneDigits.length > 11)) {
      fieldErrors.phone = "Informe um número de WhatsApp válido com DDD (ex: 41999998888).";
    }
    if (!fieldErrors.phone && /^(\d)\1+$/.test(cleanPhoneDigits)) {
      fieldErrors.phone = "O número de WhatsApp inserido é inválido. Informe um número real.";
    }
    const ddd = parseInt(cleanPhoneDigits.slice(0, 2), 10);
    if (!fieldErrors.phone && (ddd < 11 || ddd > 99)) {
      fieldErrors.phone = "O DDD do WhatsApp informado é inválido. Informe um DDD brasileiro válido (entre 11 e 99).";
    }

    if (Object.keys(fieldErrors).length > 0) {
      failValidation();
      return;
    }

    if (orderType === "entrega") {
      if (isScheduled && !isScheduledTimeValid) {
        failValidation("Atenção: O horário escolhido para agendamento está fora do nosso horário de funcionamento. Por favor, selecione outro horário em que a pizzaria esteja aberta.");
        return;
      }
      if (detectedIsExcluded) {
        failValidation("Desculpe, o endereço inserido está fora da nossa área de entrega! Não é possível enviar o pedido.");
        return;
      }
      if (!selectedNeighborhood) {
        fieldErrors.neighborhood = "Escolha um bairro válido para entrega.";
      }
      if (!street.trim()) {
        fieldErrors.street = "Informe a rua.";
      }
      if (!number.trim()) {
        fieldErrors.number = "Informe o número.";
      }
    } else if (orderType === "mesa") {
      if (!tableNumber.trim()) {
        fieldErrors.tableNumber = "Informe o número da sua mesa.";
      }
    }

    if (Object.keys(fieldErrors).length > 0) {
      failValidation();
      return;
    }

    let changeNum: number | undefined = undefined;
    if (orderType === "entrega" && paymentMethod === "dinheiro" && cashChangeText.trim() !== "") {
      changeNum = parseFloat(cashChangeText.replace(",", "."));
      if (isNaN(changeNum)) {
        changeNum = undefined;
      } else if (changeNum < cartTotal) {
        fieldErrors.cashChange = "O valor de troco não pode ser inferior ao valor total de R$ " + cartTotal.toFixed(2) + ".";
        failValidation();
        return;
      }
    }

    // Validação passou: limpa erros de uma tentativa anterior.
    if (Object.keys(checkoutErrors).length > 0) setCheckoutErrors({});

    // Process creation Order (botão já desabilitado desde o clique)
    let orderConfirmed = false;
    try {
      console.log("[CLIENT ORDER SUBMIT] Enviando pedido para processamento...", { clientName, orderType, cartTotal });

      const combinedCoupons = [
        couponSuccess ? appliedCouponCode.toUpperCase() : null,
        ...selectedAccumulatedCoupons
      ].filter(Boolean).join(" + ");

      // FLUXO (12/12/2026, pedido do dono após testar no celular):
      // 1) o pedido vai PRIMEIRO para a plataforma, com confirmação
      //    real (handleCreateOrder: contador transacional, pedido
      //    enxuto, tentativas, cupom só após confirmação, fila
      //    offline); 2) um modal grande avisa o resultado; 3) em
      //    seguida abre o WhatsApp com o pedido pronto, para contato
      //    direto com a Pizza Bar. O fluxo anterior (ficar na tela
      //    aguardando o aceite, WhatsApp só depois) foi rejeitado no
      //    teste real: demorava, o botão voltava a ficar verde e o
      //    cliente tocava de novo.
      //
      // Captura o texto do WhatsApp a partir do carrinho AGORA, antes
      // de enviar/limpar — depois do sucesso o carrinho é limpo e o
      // texto não poderia mais ser montado. São duas versões (rodapé
      // de confirmado / de falha); o número do pedido entra depois,
      // substituindo o cabeçalho.
      const whatsAppTextConfirmed = buildWhatsAppOrderText(undefined, "confirmed");
      // O texto de falha é reconstruído no caminho de falha, com o
      // diagnóstico da gravação (código/tamanho/tentativas).
      const buildWhatsAppUrl = (baseText: string, orderNumber?: string) => {
        const text = orderNumber
          ? baseText.replace("*NOVO PEDIDO*", `*NOVO PEDIDO #${orderNumber}*`)
          : baseText;
        return `https://wa.me/55${getCleanStorePhone()}?text=${encodeURIComponent(text)}`;
      };
      setFailedOrderWhatsApp(null);
      const createResult = await onCreateOrder({
        items: cart,
        subtotal: cartSubtotal,
        deliveryFee: deliveryFee,
        discount: couponDiscount + scheduledDiscount,
        total: cartTotal,
        couponCode: combinedCoupons || undefined,
        paymentMethod: orderType === "entrega" ? paymentMethod : "dinheiro",
        changeValue: orderType === "entrega" ? changeNum : undefined,
        orderType: orderType,
        // Origem do pedido: modo de exibição do cardápio ativo na hora
        // de fechar o pedido (feed social x cardápio tradicional).
        // O painel mostra o selo "📱 Feed" ou "📖 Cardápio" no cartão.
        orderSource: menuViewMode === "facebook_feed" ? "feed" : "cardapio",
        isScheduled: isScheduled || undefined,
        scheduledDate: isScheduled ? (scheduledDate === "hoje" ? "Hoje" : scheduledDate === "amanha" ? "Amanhã" : "Próximo Dia Útil") : undefined,
        scheduledTime: isScheduled ? scheduledTime : undefined,
        address: {
          clientName: clientName.trim(),
          phone: phone.trim(),
          street: orderType === "retirada" 
            ? "Retirada no Balcão" 
            : orderType === "mesa" 
              ? `Consumo na Mesa ${tableNumber.trim()}` 
              : street.trim(),
          number: orderType === "retirada" 
            ? "N/A" 
            : orderType === "mesa" 
              ? tableNumber.trim() 
              : number.trim(),
          neighborhood: orderType === "retirada" 
            ? "Retirada no Balcão" 
            : orderType === "mesa" 
              ? "Consumo na Mesa" 
              : selectedNeighborhood,
          reference: orderType === "entrega" ? (reference.trim().slice(0, 100) || undefined) : undefined,
        }
      }, true);

      const platformOk = !createResult || createResult.ok !== false;
      const confirmedOrderNum = createResult && typeof createResult === "object" ? createResult.orderNumber : undefined;

      if (!platformOk) {
        // Plataforma falhou: NÃO limpa o carrinho e NÃO finge que
        // gravou. O pedido ficou na fila offline deste aparelho e
        // será reenviado automaticamente enquanto a aba estiver
        // aberta. O modal avisa com honestidade e abre o WhatsApp
        // com o pedido completo (e o número reservado, se houver),
        // para garantir que ele chegue. Se o cliente ficar no site,
        // o botão manual de WhatsApp continua junto ao Enviar.
        playSound("error");
        setFailedOrderWhatsApp({ orderNumber: confirmedOrderNum || undefined, diagnostic: createResult?.diagnostic || createResult?.errorCode || undefined });
        setClientErrorBanner(
          "Não foi possível gravar o pedido na plataforma: " + (createResult?.error || "falha de conexão.") +
          (createResult?.errorCode ? ` (código do erro: ${createResult.errorCode})` : "") +
          " Seu carrinho foi mantido e o envio para a plataforma será tentado novamente automaticamente enquanto esta aba estiver aberta. Vamos abrir o WhatsApp com o seu pedido para garantir que ele chegue à pizzaria."
        );
        setWhatsAppRedirect({
          // Reconstrói o texto de falha agora, com o diagnóstico da
          // gravação (o carrinho ainda está intacto neste caminho).
          url: buildWhatsAppUrl(
            buildWhatsAppOrderText(undefined, "failed", createResult?.diagnostic || createResult?.errorCode || undefined),
            confirmedOrderNum || undefined
          ),
          orderNumber: confirmedOrderNum || undefined,
          platformOk: false,
          errorCode: createResult?.errorCode || undefined,
        });
        console.timeEnd("envio_pedido");
        return;
      }

      console.timeLog("envio_pedido", "6. Pedido criado e confirmado com sucesso!");

      // Clear client structures
      setCart([]);
      setAppliedCouponCode("");
      setCouponSuccess("");
      setSelectedAccumulatedCoupons([]);
      setIsScheduled(false);
      setScheduledDate("");
      setScheduledTime("");
      
      // Auto-save user registration data in localStorage for upcoming orders if preference is true
      if (saveUserDataOnOrder) {
        localStorage.setItem("pizza_saved_clientName", clientName.trim());
        localStorage.setItem("pizza_saved_phone", phone.trim());
        localStorage.setItem("pizza_saved_street", orderType === "entrega" ? street.trim() : "");
        localStorage.setItem("pizza_saved_number", orderType === "entrega" ? number.trim() : "");
        localStorage.setItem("pizza_saved_neighborhood", orderType === "entrega" ? selectedNeighborhood : "");
        localStorage.setItem("pizza_saved_reference", orderType === "entrega" ? reference.trim().slice(0, 100) : "");
        localStorage.setItem("pizza_auto_save_profile", "true");
      }

      setCheckoutErrors({});
      setFailedOrderWhatsApp(null);
      playSound("click");
      // Sucesso: carrinho já limpo acima e botão travado em "PEDIDO
      // ENVIADO" (submittedSuccess) — voltar nesta página não reenvia
      // o mesmo carrinho. O modal avisa que foi para a plataforma e
      // abre o WhatsApp em seguida (contagem de 3 s).
      orderConfirmed = true;
      setSubmittedSuccess({ orderNumber: confirmedOrderNum || undefined });
      setClientSuccessBanner(
        confirmedOrderNum
          ? `✅ Pedido #${confirmedOrderNum} enviado para a plataforma! Abrindo o WhatsApp para você confirmar com a pizzaria...`
          : "✅ Pedido enviado para a plataforma! Abrindo o WhatsApp para você confirmar com a pizzaria..."
      );
      setTimeout(() => setClientSuccessBanner(null), 12000);
      setWhatsAppRedirect({
        url: buildWhatsAppUrl(whatsAppTextConfirmed, confirmedOrderNum || undefined),
        orderNumber: confirmedOrderNum || undefined,
        platformOk: true,
      });
    } catch (err: any) {
      console.error('Erro detalhado no Firebase:', err);
      console.error("[ERRO DETALHADO NO FIREBASE - CLIENTE]", {
        code: err?.code,
        name: err?.name,
        message: err?.message,
        stack: err?.stack,
        raw: err
      });
      playSound("error");
      let errMsg = err instanceof Error ? err.message : String(err);
      
      // Attempt friendly parsing of Firestore/OAuth errors
      if (errMsg.includes("permission-denied") || errMsg.includes("permissions") || err?.code === "permission-denied") {
        errMsg = `[permission-denied] Permissão do banco negada pelo Firestore.`;
      } else if (errMsg.includes("unavailable") || err?.code === "unavailable") {
        errMsg = `[unavailable] O serviço do Firestore está temporariamente indisponível ou sem conexão com a internet.`;
      } else if (errMsg.includes("not-found") || err?.code === "not-found") {
        errMsg = `[not-found] Coleção ou documento não encontrado no Firestore.`;
      } else if (errMsg.includes("resource-exhausted") || err?.code === "resource-exhausted") {
        errMsg = `[resource-exhausted] Cota do Firestore esgotada no projeto.`;
      } else if (errMsg.includes("invalid data") || errMsg.includes("undefined")) {
        errMsg = "Erro de serialização (campos indefinidos). Objeto higienizado pelo sanitizador.";
      }
      
      setFailedOrderWhatsApp({ diagnostic: err?.code || "excecao" });
      setClientErrorBanner("Não foi possível enviar o seu pedido: " + errMsg + (err?.code && !errMsg.includes(err.code) ? ` (código do erro: ${err.code})` : "") + " Seu carrinho foi mantido. Vamos abrir o WhatsApp com o seu pedido para garantir que ele chegue à pizzaria.");
      // Exceção = falha da plataforma: mesmo modal honesto + WhatsApp.
      // O carrinho não foi limpo, então o texto ainda pode ser montado.
      try {
        const failedText = buildWhatsAppOrderText(undefined, "failed", err?.code || "excecao");
        setWhatsAppRedirect({
          url: `https://wa.me/55${getCleanStorePhone()}?text=${encodeURIComponent(failedText)}`,
          platformOk: false,
          errorCode: err?.code || undefined,
        });
      } catch (e) {
        scrollToSubmitError();
      }
    } finally {
      setIsSubmitting(false);
      // Falha/exceção: libera o guard para nova tentativa se o
      // cliente ficar no site. Sucesso: guard continua travado (e o
      // botão em "PEDIDO ENVIADO") até montar um carrinho novo —
      // efeito em cart.length libera os dois.
      if (!orderConfirmed) submitGuardRef.current = false;
      console.timeEnd("envio_pedido");
    }
  };

  // Stepper Visual Helper
  const getStatusStep = (status: string) => {
    switch (status) {
      case "pending": return 1;
      case "preparing": return 2;
      case "delivery": return 3;
      case "completed": return 4;
      default: return 0;
    }
  };

  // Fase 2a — card de produto do cardápio, reutilizado pelas duas seções
  // ("Monte sua pizza" e "Sabores prontos"). Só apresentação: preço,
  // foto, botão e a lógica de adicionar ao carrinho continuam iguais.
  const renderMenuItemCard = (item: MenuItem) => {
                    const isPizza = item.isCustomPizzaMarker || item.isPizzaFlavorCard || isPizzaItem(item);
                    const isDrink = isDrinkItem(item.name, item.categoryId);
                    const isCombo = isComboItem(item);
                    const flavorType = item.flavorType || getFixedPizzaFlavorType(item.name);
                    
                    let basePrice = 41.90;
                    if (flavorType === "tradicional") basePrice = Number(pizzaCategoryPrices?.tradicional30cm ?? 46.90);
                    else if (flavorType === "especial") basePrice = Number(pizzaCategoryPrices?.especial30cm ?? 58.90);
                    else basePrice = Number(pizzaCategoryPrices?.promocional30cm ?? 41.90);

                    const resolvedPrice = item.isCustomPizzaMarker
                      ? item.price
                      : isPizza
                      ? (item.priceStartingAt || item.price30cm || basePrice)
                      : ((item.deliveryPrice !== undefined && item.deliveryPrice > 0) ? item.deliveryPrice : item.price);

                    return (
                      <div 
                        key={item.id} 
                        className={item.isCustomPizzaMarker
                          ? `bg-gradient-to-br from-red-50 via-white to-amber-50 rounded-xl p-3 border-2 border-red-400 flex gap-3 shadow-md transition duration-200 ${
                              !item.isAvailable ? "opacity-60" : "hover:shadow-lg"
                            }`
                          : `bg-white rounded-xl p-3 border border-slate-100 flex gap-3 shadow-xs transition duration-200 ${
                              !item.isAvailable ? "opacity-60" : "hover:border-red-100 hover:shadow-md"
                            }`}
                      >
                        {!isNoImageProduct(item.name, item.id) && item.image && (
                          <img 
                            src={item.image} 
                            alt={item.name} 
                            className={item.isCustomPizzaMarker ? "w-20 h-20 md:w-24 md:h-24 rounded-lg object-cover shrink-0 bg-slate-100 border-2 border-red-200" : "w-16 h-16 md:w-20 md:h-20 rounded-lg object-cover shrink-0 bg-slate-100 border border-slate-100"} 
                            referrerPolicy="no-referrer" 
                            onError={(e) => {
                              const target = e.currentTarget;
                              if (!target.src.includes("pizzabar_logo")) {
                                target.src = "/pizzabar_logo.webp";
                              }
                            }}
                          />
                        )}
                        
                        <div className="flex-grow flex flex-col justify-between min-w-0">
                          <div>
                            <div className="flex justify-between items-start gap-1">
                              <h4 className="font-bold text-xs md:text-sm text-slate-900 leading-tight truncate">{formatDisplayName(item.name, item.categoryId)}</h4>
                              <span className="text-red-600 font-extrabold text-xs md:text-sm whitespace-nowrap">
                                {isPizza ? "A partir de " : ""}R$ {resolvedPrice.toFixed(2)}
                              </span>
                            </div>
                            {!isPizza && item.description && (
                              <p className="text-xs text-slate-400 line-clamp-2 mt-1 leading-snug">
                                {item.description}
                              </p>
                            )}
                          </div>

                          <div className="flex justify-between items-center pt-2 border-t border-slate-50 mt-1.5">
                            <span className="text-xs md:text-xs bg-slate-100 text-slate-500 font-bold uppercase rounded px-1.5 py-0.5">
                              {isPizza 
                                ? (flavorType ? flavorType.toUpperCase() : "PIZZA") 
                                : isDrink 
                                ? (categories.find(c => c.id === item.categoryId)?.name || "Bebida") 
                                : (categories.find(c => c.id === item.categoryId)?.name || "Combo")}
                            </span>

                            {item.isAvailable ? (
                              <button
                                onClick={() => handleQuickAddSingle(item)}
                                className={`${
                                  isPizza
                                    ? "bg-red-600 hover:bg-red-700 text-white border-red-600" 
                                    : "bg-red-50 hover:bg-red-100 text-red-600 border-red-100"
                                } font-bold rounded-lg border transition duration-150 cursor-pointer flex items-center gap-1 shadow-xs min-h-[44px] {item.isCustomPizzaMarker ? "text-sm px-4 py-2.5" : "text-xs md:text-xs px-2.5 py-1"}`}
                              >
                                {isPizza ? (
                                  <>
                                    <Pizza className="w-3.5 h-3.5 animate-pulse" /> {item.isCustomPizzaMarker ? "Montar Pizza" : "Pedir Sabor"}
                                  </>
                                ) : (
                                  <>
                                    <Plus className="w-3 h-3" /> Adicionar
                                  </>
                                )}
                              </button>
                            ) : (
                              <span className="text-xs text-slate-400 font-bold bg-slate-100 p-1.5 rounded">
                                ⏸️ Esgotado / Pausado
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
  };

  return (
    <div id="customer-view-container" translate="no" className="notranslate flex flex-col bg-slate-50 min-h-screen w-full max-w-5xl mx-auto md:rounded-2xl md:my-6 overflow-hidden md:border border-slate-200 md:shadow-2xl font-sans text-slate-800">
      
      {/* GORGEOUS IN-APP FLOATING TOASTS */}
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
              <p className="font-bold uppercase tracking-wider mb-0.5 text-xs text-slate-400">
                {t.type === "success" ? "✨ Notificação" : t.type === "warning" ? "⚠️ Alerta" : "ℹ️ Informativo"}
              </p>
              <p className="leading-relaxed whitespace-pre-line text-xs font-medium">{t.message}</p>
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
      
      {/* Customer Responsive Header styled as Pizza Bar Web — FASE 1 UX:
          cabeçalho compacto para o cardápio aparecer sem rolar muito:
          logo 48px no celular / 56px no desktop, título menor, só
          Meus Cupons e Meu Cadastro no header (Som e Alertas e o selo
          PIZZA PLAYGROUND saíram daqui). */}
      <div className="bg-gradient-to-r from-red-700 via-red-600 to-orange-600 text-white p-3 md:p-4 shrink-0 shadow-md">
        <div className="max-w-4xl mx-auto flex justify-between items-center gap-2">
          <div className="flex items-center gap-2.5">
            <PizzaBarLogo className="w-12 h-12 md:w-14 md:h-14 hover:scale-105 transition-all duration-300 transform drop-shadow-[0_6px_15px_rgba(0,0,0,0.45)] select-none z-20" />
            <div>
              <h2 className="font-lilita text-xl md:text-2xl text-yellow-300 tracking-wide uppercase drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)]">
                PIZZA BAR CURITIBA
              </h2>
              <p className="text-xs text-red-50 tracking-wider font-extrabold uppercase">
                🍕 CARDÁPIO DIGITAL & DELIVERY
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap justify-end">
            <button
              onClick={() => {
                playSound("click");
                setIsCouponsModalOpen(true);
              }}
              className="bg-yellow-400 hover:bg-yellow-500 hover:scale-105 transform text-slate-900 font-extrabold text-xs px-3.5 py-2 rounded-xl transition-all flex items-center gap-1 shadow-sm cursor-pointer shrink-0"
            >
              🏷️ Meus Cupons
            </button>
            <button 
              onClick={() => {
                playSound("click");
                setIsProfileModalOpen(true);
              }}
              className="bg-black/25 hover:bg-black/45 hover:scale-105 transform text-white font-black text-xs px-3.5 py-2 rounded-xl transition-all flex items-center gap-1 border border-white/10 shadow-sm cursor-pointer shrink-0"
            >
              👤 Meu Cadastro
            </button>
          </div>
        </div>

        {/* Dynamic header fast info bar — enxuta: endereço, tempos e status */}
        <div className="max-w-4xl mx-auto bg-black/15 p-2 rounded-xl flex flex-col sm:flex-row sm:items-center sm:justify-between text-xs mt-2 gap-2">
          <div className="flex flex-col gap-1 text-left">
            <div className="flex flex-wrap items-center gap-2 font-medium text-yellow-100">
              <span>⭐ 4.9 • 📍 Av. Trajano Reis 289</span>
              <span className="hidden sm:inline text-white/35">•</span>
              <span className="text-white">Entrega: <strong className="text-yellow-300 font-extrabold">{deliveryTimeEstimate}</strong></span>
              <span className="hidden sm:inline text-white/35">•</span>
              <span className="text-white">Retirada: <strong className="text-yellow-300 font-extrabold">{preparationTimeEstimate}</strong></span>
            </div>
          </div>
          
          <div className="flex flex-col sm:items-end gap-1.5 self-start sm:self-auto">
            <div className="flex flex-wrap gap-1.5 items-center justify-start sm:justify-end">
              {/* Unified Store Status Indicator */}
              <span className={`text-xs px-3 py-1 rounded-full font-black uppercase shrink-0 text-center text-white flex items-center gap-1.5 shadow-md border ${
                isStoreOpen && (isDeliveryOpen || isBalcaoOpen)
                  ? "bg-emerald-950 border-emerald-600/50 text-emerald-200"
                  : "bg-red-950 border-red-600/50 text-red-200"
              }`}>
                {isStoreOpen && (isDeliveryOpen || isBalcaoOpen) ? "🟢 LOJA ABERTA" : "🔒 LOJA FECHADA"}
                <span className="relative flex h-2.5 w-2.5">
                  <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${
                    isStoreOpen && (isDeliveryOpen || isBalcaoOpen) ? "bg-green-400" : "bg-red-400"
                  } opacity-75`}></span>
                  <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                    isStoreOpen && (isDeliveryOpen || isBalcaoOpen) ? "bg-green-500 border border-green-300 shadow-[0_0_10px_#22c55e]" : "bg-red-500 border border-red-300 shadow-[0_0_10px_#ef4444]"
                  }`}></span>
                </span>
              </span>
            </div>
            
            {/* Hover Tooltip/Dropdown for Business Hours */}
            <div 
              className="relative self-start sm:self-auto"
              onMouseEnter={() => setShowHoursHover(true)}
              onMouseLeave={() => setShowHoursHover(false)}
            >
              <button 
                type="button"
                className="text-xs text-yellow-300 font-black underline flex items-center gap-1 cursor-pointer hover:text-white transition-colors uppercase tracking-wider bg-transparent border-none p-0 outline-none"
              >
                <Info className="w-3 h-3" /> Mais Informações
              </button>
              
              {showHoursHover && (
                <div className="absolute right-0 sm:right-0 mt-2 w-72 bg-slate-950/95 border border-slate-800 p-3 rounded-xl shadow-2xl z-50 text-xs text-white font-sans space-y-2 animate-fade-in backdrop-blur-sm">
                  <div className="flex items-center gap-2 border-b border-slate-800 pb-1">
                    <span className="text-xs">🍕</span>
                    <h5 className="font-extrabold uppercase text-xs text-yellow-300 tracking-wide font-mono">Horários de Funcionamento</h5>
                  </div>
                  
                  <div className="space-y-1 font-mono text-xs">
                    {[
                      { index: 1, label: "Seg" },
                      { index: 2, label: "Ter" },
                      { index: 3, label: "Qua" },
                      { index: 4, label: "Qui" },
                      { index: 5, label: "Sex" },
                      { index: 6, label: "Sáb" },
                      { index: 0, label: "Dom" },
                    ].map(d => {
                      const dS = deliverySchedule[d.index] || { status: "open", openTime: "18:00", closeTime: "23:59" };
                      const bS = balcaoSchedule[d.index] || { status: "open", openTime: "18:00", closeTime: "23:59" };
                      
                      return (
                        <div key={`info-day-${d.index}`} className="flex justify-between items-center gap-2 border-b border-slate-900/40 pb-0.5 last:border-none">
                          <span className="text-slate-400 font-bold w-8">{d.label}</span>
                          
                          <div className="flex items-center gap-1.5 shrink-0 text-xs">
                            <span className="text-sky-400 w-24 text-right">
                              {dS.status === "open" ? `🛵 ${dS.openTime}-${dS.closeTime}` : dS.status === "never" ? "🛵 Nunca" : "🛵 Fechada"}
                            </span>
                            <span className="text-slate-600 font-light">|</span>
                            <span className="text-orange-400 w-24 text-left">
                              {bS.status === "open" ? `🏪 ${bS.openTime}-${bS.closeTime}` : bS.status === "never" ? "🏪 Nunca" : "🏪 Fechada"}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  
                  <p className="text-xs text-slate-400 italic text-center font-sans">Pediu, assou, chegou! 🍕✨</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* FASE 1 UX — Stepper fixo de 4 passos (só visual, derivado de
          view + pedido ativo; não cria estado de navegação nem muda
          o fluxo): 1 Cardápio • 2 Carrinho • 3 Dados e envio •
          4 Acompanhamento. Padrão iFood de progresso do pedido. */}
      <div className="bg-white border-b border-slate-200 shrink-0" aria-label="Progresso do pedido">
        <div className="max-w-4xl mx-auto px-4 py-2 flex items-center gap-1">
          {([
            { n: 1, label: "Cardápio", active: view === "browse" && !activeOrder, done: view !== "browse" || !!activeOrder },
            { n: 2, label: "Carrinho", active: view === "cart", done: view === "checkout" || !!activeOrder },
            { n: 3, label: "Dados e envio", active: view === "checkout", done: !!activeOrder },
            { n: 4, label: "Acompanhamento", active: !!activeOrder, done: false },
          ] as const).map((step, idx) => (
            <div key={step.n} className="flex items-center gap-1 flex-1 min-w-0 last:flex-none">
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                  step.active
                    ? "bg-red-600 text-white"
                    : step.done
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-200 text-slate-500"
                }`}
              >
                {step.done && !step.active ? "✓" : step.n}
              </span>
              <span
                className={`text-xs font-bold truncate ${
                  step.active ? "text-red-600" : step.done ? "text-emerald-700" : "text-slate-400"
                }`}
              >
                {step.label}
              </span>
              {idx < 3 && <span className="flex-1 h-0.5 bg-slate-200 min-w-2 mx-1" />}
            </div>
          ))}
        </div>
      </div>

      {/* BODY CONTEXTS OVERFLOWABLE */}
      <div className="flex-grow p-4 md:p-6 overflow-y-auto space-y-4 max-w-4xl mx-auto w-full relative">
        
        {/* On-screen floating warning/error toast notifications */}
        {clientErrorBanner && (
          <div id="aviso-erro-pedido" className="bg-red-50 border border-red-500/40 text-red-950 p-4 rounded-2xl shadow-xl flex items-start gap-3 animate-fade-in relative z-[60]">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div className="flex-grow space-y-2">
              <h4 className="font-extrabold text-xs text-red-900 uppercase tracking-tight">Aviso de Comunicação do Pedido</h4>
              <p className="text-xs font-medium leading-normal">{clientErrorBanner}</p>
              {failedOrderWhatsApp && cart.length > 0 && (
                <div className="bg-white/90 p-3 rounded-xl border border-red-200 text-xs leading-relaxed text-slate-800 space-y-2 shadow-sm">
                  <p>
                    📲 <strong>Fique tranquilo(a)!</strong> Se preferir, você pode enviar o pedido completo diretamente para o WhatsApp da pizzaria <strong>(41) 3233-8581</strong> tocando no botão abaixo.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      playSound("click");
                      handleSendWhatsAppContingency(failedOrderWhatsApp.orderNumber, failedOrderWhatsApp.diagnostic);
                    }}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white font-black text-xs py-2.5 px-3 rounded-xl shadow transition cursor-pointer flex items-center justify-center gap-2 uppercase tracking-wide border border-emerald-500/30 min-h-[44px]"
                  >
                    <span className="text-sm">💬</span> Enviar pelo WhatsApp{failedOrderWhatsApp.orderNumber ? ` (pedido #${failedOrderWhatsApp.orderNumber})` : ""}
                  </button>
                </div>
              )}
            </div>
            <button
              onClick={() => { playSound("click"); setClientErrorBanner(null); setFailedOrderWhatsApp(null); }}
              className="p-1 hover:bg-red-100 rounded-lg text-red-800 shrink-0 cursor-pointer transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {clientSuccessBanner && (
          <div className="bg-emerald-50 border border-emerald-550/35 text-emerald-950 p-4 rounded-2xl shadow-xl flex items-start gap-3 animate-fade-in relative z-[60]">
            <Check className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div className="flex-grow space-y-1">
              <h4 className="font-extrabold text-sm text-emerald-900 uppercase tracking-tight">Pedido enviado!</h4>
              <p className="text-sm font-semibold leading-normal">{clientSuccessBanner}</p>
            </div>
            <button 
              onClick={() => { playSound("click"); setClientSuccessBanner(null); }}
              className="p-1 hover:bg-emerald-100 rounded-lg text-emerald-800 shrink-0 cursor-pointer transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* ATALHO E NAVEGAÇÃO RÁPIDA QUANDO ESTÁ MONTANDO PEDIDO */}
        {cart.length > 0 && (
          <div className="bg-slate-900 border border-slate-800 text-slate-100 p-3.5 rounded-2xl shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-in">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-red-600 text-white flex items-center justify-center font-black text-sm relative shrink-0 shadow-sm">
                🛒
                <span className="absolute -top-1.5 -right-1.5 bg-yellow-400 text-slate-950 text-xs h-4.5 w-4.5 rounded-full flex items-center justify-center font-black shadow">
                  {cart.reduce((sum, item) => sum + item.quantity, 0)}
                </span>
              </div>
              <div>
                <h4 className="font-extrabold text-xs text-yellow-300 uppercase tracking-wide">
                  Seu carrinho
                </h4>
                <p className="text-xs text-slate-300 font-medium">
                  Subtotal: <strong className="text-emerald-400 font-mono font-bold">R$ {cartSubtotal.toFixed(2)}</strong>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {view === "browse" ? (
                <button
                  type="button"
                  onClick={() => { playSound("click"); setView("cart"); }}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-3.5 py-2 rounded-xl transition cursor-pointer flex items-center gap-1.5 shadow-md min-h-[44px]"
                >
                  🛒 Ver carrinho (R$ {cartSubtotal.toFixed(2)}) ➔
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => { playSound("click"); setView("browse"); }}
                  className="bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs px-3.5 py-2 rounded-xl transition cursor-pointer flex items-center gap-1.5 min-h-[44px]"
                >
                  👈 Continuar Pedindo / Cardápio
                </button>
              )}
            </div>
          </div>
        )}

        {/* VIEW MONITOR: ACTIVE LIVE ORDER TRACKING BANNER CARD */}
        {activeOrder && (
          <div className="space-y-3" id="acompanhamento-pedido">
            {activeOrder.status === "cancelled" ? (
              <div className="bg-red-50 border-2 border-red-500 rounded-2xl p-4 shadow-xl flex flex-col gap-3 animate-fade-in relative z-50">
                <div className="flex items-start gap-3">
                  <span className="text-2xl shrink-0">🚨</span>
                  <div className="flex-grow space-y-1">
                    <h4 className="font-extrabold text-sm text-red-700 uppercase tracking-tight">PEDIDO CANCELADO</h4>
                    <p className="text-xs font-semibold text-slate-800">
                      O seu pedido <strong className="text-red-700">#{activeOrder.orderNumber}</strong> foi cancelado.
                    </p>
                    <div className="mt-2 bg-red-100/80 border border-red-200 p-3 rounded-xl">
                      <span className="block text-xs text-red-600 font-extrabold uppercase tracking-wider">Motivo Informado:</span>
                      <span className="text-xs font-black text-red-900 block mt-0.5 uppercase">
                        {activeOrder.cancelReason || "Solicitado pela pizzaria ou cliente"}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex justify-end pt-1">
                  <button 
                    onClick={() => handleCloseActiveOrderTracking(activeOrder.id)}
                    className="bg-red-600 hover:bg-red-700 text-white font-bold text-xs uppercase tracking-wider px-4 py-2 rounded-lg cursor-pointer transition shadow-sm"
                  >
                    Ciente / Fazer Novo Pedido
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-gradient-to-r from-red-600 to-orange-500 text-white p-3.5 rounded-xl shadow-md space-y-2 relative overflow-hidden">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="bg-yellow-400 text-red-950 text-xs font-black px-1.5 py-0.3 rounded-full uppercase block w-fit animate-bounce mb-1">AO VIVO</span>
                    <h3 className="font-black text-base">Acompanhe o Pedido #{activeOrder.orderNumber}!</h3>
                    
                    {/* Highlighted Order Type Badge */}
                    <div className="mt-1.5">
                      {(() => {
                        const isRet = activeOrder.orderType === "retirada" || activeOrder.address?.neighborhood?.toLowerCase().includes("retirada") || activeOrder.address?.street?.toLowerCase().includes("retirada");
                        const isMes = activeOrder.orderType === "mesa" || activeOrder.address?.neighborhood?.toLowerCase().includes("mesa") || activeOrder.address?.street?.toLowerCase().includes("mesa");
                        if (isRet) {
                          return <span className="bg-amber-100 text-amber-950 font-extrabold text-xs px-2 py-0.5 rounded border border-amber-350 uppercase tracking-wider inline-flex items-center gap-1">🏪 Retirada no Balcão</span>;
                        } else if (isMes) {
                          const tableText = activeOrder.address?.number && activeOrder.address?.number !== "N/A" ? `Mesa ${activeOrder.address?.number}` : "Consumo Local";
                          return <span className="bg-teal-100 text-teal-950 font-extrabold text-xs px-2 py-0.5 rounded border border-teal-350 uppercase tracking-wider inline-flex items-center gap-1">🍽️ {tableText}</span>;
                        } else {
                          return (
                            <div className="flex flex-col gap-1">
                              <span className="bg-blue-100 text-blue-950 font-extrabold text-xs px-2 py-0.5 rounded border border-blue-350 uppercase tracking-wider inline-flex items-center gap-1 w-fit">🏍️ Entrega no Endereço</span>
                              {activeOrder.isScheduled && (
                                <span className="bg-sky-100 text-sky-950 font-extrabold text-xs px-2 py-0.5 rounded border border-sky-350 uppercase tracking-wider inline-flex items-center gap-1 w-fit animate-pulse">📅 Preparo Agendado: {activeOrder.scheduledDate} às {activeOrder.scheduledTime}</span>
                              )}
                            </div>
                          );
                        }
                      })()}
                    </div>
                  </div>
                  <div className="flex flex-col items-end text-right">
                    <span className="text-xs bg-black/20 px-1.5 py-0.5 rounded font-mono">
                      {routeStats ? `Tempo Estimado (GPS): ~${routeStats.timeRemainingMin} min` : deliveryTimeEstimate}
                    </span>
                  </div>
                </div>

                <div className="bg-black/35 border border-yellow-300/40 rounded-xl p-3 text-center shadow-inner">
                  <p className="text-base sm:text-lg font-black leading-snug text-yellow-50">
                    {activeOrder.status === "pending" && "⏳ Pedido enviado! Aguardando a pizzaria aceitar..."}
                    {activeOrder.status === "preparing" && "✅ Pedido aceito! Chegou na pizzaria e já está em preparação 🔥"}
                    {activeOrder.status === "delivery" && "🏍️ Pedido a caminho! O motoboy já saiu para entrega 🍕"}
                    {activeOrder.status === "completed" && "🎉 Pedido entregue / concluído com sucesso!"}
                  </p>
                  {activeOrder.status === "pending" && (
                    <p className="text-xs text-yellow-100 mt-1">
                      Fique nesta tela: assim que a pizzaria aceitar, o aviso aparece aqui na hora.
                    </p>
                  )}
                </div>

                {/* WhatsApp SÓ depois do aceite: enquanto pending, nenhum
                    botão de WhatsApp no acompanhamento — só o texto discreto. */}
                {activeOrder.status === "pending" && (
                  <p className="text-xs text-yellow-100/90 text-center">
                    Após o aceite, você poderá enviar também pelo WhatsApp, se quiser.
                  </p>
                )}

                {/* Depois do aceite (preparing em diante): botão manual
                    "Enviar também pelo WhatsApp". */}
                {(activeOrder.status === "preparing" || activeOrder.status === "delivery" || activeOrder.status === "completed") && (
                  <button
                    type="button"
                    onClick={() => {
                      playSound("click");
                      sendActiveOrderWhatsApp(activeOrder);
                    }}
                    className="w-full bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white font-extrabold text-xs py-2.5 px-3 rounded-lg shadow transition cursor-pointer flex items-center justify-center gap-2 uppercase tracking-wide border border-emerald-400/50 min-h-[44px]"
                  >
                    <span className="text-sm">📲</span> Enviar também pelo WhatsApp
                  </button>
                )}

                {/* Stepper bar */}
                <div className="relative flex items-center justify-between w-full mt-2 pt-1 px-1.5 font-sans">
                  <div className="absolute left-1 right-2.5 top-3.5 h-0.5 bg-white/20 -z-0"></div>
                  <div 
                    className="absolute left-1 top-3.5 h-0.5 bg-yellow-300 transition-all duration-300 -z-0"
                    style={{ width: `${((getStatusStep(activeOrder.status) - 1) / 3) * 100}%` }}
                  ></div>
                  <div className="flex flex-col items-center relative z-10 text-xs">
                    <div className={`w-5 h-5 rounded-full flex items-center justify-center font-bold ${getStatusStep(activeOrder.status) >= 1 ? "bg-yellow-400 text-red-900" : "bg-white/20 text-white"}`}>1</div>
                    <span className="text-yellow-100 font-bold mt-0.5 scale-90">Na Fila</span>
                  </div>
                  <div className="flex flex-col items-center relative z-10 text-xs">
                    <div className={`w-5 h-5 rounded-full flex items-center justify-center font-bold ${getStatusStep(activeOrder.status) >= 2 ? "bg-yellow-400 text-red-900" : "bg-white/20 text-white"}`}>2</div>
                    <span className="text-yellow-100 font-bold mt-0.5 scale-90 font-mono">Produção</span>
                  </div>
                  <div className="flex flex-col items-center relative z-10 text-xs">
                    <div className={`w-5 h-5 rounded-full flex items-center justify-center font-bold ${getStatusStep(activeOrder.status) >= 3 ? "bg-yellow-400 text-red-900" : "bg-white/20 text-white"}`}>3</div>
                    <span className="text-yellow-100 font-bold mt-0.5 scale-90">Entrega</span>
                  </div>
                  <div className="flex flex-col items-center relative z-10 text-xs">
                    <div className={`w-5 h-5 rounded-full flex items-center justify-center font-bold ${getStatusStep(activeOrder.status) >= 4 ? "bg-yellow-400 text-red-900" : "bg-white/20 text-white"}`}>✓</div>
                    <span className="text-yellow-100 font-bold mt-0.5 scale-90 font-mono">Pronto</span>
                  </div>
                </div>

                <div className="flex justify-between items-center text-xs border-t border-white/20 pt-1.5 mt-2 font-sans">
                  <span>Bairro: {activeOrder.address?.neighborhood || "Consumo Local"}</span>
                  {(activeOrder.status as string) === "completed" || (activeOrder.status as string) === "cancelled" ? (
                    <button
                      onClick={() => handleCloseActiveOrderTracking(activeOrder.id)}
                      className="bg-yellow-400 hover:bg-yellow-500 text-red-950 font-black px-3 py-1 rounded cursor-pointer uppercase tracking-tight text-xs shadow-sm"
                    >
                      ✓ Fechar e Fazer Novo Pedido
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleCloseActiveOrderTracking(activeOrder.id)}
                        className="bg-yellow-400 hover:bg-yellow-500 text-red-950 font-black px-2.5 py-0.5 rounded cursor-pointer uppercase tracking-tight text-xs shadow-sm"
                        title="Fechar acompanhamento e fazer um novo pedido"
                      >
                        + Novo Pedido
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (safeConfirm("Deseja pedir o cancelamento deste pedido feito?")) {
                            onCancelActiveOrder(activeOrder.id);
                          }
                        }}
                        className="bg-black/25 hover:bg-black/40 text-white px-2 py-0.5 rounded cursor-pointer text-xs"
                      >
                        Cancelar
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* DETALHES DO PEDIDO REALIZADO */}
            <div className="bg-slate-900 border border-slate-800 text-slate-100 p-3.5 rounded-xl space-y-2 text-xs">
              <div className="flex justify-between items-center border-b border-slate-800 pb-2">
                <h4 className="text-xs font-black uppercase text-yellow-300 flex items-center gap-1.5">
                  📋 Resumo do que Você Pediu
                </h4>
                <span className="font-mono text-xs font-extrabold text-emerald-400">Total: R$ {Number(activeOrder.total || 0).toFixed(2)}</span>
              </div>
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {activeOrder.items?.map((item, idx) => (
                  <div key={idx} className="bg-slate-950 p-2 rounded-lg border border-slate-850 flex justify-between items-start text-xs">
                    <div>
                      <p className="font-extrabold text-slate-100">
                        {item.quantity}x {item.type === "combo" ? item.comboName : (item.flavors?.length ? `Pizza ${item.size === "30cm" ? "Média" : "Gigante"} (${item.flavors.map(f => f.name).join(" / ")})` : (item.menuItem?.name || item.name))}
                      </p>
                      {item.selectedBorder && item.selectedBorder !== "Sem Borda Recheada" && (
                        <p className="text-xs text-amber-400">↳ Borda: {item.selectedBorder}</p>
                      )}
                      {item.selectedDrink && (
                        <p className="text-xs text-sky-400">↳ Bebida: {item.selectedDrink}</p>
                      )}
                      {(item.observations || item.observation) && (
                        <p className="text-xs text-slate-400 italic">Obs: {item.observations || item.observation}</p>
                      )}
                    </div>
                    <span className="font-mono font-bold text-slate-300">R$ {(Number(item.price || 0) * Number(item.quantity || 1)).toFixed(2)}</span>
                  </div>
                ))}
              </div>
              <div className="pt-2 border-t border-slate-800 flex flex-col gap-2 text-xs text-slate-400">
                <div className="flex flex-wrap justify-between items-center">
                  <span>Pagamento: <strong className="text-slate-200">{activeOrder.paymentMethod === "dinheiro" ? "Dinheiro" : activeOrder.paymentMethod === "cartao_debito" ? "Débito" : activeOrder.paymentMethod === "cartao_credito" ? "Crédito" : "Pix"}</strong></span>
                  <span>Cliente: <strong className="text-slate-200">{activeOrder.address?.clientName || activeOrder.clientName || "Não informado"}</strong></span>
                </div>
                {(activeOrder.status === "preparing" || activeOrder.status === "delivery" || activeOrder.status === "completed") && (
                  <button
                    type="button"
                    onClick={() => {
                      playSound("click");
                      sendActiveOrderWhatsApp(activeOrder);
                    }}
                    className="w-full bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white font-black text-xs py-2 px-3 rounded-lg shadow transition cursor-pointer flex items-center justify-center gap-2 uppercase tracking-wide border border-emerald-400/40 mt-1 min-h-[44px]"
                  >
                    <span className="text-sm">📲</span> Enviar também pelo WhatsApp
                  </button>
                )}
              </div>
            </div>

            {/* GPS ROTA BOX */}
            {activeOrder.status === "delivery" && routeStats && (
              <div className="bg-slate-900 border border-slate-800 text-slate-100 p-3.5 rounded-xl space-y-2">
                <div className="flex justify-between items-center">
                  <h4 className="text-xs font-black uppercase text-green-400 flex items-center gap-1">🗺️ Trajeto do Motoboy (GPS)</h4>
                  <span className="text-xs text-slate-400 font-mono">Acelerando pela Cidade</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-center">
                  <div className="bg-slate-950 p-2 rounded-lg border border-slate-850">
                    <p className="text-xs uppercase text-slate-500 font-bold">Distância Restante</p>
                    <p className="text-sm font-black text-white">{routeStats.distanceKm.toFixed(1)} km</p>
                  </div>
                  <div className="bg-slate-950 p-2 rounded-lg border border-slate-850 animate-pulse">
                    <p className="text-xs uppercase text-slate-500 font-bold">Tempo até sua casa</p>
                    <p className="text-sm font-black text-green-400">~ {routeStats.timeRemainingMin} min</p>
                  </div>
                </div>
                <p className="text-xs text-slate-400 leading-snug">
                  🛵 O motoboy está se movimentando com sua pizza. Os tempos de entrega mudam de acordo com o GPS do entregador!
                </p>
              </div>
            )}

            {/* CENTRAL DE CHAT EM TEMPO REAL CLIENTE */}
            <div className="bg-slate-900 border border-slate-800 text-slate-100 p-3.5 rounded-xl space-y-3">
              <div className="flex justify-between items-center border-b border-slate-800 pb-2">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4 text-red-500" /> Central de Atendimento & Conversas
                </h4>
                <span className="h-2.5 w-2.5 rounded-full bg-green-500 animate-pulse"></span>
              </div>

              {/* Chat tabs */}
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-950 rounded-lg border border-slate-850 text-xs text-center">
                <button
                  type="button"
                  onClick={() => { playSound("click"); setClientChatTab("admin"); }}
                  className={`py-1.5 rounded-md font-bold transition cursor-pointer ${
                    clientChatTab === "admin" 
                      ? "bg-slate-800 text-white shadow" 
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  🏢 Conversar com a Loja
                </button>
                <button
                  type="button"
                  onClick={() => { playSound("click"); setClientChatTab("motoboy"); }}
                  className={`py-1.5 rounded-md font-bold transition cursor-pointer ${
                    clientChatTab === "motoboy" 
                      ? "bg-slate-800 text-white shadow" 
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  🏍️ Conversar com o Motoboy
                </button>
              </div>

              {/* Chat tab body */}
              {clientChatTab === "admin" ? (
                // ================== STORE CHAT TAB ==================
                <div className="space-y-2.5">
                  {activeOrder.status === "completed" || activeOrder.status === "cancelled" ? (
                    <div className="bg-red-950/40 border border-red-900/40 p-3 rounded-lg text-slate-300 text-xs leading-relaxed">
                      <p className="font-bold text-red-500 mb-0.5">🔒 Chat Encerrado (Pedido Resolvido)</p>
                      Como o seu pedido já foi finalizado ou cancelado, o chat interno do aplicativo não funciona mais. Caso precise de qualquer suporte adicional, fale conosco agora mesmo pelo nosso WhatsApp!
                      <div className="mt-2 text-center">
                        <a 
                          href={`https://wa.me/55${(printSettings?.storeWhatsApp && !printSettings.storeWhatsApp.includes("9123") ? printSettings.storeWhatsApp.replace(/\D/g, "") : "4132338581")}`} 
                          target="_blank" 
                          referrerPolicy="no-referrer"
                          className="inline-block bg-green-600 hover:bg-green-700 text-white font-extrabold rounded px-3 py-1.5 text-xs uppercase tracking-wider transition cursor-pointer"
                        >
                          Chamar no WhatsApp (41) 3233-8581 ➔
                        </a>
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* Messages container list */}
                      <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1 scrollbar-thin text-xs flex flex-col">
                        {!activeOrder.chatMessages || activeOrder.chatMessages.filter(m => m.sender === "admin" || (m.sender === "client" && m.to === "admin")).length === 0 ? (
                          <p className="text-slate-500 italic text-xs text-center py-5">
                            Inicie uma conversa com o suporte da Loja caso precise de ajuda.
                          </p>
                        ) : (
                          activeOrder.chatMessages
                            .filter(m => (m.sender === "admin" && m.to !== "motoboy") || (m.sender === "client" && m.to === "admin"))
                            .map(msg => {
                              const isMe = msg.sender === "client";
                              return (
                                <div key={msg.id} className={`flex flex-col ${isMe ? "items-end" : "items-start"} mb-1`}>
                                  <div className={`p-2 rounded-xl max-w-[85%] leading-normal ${
                                    isMe ? "bg-red-600 text-white font-extrabold" : "bg-slate-800 text-slate-100"
                                  }`}>
                                    <p className="font-bold text-xs opacity-75 mb-0.5">{isMe ? "Você (Cliente)" : "Loja (Atendimento)"}</p>
                                    <p className="whitespace-pre-wrap">{msg.text}</p>
                                  </div>
                                  <span className="text-xs text-slate-500 font-mono mt-0.5">
                                    {new Date(msg.timestamp).toLocaleTimeString("pt-BR", {hour: '2-digit', minute: '2-digit'})}
                                  </span>
                                </div>
                              );
                            })
                        )}
                      </div>

                      {/* Message typing flow */}
                      <div className="flex gap-1.5 pt-1.5 border-t border-slate-800">
                        <input
                          type="text"
                          id="client-msg-to-admin"
                          placeholder="Falar com o gerente do Pizza Bar..."
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && e.currentTarget.value.trim() && onSendOrderChatMessage) {
                              onSendOrderChatMessage(activeOrder.id, "client", e.currentTarget.value.trim(), "admin");
                              e.currentTarget.value = "";
                              playSound("click");
                            }
                          }}
                          className="chat-input flex-grow bg-slate-950 text-slate-100 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs outline-none focus:border-red-500"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const inp = document.getElementById("client-msg-to-admin") as HTMLInputElement;
                            if (inp && inp.value.trim() && onSendOrderChatMessage) {
                              onSendOrderChatMessage(activeOrder.id, "client", inp.value.trim(), "admin");
                              inp.value = "";
                              playSound("click");
                            }
                          }}
                          className="bg-red-600 hover:bg-red-500 text-white font-black text-xs px-3 rounded-lg transition cursor-pointer"
                        >
                          Enviar
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ) : (
                // ================== MOTOBOY CHAT TAB ==================
                <div className="space-y-2.5">
                  {activeOrder.status === "completed" || activeOrder.status === "cancelled" ? (
                    // BLOCK CHAT RECIPIENT ON TRANSIT FINISHED (WhatsApp only)
                    <div className="bg-red-950/40 border border-red-900/40 p-3 rounded-lg text-slate-300 text-xs leading-relaxed">
                      <p className="font-bold text-red-500 mb-0.5">🔒 Canal com o Motoboy Encerrado</p>
                      Sua entrega já foi confirmada como concluída ou encerrada. Por segurança, o chat direto com o entregador foi finalizado. Qualquer dúvida adicional deve ser tratada exclusivamente através do nosso WhatsApp!
                      <div className="mt-2 text-center">
                        <a 
                          href={`https://wa.me/55${(printSettings?.storeWhatsApp && !printSettings.storeWhatsApp.includes("9123") ? printSettings.storeWhatsApp.replace(/\D/g, "") : "4132338581")}`} 
                          target="_blank" 
                          referrerPolicy="no-referrer"
                          className="inline-block bg-green-600 hover:bg-green-700 text-white font-extrabold rounded px-3 py-1.5 text-xs uppercase tracking-wider transition cursor-pointer"
                        >
                          Chamar no WhatsApp (41) 3233-8581 ➔
                        </a>
                      </div>
                    </div>
                  ) : activeOrder.status !== "delivery" ? (
                    // BLOCK CHAT RIDER ON NOT DEPARTED
                    <div className="bg-slate-950 p-3.5 rounded-lg text-slate-400 text-xs leading-relaxed text-center italic border border-slate-850">
                      ⏳ O motoboy ainda não saiu para a rota com seu pedido. O chat ficará ativo em tempo real assim que ele pegar sua pizza quente na cozinha e ligar o trajeto!
                    </div>
                  ) : (
                    // EN ROUTE ACTIVE DUAL CHAT
                    <>
                      {/* Messages container list */}
                      <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1 scrollbar-thin text-xs flex flex-col">
                        {!activeOrder.chatMessages || activeOrder.chatMessages.filter(m => m.sender === "motoboy" || (m.sender === "client" && m.to === "motoboy")).length === 0 ? (
                          <p className="text-slate-500 italic text-xs text-center py-5">
                            Sem avisos com o motoboy ainda. Avise portão de cor diferente, campainha ou número de casa para agilizar!
                          </p>
                        ) : (
                          activeOrder.chatMessages
                            .filter(m => m.sender === "motoboy" || (m.sender === "client" && m.to === "motoboy"))
                            .map(msg => {
                              const isMe = msg.sender === "client";
                              return (
                                <div key={msg.id} className={`flex flex-col ${isMe ? "items-end" : "items-start"} mb-1`}>
                                  <div className={`p-2 rounded-xl max-w-[85%] leading-normal ${
                                    isMe ? "bg-red-600 text-white font-extrabold" : "bg-green-600 text-slate-950 font-black"
                                  }`}>
                                    <p className="font-bold text-xs opacity-75 mb-0.5">{isMe ? "Você (Cliente)" : "Motoqueiro (Motoboy)"}</p>
                                    <p className="whitespace-pre-wrap">{msg.text}</p>
                                  </div>
                                  <span className="text-xs text-slate-500 font-mono mt-0.5">
                                    {new Date(msg.timestamp).toLocaleTimeString("pt-BR", {hour: '2-digit', minute: '2-digit'})}
                                  </span>
                                </div>
                              );
                            })
                        )}
                      </div>

                      {/* Message typing flow */}
                      <div className="flex gap-1.5 pt-1.5 border-t border-slate-800">
                        <input
                          type="text"
                          id="client-msg-to-motoboy"
                          placeholder="Falar com o Motoqueiro a caminho..."
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && e.currentTarget.value.trim() && onSendOrderChatMessage) {
                              onSendOrderChatMessage(activeOrder.id, "client", e.currentTarget.value.trim(), "motoboy");
                              e.currentTarget.value = "";
                              playSound("click");
                            }
                          }}
                          className="chat-input flex-grow bg-slate-950 text-slate-100 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs outline-none focus:border-red-500"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const inp = document.getElementById("client-msg-to-motoboy") as HTMLInputElement;
                            if (inp && inp.value.trim() && onSendOrderChatMessage) {
                              onSendOrderChatMessage(activeOrder.id, "client", inp.value.trim(), "motoboy");
                              inp.value = "";
                              playSound("click");
                            }
                          }}
                          className="bg-red-600 hover:bg-red-500 text-white font-black text-xs px-3 rounded-lg transition cursor-pointer"
                        >
                          Enviar
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==============================================
            SUBVIEW 1: BROWSE / MENU
            ============================================== */}
        {view === "browse" && (
          <div className="space-y-3.5">
            

            {/* BLUE INFORMATIONAL BANNER: CUPONS E FRETE GRÁTIS */}
            {cart.length === 0 && !activeOrder && (
              <div 
                translate="no" 
                className="notranslate bg-gradient-to-r from-sky-700 via-sky-600 to-indigo-700 text-white p-3.5 sm:p-4 rounded-2xl shadow-lg border border-sky-400/40 text-left overflow-hidden space-y-3"
              >
                {/* Cupons Ativos */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="bg-sky-950/60 border border-sky-400/30 p-2.5 rounded-xl flex items-center gap-2 text-xs">
                    <span className="text-base shrink-0">🏷️</span>
                    <div className="min-w-0">
                      <span className="bg-yellow-400 text-slate-950 font-mono font-black text-xs px-1.5 py-0.5 rounded uppercase tracking-wider">PIZZA10</span>
                      <p className="text-xs font-bold text-sky-100 mt-0.5">(compra mínima R$ 45,00)</p>
                    </div>
                  </div>

                  <div className="bg-sky-950/60 border border-sky-400/30 p-2.5 rounded-xl flex items-center gap-2 text-xs">
                    <span className="text-base shrink-0">🏷️</span>
                    <div className="min-w-0">
                      <span className="bg-yellow-400 text-slate-950 font-mono font-black text-xs px-1.5 py-0.5 rounded uppercase tracking-wider">PIZZA15</span>
                      <p className="text-xs font-bold text-sky-100 mt-0.5">(compra mínima R$ 60,00)</p>
                    </div>
                  </div>

                  <div className="bg-sky-950/60 border border-sky-400/30 p-2.5 rounded-xl flex items-center gap-2 text-xs">
                    <span className="text-base shrink-0">🏷️</span>
                    <div className="min-w-0">
                      <span className="bg-yellow-400 text-slate-950 font-mono font-black text-xs px-1.5 py-0.5 rounded uppercase tracking-wider">PIZZA20</span>
                      <p className="text-xs font-bold text-sky-100 mt-0.5">(compra mínima R$ 75,00)</p>
                    </div>
                  </div>
                </div>

                {/* Taxas Livres Delivery */}
                <div className="bg-sky-950/70 border border-sky-400/40 p-2.5 rounded-xl flex items-center gap-2.5 text-xs text-yellow-300 font-extrabold">
                  <span className="text-lg shrink-0">🛵</span>
                  <p className="text-xs leading-snug">
                    TAXAS LIVRES em toda nossa área de entrega para pedidos acima de R$ 65,00.
                  </p>
                </div>
              </div>
            )}


            {retiradaOnlyMode && (
              <div className="bg-amber-600 border border-amber-500 text-white p-4 rounded-xl flex items-start gap-3 text-xs leading-relaxed text-left animate-fade-in shadow-md">
                <span className="text-xl shrink-0 animate-pulse">🛍️</span>
                <div>
                  <p className="font-extrabold uppercase text-sm tracking-wide text-amber-50">APENAS PEDIDOS PARA RETIRADA ATIVOS!</p>
                  <p className="text-xs text-amber-100 font-medium leading-normal mt-0.5">
                    No momento não temos motoboys disponíveis. Você ainda pode fazer o seu pedido online normalmente e vir <strong className="text-white underline">retirar diretamente no balcão da pizzaria ou consumir no local</strong>!
                  </p>
                </div>
              </div>
            )}

            {!isStoreOpen && (
              <div className="bg-red-50 border border-red-200 text-red-850 p-3.5 rounded-xl flex items-start gap-2.5 text-xs leading-relaxed text-left animate-fade-in shadow-sm">
                <span className="text-xl shrink-0">🔒</span>
                <div>
                  <p className="font-black text-red-900 uppercase tracking-wide text-sm">LOJA FECHADA NO MOMENTO!</p>
                  <p className="text-xs text-slate-700 font-medium leading-relaxed mt-0.5">
                    A loja está fechada no momento. Sinta-se livre para olhar nosso cardápio, mas novos pedidos estão temporariamente bloqueados.
                  </p>
                </div>
              </div>
            )}

            {/* CORRECAO-HORARIOS: modo manual do delivery "somente retirada" */}
            {!retiradaOnlyMode && deliveryManualOpen === "pickup_only" && isStoreOpen && (
              <div className="bg-amber-600 border border-amber-500 text-white p-4 rounded-xl flex items-start gap-3 text-xs leading-relaxed text-left animate-fade-in shadow-md">
                <span className="text-xl shrink-0">🛍️</span>
                <div>
                  <p className="font-extrabold uppercase text-sm tracking-wide text-amber-50">HOJE SOMENTE RETIRADA NO BALCÃO!</p>
                  <p className="text-xs text-amber-100 font-medium leading-normal mt-0.5">
                    Neste momento não estamos fazendo entregas. Você pode fazer o seu pedido online normalmente e vir <strong className="text-white underline">retirar diretamente no balcão da pizzaria ou consumir no local</strong>!
                  </p>
                </div>
              </div>
            )}

            {/* CORRECAO-HORARIOS: modo manual do delivery "fechado temporariamente por falta de entregadores" */}
            {!retiradaOnlyMode && deliveryManualOpen === "temp_no_driver" && isStoreOpen && (
              <div className="bg-amber-50 border border-amber-200 text-amber-900 p-3 rounded-xl flex items-start gap-2.5 text-xs leading-relaxed text-left animate-fade-in overflow-hidden">
                <span className="text-lg shrink-0">🛵</span>
                <div>
                  <p className="font-extrabold text-amber-950 uppercase">DELIVERY FECHADO TEMPORARIAMENTE!</p>
                  <p className="text-xs text-slate-700 font-normal leading-normal">
                    Estamos <strong className="text-amber-950">sem entregadores no momento</strong>, por isso as entregas estão pausadas. <strong className="text-amber-950">Pedidos para retirada no balcão ou consumo na mesa seguem liberados!</strong>
                  </p>
                </div>
              </div>
            )}

            {!retiradaOnlyMode && deliveryManualOpen !== "temp_no_driver" && deliveryManualOpen !== "pickup_only" && isStoreOpen && !isDeliveryOpen && (
              <div className="bg-amber-50 border border-amber-200 text-amber-900 p-3 rounded-xl flex items-start gap-2.5 text-xs leading-relaxed text-left animate-fade-in overflow-hidden">
                <span className="text-lg shrink-0">⚠️</span>
                <div>
                  <p className="font-extrabold text-amber-950 uppercase">DELIVERY FECHADO TEMPORARIAMENTE!</p>
                  <p className="text-xs text-slate-700 font-normal leading-normal">
                    Não estamos realizando envios com motoboy nesta faixa de horário. <strong className="text-amber-950">Apenas Pedidos de Retirada no Balcão ou Consumo na Mesa estão liberados!</strong>
                  </p>
                </div>
              </div>
            )}

            {!retiradaOnlyMode && isStoreOpen && !isBalcaoOpen && (
              <div className="bg-amber-50 border border-amber-200 text-amber-900 p-3 rounded-xl flex items-start gap-2.5 text-xs leading-relaxed text-left animate-fade-in overflow-hidden">
                <span className="text-lg shrink-0">⚠️</span>
                <div>
                  <p className="font-extrabold text-amber-950 uppercase">BALCÃO FECHADO TEMPORARIAMENTE!</p>
                  <p className="text-xs text-slate-700 font-normal leading-normal">
                    Nossa área física de retirada e consumo de pizzas está fora de expediente nesta faixa de horário. <strong className="text-amber-950">Apenas pedidos para Entrega (Delivery) estão liberados!</strong>
                  </p>
                </div>
              </div>
            )}
            
            {/* Card de Pizza Meio a Meio removido conforme solicitado */}

            {/* BANNER DE PIZZAS EM FATIA - COMPLETAMENTE DESATIVADO CONFORME SOLICITAÇÃO DE EXCLUSÃO DO SETOR ESTUFA */}
            {false && (
              <div className="max-w-md mx-auto w-full bg-gradient-to-br from-amber-500 via-orange-600 to-rose-600 rounded-2xl p-4 text-white shadow-xl relative overflow-hidden animate-fade-in border border-orange-400 flex flex-col gap-3 text-left">
                {/* Decorative background glow circles for high premium style */}
                <div className="absolute top-0 right-0 -mt-6 -mr-6 w-20 h-20 bg-white/10 rounded-full blur-xl pointer-events-none" />
                <div className="absolute -bottom-10 -left-10 w-24 h-24 bg-yellow-400/20 rounded-full blur-2xl pointer-events-none" />
                
                <div className="flex items-start gap-3 relative z-10">
                  <div className="p-2.5 bg-white/15 backdrop-blur-md rounded-xl text-xl shrink-0 shadow-inner flex items-center justify-center animate-bounce">
                    🍕
                  </div>
                  <div className="space-y-0.5 flex-grow">
                    <span className="bg-yellow-400 text-slate-950 font-black text-xs px-2.5 py-0.5 rounded-full uppercase tracking-widest inline-block animate-pulse">
                      🔥 FATIAS QUENTES DISPONÍVEIS
                    </span>
                    <p className="text-xs text-white/95 leading-relaxed font-sans mt-1">
                      Temos pizzas em fatias no balcão, vários sabores !!!
                    </p>
                  </div>
                </div>

                {/* Real-time Dynamic Status section */}
                <div className="bg-black/20 backdrop-blur-sm rounded-xl p-3 border border-white/10 relative z-10 text-xs">
                  <div className="flex items-center gap-1.5 text-xs text-white uppercase font-black tracking-wider border-b border-white/10 pb-1.5 mb-2">
                    <Sparkles className="w-3.5 h-3.5 text-yellow-300 animate-spin shrink-0" />
                    <span className="text-xs text-orange-200">PROXIMAS PIZZAS CHEGANDO NA ESTUFA:</span>
                    <span className="bg-yellow-400 text-slate-950 font-mono font-black text-xs px-2 py-0.2 rounded-md animate-pulse shrink-0">
                      {estufaTimeState.countdownStr}
                    </span>
                  </div>

                  {proximasPizzasEstufa.length === 0 ? (
                    <p className="text-xs text-slate-200 italic">
                      Sabores tradicionais saindo quentinhas a todo momento!
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1">
                      {proximasPizzasEstufa.map(flav => (
                        <span key={flav} className="bg-white/20 border border-white/25 text-white font-extrabold text-xs px-2 py-0.5 rounded-md uppercase tracking-wide">
                          🍕 {flav}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* PROMOS DIVERTIDAS DO BALCÃO */}
                <div className="bg-amber-950/40 border border-yellow-400/20 rounded-xl p-3 space-y-2 relative z-10 text-xs">
                  <div className="text-xs text-yellow-300 font-extrabold tracking-wider uppercase flex items-center gap-1">
                    ✨ COMBOS PROMOCIONAIS:
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="bg-black/25 rounded-lg p-2 border border-white/5 flex flex-col items-center justify-center">
                      <span className="text-xs font-black tracking-wide text-orange-250 text-center">PIZZA + CHOOP 🍺</span>
                      <span className="text-xs font-black text-yellow-400 mt-0.5">R$ 16,00</span>
                    </div>
                    <div className="bg-black/25 rounded-lg p-2 border border-white/5 flex flex-col items-center justify-center">
                      <span className="text-xs font-black tracking-wide text-orange-250 text-center">PIZZA + REFRI 🥤</span>
                      <span className="text-xs font-black text-yellow-400 mt-0.5">R$ 12,00</span>
                    </div>
                  </div>
                </div>

              </div>
            )}

            {/* FASE 1 UX — o resumo do carrinho no meio do cardápio foi
                removido: o carrinho já aparece no banner do topo
                ("Seu Pedido em Andamento") e na barra inferior fixa.
                Um só resumo, sem duplicar. */}

            {/* FASE 1 UX — modo de cardápio: o tradicional é o padrão e
                ocupa o lugar principal; o Feed Social vira um link
                discreto abaixo, e não uma escolha lado a lado. */}
            {menuViewMode === "grid" ? (
              <div className="space-y-1.5">
                <div className="bg-white p-2.5 px-4 rounded-xl flex items-center justify-center gap-2 text-xs shadow-sm border border-slate-200 font-black text-slate-900">
                  <span>📋 Cardápio Tradicional</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playSound("click");
                    setMenuViewMode("facebook_feed");
                    localStorage.setItem("pizza_menu_view_mode", "facebook_feed");
                  }}
                  className="w-full text-center text-xs text-blue-700 hover:text-blue-900 font-bold py-1 cursor-pointer bg-transparent border-none"
                >
                  📱 Ver em formato feed
                </button>
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="bg-blue-600 p-2.5 px-4 rounded-xl flex items-center justify-center gap-2 text-xs shadow-md font-black text-white">
                  <span>📱 Feed Social (Estilo Facebook)</span>
                  <span className="bg-amber-400 text-slate-950 font-black text-xs px-2 py-0.5 rounded-full uppercase">
                    Experimental
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playSound("click");
                    setMenuViewMode("grid");
                    localStorage.setItem("pizza_menu_view_mode", "grid");
                  }}
                  className="w-full text-center text-xs text-slate-600 hover:text-slate-900 font-bold py-1 cursor-pointer bg-transparent border-none"
                >
                  ← Voltar ao cardápio tradicional
                </button>
              </div>
            )}

            {menuViewMode === "facebook_feed" && (
              <p className="text-xs font-bold text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-1.5 text-center shadow-xs">
                ✨ Este é o novo formato interativo em estilo Feed Social. Você pode curtir, comentar e fazer pedidos rápidos!
              </p>
            )}

            {/* MODO FEED SOCIAL ESTILO FACEBOOK OU GRADE TRADICIONAL */}
            {menuViewMode === "facebook_feed" ? (
              <FacebookFeedMenu
                menuItems={menuItems}
                categories={categories}
                onQuickAddSingle={handleQuickAddSingle}
                formatDisplayName={formatDisplayName}
                isNoImageProduct={isNoImageProduct}
                playSound={playSound}
                onOpenCart={() => setView("cart")}
                cartCount={cart.reduce((sum, item) => sum + item.quantity, 0)}
                pizzaCategoryPrices={pizzaCategoryPrices}
              />
            ) : (
              <div className="space-y-3">
                {/* Fast search field */}
                <div className="relative">
              <Search className="absolute left-2.5 top-2.5 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Buscar sabor ou bebida no cardápio..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-white text-slate-800 border border-slate-200 rounded-xl py-2 pl-8 pr-3 text-xs focus:outline-none focus:ring-1 focus:ring-red-500 focus:border-red-500"
              />
            </div>

            {/* Scrolling Dynamic Category Chips - Loaded LIVE from Categories list */}
            <div className="flex gap-1.5 overflow-x-auto pb-1 text-xs no-scrollbar">
              <button
                onClick={() => { playSound("click"); setSelectedCategoryId("all"); }}
                className={`py-1.5 px-3 rounded-full font-bold whitespace-nowrap transition cursor-pointer ${
                  selectedCategoryId === "all" ? "bg-red-600 text-white" : "bg-white text-slate-600 border border-slate-200"
                }`}
              >
                🍽️ Cardápio Completo
              </button>

              {availableCategories.map(cat => (
                <button
                  key={cat.id}
                  onClick={() => { playSound("click"); setSelectedCategoryId(cat.id); }}
                  className={`py-1.5 px-3 rounded-full font-bold whitespace-nowrap transition cursor-pointer ${
                    selectedCategoryId === cat.id ? "bg-red-600 text-white" : "bg-white text-slate-600 border border-slate-200"
                  }`}
                >
                  {cat.name}
                </button>
              ))}

              <button
                disabled
                className="py-1.5 px-3 rounded-full font-bold whitespace-nowrap bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed opacity-75 flex items-center gap-1.5"
              >
                🍽️ CARDÁPIO BALCÃO <span className="text-xs font-medium text-slate-500">(em breve)</span>
              </button>
            </div>

            {/* Menu item lists */}
            <div className="space-y-4">
              <h4 className="text-xs font-black uppercase text-slate-400 tracking-wider">Produtos do Cardápio</h4>
              
              {filteredMenuItems.length === 0 ? (
                <div className="text-center bg-white p-6 rounded-lg text-slate-400 text-xs italic">
                  Nenhum produto disponível nesta seção no momento.
                </div>
              ) : (
                <div className="space-y-5">
                  {/* Seção própria no topo: os cards de montar (30/40 cm),
                      os mais usados, em destaque visual. */}
                  {customPizzaItems.length > 0 && (
                    <section aria-label="Monte sua pizza">
                      <div className="bg-gradient-to-r from-red-600 to-orange-500 rounded-2xl p-3.5 text-white shadow-md">
                        <h3 className="font-black text-base md:text-lg leading-tight">🍕 Monte sua pizza</h3>
                        <p className="text-xs md:text-sm text-red-100 font-medium mt-0.5">Escolha o tamanho e os sabores</p>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3">
                        {customPizzaItems.map((item) => renderMenuItemCard(item))}
                      </div>
                    </section>
                  )}
                  {/* Demais produtos: sabores prontos, combos e bebidas. */}
                  {regularMenuItems.length > 0 && (
                    <section aria-label="Sabores prontos">
                      <h3 className="text-sm font-black uppercase text-slate-500 tracking-wider">Sabores prontos</h3>
                      <p className="text-xs text-slate-400 font-medium mt-0.5">Peça um sabor do jeito que ele vem — ou monte a sua pizza acima.</p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2.5">
                        {regularMenuItems.map((item) => renderMenuItemCard(item))}
                      </div>
                    </section>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

            {/* SEÇÃO: MEUS PEDIDOS ANTERIORES — FASE 1 UX: recolhida por
                padrão; o cliente expande só se quiser pedir de novo. */}
            {pastOrders.length > 0 && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 text-slate-100 space-y-3.5 shadow-lg animate-fade-in mt-6">
                <button
                  type="button"
                  onClick={() => { playSound("click"); setShowPastOrders(prev => !prev); }}
                  className="w-full flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5 cursor-pointer bg-transparent border-x-0 border-t-0 text-left"
                  aria-expanded={showPastOrders}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xl">📋</span>
                    <div>
                      <h3 className="font-extrabold text-sm text-yellow-300 uppercase tracking-wide">Meus Pedidos Anteriores</h3>
                      <p className="text-xs text-slate-400">Repita qualquer pedido com 1 clique! ({pastOrders.length} {pastOrders.length === 1 ? "pedido" : "pedidos"})</p>
                    </div>
                  </div>
                  <span className="text-yellow-300 font-black text-xs">{showPastOrders ? "▲ Recolher" : "▼ Ver pedidos"}</span>
                </button>

                {showPastOrders && (
                  <>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={handleClearPastOrders}
                        className="bg-red-950/70 hover:bg-red-900 border border-red-800/50 text-red-300 font-bold text-xs uppercase tracking-wider px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1"
                      >
                        🗑️ Limpar Histórico
                      </button>
                    </div>

                    <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                      {pastOrders.map(pOrder => (
                    <div key={pOrder.id} className="bg-slate-950 p-3 rounded-xl border border-slate-850 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 font-bold">
                          <span className="text-slate-300">Pedido #{pOrder.orderNumber}</span>
                          <span className="text-xs text-slate-500 font-mono">
                            {new Date(pOrder.createdAt).toLocaleDateString("pt-BR")}
                          </span>
                        </div>
                        <span className={`text-xs font-black uppercase px-2 py-0.5 rounded ${
                          pOrder.status === "completed" ? "bg-emerald-950 text-emerald-300 border border-emerald-700/50" :
                          pOrder.status === "cancelled" ? "bg-red-950 text-red-300 border border-red-700/50" :
                          pOrder.status === "delivery" ? "bg-blue-950 text-blue-300 border border-blue-700/50" :
                          "bg-amber-950 text-amber-300 border border-amber-700/50"
                        }`}>
                          {pOrder.status === "completed" ? "✓ Concluído" :
                           pOrder.status === "cancelled" ? "❌ Cancelado" :
                           pOrder.status === "delivery" ? "🏍️ A Caminho" : "⏳ Em Produção"}
                        </span>
                      </div>

                      <div className="text-xs text-slate-300 space-y-1 bg-slate-900/60 p-2 rounded-lg border border-slate-850">
                        {pOrder.items?.map((it, idx) => (
                          <p key={idx} className="font-medium text-slate-200">
                            • {it.quantity}x {it.type === "combo" ? it.comboName : (it.flavors?.length ? `Pizza ${it.size === "30cm" ? "Média" : "Gigante"} (${it.flavors.map(f => f.name).join(" / ")})` : (it.menuItem?.name || it.name))}
                          </p>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-850 text-xs">
                        <span className="font-extrabold text-emerald-400 font-mono">Total: R$ {Number(pOrder.total || 0).toFixed(2)}</span>
                        <button
                          type="button"
                          onClick={() => handleRepeatOrder(pOrder)}
                          className="bg-gradient-to-r from-red-600 to-orange-500 hover:from-red-500 hover:to-orange-400 text-white font-black text-xs px-3.5 py-1.5 rounded-lg transition cursor-pointer shadow flex items-center gap-1.5 uppercase tracking-wide"
                        >
                          🔄 Repetir este Pedido
                        </button>
                      </div>
                    </div>
                  ))}
                    </div>
                  </>
                )}
              </div>
            )}

          </div>
        )}

        {/* ==============================================
            SUBVIEW 2: CART DETAILS
            ============================================== */}
        {view === "cart" && (
          <div className="space-y-4">
            <div className="flex justify-between items-center gap-2">
              <div className="flex items-center gap-2">
                <button onClick={() => { playSound("click"); setView("browse"); }} className="p-1 px-2.5 bg-slate-200 hover:bg-slate-300 rounded text-slate-700 transition cursor-pointer">
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
                <h3 className="font-black text-xs uppercase text-slate-700">Carrinho de Compras</h3>
              </div>
              {cart.length > 0 && (
                <button
                  onClick={() => {
                    if (safeConfirm("Tem certeza que deseja esvaziar todo o seu carrinho de compras?")) {
                      playSound("click");
                      setCart([]);
                      setAppliedCouponCode("");
                      setCouponSuccess("");
                    }
                  }}
                  className="text-xs text-red-600 hover:text-red-800 font-bold px-2 py-1 cursor-pointer bg-transparent border-none underline underline-offset-2"
                >
                  Limpar carrinho
                </button>
              )}
            </div>

            {cart.length === 0 ? (
              <div className="text-center p-8 bg-white rounded-2xl flex flex-col items-center justify-center border border-slate-100 py-12">
                <ShoppingBag className="w-10 h-10 text-slate-300 mb-2" />
                <p className="text-xs text-slate-400">Carrinho vazio no momento...</p>
                <button onClick={() => { playSound("click"); setView("browse"); }} className="bg-red-600 hover:bg-red-700 text-white text-xs font-bold py-1.5 px-4 rounded mt-3">Ver Cardápio</button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                  {cart.map(item => (
                    <div key={item.id} className="bg-white p-2.5 rounded-xl border border-slate-100 shadow-xs">
                      <div className="flex justify-between items-start">
                        <div className="min-w-0 flex-grow">
                          {item.type === "combo" ? (
                            <div>
                              <h4 className="font-bold text-xs text-amber-600 leading-tight">{formatDisplayName(item.comboName || "Combo", "cat_combos")}</h4>
                              <p className="text-xs text-slate-500 font-sans italic leading-tight">
                                Pizza {item.size === "30cm" ? "Média 30cm" : "Família 40cm"} ({item.flavors?.map(f => formatDisplayName(f.name, f.categoryId)).join(" / ")}) + {formatDisplayName(item.selectedDrink || "", "cat_refri")}
                              </p>
                            </div>
                          ) : item.type === "simple" ? (
                            <div>
                              <h4 className="font-bold text-xs text-slate-900 leading-tight">{formatDisplayName(item.menuItem?.name || "", item.menuItem?.categoryId)}</h4>
                              <p className="text-xs text-slate-400 font-mono">Item Individual</p>
                            </div>
                          ) : (
                            <div>
                              <h4 className="font-bold text-xs text-red-600 leading-tight">Pizza {item.size === "30cm" ? "30 cm(Méd)" : "40 cm(Fam)"}</h4>
                              <p className="text-xs text-slate-500 font-sans italic leading-tight">
                                Sabores: {item.flavors?.map(f => formatDisplayName(f.name, f.categoryId)).join(" / ")}
                              </p>
                            </div>
                          )}

                          {item.selectedBorder && item.selectedBorder !== "Sem Borda Recheada" && (
                            <p className="text-xs text-amber-700 font-semibold bg-amber-50 px-1.5 py-0.5 rounded w-fit mt-0.5 flex items-center gap-1">
                              <span>✨ Borda: {item.selectedBorder}</span>
                              {item.selectedBorderPrice === 0 ? (
                                <span className="bg-emerald-100 text-emerald-800 font-bold px-1 rounded uppercase text-xs">Grátis! 🎉</span>
                              ) : (
                                <span className="text-slate-400 font-normal text-xs">(+ R$ {Number(item.selectedBorderPrice || 0).toFixed(2)})</span>
                              )}
                            </p>
                          )}

                          {item.observations && (
                            <p className="text-xs bg-slate-50 text-slate-400 font-mono p-1 rounded mt-1">Obs: "{item.observations}"</p>
                          )}
                        </div>

                        <div className="text-right shrink-0">
                          <span className="font-extrabold text-xs text-slate-900 font-mono">
                            R$ {(Number(item.price || 0) * Number(item.quantity || 1)).toFixed(2)}
                          </span>
                        </div>
                      </div>

                      {/* Qty action */}
                      <div className="flex justify-between items-center border-t border-slate-50 mt-2.5 pt-2">
                        <div className="flex items-center gap-1.5 bg-slate-100 p-0.5 rounded text-xs">
                          <button onClick={() => handleUpdateCartQty(item.id, -1)} className="p-1 px-1.5 bg-white rounded font-bold hover:bg-slate-200">
                            {item.quantity === 1 ? <Trash2 className="w-2.5 h-2.5 text-red-600" /> : <Minus className="w-2 h-0.5" />}
                          </button>
                          <span className="w-4 text-center font-bold">{item.quantity}</span>
                          <button onClick={() => handleUpdateCartQty(item.id, 1)} className="p-1 px-1.5 bg-white rounded font-bold hover:bg-slate-200">
                            <Plus className="w-2.5 h-2.5" />
                          </button>
                        </div>
                        <span className="text-xs text-slate-400">(Unitário: R$ {Number(item.price || 0).toFixed(2)})</span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Coupon Code Applying Box */}
                <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-xs space-y-2">
                  <div className="flex justify-between items-center text-xs font-bold text-red-600">
                    <span className="flex items-center gap-0.5"><Tag className="w-3.5 h-3.5" /> Cupom de Desconto</span>
                  </div>

                  <div className="flex gap-1.5">
                    <input 
                      type="text" 
                      placeholder="Digite o código do cupom"
                      value={appliedCouponCode}
                      onChange={(e) => {
                        setAppliedCouponCode(e.target.value);
                        setCouponError("");
                      }}
                      className="flex-grow bg-slate-50 text-slate-800 border border-slate-100 rounded px-2 py-1 text-xs uppercase font-mono"
                    />
                    <button onClick={handleApplyCoupon} className="bg-slate-900 text-white font-bold text-xs px-3 py-1 rounded">Aplicar</button>
                  </div>

                  {couponError && <p className="text-xs text-red-600 font-bold">{couponError}</p>}
                  {couponSuccess && (
                    <p className="text-xs text-green-700 font-bold bg-green-50 p-1 rounded flex items-center gap-1">
                      <Check className="w-3 h-3 text-green-700" /> {couponSuccess}
                    </p>
                  )}
                </div>

                {/* Pricing Summary */}
                <div className="bg-white p-3 rounded-xl border border-slate-100 shadow-xs text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Subtotal:</span>
                    <span className="font-mono">R$ {cartSubtotal.toFixed(2)}</span>
                  </div>
                  {couponDiscount > 0 && (
                    <div className="flex justify-between text-green-600 font-bold">
                      <span className="uppercase text-xs tracking-wider">{discountLabel}:</span>
                      <span className="font-mono">- R$ {couponDiscount.toFixed(2)}</span>
                    </div>
                  )}
                  {scheduledDiscount > 0 && (
                    <div className="flex justify-between text-emerald-600 font-bold">
                      <span className="uppercase text-xs tracking-wider">Desconto Entrega Programada:</span>
                      <span className="font-mono">- R$ {scheduledDiscount.toFixed(2)}</span>
                    </div>
                  )}
                  <hr className="border-slate-100 my-1" />
                  <div className="flex justify-between items-center font-extrabold text-slate-900 pt-0.5">
                    <span>Total Estimado:</span>
                    <span className="text-red-600 text-sm font-mono font-black">R$ {cartTotal.toFixed(2)}</span>
                  </div>

                  {!isStoreOpen && (
                    <div className="bg-red-50 border border-red-200 text-red-850 font-sans p-3 rounded-xl mt-3 text-center text-xs leading-normal font-bold">
                      🔒 RECEBIMENTO DESATIVADO!<br/>
                      <span className="text-xs text-slate-500 font-normal block mt-1">
                        A loja está fechada para novos pedidos no momento.
                      </span>
                    </div>
                  )}

                  {/* FASE 1 UX — pedido mínimo visível antes do erro: a
                      regra continua a mesma (R$ 35,00, alert ao tentar
                      avançar), mas o cliente já vê quanto falta. */}
                  {cartSubtotal < 35.00 ? (
                    <p className="bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold p-2 rounded-lg mt-2">
                      Pedido mínimo R$ 35,00 — faltam R$ {(35.00 - cartSubtotal).toFixed(2)} para prosseguir.
                    </p>
                  ) : (
                    <p className="text-xs text-emerald-700 font-bold mt-2">
                      ✓ Pedido mínimo de R$ 35,00 atingido.
                    </p>
                  )}

                  {isStoreOpen && (
                    <button 
                      onClick={() => { 
                        if (cartSubtotal < 35.00) {
                          playSound("error");
                          alert("O valor mínimo do pedido na pizzaria é de R$ 35,00 (sem contar a taxa de entrega). Adicione mais itens para prosseguir!");
                          return;
                        }
                        playSound("click"); 
                        setView("checkout"); 
                      }}
                      className="w-full text-white text-xs font-bold py-2.5 rounded-lg mt-3 uppercase tracking-wider flex items-center justify-center gap-1 cursor-pointer transition-all bg-red-600 hover:bg-red-700 min-h-[44px]"
                    >
                      Continuar para dados e envio <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

              </div>
            )}
          </div>
        )}

        {view === "checkout" && (
          <div className="space-y-4 font-sans text-slate-800">
            <div className="flex items-center gap-1.5">
              <button onClick={() => { playSound("click"); setView("cart"); }} className="p-1 px-2.5 bg-slate-200 hover:bg-slate-300 rounded text-slate-700 transition cursor-pointer">
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <h3 className="font-black text-xs uppercase text-slate-700">Confirmar Detalhes do Pedido</h3>
            </div>

            <form onSubmit={handleSubmitOrder} className="space-y-3.5 text-xs">
              
              {/* Seletor de Tipo de Pedido */}
              <div className="bg-white p-3.5 rounded-xl border-2 border-red-500 space-y-2 text-left">
                <label className="text-xs uppercase font-black text-red-600 block mb-1 tracking-wider">
                  📍 Como deseja receber seu pedido?
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    disabled={!isDeliveryOpen || !isStoreOpen}
                    onClick={() => { playSound("click"); setOrderType("entrega"); }}
                    className={`p-2 py-2.5 rounded-lg border text-center font-bold tracking-tight text-xs flex flex-col items-center justify-center gap-1 transition ${
                      !isDeliveryOpen || !isStoreOpen
                        ? "opacity-40 cursor-not-allowed bg-slate-100 border-slate-200 text-slate-400" 
                        : orderType === "entrega" 
                          ? "bg-red-50 border-red-500 text-red-750 font-black shadow-xs" 
                          : "bg-white border-slate-100 text-slate-500 hover:bg-slate-50 cursor-pointer"
                    }`}
                  >
                    <Bike className="w-4 h-4" />
                    <span>Entrega</span>
                    {(!isDeliveryOpen || !isStoreOpen) && (
                      <span className="text-xs text-red-500 font-extrabold uppercase">Fechado</span>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={!isStoreOpen}
                    onClick={() => { playSound("click"); setOrderType("retirada"); }}
                    className={`p-2 py-2.5 rounded-lg border text-center font-bold tracking-tight text-xs cursor-pointer flex flex-col items-center justify-center gap-1 transition ${
                      !isStoreOpen
                        ? "opacity-40 cursor-not-allowed bg-slate-100 border-slate-200 text-slate-400"
                        : orderType === "retirada" 
                          ? "bg-amber-50 border-amber-500 text-amber-850 font-black shadow-xs" 
                          : "bg-white border-slate-100 text-slate-500 hover:bg-slate-50"
                    }`}
                  >
                    <MapPin className="w-4 h-4" />
                    <span>Retirada</span>
                  </button>
                  <button
                    type="button"
                    disabled={!isBalcaoOpen || !isStoreOpen}
                    onClick={() => { playSound("click"); setOrderType("mesa"); }}
                    className={`p-2 py-2.5 rounded-lg border text-center font-bold tracking-tight text-xs flex flex-col items-center justify-center gap-1 transition ${
                      !isBalcaoOpen || !isStoreOpen
                        ? "opacity-40 cursor-not-allowed bg-slate-100 border-slate-200 text-slate-400" 
                        : orderType === "mesa" 
                          ? "bg-teal-50 border-teal-500 text-teal-850 font-black shadow-xs" 
                          : "bg-white border-slate-100 text-slate-500 hover:bg-slate-50 cursor-pointer"
                    }`}
                  >
                    <User className="w-4 h-4" />
                    <span>Consumo na Mesa</span>
                    {(!isBalcaoOpen || !isStoreOpen) && <span className="text-xs text-red-500 font-extrabold uppercase">Fechado</span>}
                  </button>
                </div>
              </div>

              {/* Form client info */}
              <div className="bg-white p-3 rounded-xl border border-slate-100 space-y-2.5">
                <div className="flex justify-between items-center border-b border-red-50 pb-1">
                  <h4 className="font-bold text-red-600 text-xs flex items-center gap-0.5">
                    <User className="w-3.5 h-3.5" /> Informações Pessoais
                  </h4>
                  {localStorage.getItem("pizza_saved_clientName") && (
                    <span className="text-xs bg-emerald-50 text-emerald-700 font-bold px-1.5 py-0.5 rounded-full border border-emerald-100 flex items-center gap-0.5">
                      ✓ Auto-preenchido
                    </span>
                  )}
                </div>
                
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs uppercase font-bold text-slate-400 block mb-0.5">Nome Completo</label>
                    <input
                      id="checkout-field-clientName"
                      type="text"
                      required
                      placeholder="Ex: Pedro Lopes"
                      value={clientName}
                      onChange={(e) => { setClientName(e.target.value); clearCheckoutFieldError("clientName"); }}
                      className={`w-full bg-slate-50 text-slate-800 border rounded px-2 py-1 text-xs outline-none ${checkoutErrors.clientName ? "border-red-500 bg-red-50" : "border-slate-200"}`}
                    />
                    {checkoutErrors.clientName && (
                      <p className="text-xs text-red-600 font-bold mt-0.5">⚠ {checkoutErrors.clientName}</p>
                    )}
                  </div>
                  <div>
                    <label className="text-xs uppercase font-bold text-slate-400 block mb-0.5">WhatsApp / Celular</label>
                    <input
                      id="checkout-field-phone"
                      type="tel"
                      required
                      placeholder="Ex: (41) 99999-8888"
                      value={phone}
                      onChange={(e) => { setPhone(e.target.value); clearCheckoutFieldError("phone"); }}
                      className={`w-full bg-slate-50 text-slate-800 border rounded px-2 py-1 text-xs outline-none ${checkoutErrors.phone ? "border-red-500 bg-red-50" : "border-slate-200"}`}
                    />
                    {checkoutErrors.phone && (
                      <p className="text-xs text-red-600 font-bold mt-0.5">⚠ {checkoutErrors.phone}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 pt-1 border-t border-slate-50">
                  <input
                    type="checkbox"
                    id="saveUserDataOnOrder"
                    checked={saveUserDataOnOrder}
                    onChange={(e) => {
                      playSound("click");
                      setSaveUserDataOnOrder(e.target.checked);
                      localStorage.setItem("pizza_auto_save_profile", String(e.target.checked));
                    }}
                    className="w-3.5 h-3.5 accent-red-600 rounded text-red-600 cursor-pointer"
                  />
                  <label htmlFor="saveUserDataOnOrder" className="text-xs font-bold text-slate-500 cursor-pointer select-none">
                    💾 Lembrar meu cadastro para os próximos pedidos
                  </label>
                </div>
              </div>

              {/* Specific table form if Local Consumption */}
              {orderType === "mesa" && (
                <div className="bg-white p-3 rounded-xl border border-slate-100 space-y-2 text-left">
                  <h4 className="font-bold text-teal-700 text-xs border-b border-teal-100 pb-1 flex items-center gap-1 font-sans">
                    🍽️ Consumo Local na Mesa
                  </h4>
                  <div>
                    <label className="text-xs uppercase font-bold text-slate-400 block mb-0.5">Número da sua Mesa</label>
                    <input
                      id="checkout-field-tableNumber"
                      type="text"
                      required
                      placeholder="Ex: 5, 12, Balcão 2"
                      value={tableNumber}
                      onChange={(e) => { setTableNumber(e.target.value); clearCheckoutFieldError("tableNumber"); }}
                      className={`w-full bg-slate-50 text-slate-800 border rounded-lg px-2.5 py-2 text-xs font-black outline-none focus:ring-1 focus:ring-teal-500 ${checkoutErrors.tableNumber ? "border-red-500 bg-red-50" : "border-slate-200"}`}
                    />
                    {checkoutErrors.tableNumber && (
                      <p className="text-xs text-red-600 font-bold mt-0.5">⚠ {checkoutErrors.tableNumber}</p>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 leading-normal">
                    Fique à vontade! O seu pedido será preparado e servido diretamente na sua mesa assim que estiver pronto.
                  </p>
                </div>
              )}

              {/* Form Delivery - SHOW ONLY FOR ENTREGA */}
              {orderType === "entrega" && (
                <div className="bg-white p-3 rounded-xl border border-slate-100 space-y-3 text-left">
                  <h4 className="font-bold text-red-600 text-xs border-b border-red-50 pb-1 flex items-center gap-0.5"><MapPin className="w-3.5 h-3.5" /> Endereço de Destino</h4>

                  <div className="space-y-3">
                    {/* 1. RUA E NÚMERO PRIMEIRO (CONFORME REQUISITO: VALIDAR RUA PRIMEIRO) */}
                    <div className="grid grid-cols-3 gap-2">
                      <div className="col-span-2">
                        <label className="text-xs uppercase font-bold text-slate-400 block mb-0.5">Rua / Logradouro</label>
                        <input
                          id="checkout-field-street"
                          type="text"
                          required
                          placeholder="Ex: Av. Sete de Setembro"
                          value={street}
                          onChange={(e) => {
                            setStreet(e.target.value);
                            clearCheckoutFieldError("street");
                            localStorage.setItem("pizza_saved_street", e.target.value);
                          }}
                          className={`w-full bg-slate-50 text-slate-800 border rounded px-2 py-1 text-xs outline-none focus:border-red-400 font-medium ${checkoutErrors.street ? "border-red-500 bg-red-50" : "border-slate-200"}`}
                        />
                        {checkoutErrors.street && (
                          <p className="text-xs text-red-600 font-bold mt-0.5">⚠ {checkoutErrors.street}</p>
                        )}
                      </div>
                      <div>
                        <label className="text-xs uppercase font-bold text-slate-400 block mb-0.5">Número</label>
                        <input
                          id="checkout-field-number"
                          type="text"
                          required
                          placeholder="Ex: 405"
                          value={number}
                          onChange={(e) => {
                            setNumber(e.target.value);
                            clearCheckoutFieldError("number");
                            localStorage.setItem("pizza_saved_number", e.target.value);
                          }}
                          className={`w-full bg-slate-50 text-slate-800 border rounded px-2 py-1 text-xs outline-none focus:border-red-400 font-medium ${checkoutErrors.number ? "border-red-500 bg-red-50" : "border-slate-200"}`}
                        />
                        {checkoutErrors.number && (
                          <p className="text-xs text-red-600 font-bold mt-0.5">⚠ {checkoutErrors.number}</p>
                        )}
                      </div>
                    </div>

                    {/* 2. BAIRRO DE REFERENCIA (AUTOCOMPLETAR E SUGESTÕES DE CURITIBA) */}
                    <div>
                      <label className="text-xs uppercase font-bold text-slate-400 block mb-0.5">Bairro do Endereço (Ajuda a achar no mapa)</label>
                      <input
                        id="checkout-field-neighborhood"
                        type="text"
                        list="curitiba-bairros-list"
                        placeholder="Ex: São Francisco, Centro, Batel, Mercês..."
                        value={neighborhoodInput}
                        onChange={(e) => {
                          const val = e.target.value;
                          setNeighborhoodInput(val);
                          clearCheckoutFieldError("neighborhood");
                          localStorage.setItem("pizza_saved_neighborhoodInput", val);
                          
                          // Reconhecimento instantâneo ao digitar ou selecionar da lista
                          const normVal = val.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
                          if (normVal) {
                            const matched = neighborhoods.find(n => {
                              const normN = n.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
                              return normN === normVal;
                            });
                            if (matched) {
                              setSelectedNeighborhood(matched.name);
                              localStorage.setItem("pizza_saved_neighborhood", matched.name);
                              const normName = matched.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
                              const isZ = matched.fee === 0 || normName.includes("sao francisco") || normName.includes("centro") || normName.includes("centro historico") || (matched.distanceKm !== undefined && matched.distanceKm <= 2.0);
                              const f = isZ ? 0.00 : matched.fee;
                              setCustomGeocodedFee(f);
                              setDetectedDistance(matched.distanceKm || 1.5);
                              setDetectedIsExcluded(false);
                              setAddressFeedback(`✅ Bairro identificado: ${matched.name} • Taxa: ${f === 0 ? "Grátis (Taxa Zero)" : `R$ ${f.toFixed(2)}`}`);
                            }
                          }
                        }}
                        className={`w-full bg-slate-50 text-slate-800 border rounded px-2 py-1.5 text-xs outline-none focus:border-red-400 font-medium placeholder-slate-400 ${checkoutErrors.neighborhood ? "border-red-500 bg-red-50" : "border-slate-200"}`}
                      />
                      <datalist id="curitiba-bairros-list">
                        {neighborhoods.filter(n => n.isActive !== false && n.name !== "Retirada no Balcão").map((n) => (
                          <option key={n.name} value={n.name}>
                            {n.name}
                          </option>
                        ))}
                      </datalist>
                      {checkoutErrors.neighborhood && (
                        <p className="text-xs text-red-600 font-bold mt-0.5">⚠ {checkoutErrors.neighborhood}</p>
                      )}
                    </div>

                    {/* 3. COMPLEMENTO */}
                    <div>
                      <label className="text-xs uppercase font-bold text-slate-400 block mb-0.5">Ponto de Referência / Complemento</label>
                      <input 
                        type="text" 
                        placeholder="Ex: Próximo ao supermercado, Ap. 302"
                        value={reference}
                        onChange={(e) => {
                          setReference(e.target.value);
                          localStorage.setItem("pizza_saved_reference", e.target.value);
                        }}
                        className="w-full bg-slate-50 text-slate-800 border border-slate-200 rounded px-2 py-1 text-xs outline-none focus:border-red-400"
                      />
                    </div>

                    {/* 4. BOTÃO DE VALIDAÇÃO DE APOIO */}
                    <div className="flex gap-2 items-center justify-between">
                      <button
                        type="button"
                        disabled={isCalculatingDistance || !street.trim() || !number.trim()}
                        onClick={() => triggerAddressValidation(street, number, neighborhoodInput)}
                        className="bg-red-600 hover:bg-red-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-extrabold text-xs px-2.5 py-1 rounded transition cursor-pointer"
                      >
                        {isCalculatingDistance ? "Validando..." : "Validar Endereço"}
                      </button>
                      <span className="text-xs text-slate-400 font-medium font-mono">Validação Automática Segura</span>
                    </div>

                    {/* 4. FEEDBACK VISUAL EM TEMPO REAL */}
                    {addressFeedback && (
                      <div className={`p-2.5 rounded-lg border text-xs leading-relaxed font-bold ${
                        addressFeedback.includes("✅") 
                          ? "bg-emerald-50 border-emerald-200 text-emerald-800" 
                          : addressFeedback.includes("❌") 
                            ? "bg-rose-50 border-rose-200 text-rose-800 animate-pulse" 
                            : "bg-amber-50 border-amber-200 text-amber-850"
                      }`}>
                        {addressFeedback}
                      </div>
                    )}

                    {/* 5. BAIRRO DETERMINADO AUTOMATICAMENTE & SELETOR MANUAL DE APOIO */}
                    <div>
                      <label className="text-xs uppercase font-bold text-slate-400 block mb-0.5">Bairro de Entrega Atribuído</label>
                      {selectedNeighborhood ? (
                        <div className="w-full bg-slate-100 text-slate-800 border border-slate-300 rounded px-2.5 py-1.5 text-xs font-bold flex justify-between items-center shadow-xs">
                          <span className="flex items-center gap-1">📍 Bairro: <strong className="text-slate-900 uppercase font-extrabold">{selectedNeighborhood}</strong></span>
                          <span className={`px-2 py-0.5 rounded text-xs font-black ${
                            deliveryFee === 0 ? "bg-emerald-100 text-emerald-800 border border-emerald-200" : "bg-red-50 text-red-700 border border-red-100"
                          }`}>
                            Taxa: {deliveryFee === 0 ? "Grátis (Taxa Zero)" : `R$ ${deliveryFee.toFixed(2)}`}
                          </span>
                        </div>
                      ) : (
                        <div className="w-full bg-slate-50 text-slate-500 border border-slate-200 border-dashed rounded px-2.5 py-2 text-xs font-medium text-center leading-relaxed">
                          Aguardando validação ou selecione abaixo:
                        </div>
                      )}

                      {/* Dropdown de confirmação/seleção do bairro */}
                      <div className="mt-1.5">
                        <select
                          value={selectedNeighborhood}
                          onChange={(e) => {
                            const val = e.target.value;
                            setSelectedNeighborhood(val);
                            clearCheckoutFieldError("neighborhood");
                            setNeighborhoodInput(val);
                            localStorage.setItem("pizza_saved_neighborhood", val);
                            localStorage.setItem("pizza_saved_neighborhoodInput", val);
                            const found = neighborhoods.find(n => n.name === val);
                            if (found) {
                              const normN = val.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
                              const isZ = found.fee === 0 || normN.includes("sao francisco") || normN.includes("centro") || normN.includes("centro historico") || (found.distanceKm !== undefined && found.distanceKm <= 2.0);
                              const f = isZ ? 0.00 : found.fee;
                              setCustomGeocodedFee(f);
                              setDetectedDistance(found.distanceKm || 1.5);
                              setDetectedIsExcluded(false);
                              setAddressFeedback(`✅ Bairro confirmado: ${val} • Taxa: ${f === 0 ? "Grátis (Taxa Zero)" : `R$ ${f.toFixed(2)}`}`);
                            }
                          }}
                          className="w-full bg-white text-slate-800 border border-slate-300 rounded px-2 py-1 text-xs outline-none focus:border-red-400 font-medium cursor-pointer"
                        >
                          <option value="">-- Selecione ou confirme seu bairro em Curitiba --</option>
                          {neighborhoods.filter(n => n.isActive !== false && n.name !== "Retirada no Balcão").map((n) => {
                            const normN = n.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
                            const isZ = n.fee === 0 || normN.includes("sao francisco") || normN.includes("centro") || normN.includes("centro historico") || (n.distanceKm !== undefined && n.distanceKm <= 2.0);
                            return (
                              <option key={n.name} value={n.name}>
                                {n.name} — {isZ ? "Taxa Zero (Grátis)" : `R$ ${n.fee.toFixed(2)}`}
                              </option>
                            );
                          })}
                        </select>
                      </div>
                    </div>
                  </div>

                  {selectedNeighborhood === "Retirada no Balcão" && (
                    <div className="p-2 bg-yellow-50 text-yellow-850 rounded text-xs">
                      <strong>🏪 Modo Balcão Selecionado!</strong> O pedido estará pronto para você retirar na Av. Trajano Reis 289 em {preparationTimeEstimate} sem taxa de transporte.
                    </div>
                  )}
                </div>
              )}

              {/* Specific info text for Pickup */}
              {orderType === "retirada" && (
                <div className="bg-amber-50 border border-amber-200 p-3.5 rounded-xl text-left space-y-1 text-amber-900 leading-normal">
                  <p className="font-extrabold text-xs uppercase tracking-wide flex items-center gap-1.5 font-sans">
                    <span>🏪 Retirada Direta no Balcão</span>
                  </p>
                  <p className="text-xs leading-relaxed">
                    Você optou por retirar seu pedido pessoalmente na nossa pizzaria. <br />
                    📍 <strong>Endereço:</strong> Av. Trajano Reis, 289.<br />
                    ⏱️ <strong>Tempo Estimado:</strong> Estará pronto para retirada em cerca de <strong>{preparationTimeEstimate}</strong>. Não há cobrança de taxa de entrega!
                  </p>
                </div>
              )}

              {/* Payment details - SHOW ONLY FOR ENTREGA */}
              {orderType === "entrega" && (
                <div className="bg-white p-3 rounded-xl border border-slate-100 space-y-2.5 text-left">
                  <h4 className="font-bold text-red-600 text-xs border-b border-red-50 pb-1 flex items-center gap-0.5"><DollarSign className="w-3.5 h-3.5" /> Pagamento na Entrega</h4>

                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => { playSound("click"); setPaymentMethod("dinheiro"); }}
                      className={`p-2 rounded-lg border text-center font-bold tracking-tight text-xs cursor-pointer flex flex-col items-center gap-1 ${
                        paymentMethod === "dinheiro" ? "bg-red-50 border-red-400 text-red-700" : "bg-white border-slate-100 text-slate-500"
                      }`}
                    >
                      <DollarSign className="w-4 h-4" /> Dinheiro
                    </button>
                    <button
                      type="button"
                      onClick={() => { playSound("click"); setPaymentMethod("cartao_credito"); }}
                      className={`p-2 rounded-lg border text-center font-bold tracking-tight text-xs cursor-pointer flex flex-col items-center gap-1 ${
                        paymentMethod === "cartao_credito" ? "bg-red-50 border-red-400 text-red-700" : "bg-white border-slate-100 text-slate-500"
                      }`}
                    >
                      <CreditCard className="w-4 h-4" /> C. Crédito
                    </button>
                    <button
                      type="button"
                      onClick={() => { playSound("click"); setPaymentMethod("cartao_debito"); }}
                      className={`p-2 rounded-lg border text-center font-bold tracking-tight text-xs cursor-pointer flex flex-col items-center gap-1 ${
                        paymentMethod === "cartao_debito" ? "bg-red-50 border-red-400 text-red-700" : "bg-white border-slate-100 text-slate-500"
                      }`}
                    >
                      <CreditCard className="w-4 h-4" /> C. Débito
                    </button>
                  </div>

                  {paymentMethod === "dinheiro" && (
                    <div className="bg-slate-50 p-2.5 rounded border border-slate-200">
                      <label className="text-xs uppercase font-bold text-slate-500 block mb-1">Deseja receber troco para quanto?</label>
                      <input
                        id="checkout-field-cashChange"
                        type="text"
                        placeholder="Ex: Troco para R$ 100"
                        value={cashChangeText}
                        onChange={(e) => { setCashChangeText(e.target.value); clearCheckoutFieldError("cashChange"); }}
                        className={`w-full bg-white text-slate-800 border rounded px-2 py-1 text-xs outline-none ${checkoutErrors.cashChange ? "border-red-500 bg-red-50" : "border-slate-200"}`}
                      />
                      {checkoutErrors.cashChange && (
                        <p className="text-xs text-red-600 font-bold mt-0.5">⚠ {checkoutErrors.cashChange}</p>
                      )}
                      <p className="text-xs text-slate-400 mt-0.5">Caso não declare troco, entendemos que o valor será exato.</p>
                    </div>
                  )}
                </div>
              )}

              {/* Total finalization box */}
              <div className="bg-slate-900 text-white p-3.5 rounded-xl border border-slate-800 text-xs space-y-1.5 text-left">
                <div className="flex justify-between text-slate-400">
                  <span>Itens Selecionados:</span>
                  <span>R$ {cartSubtotal.toFixed(2)}</span>
                </div>
                {orderType === "entrega" && (
                  <div className="flex justify-between text-slate-400">
                    <span>Taxa de Entrega:</span>
                    <span>
                      {deliveryFee === 0 ? (
                        <span className="text-emerald-400 font-bold">Grátis (Taxa Livre)</span>
                      ) : (
                        `R$ ${deliveryFee.toFixed(2)}`
                      )}
                    </span>
                  </div>
                )}
                {couponDiscount > 0 && (
                  <div className="flex justify-between text-green-400 font-bold">
                    <span className="uppercase text-xs tracking-wider">{discountLabel}:</span>
                    <span>- R$ {couponDiscount.toFixed(2)}</span>
                  </div>
                )}
                {scheduledDiscount > 0 && (
                  <div className="flex justify-between text-emerald-400 font-bold">
                    <span className="uppercase text-xs tracking-wider">Desconto Entrega Programada:</span>
                    <span>- R$ {scheduledDiscount.toFixed(2)}</span>
                  </div>
                )}
                <hr className="border-slate-800" />
                <div className="flex justify-between items-center text-sm font-black pt-0.5">
                  <span className="text-slate-200">
                    {orderType === "entrega" ? "Total a Pagar na Entrega:" : orderType === "retirada" ? "Total do Pedido na Retirada:" : "Total do Pedido na Mesa:"}
                  </span>
                  <span className="text-yellow-400 font-mono font-black text-base">R$ {cartTotal.toFixed(2)}</span>
                </div>

                <p className="text-xs text-slate-400 leading-tight pt-1 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-yellow-400 fill-slate-950 shrink-0" />
                  {orderType === "entrega" 
                    ? "Pagamento direto no ato da entrega para o motoboy. Simples e rápido!" 
                    : orderType === "retirada" 
                      ? "Pague diretamente no caixa ao retirar suas pizzas quentinhas!" 
                      : "Pague no balcão ao finalizar sua refeição maravilhosa na casa!"}
                </p>

                {/* Como funciona: plataforma primeiro, aviso na tela e
                    em seguida WhatsApp com o pedido pronto (12/12/2026). */}
                <div className="bg-emerald-950/85 border border-emerald-500/40 text-emerald-100 p-3.5 rounded-xl text-xs leading-relaxed font-sans space-y-1.5 my-2.5 text-left shadow-sm">
                  <p className="font-extrabold text-emerald-300 uppercase tracking-tight flex items-center gap-1.5 text-xs">
                    <span>📲</span> Como funciona o envio
                  </p>
                  <p className="text-emerald-100 font-medium leading-relaxed">
                    Seu pedido vai primeiro para a plataforma da pizzaria. Em seguida, abrimos o WhatsApp com o seu pedido pronto — é só tocar em enviar lá. O envio pelo WhatsApp serve para você ter contato direto com a Pizza Bar, facilitando a comunicação sobre o seu pedido.
                  </p>
                </div>

                {(isStoreOpen && ((orderType === "entrega" && isDeliveryOpen) || ((orderType === "retirada" || orderType === "mesa") && (isBalcaoOpen || isDeliveryOpen)))) ? (
                  <div className="mt-3">
                    <button
                      type="submit"
                      disabled={isSubmitting || !!submittedSuccess}
                      className={`w-full text-white font-black text-xs sm:text-sm py-3.5 px-4 rounded-xl shadow-lg transition duration-200 uppercase tracking-wider flex flex-col items-center justify-center gap-0.5 border border-emerald-400/40 min-h-[44px] ${
                        isSubmitting || submittedSuccess
                          ? "bg-slate-500 cursor-not-allowed opacity-80"
                          : "bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] shadow-emerald-950/40 cursor-pointer"
                      }`}
                    >
                      {isSubmitting ? (
                        <>
                          <span className="flex items-center gap-2">⏳ Enviando pedido...</span>
                          <span className="text-xs font-bold normal-case tracking-normal text-slate-200">Aguarde, não toque de novo</span>
                        </>
                      ) : submittedSuccess ? (
                        <>
                          <span className="flex items-center gap-2">✅ Pedido enviado{submittedSuccess.orderNumber ? ` #${submittedSuccess.orderNumber}` : ""}</span>
                          <span className="text-xs font-bold normal-case tracking-normal text-slate-200">Enviado para a plataforma</span>
                        </>
                      ) : (
                        <>
                          <span className="flex items-center gap-2"><span className="text-base">🍕</span> Enviar pedido</span>
                          <span className="text-xs font-bold normal-case tracking-normal text-emerald-100">Vai para a plataforma e abre o WhatsApp</span>
                        </>
                      )}
                    </button>
                    {/* Erro de gravação JUNTO do botão (não só no topo),
                        para quem escolheu ficar no site no modal
                        pós-envio: botão manual de WhatsApp continua
                        disponível aqui. */}
                    {failedOrderWhatsApp && clientErrorBanner && cart.length > 0 && (
                      <div id="erro-envio-pedido" className="mt-3 bg-red-50 border-2 border-red-500 text-red-950 p-4 rounded-xl text-left shadow-lg space-y-3 animate-fade-in">
                        <p className="font-extrabold text-sm text-red-900 uppercase tracking-tight">⚠️ O pedido não foi gravado na plataforma</p>
                        <p className="text-xs font-medium leading-normal">{clientErrorBanner}</p>
                        <button
                          type="button"
                          onClick={() => {
                            playSound("click");
                            handleSendWhatsAppContingency(failedOrderWhatsApp.orderNumber, failedOrderWhatsApp.diagnostic);
                          }}
                          className="w-full bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white font-black text-xs py-3 px-3 rounded-xl shadow transition cursor-pointer flex items-center justify-center gap-2 uppercase tracking-wide border border-emerald-500/30 min-h-[44px]"
                        >
                          <span className="text-sm">💬</span> Enviar pelo WhatsApp{failedOrderWhatsApp.orderNumber ? ` (pedido #${failedOrderWhatsApp.orderNumber})` : ""}
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="bg-red-950/90 border border-red-500/60 text-red-100 p-4 rounded-xl text-center text-xs mt-3 leading-snug font-sans shadow-lg space-y-1">
                    <strong className="text-red-400 uppercase tracking-wider font-extrabold block text-sm">🔒 LOJA FECHADA NO MOMENTO</strong>
                    <span className="text-xs text-slate-300 block">
                      A loja está fechada e não está recebendo novos pedidos no momento. Por favor, tente novamente durante o horário de funcionamento.
                    </span>
                  </div>
                )}
              </div>

            </form>
          </div>
        )}

      </div>

      {/* FIXED CUSTOM MOBILE BOTTOM NAVIGATION BAR FOR FLOW DESIGN */}
      <div className="bg-white border-t border-slate-200 h-14 flex items-center justify-around text-slate-400 text-xs shrink-0 font-bold">
        <button 
          onClick={() => { playSound("click"); setView("browse"); }}
          className={`flex flex-col items-center transition cursor-pointer ${view === "browse" ? "text-red-600" : "hover:text-slate-600"}`}
        >
          <Pizza className="w-5 h-5 mb-0.5" />
          <span>Cardápio</span>
        </button>

        <button 
          onClick={() => { playSound("click"); setView("cart"); }}
          className={`relative flex flex-col items-center transition cursor-pointer ${
            view === "cart" || view === "checkout" ? "text-red-600" : "hover:text-slate-600"
          }`}
        >
          <div className="relative">
            <ShoppingBag className="w-5 h-5 mb-0.5" />
            {cart.length > 0 && (
              <span className="absolute -top-1 -right-1.5 bg-red-600 text-white text-xs h-4 w-4 rounded-full flex items-center justify-center font-black animate-scale-in">
                {cart.reduce((sum, it) => sum + it.quantity, 0)}
              </span>
            )}
          </div>
          <span>Carrinho</span>
        </button>

        <button 
          onClick={() => { playSound("click"); alert("Para realizar pedidos e rastrear em tempo real, use os botões da tela!"); }}
          className="flex flex-col items-center hover:text-slate-600 opacity-60 cursor-pointer"
        >
          <User className="w-5 h-5 mb-0.5" />
          <span>Perfil</span>
        </button>
      </div>

      {/* ========================================================
          MODAL 4: ADVANCED MEIO-A-MEIO OR 3 SIZES FLAVOR BUILDER
          ======================================================== */}
      {multiPizzaOpen && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50 animate-fade-in text-slate-800">
          <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] animate-scale-in">
            
            {/* Header banner */}
            <div className="bg-gradient-to-r from-red-600 to-orange-500 text-white p-3 flex justify-between items-center shrink-0">
              <div className="flex items-center gap-1.5">
                <Pizza className="w-4.5 h-4.5 animate-spin-slow" />
                <h3 className="font-extrabold text-xs uppercase text-white leading-none">Monte Sua Pizza Personalizada</h3>
              </div>
              <button 
                onClick={() => { playSound("click"); setMultiPizzaOpen(false); }}
                className="bg-black/20 hover:bg-black/35 rounded-full p-1 text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body flow scrolling */}
            <div className="flex-grow p-3 overflow-y-auto space-y-3.5 text-xs text-slate-700">
              
              {/* Step 1: Tamanho do disco de Pizza */}
              <div className="space-y-1.5">
                <span className="text-xs uppercase font-black text-slate-400">Passo 1: Tamanho do Disco de Massa</span>
                
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => { playSound("click"); setMultiSize("30cm"); }}
                    className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                      multiSize === "30cm" ? "bg-red-50 border-red-500 text-red-700 font-extrabold" : "bg-white border-slate-200 hover:bg-slate-50 text-slate-600"
                    }`}
                  >
                    <p className="text-xs font-bold">🍕 Média - 30cm</p>
                    <span className="text-xs text-slate-400 font-normal">Até 2 sabores</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => { playSound("click"); setMultiSize("40cm"); }}
                    className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                      multiSize === "40cm" ? "bg-red-50 border-red-500 text-red-700 font-extrabold" : "bg-white border-slate-200 hover:bg-slate-50 text-slate-600"
                    }`}
                  >
                    <p className="text-xs font-bold">🍕 Família - 40cm</p>
                    <span className="text-xs text-slate-400 font-normal">Até 3 sabores</span>
                  </button>
                </div>
              </div>

              {/* Step 2: Sabores check selections */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center text-xs uppercase font-black tracking-wider text-slate-400">
                  <span>Passo 2: Escolha e Ajuste os Sabores</span>
                  <span className="bg-red-100 text-red-800 px-1.5 py-0.2 rounded font-bold normal-case">
                    {new Set(selectedFlavorIds).size} de {multiSize === "30cm" ? 2 : 3} sabores
                  </span>
                </div>

                <p className="text-xs font-sans text-slate-400 pb-1">
                  * Escolha até {multiSize === "30cm" ? 2 : 3} sabores para uma pizza de {multiSize}. Aumente ou diminua a quantidade de cada sabor. Se os sabores têm preços diferentes, o valor final é a média entre eles.
                </p>

                {availablePizzaFlavors.length === 0 ? (
                  <div className="text-center p-4 bg-slate-50 border text-slate-400 italic">
                    Sem sabores de pizza disponíveis no sistema no momento. Cadastre ou ative no Admin!
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[220px] overflow-y-auto border border-slate-100 p-2 rounded-xl bg-slate-50/50">
                    {availablePizzaFlavors.map(flavor => {
                      const count = selectedFlavorIds.filter(fid => fid === flavor.id).length;
                      const isSelected = count > 0;
                      return (
                        <div 
                          key={flavor.id}
                          className={`p-2 rounded-lg border flex items-center justify-between transition ${
                            isSelected ? "bg-red-50 border-red-200 font-bold" : "bg-white border-slate-100 hover:bg-slate-50"
                          }`}
                        >
                          {/* Left info, clickable for selection if not chosen */}
                          <div 
                            onClick={() => {
                              if (!isSelected) {
                                playSound("click");
                                if (selectedFlavorIds.length >= flavorMaxCount) {
                                  alert(`Você já escolheu o máximo de sabores para esta pizza!`);
                                  return;
                                }
                                setSelectedFlavorIds(prev => [...prev, flavor.id]);
                              }
                            }}
                            className="flex items-center gap-2 min-w-0 flex-1 h-full select-none"
                          >
                            <div className={`w-5 h-5 rounded border flex items-center justify-center ${isSelected ? "bg-red-650 border-red-700 text-white font-extrabold" : "bg-white border-slate-300"} shrink-0`}>
                              {isSelected ? (
                                <span className="text-xs">{count}</span>
                              ) : (
                                <span className="text-slate-300 text-xs text-center font-bold font-sans">+</span>
                              )}
                            </div>
                            <div className="flex flex-col min-w-0 text-left">
                              <span className="truncate text-xs font-bold leading-tight text-slate-950">{flavor.name}</span>
                              <span className="text-xs font-black uppercase text-slate-400 leading-none">
                                ⭐ {getFixedPizzaFlavorType(flavor.name)}{isSweetPizzaName(flavor.name) ? " (doce)" : ""} 
                                {isSelected && ` • (${count} porções)`}
                              </span>
                            </div>
                          </div>

                          {/* Right Controls: Increment/Decrement and Price */}
                          <div className="flex items-center gap-2.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                            {isSelected && (
                              <div className="flex items-center bg-white border border-slate-200 rounded-lg shadow-xs select-none">
                                <button
                                  type="button"
                                  onClick={() => {
                                    playSound("click");
                                    setSelectedFlavorIds(prev => {
                                      const idx = prev.indexOf(flavor.id);
                                      if (idx > -1) {
                                        const next = [...prev];
                                        next.splice(idx, 1);
                                        return next;
                                      }
                                      return prev;
                                    });
                                  }}
                                  className="w-11 h-11 min-h-[44px] min-w-[44px] text-xs font-black text-slate-600 hover:text-red-600 flex items-center justify-center border-r border-slate-150 hover:bg-slate-100 rounded-l-lg cursor-pointer"
                                >
                                  -
                                </button>
                                <span className="font-sans font-black text-xs text-slate-800 px-1.5 min-w-[15px] text-center">
                                  {count}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (selectedFlavorIds.length >= flavorMaxCount) {
                                      alert(`Você já escolheu o máximo de sabores para esta pizza.`);
                                      return;
                                    }
                                    playSound("click");
                                    setSelectedFlavorIds(prev => [...prev, flavor.id]);
                                  }}
                                  className="w-11 h-11 min-h-[44px] min-w-[44px] text-xs font-black text-slate-600 hover:text-emerald-600 flex items-center justify-center border-l border-slate-150 hover:bg-slate-100 rounded-r-lg cursor-pointer"
                                >
                                  +
                                </button>
                              </div>
                            )}

                            <span className="font-mono text-slate-700 font-extrabold text-xs shrink-0">
                              R$ {(() => {
                                const type = getFixedPizzaFlavorType(flavor.name);
                                if (multiSize === "30cm") {
                                  if (type === "promocional") return Number(pizzaCategoryPrices?.promocional30cm ?? 41.90).toFixed(2);
                                  if (type === "especial") return Number(pizzaCategoryPrices?.especial30cm ?? 58.90).toFixed(2);
                                  return Number(pizzaCategoryPrices?.tradicional30cm ?? 46.90).toFixed(2);
                                } else {
                                  if (type === "promocional") return Number(pizzaCategoryPrices?.promocional40cm ?? 49.90).toFixed(2);
                                  if (type === "especial") return Number(pizzaCategoryPrices?.especial40cm ?? 73.90).toFixed(2);
                                  return Number(pizzaCategoryPrices?.tradicional40cm ?? 54.90).toFixed(2);
                                }
                              })()}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Step 3: Stuffed pizza borders */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <span className="text-xs uppercase font-black text-slate-400 block">Passo 3: Borda Recheada opcional</span>
                  {isEligibleForFreeBorderPromo && (
                    <span className="text-xs font-black text-emerald-600 animate-pulse bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                      🎉 BORDA GRÁTIS ATIVADA!
                    </span>
                  )}
                </div>
                
                <div className="grid grid-cols-1 gap-1 max-h-[110px] overflow-y-auto rounded-xl border border-slate-100 p-1.5">
                  {activeBorders.map(border => {
                    const isBorderSelected = selectedBorderId === border.id;
                    return (
                      <div 
                        key={border.id}
                        onClick={() => { playSound("click"); setSelectedBorderId(border.id); }}
                        className={`p-1.5 rounded-lg border text-left cursor-pointer transition flex justify-between items-center ${
                          isBorderSelected ? "bg-amber-50 border-amber-300 text-amber-900 font-bold" : "bg-white border-slate-100 hover:bg-slate-50 text-slate-600"
                        }`}
                      >
                        <span className="text-xs">{border.name}</span>
                        <span className="text-xs font-bold text-amber-700">
                          {border.id === "b0" ? (
                            "Sem custo"
                          ) : isEligibleForFreeBorderPromo ? (
                            <span className="text-emerald-600 font-extrabold uppercase text-xs">Grátis 🎉</span>
                          ) : border.price === 0 && !border.price30cm && !border.price40cm ? (
                            "Sem custo"
                          ) : (
                            `+ R$ ${(multiSize === "30cm" 
                              ? (border.price30cm !== undefined ? border.price30cm : border.price) 
                              : (border.price40cm !== undefined ? border.price40cm : border.price)
                            ).toFixed(2)}`
                          )}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Quantity or Observasions */}
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-1">
                  <label className="text-xs uppercase font-bold text-slate-400 block mb-0.5">Quantidade</label>
                  <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg">
                    <button 
                      type="button"
                      onClick={() => { playSound("click"); setMultiQty(prev => Math.max(1, prev - 1)); }}
                      className="w-11 h-11 min-h-[44px] min-w-[44px] rounded bg-white hover:bg-slate-200 text-slate-800 font-bold flex items-center justify-center"
                    >
                      -
                    </button>
                    <span className="w-4 text-center font-black">{multiQty}</span>
                    <button 
                      type="button"
                      onClick={() => { playSound("click"); setMultiQty(prev => prev + 1); }}
                      className="w-11 h-11 min-h-[44px] min-w-[44px] rounded bg-white hover:bg-slate-200 text-slate-800 font-bold flex items-center justify-center"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="col-span-2">
                  <label className="text-xs uppercase font-bold text-slate-400 block mb-0.5">Observações especiais</label>
                  <input
                    type="text"
                    placeholder="Sem cebola, bem assada..."
                    value={multiObservations}
                    onChange={(e) => setMultiObservations(e.target.value)}
                    className="w-full bg-slate-50 text-slate-800 border border-slate-200 rounded px-2 py-1.5"
                  />
                </div>
              </div>

            </div>

            {/* Modal footer calculated cost */}
            <div className="p-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between shrink-0">
              <div>
                <span className="text-xs uppercase text-slate-400 font-bold block">Preço por Unidade</span>
                <span className="font-mono text-base font-black text-red-600">R$ {computedMultiPizzaUnitPrice.toFixed(2)}</span>
              </div>

              <button
                type="button"
                onClick={handleAddMultiPizzaToCart}
                disabled={selectedFlavorIds.length === 0}
                className="bg-red-600 hover:bg-red-700 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white font-extrabold text-xs py-2 px-4 rounded-xl shadow transition duration-200 uppercase cursor-pointer"
              >
                🛒 Adicionar ao Carrinho
              </button>
            </div>

          </div>
        </div>
      )}


      {/* ========================================================
          DYNAMIC COMBO BUILDER MODAL
          ======================================================== */}
      {comboModalOpen && selectedCombo && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50 animate-fade-in text-slate-800">
          <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] animate-scale-in">
            
            {/* Header banner with golden/amber gradient for Combos */}
            <div className="bg-gradient-to-r from-amber-500 to-orange-600 text-white p-3 flex justify-between items-center shrink-0">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-4.5 h-4.5 text-yellow-300 animate-pulse" />
                <h3 className="font-extrabold text-xs uppercase text-white leading-none">Configurar Seu Combo</h3>
              </div>
              <button 
                onClick={() => { playSound("click"); setComboModalOpen(false); }}
                className="bg-black/20 hover:bg-black/35 rounded-full p-1 text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body flow scrolling */}
            <div className="flex-grow p-3 overflow-y-auto space-y-3.5 text-xs text-slate-700">
              
              {/* Info section */}
              <div className="bg-amber-50 border border-amber-100 p-2.5 rounded-xl text-xs text-amber-900 leading-tight">
                <span className="font-bold">✨ Incluso neste Combo:</span>
                <p className="mt-1">1 Pizza {selectedCombo.targetSize === "30cm" ? "Média (30cm)" : "Gigante (40cm)"} com até 2 sabores de sua escolha + 1 Refrigerante gelado!</p>
              </div>

              {/* Step 1: Sabores check selections */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-baseline">
                  <span className="text-xs uppercase font-black text-slate-400">Passo 1: Selecione os Sabores da Pizza</span>
                  <span className="text-xs font-black text-amber-600 uppercase">
                    ({comboSelectedFlavorIds.length}/2 Fatias)
                  </span>
                </div>

                <p className="text-xs text-slate-400 font-medium">Selecione até 2 sabores. Se escolher 1 sabor, a pizza será inteira deste sabor. Se escolher 2 sabores, será metade/metade.</p>

                <div className="space-y-1 max-h-[160px] overflow-y-auto border border-slate-100 p-1.5 rounded-xl bg-slate-50">
                  {(() => {
                    const allowedTypes = selectedCombo.allowedFlavorCategories || ["promocional", "tradicional", "especial"];
                    return availablePizzaFlavors.filter(flavor => {
                      const type = (flavor.flavorType || getFixedPizzaFlavorType(flavor.name) || "tradicional").toLowerCase().trim();
                      return allowedTypes.includes(type);
                    });
                  })().map(flavor => {
                    const count = comboSelectedFlavorIds.filter(fid => fid === flavor.id).length;
                    const isSelected = count > 0;
                    
                    return (
                      <div 
                        key={`combo-flavor-${flavor.id}`}
                        onClick={() => {
                          playSound("click");
                          setComboSelectedFlavorIds(prev => {
                            const currentCount = prev.filter(fid => fid === flavor.id).length;
                            if (currentCount > 0) {
                              // Is already selected, remove all fatias of this flavor
                              return prev.filter(fid => fid !== flavor.id);
                            } else {
                              // If already at 2 fatias max limit, prevent adding
                              if (prev.length >= 2) {
                                alert("Você já selecionou os 2 sabores da pizza para o seu combo! Remova um para adicionar outro.");
                                return prev;
                              }
                              return [...prev, flavor.id];
                            }
                          });
                        }}
                        className={`flex items-center justify-between p-1.5 rounded-lg border transition cursor-pointer select-none ${
                          isSelected 
                            ? "bg-amber-50/60 border-amber-300 text-amber-950 font-medium" 
                            : "bg-white border-slate-100 hover:bg-slate-100/50 text-slate-700"
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <input 
                            type="checkbox"
                            checked={isSelected}
                            readOnly
                            className="rounded border-slate-300 text-amber-600 focus:ring-amber-500 w-3.5 h-3.5"
                          />
                          <div className="flex flex-col min-w-0 text-left">
                            <span className="truncate text-xs font-bold leading-tight text-slate-950">{flavor.name}</span>
                            <span className="text-xs font-black uppercase text-slate-400 leading-none">
                              ⭐ {(flavor.flavorType || getFixedPizzaFlavorType(flavor.name) || "tradicional")}{isSweetPizzaName(flavor.name) ? " (doce)" : ""} 
                              {isSelected && ` • (${count === 1 && comboSelectedFlavorIds.length === 1 ? "Inteira" : "Meia"})`}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                          {isSelected && comboSelectedFlavorIds.length === 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                playSound("click");
                                setComboSelectedFlavorIds(prev => [...prev, flavor.id]);
                              }}
                              className="bg-amber-100 hover:bg-amber-200 text-amber-900 font-extrabold text-xs px-2 py-0.5 rounded uppercase cursor-pointer"
                            >
                              Fazer Meia / Meia
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: Drink Options */}
              <div className="space-y-1.5">
                <span className="text-xs uppercase font-black text-slate-400">Passo 2: Escolha o Refrigerante Incluso</span>
                
                <div className="grid grid-cols-2 gap-1.5">
                  {(() => {
                    const drinks = (selectedCombo.includedSodas || [])
                      .map((id: string) => menuItems.find(i => i.id === id))
                      .filter(Boolean)
                      .map((i: any) => i.name);
                    
                    return drinks.length > 0 
                      ? drinks 
                      : (selectedCombo.comboType === "casal" 
                          ? ["Coca-Cola Lata", "Guaraná Antarctica Lata", "Fanta Laranja Lata", "Guaraná Antarctica 1L"]
                          : ["Coca-Cola 2L", "Guaraná Antarctica 2L", "Fanta Laranja 2L"]);
                  })().map(drinkOpt => (
                    <button
                      key={drinkOpt}
                      type="button"
                      onClick={() => { playSound("click"); setComboSelectedDrink(drinkOpt); }}
                      className={`p-2 rounded-xl border text-center transition cursor-pointer text-xs font-bold ${
                        comboSelectedDrink === drinkOpt 
                          ? "bg-amber-50 border-amber-500 text-amber-900" 
                          : "bg-white border-slate-200 hover:bg-slate-50 text-slate-600"
                      }`}
                    >
                      🥤 {drinkOpt}
                    </button>
                  ))}
                </div>
              </div>

              {/* Step 3: Borda Recheada */}
              <div className="space-y-1.5">
                <span className="text-xs uppercase font-black text-slate-400">Passo 3: Borda Recheada (Opcional)</span>
                
                <div className="grid grid-cols-3 gap-1">
                  {(() => {
                    const allowedBorders = (selectedCombo.includedBorders && selectedCombo.includedBorders.length > 0)
                      ? activeBorders.filter(b => selectedCombo.includedBorders!.includes(b.id) || b.id === "b0")
                      : activeBorders;
                    
                    return allowedBorders;
                  })().map(b => {
                    const isBorderIncludedFree = selectedCombo.includedBorders && selectedCombo.includedBorders.includes(b.id);
                    const price = isBorderIncludedFree
                      ? 0
                      : (selectedCombo.targetSize === "30cm" 
                          ? (b.price30cm !== undefined ? b.price30cm : b.price) 
                          : (b.price40cm !== undefined ? b.price40cm : b.price));
                    const isSelected = comboSelectedBorderId === b.id;
                    
                    return (
                      <button
                        key={`combo-border-${b.id}`}
                        type="button"
                        onClick={() => { playSound("click"); setComboSelectedBorderId(b.id); }}
                        className={`p-1.5 rounded-lg border text-center transition cursor-pointer flex flex-col justify-between h-[52px] ${
                          isSelected ? "bg-amber-50 border-amber-500 text-amber-900 font-extrabold" : "bg-white border-slate-200 hover:bg-slate-50 text-slate-600"
                        }`}
                      >
                        <p className="text-xs font-bold truncate w-full">{b.name}</p>
                        <span className="text-xs font-mono font-black text-amber-600">
                          {price === 0 ? "Grátis" : `+R$ ${price.toFixed(2)}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 4: Observações */}
              <div className="space-y-1">
                <label className="text-xs uppercase font-bold text-slate-400 block mb-0.5">Observações especiais</label>
                <input
                  type="text"
                  placeholder="Sem cebola, bem assada..."
                  value={comboObservations}
                  onChange={(e) => setComboObservations(e.target.value)}
                  className="w-full bg-slate-50 text-slate-800 border border-slate-200 rounded px-2 py-1.5"
                />
              </div>

            </div>

            {/* Modal footer calculated cost */}
            <div className="p-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between shrink-0">
              <div>
                <span className="text-xs uppercase text-slate-400 font-bold block">Preço do Combo</span>
                <span className="font-mono text-base font-black text-amber-600">
                  R$ {(() => {
                    const borderObj = activeBorders.find(b => b.id === comboSelectedBorderId);
                    const size = selectedCombo.targetSize;
                    const borderPrice = borderObj 
                      ? (size === "30cm" 
                          ? (borderObj.price30cm !== undefined ? borderObj.price30cm : borderObj.price) 
                          : (borderObj.price40cm !== undefined ? borderObj.price40cm : borderObj.price))
                      : 0;
                    return (selectedCombo.price + borderPrice).toFixed(2);
                  })()}
                </span>
              </div>

              <button
                type="button"
                onClick={handleSaveComboToCart}
                disabled={comboSelectedFlavorIds.length === 0}
                className="bg-amber-500 hover:bg-amber-600 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white font-extrabold text-xs py-2 px-4 rounded-xl shadow transition duration-200 uppercase cursor-pointer"
              >
                🛒 Confirmar Combo
              </button>
            </div>

          </div>
        </div>
      )}



      {/* ========================================================
          MEU CADASTRO (CUSTOMER PROFILE REGISTRATION MODAL)
          ======================================================== */}
      {isProfileModalOpen && (
        <div className="fixed inset-0 bg-slate-950/70 flex items-center justify-center p-4 z-[100] animate-fade-in backdrop-blur-xs">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto border border-slate-100 flex flex-col">
            
            {/* Modal Header */}
            <div className="p-4 bg-gradient-to-r from-red-600 to-orange-500 text-white flex justify-between items-center shrink-0 rounded-t-3xl">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center">
                  <User className="w-4 h-4 text-white" />
                </div>
                <div>
                  <h3 className="font-extrabold text-xs uppercase text-white tracking-wider">Meu Cadastro de Cliente</h3>
                  <p className="text-xs text-red-100 font-semibold">Preencha uma vez para agilizar todos os pedidos!</p>
                </div>
              </div>
              <button 
                onClick={() => {
                  playSound("click");
                  setIsProfileModalOpen(false);
                }}
                className="p-1 hover:bg-white/20 rounded-full transition cursor-pointer"
              >
                <X className="w-5 h-5 text-white" />
              </button>
            </div>

            {/* Modal Body / Profile Form */}
            <div className="p-5 space-y-4 text-slate-700 text-xs text-left">
              <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100 space-y-3">
                <h4 className="font-extrabold text-xs text-red-600 uppercase border-b border-red-100 pb-1 flex items-center gap-1">
                  <User className="w-3.5 h-3.5" /> Informações de Contato
                </h4>

                <div className="space-y-2.5">
                  <div>
                    <label className="text-xs uppercase font-bold text-slate-400 block mb-1">Nome Completo</label>
                    <input 
                      type="text"
                      placeholder="Ex: Pedro Lopes"
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      className="w-full bg-white text-slate-800 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-red-400"
                    />
                  </div>
                  <div>
                    <label className="text-xs uppercase font-bold text-slate-400 block mb-1">WhatsApp / Telefone Celular</label>
                    <input 
                      type="tel"
                      placeholder="Ex: (11) 99321-1224"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full bg-white text-slate-800 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-red-400"
                    />
                  </div>
                </div>
              </div>

              <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100 space-y-3">
                <h4 className="font-extrabold text-xs text-red-600 uppercase border-b border-red-100 pb-1 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" /> Endereço de Entrega Padrão
                </h4>

                <div className="space-y-3">
                  {/* 1. RUA E NÚMERO FIRST */}
                  <div className="grid grid-cols-3 gap-2">
                    <div className="col-span-2">
                      <label className="text-xs uppercase font-bold text-slate-400 block mb-1">Rua / Logradouro</label>
                      <input 
                        type="text"
                        placeholder="Ex: Av. Sete de Setembro"
                        value={street}
                        onChange={(e) => {
                          setStreet(e.target.value);
                          localStorage.setItem("pizza_saved_street", e.target.value);
                        }}
                        className="w-full bg-white text-slate-800 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-red-400 font-medium"
                      />
                    </div>
                    <div>
                      <label className="text-xs uppercase font-bold text-slate-400 block mb-1">Número</label>
                      <input 
                        type="text"
                        placeholder="Ex: 405"
                        value={number}
                        onChange={(e) => {
                          setNumber(e.target.value);
                          localStorage.setItem("pizza_saved_number", e.target.value);
                        }}
                        className="w-full bg-white text-slate-800 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-red-400 font-medium"
                      />
                    </div>
                  </div>

                  {/* 2. BAIRRO DE REFERENCIA (OPCIONAL - BUSCA PRECISA) */}
                  <div>
                    <label className="text-xs uppercase font-bold text-slate-400 block mb-1">Bairro do Endereço (Ajuda a achar no mapa)</label>
                    <input 
                      type="text"
                      list="curitiba-bairros-list-profile"
                      placeholder="Ex: São Francisco, Centro, Batel, Mercês..."
                      value={neighborhoodInput}
                      onChange={(e) => {
                        const val = e.target.value;
                        setNeighborhoodInput(val);
                        localStorage.setItem("pizza_saved_neighborhoodInput", val);

                        const normVal = val.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
                        if (normVal) {
                          const matched = neighborhoods.find(n => {
                            const normN = n.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
                            return normN === normVal;
                          });
                          if (matched) {
                            setSelectedNeighborhood(matched.name);
                            localStorage.setItem("pizza_saved_neighborhood", matched.name);
                            const normName = matched.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
                            const isZ = matched.fee === 0 || normName.includes("sao francisco") || normName.includes("centro") || normName.includes("centro historico") || (matched.distanceKm !== undefined && matched.distanceKm <= 2.0);
                            const f = isZ ? 0.00 : matched.fee;
                            setCustomGeocodedFee(f);
                            setDetectedDistance(matched.distanceKm || 1.5);
                            setDetectedIsExcluded(false);
                            setAddressFeedback(`✅ Bairro identificado: ${matched.name} • Taxa: ${f === 0 ? "Grátis (Taxa Zero)" : `R$ ${f.toFixed(2)}`}`);
                          }
                        }
                      }}
                      className="w-full bg-white text-slate-800 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-red-400 font-medium placeholder-slate-400"
                    />
                    <datalist id="curitiba-bairros-list-profile">
                      {neighborhoods.filter(n => n.isActive !== false && n.name !== "Retirada no Balcão").map((n) => (
                        <option key={n.name} value={n.name} />
                      ))}
                    </datalist>
                  </div>

                  {/* 3. COMPLEMENTO */}
                  <div>
                    <label className="text-xs uppercase font-bold text-slate-400 block mb-1">Complemento / Ponto de Referência</label>
                    <input 
                      type="text"
                      placeholder="Ex: Ap. 302, Próximo ao mercado"
                      value={reference}
                      onChange={(e) => {
                        setReference(e.target.value);
                        localStorage.setItem("pizza_saved_reference", e.target.value);
                      }}
                      className="w-full bg-white text-slate-800 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-red-400"
                    />
                  </div>

                  {/* 4. BOTOES & STATUS */}
                  <div className="flex gap-2 items-center justify-between">
                    <button
                      type="button"
                      disabled={isCalculatingDistance || !street.trim() || !number.trim()}
                      onClick={() => triggerAddressValidation(street, number, neighborhoodInput)}
                      className="bg-red-600 hover:bg-red-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-extrabold text-xs px-2.5 py-1.5 rounded-xl transition cursor-pointer"
                    >
                      {isCalculatingDistance ? "Validando..." : "Validar Endereço"}
                    </button>
                    <span className="text-xs text-slate-400 font-mono">Segurança e Precisão</span>
                  </div>

                  {/* 5. FEEDBACK VISUAL */}
                  {addressFeedback && (
                    <div className={`p-2 rounded-xl border text-xs leading-relaxed font-bold ${
                      addressFeedback.includes("✅") 
                        ? "bg-emerald-50 border-emerald-200 text-emerald-800" 
                        : addressFeedback.includes("❌") 
                          ? "bg-rose-50 border-rose-200 text-rose-800 animate-pulse" 
                          : "bg-amber-50 border-amber-200 text-amber-850"
                    }`}>
                      {addressFeedback}
                    </div>
                  )}

                  {/* 6. BAIRRO DETERMINADO */}
                  <div>
                    <label className="text-xs uppercase font-bold text-slate-400 block mb-1">Bairro Habitual Definido</label>
                    {selectedNeighborhood ? (
                      <div className="w-full bg-white text-slate-800 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold flex justify-between items-center shadow-xs">
                        <span className="flex items-center gap-1 text-slate-700">📍 Bairro: <strong className="text-slate-900 uppercase font-black">{selectedNeighborhood}</strong></span>
                        <span className={`px-2 py-0.5 rounded text-xs font-bold ${
                          deliveryFee === 0 ? "bg-emerald-100 text-emerald-800 border border-emerald-200" : "bg-red-50 text-red-700 border border-red-100"
                        }`}>
                          Taxa: {deliveryFee === 0 ? "Grátis (Taxa Zero)" : `R$ ${deliveryFee.toFixed(2)}`}
                        </span>
                      </div>
                    ) : (
                      <div className="w-full bg-slate-100 text-slate-400 border border-slate-200 border-dashed rounded-xl px-3 py-2 text-xs font-medium text-center">
                        Digite rua, número e bairro acima ou selecione abaixo:
                      </div>
                    )}

                    <div className="mt-1.5">
                      <select
                        value={selectedNeighborhood}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSelectedNeighborhood(val);
                          setNeighborhoodInput(val);
                          localStorage.setItem("pizza_saved_neighborhood", val);
                          localStorage.setItem("pizza_saved_neighborhoodInput", val);
                          const found = neighborhoods.find(n => n.name === val);
                          if (found) {
                            const normN = val.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
                            const isZ = found.fee === 0 || normN.includes("sao francisco") || normN.includes("centro") || normN.includes("centro historico") || (found.distanceKm !== undefined && found.distanceKm <= 2.0);
                            const f = isZ ? 0.00 : found.fee;
                            setCustomGeocodedFee(f);
                            setDetectedDistance(found.distanceKm || 1.5);
                            setDetectedIsExcluded(false);
                            setAddressFeedback(`✅ Bairro confirmado: ${val} • Taxa: ${f === 0 ? "Grátis (Taxa Zero)" : `R$ ${f.toFixed(2)}`}`);
                          }
                        }}
                        className="w-full bg-white text-slate-800 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-red-400 font-medium cursor-pointer"
                      >
                        <option value="">-- Selecione seu bairro em Curitiba --</option>
                        {neighborhoods.filter(n => n.isActive !== false && n.name !== "Retirada no Balcão").map((n) => {
                          const normN = n.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
                          const isZ = n.fee === 0 || normN.includes("sao francisco") || normN.includes("centro") || normN.includes("centro historico") || (n.distanceKm !== undefined && n.distanceKm <= 2.0);
                          return (
                            <option key={n.name} value={n.name}>
                              {n.name} — {isZ ? "Taxa Zero (Grátis)" : `R$ ${n.fee.toFixed(2)}`}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-emerald-50 text-emerald-800 p-3 rounded-2xl flex items-start gap-2.5 border border-emerald-100">
                <Info className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <p className="text-xs leading-relaxed">
                  <strong>Segurança dos Seus Dados:</strong> Seus dados de contato e entrega ficam armazenados em segurança no cache do seu próprio dispositivo, de forma privativa. Eles nunca são transmitidos para terceiros!
                </p>
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    playSound("click");
                    setIsProfileModalOpen(false);
                  }}
                  className="w-1/2 border border-slate-200 text-slate-500 font-extrabold tracking-wide text-xs py-3 rounded-2xl cursor-pointer hover:bg-slate-100 transition"
                >
                  Fechar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSound("new-order");
                    // Salvar valores de contato e endereço no localStorage de forma limpa
                    localStorage.setItem("pizza_saved_clientName", clientName.trim());
                    localStorage.setItem("pizza_saved_phone", phone.trim());
                    localStorage.setItem("pizza_saved_street", selectedNeighborhood === "Retirada no Balcão" ? "" : street.trim());
                    localStorage.setItem("pizza_saved_number", selectedNeighborhood === "Retirada no Balcão" ? "" : number.trim());
                    localStorage.setItem("pizza_saved_neighborhoodInput", selectedNeighborhood === "Retirada no Balcão" ? "" : neighborhoodInput.trim());
                    localStorage.setItem("pizza_saved_neighborhood", selectedNeighborhood);
                    localStorage.setItem("pizza_saved_reference", reference.trim());
                    localStorage.setItem("pizza_auto_save_profile", "true");
                    
                    setIsProfileModalOpen(false);
                    setClientSuccessBanner("Cadastro atualizado e salvo com sucesso! Os seus dados serão pré-preenchidos automaticamente ao fazer pedidos.");
                    setTimeout(() => setClientSuccessBanner(null), 5000);
                  }}
                  className="w-1/2 bg-red-600 hover:bg-red-700 text-white font-extrabold tracking-wide text-xs py-3 rounded-2xl cursor-pointer shadow-lg hover:shadow-red-200 transition"
                >
                  💾 Salvar Dados
                </button>
              </div>
            </div>
 
          </div>
        </div>
      )}
 
      {/* ========================================================
          CONFIGURAÇÃO DE SONS E ALERTAS DO CLIENTE
          ======================================================== */}
      {isSoundModalOpen && (
        <div className="fixed inset-0 bg-slate-950/70 flex items-center justify-center p-4 z-[100] animate-fade-in backdrop-blur-xs">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto border border-slate-100 flex flex-col p-6 space-y-5 text-slate-800">
            
            {/* Modal Header */}
            <div className="flex justify-between items-center pb-3 border-b border-slate-150 shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center">
                  <Volume2 className="w-4 h-4 text-red-600" />
                </div>
                <div className="text-left">
                  <h3 className="font-extrabold text-sm uppercase text-slate-900 tracking-wider">Sons e Alertas</h3>
                  <p className="text-xs text-slate-400 font-semibold">Escolha o seu toque de notificação</p>
                </div>
              </div>
              <button 
                onClick={() => {
                  playSound("click");
                  setIsSoundModalOpen(false);
                }}
                className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-600 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="space-y-4 text-left">
              <p className="text-xs text-slate-500 leading-relaxed">
                Personalize o som de notificação que toca quando o status do seu pedido mudar (ex: quando sair para entrega) ou quando a pizzaria enviar uma nova mensagem de chat.
              </p>

              {/* Toque de Alerta */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-650 block">Escolher Toque</label>
                <select
                  value={clientSoundTone}
                  onChange={(e) => {
                    const val = e.target.value;
                    setClientSoundTone(val);
                    localStorage.setItem("pizza_sound_config_client", val);
                    playPresetTone(val, clientSoundVolume, getCustomSound("client") || undefined);
                  }}
                  className="w-full bg-slate-50 text-slate-800 border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-red-400"
                >
                  <option value="default">Padrão do Sistema 🔊</option>
                  <option value="chime">Sino Alegre 🍕</option>
                  <option value="retro_ring">Telefone Retrô ☎️</option>
                  <option value="alarm">Alerta Urgente 🚨</option>
                  <option value="bubble">Bolha / Pop 💬</option>
                  <option value="classic">Bip Clássico 🔔</option>
                  <option value="custom">Som Personalizado (.mp3 / .wav) 📁</option>
                </select>
              </div>

              {/* Controle de Volume */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-650 block flex justify-between items-center">
                  <span>Volume da Notificação</span>
                  <span className="text-red-600 font-mono text-xs">{Math.round(clientSoundVolume * 100)}%</span>
                </label>
                <div className="flex items-center gap-3">
                  <Volume2 className="text-slate-400 w-4 h-4 shrink-0" />
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={clientSoundVolume}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      setClientSoundVolume(val);
                      localStorage.setItem("pizza_sound_volume_client", String(val));
                    }}
                    className="w-full accent-red-600 bg-slate-100 rounded-lg h-2 cursor-pointer"
                  />
                </div>
              </div>

              {/* Upload de Som Customizado */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-650 block">Fazer Upload de Som (.mp3, .wav, .ogg)</label>
                <div className="relative">
                  <input
                    type="file"
                    accept="audio/*,audio/mp3,audio/mpeg,audio/wav,audio/ogg,audio/x-wav,.mp3,.wav,.ogg"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;

                      if (file.size > 8.0 * 1024 * 1024) {
                        alert("⚠️ Arquivo muito grande! Escolha um arquivo de até 8.0 MB.");
                        return;
                      }

                      const reader = new FileReader();
                      reader.onload = (event) => {
                        const result = event.target?.result as string;
                        if (result) {
                          try {
                            saveCustomSound("client", result);
                            localStorage.setItem("pizza_sound_custom_name_client", file.name);
                            setClientCustomSoundName(file.name);
                            
                            // Seleciona automaticamente o som customizado e toca
                            setClientSoundTone("custom");
                            localStorage.setItem("pizza_sound_config_client", "custom");
                            playPresetTone("custom", clientSoundVolume, result);
                          } catch (err) {
                            alert("Erro ao salvar o áudio! Tente um arquivo menor ou compactado.");
                          }
                        }
                      };
                      reader.readAsDataURL(file);
                    }}
                    className="hidden"
                    id="client-sound-file-upload"
                  />
                  <label
                    htmlFor="client-sound-file-upload"
                    className="w-full bg-slate-100 hover:bg-slate-200 border border-slate-200 hover:border-slate-300 text-slate-600 hover:text-slate-800 rounded-xl px-3 py-2 text-xs flex items-center justify-center gap-2 cursor-pointer transition font-bold"
                  >
                    📁 Escolher Arquivo de Áudio
                  </label>
                </div>
                <span className="text-xs text-red-600 font-mono block truncate" title={clientCustomSoundName}>
                  Ativo: {clientCustomSoundName}
                </span>
              </div>

              {/* Dica mobile */}
              <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100">
                <p className="text-xs text-slate-500 leading-normal">
                  💡 <strong>Importante para celulares:</strong> Toque no botão de testar toque abaixo para autorizar o navegador a tocar notificações e alertas no seu aparelho!
                </p>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  const customData = getCustomSound("client") || "";
                  playPresetTone(clientSoundTone, clientSoundVolume, customData);
                }}
                className="w-full bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs py-3 rounded-2xl shadow-lg hover:shadow-red-200 transition cursor-pointer flex-1"
              >
                🔔 Testar Toque Selecionado
              </button>
              <button
                type="button"
                onClick={() => {
                  stopCustomAudio();
                }}
                className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs py-3 rounded-2xl border border-slate-200 transition cursor-pointer flex-1"
              >
                🛑 Parar Toque
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ========================================================
          MODAL 6: MEUS CUPONS (MY SPECIAL COUPONS PANEL)
          ======================================================== */}
      {isCouponsModalOpen && (
        <div className="fixed inset-0 bg-slate-950/70 flex items-center justify-center p-4 z-[100] animate-fade-in backdrop-blur-xs text-slate-800">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md max-h-[85vh] overflow-hidden border border-slate-100 flex flex-col">
            
            {/* Modal Header */}
            <div className="p-4 bg-gradient-to-r from-amber-550 to-yellow-500 text-slate-900 flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2 text-left">
                <div className="w-8 h-8 rounded-full bg-slate-905/10 flex items-center justify-center">
                  <Tag className="w-4 h-4 text-slate-900" />
                </div>
                <div>
                  <h3 className="font-extrabold text-xs uppercase text-slate-900 tracking-wider leading-none">Meus Cupons</h3>
                  <p className="text-xs text-slate-800 font-bold tracking-tight">Consulte os cupons disponíveis para usar em seus pedidos</p>
                </div>
              </div>
              <button 
                onClick={() => {
                  playSound("click");
                  setIsCouponsModalOpen(false);
                }}
                className="p-1.5 hover:bg-black/10 rounded-full transition cursor-pointer"
              >
                <X className="w-5 h-5 text-slate-900" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto space-y-4 flex-grow text-left">
              
              {/* General Active Store Coupons */}
              <div className="space-y-2">
                <h4 className="font-extrabold text-xs text-red-605 uppercase flex items-center gap-1 border-b border-red-100 pb-1">
                  <span>🏷️</span> Cupons Disponíveis na Loja
                </h4>

                <div className="space-y-2">
                  {coupons.filter(c => c.isActive !== false && !c.isScratchReward).length === 0 ? (
                    <p className="text-xs text-slate-400 italic">Nenhum cupom público ativo no momento.</p>
                  ) : (
                    coupons.filter(c => c.isActive !== false && !c.isScratchReward).map(c => (
                      <div key={c.code} className="bg-slate-50 border border-slate-150 rounded-2xl p-3 flex items-center justify-between text-left">
                        <div className="space-y-0.5">
                          <p className="font-bold text-slate-700 font-mono text-xs uppercase">{c.code}</p>
                          <p className="text-slate-500 text-xs font-medium leading-none uppercase">{(c.description || "").toUpperCase()}</p>
                          {c.minOrderValue && c.minOrderValue > 0 && (
                            <p className="text-xs text-slate-400 font-mono">Min. Pedido: R$ {Number(c.minOrderValue || 0).toFixed(2)}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            playSound("click");
                            setAppliedCouponCode(c.code);
                            setCouponSuccess(`Cupom ${c.code} aplicado!`);
                            setIsCouponsModalOpen(false);
                          }}
                          className="bg-slate-200 hover:bg-slate-900 hover:text-white text-slate-700 font-bold uppercase text-xs px-3 py-1.5 rounded-lg transition-all cursor-pointer shrink-0"
                        >
                          Usar
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

            </div>

            {/* Modal Footer */}
            <div className="p-3.5 bg-slate-50 border-t border-slate-100 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setIsCouponsModalOpen(false)}
                className="bg-slate-900 text-white font-bold uppercase text-xs py-2 px-5 rounded-xl cursor-pointer hover:bg-black transition"
              >
                Voltar ao Cardápio
              </button>
            </div>

          </div>
        </div>
      )}

      {/* Modal pós-envio: plataforma primeiro, WhatsApp em seguida
          (12/12/2026). Sucesso e falha têm textos honestos e
          diferentes; a contagem navega na mesma aba para o wa.me. */}
      {whatsAppRedirect && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[10000] flex items-center justify-center p-4 animate-in fade-in duration-300" role="dialog" aria-modal="true">
          <div className={`bg-slate-900 border-2 rounded-2xl p-6 max-w-md w-full shadow-2xl text-center relative overflow-hidden ${whatsAppRedirect.platformOk ? "border-emerald-500/60" : "border-amber-500/60"}`}>
            <div className={`absolute top-0 left-0 right-0 h-1.5 animate-pulse ${whatsAppRedirect.platformOk ? "bg-gradient-to-r from-emerald-500 via-amber-400 to-emerald-500" : "bg-gradient-to-r from-amber-500 via-red-400 to-amber-500"}`} />
            <div className="text-5xl mb-4">{whatsAppRedirect.platformOk ? "✅" : "⚠️"}</div>
            {whatsAppRedirect.platformOk ? (
              <>
                <h3 className="text-xl font-extrabold text-white mb-3 tracking-tight leading-snug">
                  Pedido{whatsAppRedirect.orderNumber ? ` #${whatsAppRedirect.orderNumber}` : ""} enviado para a plataforma!
                </h3>
                <p className="text-slate-300 text-sm leading-relaxed mb-2">
                  Agora vamos abrir o WhatsApp com o seu pedido — é só tocar em <strong className="text-white">enviar</strong> lá para confirmar com a pizzaria.
                </p>
                <p className="text-slate-400 text-xs leading-relaxed mb-5">
                  O envio pelo WhatsApp serve para você ter contato direto com a Pizza Bar, facilitando a comunicação sobre o seu pedido.
                </p>
              </>
            ) : (
              <>
                <h3 className="text-xl font-extrabold text-white mb-3 tracking-tight leading-snug">
                  Não conseguimos confirmar na plataforma
                </h3>
                <p className="text-slate-300 text-sm leading-relaxed mb-2">
                  Mas não se preocupe: vamos abrir o WhatsApp com o seu pedido{whatsAppRedirect.orderNumber ? ` #${whatsAppRedirect.orderNumber}` : ""} para garantir que ele chegue. É só tocar em <strong className="text-white">enviar</strong> lá.
                </p>
                <p className="text-slate-400 text-xs leading-relaxed mb-5">
                  O envio pelo WhatsApp serve para você ter contato direto com a Pizza Bar, facilitando a comunicação sobre o seu pedido.
                  {whatsAppRedirect.errorCode ? ` (código do erro: ${whatsAppRedirect.errorCode})` : ""}
                </p>
              </>
            )}
            <button
              type="button"
              onClick={() => { window.location.href = whatsAppRedirect.url; }}
              className="w-full py-3.5 px-4 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black rounded-xl shadow-lg transition-all transform active:scale-98 cursor-pointer flex items-center justify-center gap-2 uppercase tracking-wide text-sm min-h-[48px]"
            >
              <span>💬</span> Abrir o WhatsApp agora
            </button>
            <p className="text-slate-400 text-xs mt-3">
              Abrindo o WhatsApp em {whatsAppCountdown}s...
            </p>
            <button
              type="button"
              onClick={() => {
                const wasOk = whatsAppRedirect.platformOk;
                setWhatsAppRedirect(null);
                if (wasOk) {
                  setView("browse");
                  setTimeout(() => {
                    try {
                      document.getElementById("acompanhamento-pedido")?.scrollIntoView({ behavior: "smooth", block: "start" });
                    } catch (e) {}
                  }, 150);
                } else {
                  scrollToSubmitError();
                }
              }}
              className="mt-3 text-slate-400 hover:text-slate-200 text-xs font-bold underline underline-offset-2 cursor-pointer py-2 px-3"
            >
              {whatsAppRedirect.platformOk ? "Ficar no site e acompanhar o pedido" : "Ficar no site e tentar de novo"}
            </button>
          </div>
        </div>
      )}

      {/* Realtime Status Alert Popup Modal */}
      {statusAlertModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[9999] flex items-center justify-center p-4 animate-in fade-in duration-300">
          <div className="bg-slate-900 border-2 border-emerald-500/50 rounded-2xl p-6 max-w-md w-full shadow-2xl text-center relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-emerald-500 via-amber-400 to-emerald-500 animate-pulse" />
            <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center mx-auto mb-4 text-3xl shadow-inner">
              {statusAlertModal.type === "preparing" && "🔥"}
              {statusAlertModal.type === "delivery" && "🏍️"}
              {statusAlertModal.type === "completed" && "🎉"}
              {statusAlertModal.type === "cancelled" && "🚨"}
            </div>
            <h3 className="text-xl font-extrabold text-white mb-2 tracking-tight">
              {statusAlertModal.title}
            </h3>
            <p className="text-slate-300 text-sm leading-relaxed mb-6 whitespace-pre-line">
              {statusAlertModal.message}
            </p>
            <button
              type="button"
              onClick={() => setStatusAlertModal(null)}
              className="w-full py-3 px-4 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black rounded-xl shadow-lg transition-all transform active:scale-98 cursor-pointer flex items-center justify-center gap-2"
            >
              <span>ENTENDI / ACOMPANHAR PEDIDO</span>
              <span className="text-lg">➔</span>
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
