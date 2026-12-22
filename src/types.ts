/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Category {
  id: string;
  name: string;
  type: "pizza" | "bebida" | "outros";
  isAvailable: boolean;
}

export interface Ingredient {
  id: string;
  name: string;
  isAvailable: boolean;
}

export interface MenuItem {
  id: string;
  name: string;
  description?: string;
  price: number;
  categoryId: string; // Refers to Category.id
  image: string;
  isAvailable: boolean;
  flavorType?: "tradicional" | "promocional" | "especial";
  price30cm?: number;
  price40cm?: number;
  deliveryPrice?: number;
  deliveryPrice30cm?: number;
  deliveryPrice40cm?: number;
  ingredients?: string[]; // References Ingredient.id
  allowedFlavorCategories?: string[];
  allowedSizes?: string[];
  includedSodas?: string[];
  includedBorders?: string[];
  availableDays?: string[];
  isCustomPizzaMarker?: boolean;
  isPizzaFlavorCard?: boolean;
  priceStartingAt?: number;
  category?: string;
}

export interface Border {
  id: string;
  name: string;
  price: number;
  isAvailable: boolean;
  price30cm?: number;
  price40cm?: number;
}

export type OrderStatus = "pending" | "preparing" | "delivery" | "completed" | "cancelled";

export type PaymentMethod = "dinheiro" | "cartao_credito" | "cartao_debito" | "pix";

export interface Address {
  clientName: string;
  phone: string;
  street: string;
  number: string;
  neighborhood: string;
  reference?: string;
  lat?: number;
  lng?: number;
}

export interface DeliveryCircle {
  id: string;
  name: string;
  maxDistanceKm: number;
  fee: number;
  deliveryTime?: string;
  isActive?: boolean;
}

export interface OrderItem {
  id: string;
  name?: string;
  type: "simple" | "pizza_multi" | "combo";
  menuItem?: MenuItem;                 // Defined if type is 'simple'
  size?: "30cm" | "40cm";              // Defined if type is 'pizza_multi' or 'combo'
  flavors?: MenuItem[];                // Selected flavors for multi-pizza or combo pizza
  quantity: number;
  selectedBorder?: string;             // Stuffed border name
  selectedBorderPrice?: number;        // Stuffed border price
  price: number;                       // Computed single item final price
  observations?: string;
  observation?: string;
  comboName?: string;                  // Name of the combo
  selectedDrink?: string;              // Selected soda/drink in combo
}

export interface Coupon {
  code: string;
  discountType: "percentage" | "fixed" | "free_delivery" | "free_border" | "free_item" | "custom";
  value: number; // e.g. 10 for 10%, 15 for R$15
  minOrderValue?: number;
  isActive: boolean;
  description: string;
  isScratchReward?: boolean;
  isBalcaoOnly?: boolean;
  isSingleUse?: boolean;
}

export interface ChatMessage {
  id: string;
  sender: "admin" | "motoboy" | "client";
  to?: "admin" | "motoboy" | "client";
  text: string;
  timestamp: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
  couponCode?: string;
  paymentMethod: PaymentMethod;
  changeValue?: number; // Change for cash payments
  orderType?: "entrega" | "retirada" | "mesa" | "viagem" | "estufa";
  clientName?: string;
  phone?: string;
  observations?: string;
  paymentStatus?: "pago" | "pendente";
  address: Address;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
  printed: boolean;
  assignedMotoboy?: string;
  motoboyLocation?: {
    latitude: number;
    longitude: number;
    updatedAt: string;
  };
  chatMessages?: ChatMessage[];
  motoboySettled?: boolean;
  motoboySettledAt?: string;
  motoboyConfirmedDelivery?: boolean;
  adminReleasedScratchcard?: boolean;
  clientConfirmedDelivery?: boolean;
  isScheduled?: boolean;
  scheduledDate?: string;
  scheduledTime?: string;
  cancelReason?: string;
  isLocalPDV?: boolean;
  /** Pedido de teste criado pelo botão "🧪 Pedido de teste" do painel.
   *  Grava e imprime como um pedido real, mas não é venda: fica fora
   *  do faturamento e deve ser cancelado depois do teste. */
  isTest?: boolean;
  /** Origem do pedido no site do cliente: "feed" = cardápio em formato
   *  feed social (FacebookFeedMenu); "cardapio" = cardápio tradicional.
   *  Gravado na criação, com o modo de exibição ativo ao fechar o
   *  pedido. Pedidos antigos e pedidos criados no painel (PDV/teste)
   *  não têm o campo — o painel não exibe selo de origem para eles. */
  orderSource?: "feed" | "cardapio";
  statusPing?: number;
  statusUpdatedAt?: string;
  statusEpoch?: number;
}

export interface NeighborhoodFee {
  name: string;
  fee: number;
  deliveryTime?: string;
  isActive?: boolean;
  distanceKm?: number;
}

export interface DaySchedule {
  status: "open" | "closed" | "never";
  openTime: string; // "18:00"
  closeTime: string; // "23:59"
}

export type WeeklySchedule = Record<number, DaySchedule>;

export function isSweetPizzaName(name: string): boolean {
  if (!name) return false;
  const n = name.trim().toLowerCase();
  const nNFC = n.normalize("NFC");
  const nNoAccents = n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ç/g, "c");
  
  const sweetKeywords = [
    "3 amores", "2 amores", "dois amores", "dois-amores", "banana", "beijinho", "brigadeiro", "chocolate", 
    "confete", "doce de leite", "paçoca", "pacoca", "prestígio", "prestigio", "sensação", "sensacao", "choconana"
  ];
  
  return sweetKeywords.some(kw => {
    const kwNFC = kw.normalize("NFC");
    const kwNoAccents = kw.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ç/g, "c");
    return nNFC.includes(kwNFC) || nNoAccents.includes(kwNoAccents);
  });
}

export function isDrinkItem(name?: string, categoryId?: string, categories?: Category[]): boolean {
  const cat = (categoryId || "").toLowerCase().trim();
  if (
    cat === "cat_refri" || 
    cat === "cat_cerveja" || 
    cat === "cat_suco" || 
    cat === "cat_sucos" || 
    cat === "cat_bebidas" || 
    cat === "bebida" ||
    cat === "bebidas"
  ) {
    return true;
  }
  if (
    cat.includes("refri") || 
    cat.includes("bebida") || 
    cat.includes("suco") || 
    cat.includes("cerveja") || 
    cat.includes("chopp") || 
    cat.includes("agua") || 
    cat.includes("água")
  ) {
    return true;
  }
  if (categories && cat) {
    const matched = categories.find(c => c.id.toLowerCase() === cat);
    if (matched && (matched.type === "bebida" || (matched.name || "").toLowerCase().includes("bebida") || (matched.name || "").toLowerCase().includes("refrigerante") || (matched.name || "").toLowerCase().includes("suco") || (matched.name || "").toLowerCase().includes("cerveja"))) {
      return true;
    }
  }

  const n = (name || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
  if (!n) return false;

  const drinkKeywords = [
    "coca", "coca-cola", "guarana", "guarana", "pepsi", "fanta", "sprite", "cini", "sukita", "schweppes",
    "refrigerante", "refri", "suco", "cerveja", "chopp", "chope", "heineken", "brahma", "skol", "amstel",
    "budweiser", "corona", "agua", "mineral", "red bull", "monster", "energetico", "del valle",
    "h2oh", "matte leao", "mate leao", "tonica", "dolly", "schin", "tubaina", "kuat", "fruki", "prats",
    "gengibirra", "framboesa", "laranjinha", "lata", "2l", "600ml", "1.5l", "350ml", "1l", "litro", "garrafa",
    "long neck", "latao", "bebida"
  ];

  return drinkKeywords.some(kw => n.includes(kw));
}

export function isComboItem(item: Partial<MenuItem>): boolean {
  if (item.isCustomPizzaMarker) return false;
  const cat = (item.categoryId || "").toLowerCase().trim();
  if (cat === "cat_combos" || cat.includes("combo") || cat.includes("promo")) return true;
  const n = (item.name || "").toLowerCase().trim();
  if (n.includes("combo") || n.includes("promocao") || n.includes("promoção")) return true;
  if (item.includedSodas && item.includedSodas.length > 0) return true;
  if (item.allowedFlavorCategories && item.allowedFlavorCategories.length > 0) return true;
  return false;
}

export function isPizzaItem(item: Partial<MenuItem>, categories?: Category[]): boolean {
  if (item.isCustomPizzaMarker) return true;
  if (isComboItem(item)) return false;
  if (isDrinkItem(item.name, item.categoryId, categories)) return false;
  const cat = (item.categoryId || "").toLowerCase().trim();
  if (cat === "cat_salgada" || cat === "cat_doce" || cat.includes("pizza") || cat.includes("salgada") || cat.includes("doce")) return true;
  if (categories && cat) {
    const matched = categories.find(c => c.id.toLowerCase() === cat);
    if (matched) {
      if (matched.type === "pizza" || (matched.name || "").toLowerCase().includes("pizza")) return true;
      if (matched.type === "bebida" || matched.type === "outros") return false;
    }
  }
  if (isSweetPizzaName(item.name || "")) return true;
  if (cat && (cat === "cat_refri" || cat === "cat_cerveja" || cat === "cat_suco" || cat === "cat_combos")) return false;
  return true;
}

export function getFixedPizzaFlavorType(name: string): "promocional" | "tradicional" | "especial" {
  // Normalize checking by lowering and removing accents/tildes robustly
  const rawLower = (name || "").trim().toLowerCase();
  const n = rawLower
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ç/g, "c")
    .replace(/ã/g, "a")
    .replace(/õ/g, "o")
    .replace(/á/g, "a")
    .replace(/é/g, "e")
    .replace(/í/g, "i")
    .replace(/ó/g, "o")
    .replace(/ú/g, "u")
    .replace(/â/g, "a")
    .replace(/ê/g, "e")
    .replace(/ô/g, "o");

  // SE FOR DOCE (exceto Sensação, 3 Amores, Beijinho, Brigadeiro, Confete, Doce de leite, Prestigio que são de valor tradicional) -> É "promocional"!
  if (isSweetPizzaName(rawLower)) {
    if (
      n.includes("sensacao") || 
      n.includes("3 amores") || 
      n.includes("beijinho") || 
      n.includes("brigadeiro") || 
      n.includes("confete") || 
      n.includes("doce de leite") || 
      n.includes("prestigio") ||
      rawLower.includes("sensacao") || 
      rawLower.includes("3 amores") || 
      rawLower.includes("beijinho") || 
      rawLower.includes("brigadeiro") || 
      rawLower.includes("confete") || 
      rawLower.includes("doce de leite") || 
      rawLower.includes("prestigio")
    ) {
      return "tradicional";
    }
    return "promocional";
  }

  // Guardas específicos para sabores tradicionais que poderiam bater em regras de inclusão mais genéricas
  if (
    n.includes("frango milho") ||
    n.includes("frango e milho") ||
    n.includes("lombo catupiry") ||
    n.includes("lombo cheddar") ||
    n.includes("cheddar lombo") ||
    n.includes("calabresa cheddar") ||
    n.includes("frango catupiry") ||
    n.includes("frango cheddar") ||
    n.includes("bacon crocante") ||
    n.includes("crocante de bacon") ||
    n.includes("brocolis") ||
    n.includes("milho") ||
    rawLower.includes("lombo catupiry") ||
    rawLower.includes("lombo cheddar") ||
    rawLower.includes("cheddar lombo") ||
    rawLower.includes("calabresa cheddar") ||
    rawLower.includes("bacon crocante")
  ) {
    return "tradicional";
  }

  // 1. Promocionais baseados em doces e sabores específicos:
  if (
    n.includes("largo da ordem") ||
    n.includes("mussacrante") ||
    n.includes("chocolate branco") ||
    n.includes("chocolate preto") ||
    n.includes("banana") ||
    n.includes("pacoca") ||
    n.includes("choconana")
  ) {
    return "promocional";
  }

  // Novos promocionais inseridos especificamente pelo usuário nas duas últimas mensagens:
  // Catupiry, Cheddar, Napolitana, Provolone, Frescor de verão, bacon, lombo, lombo acebolado, presunto, calabresa acebolada
  if (
    n === "catupiry" ||
    n === "cheddar" ||
    n === "napolitana" ||
    n === "provolone" ||
    n === "bacon" ||
    n === "lombo" ||
    n === "lombo acebolado" ||
    n === "presunto" ||
    n === "calabresa acebolada" ||
    n.includes("frescor de verao")
  ) {
    return "promocional";
  }

  // Clássicos promocionais salgados (azeitona e paulista saíram e agora são tradicionais!)
  const classicPromo = ["alho", "marguerita", "mussarela"];
  if (classicPromo.some(p => n === p || n.includes(p))) {
    return "promocional";
  }

  // Pure "calabresa" é promocional.
  // Porém calabresa cheddar, calabresa com catupiry ou catubresa são tradicionais.
  if (n === "calabresa") {
    return "promocional";
  }

  // 2. Especiais:
  // "sabor pizzaria nao existe, o correto é PIZZA BAR e o sabor é especial."
  // o correto é PIZZABAR ou PIZZA BAR.
  const specials = [
    "fraldinha", "strogonoff", "strofonoff", "estragonofe", "estrofonoff", "nachos", "tudoao", "tudao", "piza bar", "pizza bar", "pizzabar", "sao francisco", "trajano reis"
  ];
  if (specials.some(s => n.includes(s))) {
    return "especial";
  }

  // 3. Tradicionais (Default)
  // Covers: azeitona, paulista, frango milho, frango com e sem acompanhamento, lombo catupiry, lombo cheddar, calabresa cheddar, etc.
  return "tradicional";
}

export function formatPizzaName(rawName: string): string {
  if (!rawName) return "";
  const name = rawName.trim().toUpperCase();
  const lower = name.toLowerCase();

  // 1. BACON CROCANTE (legacy aliases)
  if (lower === "crocante de bacon" || lower === "bacon crocante" || lower === "crocante bacon") {
    return "BACON CROCANTE";
  }

  // 2. CALABRESA CHEDDAR (legacy aliases only when strictly referring to calabresa cheddar)
  if (lower === "queijo cheddar calabresa" || lower === "calabresa cheddar" || lower === "calabresa de cheddar") {
    return "CALABRESA CHEDDAR";
  }

  // 3. LOMBO CHEDDAR (legacy aliases)
  if (lower === "queijo cheddar lombo" || lower === "lombo cheddar" || lower === "cheddar lombo" || lower === "lombo de cheddar") {
    return "LOMBO CHEDDAR";
  }

  // 4. LOMBO CATUPIRY (legacy aliases)
  if (
    lower === "catupiria lombo" || 
    lower === "catupiry lombo" || 
    lower === "lombo catupiria" || 
    lower === "lombo catupiry" ||
    lower === "lombo e catupiry"
  ) {
    return "LOMBO CATUPIRY";
  }

  // 5. PIZZA BAR
  if (
    lower === "piza bar" || 
    lower === "pizzabar" || 
    lower === "pizza bar" || 
    lower === "bar de pizza" ||
    lower === "pizzaria"
  ) {
    return "PIZZA BAR";
  }

  // 6. CHOCONANA
  if (lower === "choconana") {
    return "CHOCONANA";
  }

  // 7. CHOCOLATE BRANCO
  if (lower === "branco de chocolate" || lower === "chocolate branco" || lower === "branco chocolate") {
    return "CHOCOLATE BRANCO";
  }

  // 8. EXCLUIR CATUPIRIA
  if (lower === "catupiria") {
    return "CATUPIRY";
  }

  // 9. STROFONOFF DE CARNE (legacy misspelling)
  if (
    lower === "carne strogonoff" ||
    lower === "strogonoff carne" ||
    lower === "strogonoff de carne" ||
    lower === "estrofonoff de carne" ||
    lower === "estragonofe de carne" ||
    lower === "estrofonoff" ||
    lower === "estragonofe"
  ) {
    return "STROFONOFF DE CARNE";
  }

  let formatted = name.normalize("NFD").toUpperCase();
  formatted = formatted.replace(/\bCATUPIRIA\b/g, "CATUPIRY");
  formatted = formatted.replace(/\bBACOM\b/g, "BACON");
  return formatted;
}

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

export function isPizzaName(name?: string): boolean {
  if (!name) return false;
  const n = name.toLowerCase();
  return n.includes("pizza") || n.includes("muçarela") || n.includes("calabresa") || n.includes("margherita") || n.includes("portuguesa") || n.includes("quatro queijos") || n.includes("frango") || n.includes("bacon") || n.includes("strogonoff") || n.includes("chocolate");
}

export function enhanceFoodPhoto(
  imageSource: string | HTMLImageElement,
  options: {
    saturation?: number; // default 1.35 (35% more vivid color)
    contrast?: number;   // default 1.10 (10% more crisp contrast)
    brightness?: number; // default 1.04 (4% brighter)
    warmth?: number;     // default 1.05 (slight golden warmth for delicious food)
  } = {}
): Promise<string> {
  const { saturation = 1.35, contrast = 1.10, brightness = 1.04, warmth = 1.05 } = options;

  return new Promise((resolve) => {
    const processImg = (img: HTMLImageElement) => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(typeof imageSource === "string" ? imageSource : img.src);
          return;
        }

        // Apply hardware-accelerated CSS filter on context if supported
        ctx.filter = `brightness(${brightness}) contrast(${contrast}) saturate(${saturation})`;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        // Add delicate appetizing warm glow layer (food golden/warm tint)
        if (warmth > 1.0) {
          ctx.save();
          ctx.globalCompositeOperation = "color";
          ctx.fillStyle = "rgba(255, 140, 0, 0.08)"; // subtle appetizing golden amber tint
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.restore();
        }

        resolve(canvas.toDataURL("image/jpeg", 0.88));
      } catch (err) {
        console.warn("Could not apply food enhance filter:", err);
        resolve(typeof imageSource === "string" ? imageSource : img.src);
      }
    };

    if (typeof imageSource === "string") {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => processImg(img);
      img.onerror = () => resolve(imageSource);
      img.src = imageSource;
    } else {
      processImg(imageSource);
    }
  });
}

export function compressImage(
  file: File, 
  maxDimension = 520, 
  quality = 0.80,
  enhanceColors = true
): Promise<string> {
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
          if (enhanceColors) {
            // Realce automático para fotos de pizza e alimentos (cores mais vivas, contraste apetitoso)
            ctx.filter = "brightness(1.05) contrast(1.10) saturate(1.35)";
          }
          ctx.drawImage(img, 0, 0, width, height);
          
          if (enhanceColors) {
            ctx.save();
            ctx.globalCompositeOperation = "color";
            ctx.fillStyle = "rgba(255, 130, 0, 0.08)";
            ctx.fillRect(0, 0, width, height);
            ctx.restore();
          }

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
