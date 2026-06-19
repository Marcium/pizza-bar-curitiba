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
  type: "simple" | "pizza_multi";
  menuItem?: MenuItem;                 // Defined if type is 'simple'
  size?: "30cm" | "40cm";              // Defined if type is 'pizza_multi'
  flavors?: MenuItem[];                // Selected flavors for multi-pizza
  quantity: number;
  selectedBorder?: string;             // Stuffed border name
  selectedBorderPrice?: number;        // Stuffed border price
  price: number;                       // Computed single item final price
  observations?: string;
}

export interface Coupon {
  code: string;
  discountType: "percentage" | "fixed" | "free_delivery" | "free_border" | "free_item" | "custom";
  value: number; // e.g. 10 for 10%, 15 for R$15
  minOrderValue?: number;
  isActive: boolean;
  description: string;
  isScratchReward?: boolean;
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
  orderType?: "entrega" | "retirada" | "mesa" | "estufa";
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

export function getFixedPizzaFlavorType(name: string): "promocional" | "tradicional" | "especial" | "doce" {
  const n = (name || "").trim().toLowerCase();

  // 1. Doces
  const sweetKeywords = [
    "3 amores", "banana", "beijinho", "brigadeiro", "chocolate", 
    "confete", "doce de leite", "paçoca", "pacoca", "prestígio", "prestigio", "sensação", "sensacao"
  ];
  if (sweetKeywords.some(kw => n.includes(kw))) {
    return "doce";
  }

  // 2. Promocionais
  const promoNames = [
    "alho", "azeitona", "calabresa", "marguerita", "milho", "mussarela", "presunto", "paulista"
  ];
  if (promoNames.some(p => n === p || (n.includes(p) && !n.includes("acebolada") && !n.includes("cheddar") && !n.includes("brocolis") && !n.includes("bacom") && !n.includes("bacon")))) {
    return "promocional";
  }

  // 3. Especiais (Higher end, premium ingredients)
  const specialNames = [
    "fraldinha", "strogonoff", "nachos", "tudão", "tudao", "largo da ordem", "mussacrante", "piza bar", "sao francisco", "trajano reis"
  ];
  if (specialNames.some(s => n.includes(s))) {
    return "especial";
  }

  // 4. Tradicionais (Default)
  return "tradicional";
}


