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
  description: string;
  price: number;
  categoryId: string; // Refers to Category.id
  image: string;
  isAvailable: boolean;
  flavorType?: "tradicional" | "promocional" | "especial";
  price30cm?: number;
  deliveryPrice?: number;
  deliveryPrice30cm?: number;
  ingredients?: string[]; // References Ingredient.id
  allowedFlavorCategories?: string[];
  allowedSizes?: string[];
  includedSodas?: string[];
  includedBorders?: string[];
  availableDays?: string[];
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

export type PaymentMethod = "dinheiro" | "cartao_credito" | "cartao_debito";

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
  type: "simple" | "pizza_multi" | "combo";
  menuItem?: MenuItem;                 // Defined if type is 'simple'
  size?: "30cm" | "40cm";              // Defined if type is 'pizza_multi' or 'combo'
  flavors?: MenuItem[];                // Selected flavors for multi-pizza or combo pizza
  quantity: number;
  selectedBorder?: string;             // Stuffed border name
  selectedBorderPrice?: number;        // Stuffed border price
  price: number;                       // Computed single item final price
  observations?: string;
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

  // 1. BACON CROCANTE
  if (lower === "crocante de bacon" || lower === "bacon crocante" || lower.includes("crocante de bacon") || lower.includes("crocante bacon")) {
    return "BACON CROCANTE";
  }

  // 2. CALABRESA CHEDDAR
  if (lower === "queijo cheddar calabresa" || lower === "calabresa cheddar" || lower === "queijo cheddar" || lower === "cheddar" || lower.includes("cheddar calabresa") || lower.includes("calabresa cheddar") || lower.includes("calabresa de cheddar") || lower.includes("queijo cheddar")) {
    return "CALABRESA CHEDDAR";
  }

  // 3. LOMBO CHEDDAR
  if (lower === "queijo cheddar lombo" || lower === "lombo cheddar" || lower === "cheddar lombo" || lower.includes("cheddar lombo") || lower.includes("lombo cheddar") || lower.includes("lombo de cheddar")) {
    return "LOMBO CHEDDAR";
  }

  // 4. LOMBO CATUPIRY
  if (
    (lower.includes("lombo") && (lower.includes("catupir") || lower.includes("catupira") || lower.includes("catupiria"))) ||
    lower === "catupiria lombo" || 
    lower === "catupiry lombo" || 
    lower === "lombo catupiria" || 
    lower === "lombo catupiry" || 
    lower.includes("catupiria lombo") || 
    lower.includes("lombo catupiry") || 
    lower.includes("lombo catupiria") ||
    lower.includes("lombo e catupiry") ||
    lower.includes("catupiria lombo")
  ) {
    return "LOMBO CATUPIRY";
  }

  // 5. PIZZA BAR
  if (
    lower === "piza bar" || 
    lower === "pizzabar" || 
    lower === "pizza bar" || 
    lower === "bar de pizza" ||
    lower.includes("piza bar") || 
    lower.includes("pizzabar") || 
    lower.includes("pizza bar") ||
    lower.includes("bar de pizza") ||
    lower === "pizzaria" ||
    lower.includes("pizzaria")
  ) {
    return "PIZZA BAR";
  }

  // 6. CHOCONANA
  if (lower === "choconana" || lower.includes("choconana")) {
    return "CHOCONANA";
  }

  // 7. CHOCOLATE BRANCO
  if (lower === "branco de chocolate" || lower === "chocolate branco" || lower.includes("branco de chocolate") || lower.includes("chocolate branco") || lower.includes("branco chocolate")) {
    return "CHOCOLATE BRANCO";
  }

  // 8. EXCLUIR CATUPIRIA (Mapear qualquer outra menção de catupiria para CATUPIRY)
  if (lower === "catupiria") {
    return "CATUPIRY";
  }

  // 9. STROFONOFF DE CARNE (Note: user requested STROFONOFF DE CARNE instead of ESTRAGONOFE/STROGONOFF)
  if (
    lower === "carne strogonoff" ||
    lower === "strogonoff carne" ||
    lower === "strogonoff de carne" ||
    lower === "estrofonoff de carne" ||
    lower === "strofonoff de carne" ||
    lower === "estragonofe de carne" ||
    lower.includes("carne strogonoff") ||
    lower.includes("strogonoff carne") ||
    lower.includes("strogonoff de carne") ||
    lower.includes("estragonofe") ||
    lower.includes("estrofonoff") ||
    lower.includes("strofonoff") ||
    (lower.includes("strogonoff") && !lower.includes("frango") && !lower.includes("chocolate") && !lower.includes("doce"))
  ) {
    return "STROFONOFF DE CARNE";
  }

  let formatted = name.normalize("NFD").toUpperCase();
  formatted = formatted.replace(/CATUPIRIA/g, "CATUPIRY");
  formatted = formatted.replace(/BACOM/g, "BACON");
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




