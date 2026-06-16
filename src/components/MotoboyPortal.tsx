/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { 
  Bike, 
  MapPin, 
  Navigation, 
  CheckCircle, 
  Phone, 
  DollarSign, 
  Clock, 
  Sparkles,
  ArrowLeft,
  ChevronRight,
  Map,
  Power,
  TrendingUp,
  RotateCcw,
  MessageSquare,
  AlertTriangle
} from "lucide-react";
import { Order, OrderStatus } from "../types";
import { playSound } from "../sound";
import PizzaBarLogo from "./PizzaBarLogo";

const getOrderTheme = (index: number) => {
  const themes = [
    {
      border: "border-cyan-400 shadow-[0_0_18px_rgba(34,211,238,0.3)] bg-gradient-to-b from-slate-900 via-slate-900 to-cyan-950/20",
      bgHeader: "bg-cyan-950/80 text-cyan-300 border-cyan-400/50",
      badge: "bg-cyan-400 text-slate-950 font-black",
      accentText: "text-cyan-400 text-sm font-black tracking-wide",
      ring: "ring-cyan-500/50",
      iconBg: "bg-cyan-500/20 text-cyan-300",
    },
    {
      border: "border-pink-500 shadow-[0_0_18px_rgba(236,72,153,0.3)] bg-gradient-to-b from-slate-900 via-slate-900 to-pink-950/20",
      bgHeader: "bg-pink-950/80 text-pink-300 border-pink-500/50",
      badge: "bg-pink-500 text-white font-black",
      accentText: "text-pink-400 text-sm font-black tracking-wide",
      ring: "ring-pink-500/50",
      iconBg: "bg-pink-500/20 text-pink-300",
    },
    {
      border: "border-amber-400 shadow-[0_0_18px_rgba(251,191,36,0.3)] bg-gradient-to-b from-slate-900 via-slate-900 to-amber-950/20",
      bgHeader: "bg-amber-950/80 text-amber-300 border-amber-400/50",
      badge: "bg-amber-400 text-slate-950 font-black",
      accentText: "text-amber-400 text-sm font-black tracking-wide",
      ring: "ring-amber-500/50",
      iconBg: "bg-amber-500/20 text-amber-300",
    },
    {
      border: "border-purple-500 shadow-[0_0_18px_rgba(168,85,247,0.3)] bg-gradient-to-b from-slate-900 via-slate-900 to-purple-950/20",
      bgHeader: "bg-purple-950/80 text-purple-300 border-purple-500/50",
      badge: "bg-purple-500 text-white font-black",
      accentText: "text-purple-400 text-sm font-black tracking-wide",
      ring: "ring-purple-500/50",
      iconBg: "bg-purple-500/20 text-purple-300",
    },
    {
      border: "border-lime-400 shadow-[0_0_18px_rgba(163,230,53,0.3)] bg-gradient-to-b from-slate-900 via-slate-900 to-lime-950/20",
      bgHeader: "bg-lime-950/80 text-lime-300 border-lime-400/50",
      badge: "bg-lime-400 text-slate-950 font-black",
      accentText: "text-lime-400 text-sm font-black tracking-wide",
      ring: "ring-lime-500/50",
      iconBg: "bg-lime-500/20 text-lime-300",
    },
    {
      border: "border-orange-500 shadow-[0_0_18px_rgba(249,115,22,0.3)] bg-gradient-to-b from-slate-900 via-slate-900 to-orange-950/20",
      bgHeader: "bg-orange-950/80 text-orange-300 border-orange-500/50",
      badge: "bg-orange-500 text-white font-black",
      accentText: "text-orange-400 text-sm font-black tracking-wide",
      ring: "ring-orange-500/50",
      iconBg: "bg-orange-500/20 text-orange-300",
    }
  ];
  return themes[index % themes.length];
};

interface MotoboyPortalProps {
  orders: Order[];
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => void;
  onUpdateOrderFields?: (orderId: string, fields: Partial<Order>) => void;
  onAssignMotoboy: (orderId: string, motoboyName: string | undefined) => void;
  onUpdateMotoboyLocation: (orderId: string, latitude: number, longitude: number) => void;
  onSendOrderChatMessage?: (orderId: string, sender: "admin" | "motoboy" | "client", text: string, to?: "admin" | "motoboy" | "client") => void;
  onSettleOrders?: (orderIds: string[]) => void;
  onBackToPortal: () => void;
  isRestricted?: boolean;
  motoboys?: string[];
  printSettings?: any;
}

export default function MotoboyPortal({
  orders,
  onUpdateOrderStatus,
  onUpdateOrderFields,
  onAssignMotoboy,
  onUpdateMotoboyLocation,
  onSendOrderChatMessage,
  onSettleOrders,
  onBackToPortal,
  isRestricted = false,
  motoboys = [],
  printSettings = {
    paperWidth: 76,
    storeName: "PIZZA BAR",
    storeAddress: "Trajano Reis, 289 • Curitiba",
    titleFontSize: 20,
    headerFontSize: 17,
    itemFontSize: 14,
    showStoreHeader: true,
    showLogo: true,
    showItemFlavorsConcat: true,
    showItemObservations: true,
    showItemBorders: true,
    showAddressDetails: true,
    showPaymentStatusBadge: true,
    showMotoboySignature: true,
    footerMessage: "Recibo de concordância do entregador."
  }
}: MotoboyPortalProps) {

  // Curitiba - Pizza Bar coordinates (Trajano Reis, 289)
  const RESTAURANT_COORDS = { lat: -25.4265, lng: -49.2745 };

  // Simulated coordinate offsets of neighborhoods in Curitiba
  const NEIGHBORHOOD_COORDS: Record<string, { lat: number, lng: number }> = {
    "Centro": { lat: -25.4300, lng: -49.2700 },
    "Bairro Alto": { lat: -25.4120, lng: -49.2150 },
    "Vila Nova": { lat: -25.4450, lng: -49.2500 },
    "Jardim América": { lat: -25.4600, lng: -49.2900 },
    "Portão": { lat: -25.4750, lng: -49.2950 },
    "Água Verde": { lat: -25.4520, lng: -49.2820 },
    "Batel": { lat: -25.4430, lng: -49.2850 },
    "Santa Felicidade": { lat: -25.4050, lng: -49.3300 },
    "Cabral": { lat: -25.4100, lng: -49.2550 },
    "Mercês": { lat: -25.4240, lng: -49.2900 },
    "Rebouças": { lat: -25.4440, lng: -49.2680 },
    "Alto da XV": { lat: -25.4280, lng: -49.2480 },
  };
  
  // Choose or enter motoboy identity
  const [driverName, setDriverName] = useState<string>(() => {
    if (isRestricted) {
      const params = new URLSearchParams(window.location.search);
      const urlName = params.get("motoboy");
      if (urlName) {
        localStorage.setItem("pizza_motoboy_active_name", urlName);
        return urlName;
      }
    }
    return localStorage.getItem("pizza_motoboy_active_name") || "";
  });
  
  const [typedName, setTypedName] = useState("");
  const [activeTab, setActiveTab] = useState<"pending" | "my_runs" | "history">("pending");
  const [isGpsSharing, setIsGpsSharing] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [showFinance, setShowFinance] = useState(false); // Minimized by default for minimalist layout
  const [showSettleModal, setShowSettleModal] = useState(false);
  const [expandedChats, setExpandedChats] = useState<Record<string, boolean>>({}); // Minimized/collapsible by default
  const [zoomedFields, setZoomedFields] = useState<Record<string, boolean>>({});
  const [acknowledgedCancelledIds, setAcknowledgedCancelledIds] = useState<string[]>([]);

  const toggleZoom = (fieldKey: string) => {
    playSound("click");
    setZoomedFields(prev => ({
      ...prev,
      [fieldKey]: !prev[fieldKey]
    }));
  };

  const renderZoomableBlock = (fieldId: string, content: React.ReactNode, textValue: string, label: string) => {
    const isZoomed = !!zoomedFields[fieldId];
    return (
      <div 
        onClick={(e) => {
          e.stopPropagation();
          toggleZoom(fieldId);
        }}
        className={`relative transition-all duration-300 cursor-pointer rounded-2xl select-none  ${
          isZoomed 
            ? "bg-slate-950 border-4 border-yellow-400 p-5 shadow-[0_0_30px_rgba(250,204,21,0.65)] scale-[1.03] z-40 my-2.5 divide-y divide-dashed divide-slate-800" 
            : "hover:bg-slate-900/80 p-2.5 -m-2.5 rounded-xl border border-transparent hover:border-slate-850 transition-all duration-200"
        }`}
        title={isZoomed ? "Toque para voltar ao normal" : "Toque para dar ZOOM GIGANTE (Legibilidade)"}
      >
        {isZoomed ? (
          <div className="space-y-3.5 animate-fade-in text-center py-2">
            <div className="flex justify-between items-center bg-yellow-400 text-slate-950 text-[10px] font-black uppercase px-3 py-1 rounded-full w-max mx-auto shadow-md tracking-wider">
              <span>🔍 LENTE DE MAGNIFICAÇÃO ATIVA</span>
            </div>
            <div>
              <p className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest mb-1.5">{label}</p>
              <div className="text-[26px] leading-snug font-black text-yellow-300 tracking-wide py-3 px-4 bg-slate-900 border border-slate-800 rounded-xl max-h-48 overflow-y-auto whitespace-pre-line break-words text-center">
                {textValue}
              </div>
            </div>
            <p className="text-[9.5px] text-slate-400 font-mono font-bold uppercase tracking-widest animate-pulse">
              Toque novamente para voltar ao normal
            </p>
          </div>
        ) : (
          <div className="relative group/zoom">
            {content}
            <span className="absolute top-1 right-1 opacity-0 group-hover/zoom:opacity-100 transition-opacity bg-slate-800 border border-slate-700 text-slate-350 text-[8px] font-black px-1.5 py-0.5 rounded pointer-events-none tracking-widest">
              ⚡ ZOOM
            </span>
          </div>
        )}
      </div>
    );
  };

  // Suggested quick list of names loaded dynamically from the actual registered motoboys
  const suggestedNames = motoboys && motoboys.length > 0 
    ? motoboys 
    : ["Augusto Raposo", "Bruno Motoboy", "João da Biz", "Carlos Delivery"];

  const watchIdRef = useRef<number | null>(null);

  // Helper to compute geographic distance in kilometers to delivery address
  const getDistanceKm = (neighborhood: string, motoboyLocation?: { latitude: number; longitude: number }) => {
    // If it's counter pickup, distance is zero
    if (neighborhood.toLowerCase().includes("retirada") || neighborhood.toLowerCase().includes("balcão")) {
      return 0;
    }

    let clientCoord = NEIGHBORHOOD_COORDS[neighborhood];
    if (!clientCoord) {
      // Deterministically hash the neighborhood text to generate a unique coordinate offset
      // within a realistic urban delivery radius (3km to 9km) around the restaurant
      let hash = 0;
      for (let i = 0; i < neighborhood.length; i++) {
        hash = neighborhood.charCodeAt(i) + ((hash << 5) - hash);
      }
      
      // Calculate latitude/longitude offsets based on string hash so that they are stable
      const latOffset = ((Math.abs(hash) % 80) + 15) / 1000 * (hash % 2 === 0 ? 1 : -1);
      const lngOffset = (((Math.abs(hash) >> 4) % 80) + 15) / 1000 * ((hash >> 1) % 2 === 0 ? 1 : -1);
      
      clientCoord = {
        lat: RESTAURANT_COORDS.lat + latOffset,
        lng: RESTAURANT_COORDS.lng + lngOffset
      };
    }

    let riderLat = RESTAURANT_COORDS.lat;
    let riderLng = RESTAURANT_COORDS.lng;
    if (motoboyLocation) {
      riderLat = motoboyLocation.latitude;
      riderLng = motoboyLocation.longitude;
    }

    const R = 6371; // Earth radius in km
    const dLat = (clientCoord.lat - riderLat) * Math.PI / 180;
    const dLon = (clientCoord.lng - riderLng) * Math.PI / 180;
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(riderLat * Math.PI / 180) * Math.cos(clientCoord.lat * Math.PI / 180) * 
      Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    
    const straightLineDistance = R * c;
    
    // In actual cities, driving distance is on average ~1.35x to 1.45x longer than straight-line (geodesic) air distance,
    // due to streets, curves, and traffic flows. Adjusting here with a standard 1.38x urban road routing factor.
    return straightLineDistance * 1.38;
  };

  // Save name choice
  useEffect(() => {
    if (driverName) {
      localStorage.setItem("pizza_motoboy_active_name", driverName);
    } else {
      localStorage.removeItem("pizza_motoboy_active_name");
    }
  }, [driverName]);

  // Message sound notifications inside Motoboy Portal
  const [prevMsgCount, setPrevMsgCount] = useState<number>(() => {
    return orders.flatMap(o => o.chatMessages || []).length;
  });

  useEffect(() => {
    const currentMsgCount = orders.flatMap(o => o.chatMessages || []).length;
    if (currentMsgCount > prevMsgCount) {
      const allMessages = orders
        .flatMap(o => (o.chatMessages || []).map(m => ({ ...m, orderId: o.id })))
        .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
      
      if (allMessages.length > 0) {
        const latestMsg = allMessages[allMessages.length - 1];
        // Only trigger beep for incoming chats from store (admin) or client, that are assigned to US
        const parentOrder = orders.find(o => o.id === latestMsg.orderId);
        if (latestMsg.sender !== "motoboy" && parentOrder?.assignedMotoboy === driverName) {
          playSound("message-beep");
        }
      }
    }
    setPrevMsgCount(currentMsgCount);
  }, [orders, prevMsgCount, driverName]);

  // Handle high-accuracy Geolocation tracking on device
  const activeOrdersForDriver = orders.filter(
    o => o.assignedMotoboy === driverName && o.status === "delivery"
  );

  // Auto-activate GPS and switch to "No Caminho" if there's any active run dispatched for this driver
  useEffect(() => {
    if (activeOrdersForDriver.length > 0 && driverName) {
      if (activeTab === "pending") {
        setActiveTab("my_runs");
      }
      if (!isGpsSharing) {
        setIsGpsSharing(true);
      }
    }
  }, [activeOrdersForDriver.length, driverName]);

  useEffect(() => {
    if (isGpsSharing && activeOrdersForDriver.length > 0) {
      if ("geolocation" in navigator) {
        watchIdRef.current = navigator.geolocation.watchPosition(
          (position) => {
            const { latitude, longitude } = position.coords;
            setGpsError(null);
            // Update location for all active tracking runs of this rider
            activeOrdersForDriver.forEach(order => {
              onUpdateMotoboyLocation(order.id, latitude, longitude);
            });
          },
          (err) => {
            console.warn("GPS error:", err);
            // Fallback: Mock dynamic drift simulation around São Paulo if real GPS is blocked inside iframe
            simulateMockGpsDrift();
          },
          { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
        );
      } else {
        simulateMockGpsDrift();
      }
    } else {
      stopGpsSharing();
    }

    return () => {
      stopGpsSharing();
    };
  }, [isGpsSharing, driverName, activeOrdersForDriver.length]);

  const simulateMockGpsDrift = () => {
    setGpsError("Simulando GPS virtual (permissão bloqueada no painel)");
    // Center coords near average area
    let baseLat = -23.5505;
    let baseLng = -46.6333;

    const interval = setInterval(() => {
      if (!isGpsSharing) {
        clearInterval(interval);
        return;
      }
      // Drifts slightly on every tick
      baseLat += (Math.random() - 0.5) * 0.0015;
      baseLng += (Math.random() - 0.5) * 0.0015;
      
      activeOrdersForDriver.forEach(order => {
        onUpdateMotoboyLocation(order.id, baseLat, baseLng);
      });
    }, 4000);

    return () => clearInterval(interval);
  };

  const stopGpsSharing = () => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  };

  // Grouping orders for displays
  // 1. Assigned specific orders waiting to be picked up at the kitchen:
  const myAssignedOrders = orders.filter(
    o => o.assignedMotoboy === driverName && (o.status === "preparing" || o.status === "pending")
  );

  // 2. Assigned active deliveries
  const myActiveOrders = orders.filter(
    o => o.assignedMotoboy === driverName && o.status === "delivery"
  );

  // 3. Completed deliveries for current driver today (not yet settled)
  const myCompletedOrders = orders.filter(
    o => o.assignedMotoboy === driverName && o.status === "completed" && !o.motoboySettled
  );

  // 4. Cancelled orders assigned to this driver that haven't been acknowledged yet (to display high-intensity warning)
  const myCancelledOrders = orders.filter(
    o => o.assignedMotoboy === driverName && o.status === "cancelled" && !acknowledgedCancelledIds.includes(o.id)
  );

  // Calculate earnings
  const totalEarnings = myCompletedOrders.reduce((sum, o) => sum + o.deliveryFee, 0);

  const handleLogin = (name: string) => {
    const cleanName = name.trim();
    if (cleanName) {
      playSound("status-change");
      setDriverName(cleanName);
      setActiveTab("pending");
    }
  };

  const handleLogout = () => {
    playSound("click");
    stopGpsSharing();
    setIsGpsSharing(false);
    setDriverName("");
    setTypedName("");
  };

  const handlePickUpOrder = (orderId: string) => {
    playSound("status-change");
    // Assign driver name
    onAssignMotoboy(orderId, driverName);
    // Move status to delivery route
    onUpdateOrderStatus(orderId, "delivery");
    // Activate GPS instantly so customers can see!
    setIsGpsSharing(true);
    // Auto-focus on Transit/Active tab
    setActiveTab("my_runs");
  };

  const handleCompleteDelivery = (orderId: string) => {
    playSound("new-order"); // Play a joyous chime!
    if (onUpdateOrderFields) {
      onUpdateOrderFields(orderId, { motoboyConfirmedDelivery: true });
    } else {
      onUpdateOrderStatus(orderId, "completed");
    }
  };

  const handleReturnToKitchen = (orderId: string) => {
    playSound("error");
    // Unassign driver name
    onAssignMotoboy(orderId, undefined);
    // Put back to preparing
    onUpdateOrderStatus(orderId, "preparing");
  };

  // Layout for Login screen if rider name is not set
  if (!driverName) {
    return (
      <div className="max-w-md mx-auto bg-slate-950 text-slate-100 rounded-3xl overflow-hidden border border-slate-800 shadow-2xl font-sans my-4">
        
        {/* Fancy header */}
        <div className="bg-gradient-to-br from-green-600 to-emerald-800 p-6 text-center space-y-2 relative">
          {!isRestricted && (
            <div className="absolute top-4 right-4">
              <button 
                onClick={onBackToPortal} 
                className="bg-black/30 hover:bg-black/50 text-white font-mono text-[10px] uppercase font-bold py-1 px-2.5 rounded-lg border border-white/10 transition cursor-pointer"
              >
                ← Painel
              </button>
            </div>
          )}

          <div className="flex justify-center pb-1">
            <PizzaBarLogo className="w-20 h-20 hover:scale-105 transition-all duration-300 transform" />
          </div>
          <h2 className="text-xl font-black tracking-widest text-white italic">PORTAL DO ENTREGADOR</h2>
          <p className="text-[11px] text-green-100 uppercase tracking-widest font-bold font-mono">Pizza Bar Curitiba • Av. Trajano Reis 289</p>
        </div>

        {/* Content area */}
        <div className="p-6 space-y-6">
          {isRestricted ? (
            <div className="bg-slate-900 border border-slate-850 p-6 rounded-2xl text-center space-y-3.5 animate-fade-in">
              <span className="text-3xl block">⚠️</span>
              <p className="text-sm font-bold text-red-400 uppercase tracking-wider font-sans">Acesso Altamente Restrito</p>
              <p className="text-xs text-slate-400 leading-relaxed font-sans">
                Este token de sessão é restrito e exige uma credencial válida. Peça ao administrador o seu link exclusivo de acesso gerado na área de entregadores do painel comercial.
              </p>
            </div>
          ) : (
            <>
              <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl text-center space-y-2">
                <span className="text-sm">📍 <strong>Sem Aplicativo de Loja!</strong></span>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Os motoqueiros não precisam instalar nada na Apple App Store ou Google Play. Basta abrir este link, colocar o nome e iniciar o rastreamento em tempo real direto do navegador!
                </p>
              </div>

              <div className="space-y-3">
                <label className="text-[10px] uppercase font-black tracking-wider text-slate-400 block">
                  Selecione seu Nome ou Apelido de Corrida:
                </label>
                
                <div className="grid grid-cols-2 gap-2">
                  {suggestedNames.map(name => (
                    <button
                      key={name}
                      onClick={() => handleLogin(name)}
                      className="bg-slate-900 hover:bg-slate-850 hover:border-green-500 text-left px-3 py-2 text-xs rounded-xl border border-slate-800 transition font-medium flex items-center justify-between cursor-pointer group"
                    >
                      <span>{name}</span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-green-400" />
                    </button>
                  ))}
                </div>

                <div className="relative flex py-2 items-center">
                  <div className="flex-grow border-t border-slate-800"></div>
                  <span className="flex-shrink mx-3 text-[9px] uppercase font-bold text-slate-500">ou crie outro apelido</span>
                  <div className="flex-grow border-t border-slate-800"></div>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Ex: Pedro Entrega Rápida"
                    value={typedName}
                    onChange={(e) => setTypedName(e.target.value)}
                    className="flex-grow bg-slate-900 text-slate-100 border border-slate-800 rounded-xl px-3 py-2 text-xs outline-none focus:border-green-500"
                  />
                  <button
                    onClick={() => handleLogin(typedName)}
                    disabled={!typedName.trim()}
                    className="bg-green-600 hover:bg-green-500 disabled:opacity-40 text-black font-extrabold text-xs px-4 py-2 rounded-xl transition cursor-pointer"
                  >
                    Entrar
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-950 p-4 border-t border-slate-900 flex justify-between items-center">
          <span className="text-[10px] text-slate-500 font-mono">Status: Pronto • Geolocalização pronta</span>
          {!isRestricted && (
            <button onClick={onBackToPortal} className="text-slate-400 hover:text-white text-[10.5px] font-bold">Voltar ao Painel Geral</button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto bg-slate-950 text-slate-100 rounded-3xl overflow-hidden border border-slate-800 shadow-2xl font-sans my-4 flex flex-col min-h-[620px]">
      
      {/* Active Rider Header Bar */}
      <div className="bg-gradient-to-r from-slate-900 to-slate-950 border-b border-slate-800 p-4">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="bg-green-500/10 p-2 rounded-xl border border-green-500/20 text-green-400">
              <Bike className="w-5 h-5 animate-bounce" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400 font-mono">Entregador Ativo</span>
                <span className="h-2 w-2 rounded-full bg-green-500 animate-ping"></span>
              </div>
              <h3 className="text-sm font-black text-white uppercase">{driverName}</h3>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Minimalist Finance Display Toggle */}
            <button
              onClick={() => {
                playSound("click");
                setShowFinance(!showFinance);
              }}
              className={`text-[9.5px] font-bold px-2 py-1 rounded-lg border transition flex items-center gap-1 cursor-pointer ${
                showFinance
                  ? "bg-emerald-950/60 text-emerald-400 border-emerald-500/30 font-black"
                  : "bg-slate-900 text-slate-400 border-slate-850 hover:text-white hover:border-slate-700"
              }`}
              title="Mostrar / ocultar meu saldo de lucros hoje"
            >
              <span>💵 {showFinance ? "Ocultar Saldo" : "Ver Saldo"}</span>
            </button>

            {!isRestricted ? (
              <button
                onClick={handleLogout}
                className="bg-red-950/40 hover:bg-red-900/40 text-red-400 border border-red-500/20 font-black text-[9px] uppercase px-2.5 py-1 rounded-lg transition cursor-pointer"
                title="Sair da Conta"
              >
                Sair ↩
              </button>
            ) : (
              <span className="bg-green-950/80 border border-green-500/30 text-green-400 text-[9px] font-black uppercase px-2 py-1 rounded-md font-sans">
                🏍️ Link Ativo
              </span>
            )}
          </div>
        </div>

        {/* Quick Rider Financer Widget */}
        {showFinance && (
          <div className="grid grid-cols-2 gap-2 mt-3 pt-2.5 border-t border-slate-900 text-center animate-fade-in">
            <div className="bg-slate-900/60 p-2 rounded-xl border border-slate-850">
              <span className="text-[9px] uppercase text-slate-400 font-bold block mb-0.5">Saldo Corridas do Dia</span>
              <div className="text-green-400 font-black text-base flex justify-center items-center gap-0.5">
                <DollarSign className="w-4 h-4" /> R$ {totalEarnings.toFixed(2)}
              </div>
            </div>
            <div className="bg-slate-900/60 p-2 rounded-xl border border-slate-850">
              <span className="text-[9px] uppercase text-slate-400 font-bold block mb-0.5">Entregas Realizadas</span>
              <div className="text-white font-black text-base flex justify-center items-center gap-1.5">
                <CheckCircle className="w-4 h-4 text-green-500" /> {myCompletedOrders.length}
              </div>
            </div>
          </div>
        )}

        {/* GPS Live tracking bar */}
        {myActiveOrders.length > 0 && (
          <div className="mt-3 bg-green-500/10 border border-green-500/20 p-2 rounded-xl flex items-center justify-between text-[11px]">
            <div className="flex items-center gap-1.5 font-semibold text-green-400">
              <Navigation className={`w-3.5 h-3.5 ${isGpsSharing ? "animate-spin" : ""}`} />
              <span>{isGpsSharing ? "🔴 GPS Compartilhando Localização" : "⚪ GPS Inativo"}</span>
            </div>
            
            <button
              onClick={() => {
                playSound("click");
                setIsGpsSharing(!isGpsSharing);
              }}
              className={`text-[9.5px] font-black uppercase px-2 py-0.5 rounded-md cursor-pointer ${
                isGpsSharing ? "bg-red-600 text-white" : "bg-green-600 text-slate-950"
              }`}
            >
              {isGpsSharing ? "Pausar" : "Vincular GPS"}
            </button>
          </div>
        )}
        
        {gpsError && (
          <div className="mt-1.5 text-[9.5px] bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 p-1 rounded-lg text-center font-mono">
            ⚠️ {gpsError}
          </div>
        )}
      </div>

      {/* HIGHLIGHTED CANCELLED ORDERS WARNING BLOCK */}
      {myCancelledOrders.length > 0 && (
        <div className="bg-red-950/90 border-y-4 border-red-500 p-4 space-y-3 animate-pulse">
          <div className="flex items-start gap-2.5">
            <div className="bg-red-500 text-white rounded-full p-1.5 shrink-0 animate-bounce">
              <AlertTriangle className="w-5 h-5 text-black font-black" />
            </div>
            <div className="space-y-1">
              <h4 className="text-red-300 font-extrabold text-xs tracking-tight uppercase">⚠️ ALERTA DE PEDIDO CANCELADO!</h4>
              <p className="text-red-100 text-[10.5px] leading-snug">
                Atenção, o cliente cancelou o pedido abaixo. Não faça a entrega e retorne imediatamente para a loja caso já tenha saído!
              </p>
            </div>
          </div>
          
          <div className="space-y-2">
            {myCancelledOrders.map(order => (
              <div key={order.id} className="bg-red-900/40 border border-red-500/30 rounded-xl p-3 flex justify-between items-center text-xs text-red-100 font-sans shadow-inner">
                <div>
                  <span className="font-extrabold text-white block">Pedido #{order.orderNumber}</span>
                  <span className="text-[10px] text-red-300 block">Cliente: {order.address.clientName}</span>
                  <span className="text-[10px] text-red-300 block">Bairro: {order.address.neighborhood}</span>
                </div>
                <button
                  onClick={() => {
                    playSound("click");
                    setAcknowledgedCancelledIds(prev => [...prev, order.id]);
                  }}
                  className="bg-white hover:bg-slate-200 text-red-950 font-black text-[10px] uppercase shrink-0 py-1.5 px-3 rounded-lg shadow-md transition cursor-pointer"
                >
                  OK, Entendido! 👍
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TABS SWITCH CONTROLLERS */}
      <div className="grid grid-cols-3 border-b border-slate-900 bg-slate-950/60 p-1 gap-1 shrink-0">
        <button
          onClick={() => { playSound("click"); setActiveTab("pending"); }}
          className={`py-2 rounded-xl text-center text-xs font-black transition cursor-pointer relative ${
            activeTab === "pending" 
              ? "bg-slate-900 text-white border-b-2 border-green-500" 
              : "text-slate-400 hover:text-white"
          }`}
        >
          Retirar Cozinha ({myAssignedOrders.length})
          {myAssignedOrders.length > 0 && (
            <span className="absolute -top-1 -right-1 bg-red-600 text-white w-4 h-4 rounded-full text-[9px] font-bold flex items-center justify-center animate-bounce">
              {myAssignedOrders.length}
            </span>
          )}
        </button>
        <button
          onClick={() => { playSound("click"); setActiveTab("my_runs"); }}
          className={`py-2 rounded-xl text-center text-xs font-black transition cursor-pointer relative ${
            activeTab === "my_runs" 
              ? "bg-slate-900 text-white border-b-2 border-green-500" 
              : "text-slate-400 hover:text-white"
          }`}
        >
          No Caminho ({myActiveOrders.length})
          {myActiveOrders.length > 0 && (
            <span className="absolute -top-1 -right-1 bg-green-600 text-black w-4 h-4 rounded-full text-[9px] font-bold flex items-center justify-center">
              {myActiveOrders.length}
            </span>
          )}
        </button>
        <button
          onClick={() => { playSound("click"); setActiveTab("history"); }}
          className={`py-2 rounded-xl text-center text-xs font-black transition cursor-pointer ${
            activeTab === "history" 
              ? "bg-slate-900 text-white border-b-2 border-green-500" 
              : "text-slate-400 hover:text-white"
          }`}
        >
          Minha Carteira
        </button>
      </div>

      {/* CORE DISPLAY CONTAINER */}
      <div className="flex-grow p-4 min-h-[350px] overflow-y-auto">
        
        {/* ========================================================
           TAB 1: AVAILABLE ORDER RUNS (READY FOR PICKUP)
           ======================================================== */}
        {activeTab === "pending" && (
          <div className="space-y-3">
            {myAssignedOrders.length === 0 ? (
              <div className="text-center py-10 space-y-3">
                <div className="mx-auto w-12 h-12 bg-slate-900 rounded-full flex items-center justify-center text-slate-500 border border-slate-850">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-slate-400 font-bold text-xs">Sem novas coletas delegadas!</p>
                  <p className="text-[10px] text-slate-500 mt-1">Aguarde o atendente da loja associar um pedido para você na Cozinha.</p>
                </div>
              </div>
            ) : (
              myAssignedOrders.map((order, orderIdx) => {
                const theme = getOrderTheme(orderIdx);
                const kmDistance = getDistanceKm(order.address.neighborhood, order.motoboyLocation);
                return (
                  <div key={order.id} className={`bg-slate-900/90 border-[3.5px] ${theme.border} rounded-2xl p-4.5 space-y-3.5 shadow-xl hover:scale-[1.01] transition-all duration-200`}>
                    <div className="flex justify-between items-center border-b border-slate-850 pb-2.5">
                      <div>
                        <span className={`${theme.bgHeader} border text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase`}>
                          Pedido #{order.orderNumber}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[9px] text-slate-500 uppercase font-mono block">Taxa de Entrega</span>
                        <span className={`${theme.accentText} font-black text-xs`}>R$ {order.deliveryFee.toFixed(2)}</span>
                      </div>
                    </div>

                    <div className="space-y-3 text-xs bg-slate-950 p-3.5 rounded-xl border border-slate-850/80">
                      {/* Zoomable Client Name */}
                      {renderZoomableBlock(
                        `${order.id}-clientName-pending`,
                        <div className="flex justify-between items-center text-[10.5px]">
                          <span className="text-slate-400 font-bold uppercase tracking-wider text-[9px]">👤 Cliente:</span>
                          <strong className="text-slate-200 font-black">{order.address.clientName}</strong>
                        </div>,
                        order.address.clientName,
                        "CLIENTE / RECEPTOR"
                      )}

                      {/* Zoomable Street & Number */}
                      {renderZoomableBlock(
                        `${order.id}-streetNumber-pending`,
                        <div className="flex gap-1.5 items-start py-0.5 border-t border-slate-900 pt-1.5">
                          <MapPin className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                          <div>
                            <p className="font-extrabold text-white text-xs">{order.address.street}, {order.address.number}</p>
                          </div>
                        </div>,
                        `${order.address.street}, ${order.address.number}`,
                        "ENDEREÇO (RUA E NÚMERO)"
                      )}

                      {/* Zoomable Neighborhood */}
                      {renderZoomableBlock(
                        `${order.id}-neighborhood-pending`,
                        <div className="flex items-center justify-between py-0.5 border-t border-slate-900 pt-1.5 font-sans">
                          <span className="text-slate-400 font-bold uppercase tracking-wider text-[9px]">📍 Bairro / Distância:</span>
                          <div className="flex items-center gap-1.5">
                            <span className="text-slate-250 font-bold text-xs">{order.address.neighborhood}</span>
                            <span className="text-emerald-400 bg-emerald-950 border border-emerald-500/20 px-2 py-0.5 rounded text-[10px] font-mono font-bold whitespace-nowrap">
                              📍 {kmDistance.toFixed(1)} km
                            </span>
                          </div>
                        </div>,
                        `${order.address.neighborhood} (${kmDistance.toFixed(1)} km de distância)`,
                        "BAIRRO DA ENTREGA"
                      )}

                      {/* Zoomable Reference */}
                      {order.address.reference && renderZoomableBlock(
                        `${order.id}-reference-pending`,
                        <p className="text-[10px] text-yellow-400 leading-snug italic p-1.5 bg-yellow-500/5 rounded-lg border border-yellow-500/10 mt-1">
                          Ref: "{order.address.reference}"
                        </p>,
                        order.address.reference,
                        "REFA / REFERÊNCIA"
                      )}
                    </div>

                    {/* Pre-acceptance quick navigation route preview */}
                    <div className="flex justify-end gap-1.5 pt-0.5">
                      <a
                        href={`https://waze.com/ul?q=${encodeURIComponent(`${order.address.street} ${order.address.number} ${order.address.neighborhood} Curitiba`)}&navigate=yes`}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="text-[#33ccff] hover:text-white bg-[#33ccff]/15 border border-[#33ccff]/25 px-2.5 py-1 rounded-lg text-[10px] font-bold transition flex items-center gap-1 font-mono cursor-pointer"
                        title="Ver rota no Waze antes de aceitar"
                      >
                        🧭 Prévia no Waze Map
                      </a>
                    </div>

                    <p className="text-[10.5px] text-orange-400 bg-orange-950/20 border border-orange-500/10 p-2 rounded-lg text-center">
                      🍳 Cozinha: {order.status === "pending" ? "Aguardando Confirmação" : "Na Produção..."}
                    </p>

                    <div className="flex items-center justify-between text-xs pt-1">
                      <div className="text-slate-400">
                        Qtd itens: <strong className="text-white font-mono">{order.items.reduce((acc, i) => acc + i.quantity, 0)}</strong>
                      </div>
                      <div className="text-slate-400">
                        Total cobrança: <strong className="text-white font-mono">R$ {order.total.toFixed(2)}</strong>
                      </div>
                    </div>

                    <button
                      onClick={() => handlePickUpOrder(order.id)}
                      className="w-full bg-green-500 hover:bg-green-400 text-slate-950 font-black text-xs py-2.5 rounded-xl transition flex items-center justify-center gap-1.5 shadow-lg shadow-green-500/15 cursor-pointer"
                    >
                      <Bike className="w-4 h-4" /> Pegar Entrega & Iniciar Rota
                    </button>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* ========================================================
           TAB 2: ACTIVE TRANSIT DELIVERIES (ON ROUTE)
           ======================================================== */}
        {activeTab === "my_runs" && (
          <div className="space-y-4">
            {myActiveOrders.length === 0 ? (
              <div className="text-center py-10 space-y-3">
                <div className="mx-auto w-12 h-12 bg-slate-900 rounded-full flex items-center justify-center text-slate-500 border border-slate-850">
                  <Map className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-slate-400 font-bold text-xs">Você não tem entregas em curso!</p>
                  <p className="text-[10px] text-slate-500 mt-1">Vá na guia "Disponíveis" para retirar pizzas prontas na cozinha.</p>
                </div>
              </div>
            ) : (
              <>
                {/* SPECIAL REQUEST: CONSOLIDATED UNIFIED SHORTCUT */}
                <div className="bg-slate-100 rounded-2xl p-4.5 space-y-3 shadow-md relative overflow-hidden text-slate-800">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none -mr-8 -mt-8" />
                  
                  <div className="flex items-center gap-2.5 pb-2 border-b border-slate-200">
                    <div className="p-2 bg-slate-200 rounded-2xl text-slate-600">
                      <Map className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-sans font-black text-[10px] text-slate-500 uppercase tracking-widest">Roteamento Geral</h3>
                      <h2 className="font-sans font-black text-xs text-slate-900 tracking-tight">🗺️ ROTEIRO COLETIVO ATALHO RÁPIDO</h2>
                    </div>
                  </div>

                  <p className="text-[10px] text-slate-600 leading-relaxed font-sans">
                    Você está com <strong className="text-slate-900 font-extrabold">{myActiveOrders.length} entregas ativas</strong>. Siga a rota coletiva abaixo para otimizar suas entregas sem duplicar trajeto.
                  </p>

                  {/* Batch Navigation Links */}
                  <div className="space-y-2 pt-0.5">
                    <a
                      href={`https://www.google.com/maps/dir/${encodeURIComponent("Trajano Reis, 289, Curitiba")}/${myActiveOrders.map(o => encodeURIComponent(`${o.address.street} ${o.address.number}, ${o.address.neighborhood}, Curitiba`)).join("/")}/${encodeURIComponent("Trajano Reis, 289, Curitiba")}`}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => playSound("status-change")}
                      className="w-full bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white font-sans font-black text-[10.5px] uppercase tracking-wider py-3 px-4 rounded-xl text-center shadow-lg shadow-green-500/10 flex items-center justify-center gap-1.5 transition"
                    >
                      🗺️ ABRIR ROTA COMPLETA NO GOOGLE MAPS
                    </a>

                    <div className="bg-slate-200 border border-slate-300 p-3 rounded-xl space-y-2">
                      <div className="flex items-center gap-1.5 text-[9.5px] uppercase font-bold text-slate-600">
                        <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
                        <span>Alternativa Agrupada Waze</span>
                      </div>
                      
                      <button
                        onClick={() => {
                          if (myActiveOrders.length > 0) {
                            const first = myActiveOrders[0];
                            const wazeUrl = `https://waze.com/ul?q=${encodeURIComponent(`${first.address.street} ${first.address.number} ${first.address.neighborhood} Curitiba`)}&navigate=yes`;
                            window.open(wazeUrl, "_blank");
                            const alertMsg = myActiveOrders.map((o, idx) => `📍 Etapa ${idx + 1}: ${o.address.street}, ${o.address.number} (${o.address.neighborhood})`).join("\n");
                            alert(`Navegação por Etapas Waze Iniciada!\n\nAcabamos de abrir a Etapa 1 no seu Waze.\nPara as próximas entregas, utilize os botões rápidos individuais de cada pedido detalhado abaixo.\n\nFila do Roteiro:\n${alertMsg}`);
                            playSound("status-change");
                          }
                        }}
                        className="w-full bg-slate-300 hover:bg-slate-400 text-slate-850 font-sans font-black text-[10px] uppercase tracking-wider py-2.5 px-3 rounded-lg text-center flex items-center justify-center gap-1.5 transition cursor-pointer"
                      >
                        🚙 INICIAR COMPILADO DE ENTREGAS NO WAZE
                      </button>
                    </div>
                    
                    <p className="text-[8.5px] text-slate-500 font-mono italic text-center leading-normal">
                      * O Waze não suporta rotas multi-paradas automáticas por link; use o atalho acima para dar início à Etapa 1, e guie-se pelos botões individuais de cada pedido abaixo!
                    </p>
                  </div>
                </div>

                {/* Listing Separator Header */}
                <div className="flex justify-between items-center text-[10px] font-bold text-slate-400 tracking-widest uppercase border-t border-slate-850 pt-3.5 my-2.5 font-sans">
                  <span>📋 DETALHES DE CADA PEDIDO INDIVIDUAL</span>
                  <span className="font-mono text-emerald-400">{myActiveOrders.length} CORRIDAS</span>
                </div>

                {myActiveOrders.map((order, orderIdx) => {
                  const theme = getOrderTheme(orderIdx);
                  const mapQuery = `${order.address.street} ${order.address.number} ${order.address.neighborhood}`;
                  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`;
                  const whatsappUrl = `https://wa.me/55${order.address.phone.replace(/\D/g, "")}`;
                  const relevantMessages = (order.chatMessages || []).filter(msg => 
                    msg.sender === "motoboy" || 
                    msg.sender === "admin" || 
                    (msg.sender === "client" && msg.to === "motoboy")
                  );

                  return (
                    <div key={order.id} className={`bg-slate-900 border-[3.5px] ${theme.border} rounded-2xl p-4.5 space-y-4 shadow-xl`}>
                      
                      <div className="flex justify-between items-center border-b border-slate-800 pb-2.5">
                        <div>
                          <span className={`${theme.badge} text-[9.5px] font-black px-2.5 py-0.5 rounded-full uppercase`}>
                            SEU TRAJETO ATIVO
                          </span>
                          <h4 className="text-[10px] text-slate-400 font-mono mt-1.5">Pedido #{order.orderNumber}</h4>
                        </div>
                        <div className="text-right">
                          <span className="text-[9px] text-slate-500 uppercase block">Receber do Cliente:</span>
                          <span className="text-white font-black text-sm">R$ {order.total.toFixed(2)}</span>
                        </div>
                      </div>

                      {/* Rider Address Info Card */}
                      <div className="space-y-3 bg-slate-950 p-4 rounded-xl border border-slate-800">
                        {/* Zoomable Client Name */}
                        {renderZoomableBlock(
                          `${order.id}-clientName-active`,
                          <div className="text-xs flex items-center justify-between pb-1.5 text-slate-400 border-b border-slate-900/60">
                            <span className="font-bold text-[9px] uppercase tracking-wider">👤 Destinatário:</span>
                            <strong className="text-slate-200 text-xs font-black">{order.address.clientName}</strong>
                          </div>,
                          order.address.clientName,
                          "CLIENTE / DESTINATÁRIO"
                        )}

                        {/* Zoomable Street & Number */}
                        {renderZoomableBlock(
                          `${order.id}-streetNumber-active`,
                          <div className="flex items-start gap-2 text-xs py-1">
                            <MapPin className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                            <div className="flex-grow">
                              <p className="font-extrabold text-white text-xs">Rua: {order.address.street}, Nº {order.address.number}</p>
                            </div>
                          </div>,
                          `${order.address.street}, ${order.address.number}`,
                          "ENDEREÇO (RUA E NÚMERO)"
                        )}

                        {/* Zoomable Neighborhood */}
                        {renderZoomableBlock(
                          `${order.id}-neighborhood-active`,
                          <div className="flex items-center justify-between text-xs py-1 border-t border-slate-900 mt-1 font-sans">
                            <span className="text-slate-400 font-semibold uppercase tracking-wider text-[9px]">📍 Bairro/Distância:</span>
                            <div className="flex items-center gap-1.5 font-sans">
                              <span className="text-slate-105 font-black text-xs">{order.address.neighborhood}</span>
                              <span className="text-emerald-400 bg-emerald-950 border border-emerald-500/20 px-2 py-0.5 rounded text-[10px] font-mono font-black whitespace-nowrap">
                                {getDistanceKm(order.address.neighborhood, order.motoboyLocation).toFixed(1)} km
                              </span>
                            </div>
                          </div>,
                          `${order.address.neighborhood} (${getDistanceKm(order.address.neighborhood, order.motoboyLocation).toFixed(1)} km)`,
                          "BAIRRO DA ENTREGA"
                        )}

                        {/* Zoomable Reference */}
                        {order.address.reference && renderZoomableBlock(
                          `${order.id}-reference-active`,
                          <p className="text-[11px] text-yellow-400 leading-snug font-medium p-2 bg-yellow-500/5 rounded-lg border border-yellow-500/10 mt-1">
                            🎯 Ref: <strong className="text-white font-extrabold">"{order.address.reference}"</strong>
                          </p>,
                          order.address.reference,
                          "REFA / REFERÊNCIA"
                        )}
                      </div>

                    {/* Quick voice & notification triggers to client */}
                    <div className="bg-slate-950 border border-slate-850 p-3 rounded-xl space-y-2">
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">📢 Notificação Rápida de Voz (Cliente):</p>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            if (onSendOrderChatMessage) {
                              onSendOrderChatMessage(order.id, "motoboy", "Estou próximo da sua residência! Já estou chegando.", "client");
                              playSound("status-change");
                              alert("Notificação de proximidade enviada!");
                            }
                          }}
                          className="bg-blue-950/40 border border-blue-500/35 hover:bg-blue-900/40 text-blue-300 font-bold py-2 px-1 rounded-lg text-center cursor-pointer flex flex-col items-center justify-center gap-0.5"
                        >
                          <span>📱 Avisar</span>
                          <span className="text-[8px] text-blue-400">"Estou Próximo"</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (onSendOrderChatMessage) {
                              onSendOrderChatMessage(order.id, "motoboy", "MOTOBOY JÁ CHEGOU E ESTÁ AGUARDANDO", "client");
                              playSound("new-order");
                              alert("Notificação de chegada enviada ao cliente!");
                            }
                          }}
                          className="bg-green-950/40 border border-green-500/35 hover:bg-green-900/40 text-green-300 font-bold py-2 px-1 rounded-lg text-center cursor-pointer flex flex-col items-center justify-center gap-0.5"
                        >
                          <span>🔔 Avisar</span>
                          <span className="text-[8.5px] text-green-400">"Cheguei (Voz)"</span>
                        </button>
                      </div>
                    </div>

                    {/* Client Contacts */}
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <a
                        href={`tel:${order.address.phone}`}
                        className="bg-slate-850 hover:bg-slate-800 text-slate-200 border border-slate-800 p-2 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer font-bold py-2 text-center"
                      >
                        <Phone className="w-3.5 h-3.5 text-green-400" />
                        Ligar p/ Cliente
                      </a>
                      <a
                        href={whatsappUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="bg-slate-850 hover:bg-slate-800 text-slate-200 border border-slate-800 p-2 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer font-bold py-2 text-center"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
                        Chamar Whats
                      </a>
                    </div>

                    {/* Payment specifics (Zoomable) */}
                    {renderZoomableBlock(
                      `${order.id}-paymentDetails-active`,
                      <div className="bg-slate-950 p-3 rounded-xl border border-slate-850 space-y-2 text-xs hover:border-slate-700 transition">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-400 font-bold uppercase tracking-wider text-[9px]">💳 Forma de Cobrança:</span>
                          <span className="font-mono uppercase font-black text-yellow-300 text-xs">
                            {order.paymentMethod === "dinheiro" ? "💵 DINHEIRO" : "💳 CARTÃO / MÁQUINA"}
                          </span>
                        </div>
                        <div className="flex items-center justify-between border-t border-slate-900 pt-1.5 mt-1.5 text-xs">
                          <span className="text-slate-350 font-bold text-[10px]">Valor do Pedido:</span>
                          <span className="text-white font-black text-xs font-mono">R$ {order.total.toFixed(2)}</span>
                        </div>
                        
                        {order.paymentMethod === "dinheiro" && (
                          <div className="bg-red-500/10 border border-red-500/25 p-2 rounded text-red-400 text-[10.5px] font-bold text-center">
                            ⚠️ ATENÇÃO: {order.changeValue ? `Levar troco para R$ ${order.changeValue}` : "Levar valor EXATO, sem troco."}
                          </div>
                        )}
                      </div>,
                      order.paymentMethod === "dinheiro"
                        ? `COBRAR DO CLIENTE: R$ ${order.total.toFixed(2)}\nLEVAR TROCO P/ R$ ${order.changeValue || order.total.toFixed(2)} (DINHEIRO)`
                        : `MÁQUINA/MOTOBOY: COBRAR R$ ${order.total.toFixed(2)}\nENTREGUE VIA CARTÃO`,
                      "COBRANÇA E FORMA DE PAGAMENTO"
                    )}

                    {/* FULL ORDER ITEM BILL OF MATERIALS (For order checking) */}
                    <div className="bg-slate-950 p-3 rounded-xl border border-slate-850 space-y-2">
                      <div className="border-b border-slate-905 pb-1 flex justify-between items-center">
                        <span className="text-[10px] uppercase font-black tracking-wider text-slate-400">
                          🍕 Itens para Conferência
                        </span>
                        <span className="text-[9.5px] font-mono text-slate-500">
                          Total: R$ {order.total.toFixed(2)}
                        </span>
                      </div>
                      <ul className="space-y-2 font-mono text-[10.5px]">
                        {order.items.map((it, idx) => (
                          <li key={idx} className="text-slate-300 border-b border-slate-900/40 pb-1.5 last:border-0 last:pb-0">
                            <div className="flex justify-between font-bold">
                              <span>{it.quantity}x {it.type === "simple" ? it.menuItem?.name : `Pizza ${it.size}`}</span>
                              <span className="text-white">R$ {(it.price * it.quantity).toFixed(2)}</span>
                            </div>
                            
                            {it.type === "pizza_multi" && it.flavors && (
                              <div className="text-[9.5px] text-green-400 pl-3">
                                Sabores: {it.flavors.map(f => f.name).join(" + ")}
                              </div>
                            )}

                            {it.selectedBorder && (
                              <div className="text-[9px] text-yellow-300 pl-3 font-sans">
                                Borda: {it.selectedBorder} (+ R$ {it.selectedBorderPrice?.toFixed(2)})
                              </div>
                            )}

                            {it.observations && renderZoomableBlock(
                              `${order.id}-itemObs-active-${idx}`,
                              <div className="text-[10px] text-yellow-300 pl-3 italic font-sans bg-yellow-500/5 p-2 rounded mt-1.5 border border-yellow-500/10">
                                OBS: "{it.observations}"
                              </div>,
                              it.observations,
                              "OBSERVAÇÃO DA COZINHA"
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* DIRECT CHAT FLOW WITH COMPANIA / COZINHA (Collapsible/Minimized by default) */}
                    <div className="bg-slate-950 rounded-xl border border-slate-850 overflow-hidden">
                      <button
                        type="button"
                        onClick={() => {
                          playSound("click");
                          setExpandedChats(prev => ({
                            ...prev,
                            [order.id]: !prev[order.id]
                          }));
                        }}
                        className="w-full bg-slate-900 hover:bg-slate-850 p-3 flex justify-between items-center text-[10.5px] font-bold cursor-pointer transition border-b border-slate-900/55"
                      >
                        <span className="uppercase font-black text-slate-300 flex items-center gap-1.5">
                          <MessageSquare className={`w-3.5 h-3.5 ${theme.accentText} ${relevantMessages.length > 0 ? "animate-bounce" : ""}`} />
                          Mural de Comunicação ({relevantMessages.length})
                        </span>
                        <span className="text-[9px] text-slate-400 hover:text-white flex items-center gap-1">
                          {expandedChats[order.id] ? "Ocultar ▲" : "Abrir Conversa ▼"}
                        </span>
                      </button>

                      {expandedChats[order.id] && (
                        <div className="p-3 space-y-2.5 animate-fade-in bg-slate-950">
                          {/* Chat messages stream */}
                          <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1 scrollbar-thin">
                            {relevantMessages.length === 0 ? (
                              <p className="text-slate-600 italic text-[10px] text-center py-4">Sem recados. Avise a loja caso ocorra algum atraso ou imprevisto.</p>
                            ) : (
                              relevantMessages.map(msg => {
                                const isMe = msg.sender === "motoboy";
                                const isClient = msg.sender === "client";
                                
                                const bubbleClass = isMe
                                  ? "bg-green-600 text-slate-950 font-black animate-fade-in"
                                  : isClient
                                    ? "bg-blue-950/80 border border-blue-500/25 text-blue-200 animate-fade-in"
                                    : "bg-slate-900 border border-slate-800 text-slate-100";
                                
                                let nameLabel = "Loja (Atendimento)";
                                if (isMe) {
                                  nameLabel = "Você (Motoboy)";
                                } else if (isClient) {
                                  nameLabel = "Cliente (Consumidor)";
                                }

                                return (
                                  <div key={msg.id} className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}>
                                    <div className={`p-2 rounded-xl max-w-[85%] leading-normal text-[10.5px] ${bubbleClass}`}>
                                      <p className="font-bold text-[8px] opacity-70 mb-0.5">{nameLabel}</p>
                                      <p className="whitespace-pre-wrap">{msg.text}</p>
                                    </div>
                                    <span className="text-[7.5px] text-slate-600 font-mono mt-0.5">
                                      {new Date(msg.timestamp).toLocaleTimeString("pt-BR", {hour: '2-digit', minute: '2-digit'})}
                                    </span>
                                  </div>
                                );
                              })
                            )}
                          </div>

                          {/* Msg typing field */}
                          <div className="flex gap-1.5 pt-1.5 border-t border-slate-900">
                            <input
                              type="text"
                              id={`msg-field-${order.id}`}
                              placeholder="Digite recado para a loja..."
                              onKeyDown={(e) => {
                                if (e.key === "Enter" && e.currentTarget.value.trim() && onSendOrderChatMessage) {
                                  onSendOrderChatMessage(order.id, "motoboy", e.currentTarget.value.trim(), "admin");
                                  e.currentTarget.value = "";
                                  playSound("click");
                                }
                              }}
                              className="chat-input flex-grow bg-slate-900 text-slate-100 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs outline-none focus:border-green-500"
                            />
                            <button
                              onClick={() => {
                                const inp = document.getElementById(`msg-field-${order.id}`) as HTMLInputElement;
                                if (inp && inp.value.trim() && onSendOrderChatMessage) {
                                  onSendOrderChatMessage(order.id, "motoboy", inp.value.trim(), "admin");
                                  inp.value = "";
                                  playSound("click");
                                }
                              }}
                              className="bg-green-500 hover:bg-green-400 text-slate-950 font-black text-xs px-3 rounded-xl transition cursor-pointer"
                            >
                              Enviar
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Navigation Direct Links */}
                    <div className="grid grid-cols-2 gap-2">
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="bg-blue-600 hover:bg-blue-500 text-white font-black text-xs py-2.5 rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-blue-600/10"
                      >
                        <Navigation className="w-3.5 h-3.5 text-yellow-200" /> Google Maps
                      </a>
                      <a
                        href={`https://waze.com/ul?q=${encodeURIComponent(`${order.address.street} ${order.address.number} ${order.address.neighborhood} Curitiba`)}&navigate=yes`}
                        target="_blank"
                        rel="noreferrer"
                        className="bg-[#33ccff] hover:bg-[#11bbff] text-slate-950 font-black text-xs py-2.5 rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-[#33ccff]/10"
                      >
                        <Navigation className="w-3.5 h-3.5 text-slate-950" /> Navegar no Waze
                      </a>
                    </div>

                    <div className="pt-2 border-t border-slate-800 flex gap-2">
                      <button
                        onClick={() => handleReturnToKitchen(order.id)}
                        className="bg-slate-850 hover:bg-slate-800 text-slate-400 text-[10px] font-bold px-3 py-2 rounded-xl border border-slate-800 transition cursor-pointer"
                        title="Reverter para Cozinha"
                      >
                        Devolver à Cozinha ↩
                      </button>

                      {order.motoboyConfirmedDelivery ? (
                        <div className="flex-grow bg-emerald-950 border border-emerald-500/30 p-2.5 rounded-xl text-center text-[10.5px] font-extrabold text-emerald-400 uppercase tracking-wider animate-pulse flex items-center justify-center">
                          ✓ Registraram! Aguardando o Painel/Cliente
                        </div>
                      ) : (
                        <button
                          onClick={() => handleCompleteDelivery(order.id)}
                          className="flex-grow bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs py-2.5 rounded-xl transition flex items-center justify-center gap-1 cursor-pointer shadow-lg shadow-emerald-500/20"
                        >
                          <CheckCircle className="w-4 h-4" /> ENTREGUE (Finalizar)
                        </button>
                      )}
                    </div>

                  </div>
                );
              })}
              </>
            )}
          </div>
        )}

        {/* ========================================================
           TAB 3: MY DELIVERY EARNINGS / HISTORIC BALANCE SHEET
           ======================================================== */}
        {activeTab === "history" && (
          <div className="space-y-3">
            <div className="bg-slate-900 border border-slate-850 rounded-2xl p-4.5 space-y-3.5">
              <div className="flex justify-between items-center">
                <h4 className="font-black text-xs uppercase text-slate-400 tracking-wider flex items-center gap-1">
                  <TrendingUp className="w-4 h-4 text-green-500" /> Rendimentos de Hoje
                </h4>
                <span className="text-[9px] text-slate-500 font-mono">{new Date().toLocaleDateString("pt-BR")}</span>
              </div>
              
              <div className="text-3xl font-black text-green-400 text-center py-4 bg-slate-950 rounded-xl border border-slate-850">
                R$ {totalEarnings.toFixed(2)}
                <span className="block text-[10px] text-slate-500 font-mono uppercase tracking-widest mt-1">Saldo Total Acumulado</span>
              </div>

              <p className="text-[10px] text-slate-400 leading-relaxed text-center">
                A comissão de entrega acumulada é calculada automaticamente baseada na de taxa de frete configurada de cada bairro!
              </p>

              {myCompletedOrders.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    playSound("click");
                    setShowSettleModal(true);
                  }}
                  className="w-full mt-3 bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white font-black text-xs py-2.5 rounded-xl transition flex items-center justify-center gap-1.5 shadow-lg shadow-green-500/10 border border-green-500/20 cursor-pointer uppercase tracking-wider"
                >
                  🧾 Emitir Recibo & Zerar Caixa
                </button>
              )}
            </div>

            {/* EXCLUSIVE DRIVER CONTROL FIELD */}
            <div className="bg-slate-900 border border-slate-850 rounded-2xl p-4.5 space-y-3.5">
              <div className="flex justify-between items-center border-b border-slate-850 pb-2">
                <h4 className="font-black text-[10px] uppercase text-slate-400 tracking-wider flex items-center gap-1">
                  🛡️ PAINEL EXCLUSIVO DE CONTROLE (CONCORDÂNCIA)
                </h4>
              </div>

              <div className="grid grid-cols-2 gap-2 text-center">
                <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-850">
                  <span className="text-[8.5px] uppercase text-amber-400 font-extrabold block mb-1">💰 Dinheiro Vivo</span>
                  <div className="text-amber-500 font-black text-sm font-mono">
                    R$ {myCompletedOrders.filter(o => o.paymentMethod === "dinheiro").reduce((sum, o) => sum + o.total, 0).toFixed(2)}
                  </div>
                  <span className="text-[7.5px] text-slate-500 font-mono font-bold uppercase">({myCompletedOrders.filter(o => o.paymentMethod === "dinheiro").length} entregas)</span>
                </div>
                <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-850">
                  <span className="text-[8.5px] uppercase text-cyan-400 font-extrabold block mb-1">💳 Cartão / Pix / App</span>
                  <div className="text-cyan-400 font-black text-sm font-mono">
                    R$ {myCompletedOrders.filter(o => o.paymentMethod !== "dinheiro").reduce((sum, o) => sum + o.total, 0).toFixed(2)}
                  </div>
                  <span className="text-[7.5px] text-slate-500 font-mono font-bold uppercase">({myCompletedOrders.filter(o => o.paymentMethod !== "dinheiro").length} entregas)</span>
                </div>
              </div>

              <div className="bg-slate-950 p-3 rounded-xl border border-slate-850 space-y-1 text-xs">
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>Soma Total Coletada dos Clientes:</span>
                  <span className="text-slate-200 font-bold font-mono">R$ {myCompletedOrders.reduce((sum, o) => sum + o.total, 0).toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-[10px] text-emerald-400 font-bold border-t border-slate-900 pt-1.5">
                  <span>Taxas Repasse Devidas (Crédito):</span>
                  <span className="font-mono">R$ +{totalEarnings.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-[10.5px] text-orange-400 font-black pt-1">
                  <span>Diferença Líquida a Prestar na Loja:</span>
                  <span className="font-mono text-xs bg-orange-950/40 px-1.5 py-0.5 rounded border border-orange-500/20 text-orange-400">
                    R$ {Math.max(0, myCompletedOrders.filter(o => o.paymentMethod === "dinheiro").reduce((sum, o) => sum + o.total, 0) - totalEarnings).toFixed(2)}
                  </span>
                </div>
              </div>

              <p className="text-[8.5px] text-slate-550 leading-relaxed text-center italic font-mono text-slate-500">
                * OBS: A DIFERENÇA LÍQUIDA representa o valor em dinheiro recolhido dos clientes descontando os seus repasses acumulados do dia.
              </p>
            </div>

            <h4 className="text-[10px] font-black uppercase text-slate-500 tracking-wider pt-2">Lista de Corridas Concluídas</h4>
            
            {myCompletedOrders.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-500 font-mono">
                Nenhuma entrega concluída hoje ainda!
              </div>
            ) : (
              <div className="space-y-2">
                {myCompletedOrders.map(order => (
                  <div key={order.id} className="bg-slate-900/40 p-3 rounded-xl border border-slate-850/80 flex justify-between items-center text-xs">
                    <div>
                      <p className="font-extrabold text-slate-200">#{order.orderNumber} — {order.address.neighborhood}</p>
                      <p className="text-[10px] text-slate-500 font-mono">
                        Concluído às {order.updatedAt ? new Date(order.updatedAt).toLocaleTimeString("pt-BR", {hour: '2-digit', minute:'2-digit'}) : "Agorinha"}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-green-400 font-black">+ R$ {order.deliveryFee.toFixed(2)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

      </div>

      {/* Footer link to main system */}
      <div className="bg-slate-950 p-4 border-t border-slate-900 text-center font-mono no-print">
        <button 
          onClick={onBackToPortal} 
          className="text-slate-500 hover:text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
        >
          🔑 Voltar ao Painel Corporativo Geral
        </button>
      </div>

      {/* ========================================================
         PRINTER-FRIENDLY POPUP EMBODIMENT OF STABLE RECEIPTS
         ======================================================== */}
      {showSettleModal && (
        <div className="fixed inset-0 bg-black/95 z-50 flex flex-col justify-center items-center p-4 overflow-y-auto animate-fade-in font-sans">
          {/* Scoped CSS to isolate print media styles */}
          <style dangerouslySetInnerHTML={{__html: `
            @media print {
              /* Hide standard screen container elements completely */
              #portal-root-layout, #restrito-motoboy-portal, body > div:not(#receipt-print-root) {
                display: none !important;
                visibility: hidden !important;
              }
              body {
                background: white !important;
                color: black !important;
              }
              /* Extrude printed element */
              #receipt-print-root {
                display: block !important;
                position: absolute !important;
                left: 0 !important;
                top: 0 !important;
                width: ${printSettings.paperWidth || 76}mm !important;
                background: white !important;
                color: black !important;
                padding: 10px !important;
                font-family: monospace !important;
                font-size: ${printSettings.itemFontSize || 13}px !important;
              }
              .no-print {
                display: none !important;
              }
            }
          `}} />

          {/* Modal Card wrapper - Styled like a genuine thermal receipt but with elegant preview */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-sm p-4 text-slate-100 flex flex-col space-y-4 shadow-2xl relative max-h-[90vh] overflow-y-auto no-print">
            
            {/* Modal Title bar */}
            <div className="flex justify-between items-center border-b border-slate-850 pb-2">
              <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider">Fechamento de Caixa</span>
              <button 
                onClick={() => { playSound("click"); setShowSettleModal(false); }} 
                className="text-slate-400 hover:text-white font-mono text-sm p-1"
              >
                ✕ Fechar Prévia
              </button>
            </div>

            {/* Simulated thermal receipt body page */}
            <div id="receipt-print-root" className="bg-white text-slate-900 p-5 rounded-2xl border-4 border-slate-300 shadow-inner space-y-4 font-mono text-xs leading-normal relative select-all selection:bg-slate-300">
              
              {/* Thermal paper header styling */}
              {printSettings.showStoreHeader && (
                <div className="text-center space-y-1">
                  {printSettings.showLogo && <p className="text-center text-[22px] mb-0.5">🍕</p>}
                  <p 
                    className="font-extrabold text-[#000] uppercase tracking-widest border-b-2 border-dashed pb-2"
                    style={{ fontSize: `${printSettings.titleFontSize || 15}px` }}
                  >
                    {printSettings.storeName || "PIZZA BAR"}
                  </p>
                  <p className="text-[10px] font-bold text-gray-700">{printSettings.storeAddress}</p>
                  <p className="text-[10px] font-mono border-b border-black border-dashed py-1 text-gray-700">
                    {new Date().toLocaleDateString("pt-BR")} — {new Date().toLocaleTimeString("pt-BR")}
                  </p>
                </div>
              )}

              {/* Receipt metadata content */}
              <div className="space-y-1 border-b border-black border-dashed pb-2.5">
                <p 
                  className="font-black uppercase text-black"
                  style={{ fontSize: `${printSettings.headerFontSize || 14}px` }}
                >
                  RECIBO DO ENTREGADOR
                </p>
                <p className="text-[11px] font-bold text-gray-800">MOTOBOY: <span className="underline uppercase">{driverName}</span></p>
                <p className="text-[10px] text-gray-600">ID SESSÃO: MC-{driverName.substring(0,3).toUpperCase()}-{Date.now().toString().substring(7)}</p>
              </div>

              {/* Orders listed */}
              <div className="space-y-2 border-b border-black border-dashed pb-3 text-[11px]">
                <div className="flex justify-between font-bold border-b border-black pb-1 mb-1 text-black">
                  <span>PEDIDO / DATA</span>
                  <span className="text-right">TAXA REPASSE</span>
                </div>
                {myCompletedOrders.map(order => (
                  <div key={order.id} className="flex justify-between text-gray-800 font-medium pb-1.5 border-b border-gray-100 last:border-0 last:pb-0">
                    <div>
                      <p className="font-bold text-black">Pedido #{order.orderNumber}</p>
                      <p className="text-[9.5px] font-mono text-gray-600">{order.address.neighborhood}</p>
                    </div>
                    <span className="font-bold text-black whitespace-nowrap">R$ {order.deliveryFee.toFixed(2)}</span>
                  </div>
                ))}
              </div>

              {/* Total payout values section */}
              <div className="space-y-1.5 pt-1.5">
                <div className="flex justify-between text-[11px] font-bold text-gray-700">
                  <span>QTD ENTREGAS:</span>
                  <span>{myCompletedOrders.length}</span>
                </div>
                <div 
                  className="flex justify-between font-black uppercase text-[#000] border-t border-black pt-1"
                  style={{ fontSize: `${printSettings.headerFontSize || 13}px` }}
                >
                  <span>VALOR REPASSE:</span>
                  <span>R$ {totalEarnings.toFixed(2)}</span>
                </div>
              </div>

              {/* Legal confirmation terms banner on thermal roll */}
              {printSettings.showMotoboySignature && (
                <div className="text-[9.5px] text-center text-gray-500 pt-5 space-y-6 border-t border-black border-dashed mt-4 animate-fade-in">
                  <p className="">{printSettings.footerMessage || "Declaro para os devidos fins que recebi a quantia acima descrita referente aos repasses das corridas deste turno."}</p>
                  
                  <div className="space-y-2">
                    <div className="border-b border-black w-36 mx-auto"></div>
                    <p className="font-black uppercase text-black text-[9px]">Assinatura do Entregador</p>
                  </div>
                </div>
              )}
            </div>

            {/* Actions for modal */}
            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  playSound("print-beep");
                  try {
                    const isIframe = (() => {
                      try {
                        return window.self !== window.top;
                      } catch (e) {
                        return true;
                      }
                    })();
                    if (isIframe) {
                      console.log("Physical print simulated — bypassed window.print() inside iframe sandbox.");
                      alert(
                        "Impressão Finalizada com Sucesso! (A janela de impressão do navegador foi simulada no modo de visualização para evitar reloads no painel do desenvolvedor)."
                      );
                    } else {
                      window.print();
                    }
                  } catch (e) {
                    console.error("Print error:", e);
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
                    onSettleOrders(myCompletedOrders.map(o => o.id));
                  }
                  playSound("new-order"); // play joyous chime!
                  setShowSettleModal(false);
                  alert("Turno encerrado com sucesso! Seus rendimentos ativos foram zerados para o próximo dia.");
                }}
                className="w-full bg-green-500 hover:bg-green-400 text-slate-950 font-black text-xs py-3 rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5 shadow-lg shadow-green-500/20 hover:scale-[1.01]"
              >
                ✅ Confirmar Fechamento & ZERAR SALDO
              </button>
              
              <div className="text-center text-[10px] text-slate-500 font-mono">
                Uma vez verificado, o saldo será limpo. Imprima antes!
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
