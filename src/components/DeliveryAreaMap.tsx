import React, { useEffect, useRef, useState } from "react";
import { Search, MapPin, CheckCircle, AlertTriangle, Trash2, Plus, HelpCircle } from "lucide-react";
import { DeliveryCircle } from "../types";

const L = (window as any).L;

interface DeliveryAreaMapProps {
  deliveryCircles: DeliveryCircle[];
  onUpdateCircles?: (circles: DeliveryCircle[]) => void;
  editable?: boolean;
  clientCoords?: { lat: number; lng: number } | null;
  onSelectCoords?: (coords: { lat: number; lng: number; fee: number; matchedZone: string; deliveryTime: string; isExcluded: boolean }) => void;
  excludedNeighborhoods?: string[];
  onUpdateExclusions?: (exclusions: string[]) => void;
  currentClientNeighborhood?: string;
}

const RESTAURANT_CENTER = { lat: -25.426115, lng: -49.274154 }; // Rua Trajano Reis, 289, Curitiba

export default function DeliveryAreaMap({
  deliveryCircles,
  onUpdateCircles,
  editable = false,
  clientCoords,
  onSelectCoords,
  excludedNeighborhoods = [],
  onUpdateExclusions,
  currentClientNeighborhood = ""
}: DeliveryAreaMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const layersRef = useRef<{
    markerCenter?: any;
    markerClient?: any;
    circles?: any[];
  }>({});

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [testCoords, setTestCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [selectedResultIndex, setSelectedResultIndex] = useState<number | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Excluded regions (Bairros excluídos)
  const [newExclusion, setNewExclusion] = useState("");

  // Concentric circle management states (Only for admin setup)
  const [mapSubTab, setMapSubTab] = useState<"circles" | "exclusions" | "test">(
    editable && onUpdateExclusions ? "circles" : "test"
  );
  
  // Create circle state
  const [newCircleName, setNewCircleName] = useState("");
  const [newCircleDistance, setNewCircleDistance] = useState("");
  const [newCircleFee, setNewCircleFee] = useState("");
  const [newCircleTime, setNewCircleTime] = useState("30-40 min");

  // Edit circle states
  const [editingCircleId, setEditingCircleId] = useState<string | null>(null);
  const [editCircleName, setEditCircleName] = useState("");
  const [editCircleDistance, setEditCircleDistance] = useState("");
  const [editCircleFee, setEditCircleFee] = useState("");
  const [editCircleTime, setEditCircleTime] = useState("");

  const handleAddCircle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateCircles) return;
    const distNum = parseFloat(newCircleDistance);
    const feeNum = parseFloat(newCircleFee);
    
    if (isNaN(distNum) || isNaN(feeNum)) {
      playSound("error");
      alert("Por favor, insira valores numéricos válidos para distância e taxa.");
      return;
    }

    const nameToUse = newCircleName.trim() || `Raio de ${distNum} km`;
    const newCircle: DeliveryCircle = {
      id: "circle_" + Date.now().toString() + "_" + Math.floor(Math.random() * 1000),
      name: nameToUse,
      maxDistanceKm: distNum,
      fee: feeNum,
      deliveryTime: newCircleTime.trim() || "30-40 min",
      isActive: true,
    };

    const updated = [...deliveryCircles, newCircle].sort((a, b) => a.maxDistanceKm - b.maxDistanceKm);
    
    onUpdateCircles(updated);
    setNewCircleName("");
    setNewCircleDistance("");
    setNewCircleFee("");
    setNewCircleTime("30-40 min");
    playSound("success");
  };

  const handleStartEditCircle = (circle: DeliveryCircle, fallbackId: string) => {
    setEditingCircleId(circle.id || fallbackId);
    setEditCircleName(circle.name);
    setEditCircleDistance(circle.maxDistanceKm.toString());
    setEditCircleFee(circle.fee.toString());
    setEditCircleTime(circle.deliveryTime || "");
    playSound("click");
  };

  const handleSaveCircle = (id: string) => {
    if (!onUpdateCircles) return;
    const distNum = parseFloat(editCircleDistance);
    const feeNum = parseFloat(editCircleFee);

    if (isNaN(distNum) || isNaN(feeNum)) {
      playSound("error");
      alert("Por favor, insira valores válidos.");
      return;
    }

    const updated = deliveryCircles.map((c, idx) => {
      const cid = c.id || `fallback_${idx}`;
      if (cid === id) {
        return {
          ...c,
          id: c.id || "circle_" + Date.now().toString() + "_" + idx,
          name: editCircleName.trim(),
          maxDistanceKm: distNum,
          fee: feeNum,
          deliveryTime: editCircleTime.trim(),
        };
      }
      return c;
    }).sort((a, b) => a.maxDistanceKm - b.maxDistanceKm);

    onUpdateCircles(updated);
    setEditingCircleId(null);
    playSound("success");
  };

  const handleRemoveCircle = (id: string) => {
    if (!onUpdateCircles) return;
    if (confirm("Deseja realmente excluir este raio de entrega?")) {
      const updated = deliveryCircles.filter((c, idx) => {
        const cid = c.id || `fallback_${idx}`;
        return cid !== id;
      });
      onUpdateCircles(updated);
      playSound("error");
    }
  };

  // Sound triggering helper
  const playSound = (type: "click" | "success" | "error" | "status-change" | "new-order") => {
    try {
      const audio = new Audio();
      if (type === "click") audio.src = "https://assets.mixkit.co/active_storage/sfx/2568/2568-84.wav";
      else if (type === "success") audio.src = "https://assets.mixkit.co/active_storage/sfx/2019/2019-84.wav";
      else if (type === "error") audio.src = "https://assets.mixkit.co/active_storage/sfx/2573/2573-84.wav";
      audio.volume = 0.2;
      audio.play().catch(() => {});
    } catch (e) {}
  };

  // Safe check if Leaflet is loaded
  const isLeafletReady = typeof window !== "undefined" && !!L;

  // Haversine distance in KM
  const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371; // radius in km
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  // Determine delivery fee & matched zone based on point coordinates
  const evaluateCoordinates = (lat: number, lng: number, clientNbhName: string = "") => {
    // 1. Check if neighborhood is explicitly excluded
    const isExcludedByNeighborhood = excludedNeighborhoods.some(
      (nbh) => nbh.trim().toLowerCase() === clientNbhName.trim().toLowerCase()
    );

    const dist = calculateDistance(RESTAURANT_CENTER.lat, RESTAURANT_CENTER.lng, lat, lng);

    // 2. Map coordinates to active delivery circles sorted by radius ascending
    const activeCircles = [...deliveryCircles]
      .filter((c) => c.isActive !== false)
      .sort((a, b) => a.maxDistanceKm - b.maxDistanceKm);

    let matchedZone = "Fora da Área de Entrega";
    let fee = 0;
    let deliveryTime = "Indefinido";
    let isExcluded = isExcludedByNeighborhood;

    if (!isExcluded) {
      const match = activeCircles.find((c) => dist <= c.maxDistanceKm);
      if (match) {
        matchedZone = match.name;
        fee = match.fee;
        deliveryTime = match.deliveryTime || "35-50 min";
      } else {
        isExcluded = true; // Outside all circular limits
      }
    }

    return {
      distanceKm: dist,
      fee,
      matchedZone,
      deliveryTime,
      isExcluded
    };
  };

  // Initialize and load Leaflet Map
  useEffect(() => {
    if (!isLeafletReady || !mapContainerRef.current) return;

    // Create Map
    const map = L.map(mapContainerRef.current, {
      zoomControl: true,
      scrollWheelZoom: true,
    }).setView([RESTAURANT_CENTER.lat, RESTAURANT_CENTER.lng], 13);

    mapRef.current = map;

    // Add Tile Layer (OpenStreetMap style)
    L.tileLayer("https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png", {
      attribution: '© OpenStreetMap contributors © Carto',
      maxZoom: 19,
    }).addTo(map);

    // Render Restaurant Center Marker
    const restaurantIcon = L.divIcon({
      html: `<div class="bg-red-600 text-white rounded-full p-2 border-2 border-white shadow-lg flex items-center justify-center font-bold text-xs" style="width: 38px; height: 38px;">🍕</div>`,
      className: "custom-restaurant-pin",
      iconSize: [38, 38],
      iconAnchor: [19, 19],
    });

    const markerCenter = L.marker([RESTAURANT_CENTER.lat, RESTAURANT_CENTER.lng], {
      icon: restaurantIcon,
    })
      .addTo(map)
      .bindPopup(
        `<div class="font-sans text-xs p-1" style="color: #0f172a">
          <strong style="font-size:13px; color:#ef4444;">🍕 Pizza Bar</strong><br/>
          Centro de Operações Curitiba<br/>
          Rua Trajano Reis, 289
        </div>`
      );

    layersRef.current.markerCenter = markerCenter;

    // Handle map clicks for coordinate testing/selection
    map.on("click", (e: any) => {
      const { lat, lng } = e.latlng;
      playSound("click");
      handleMapPinCoordinateSelection(lat, lng);
    });

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [isLeafletReady]);

  // Handle visual concentric circles updates in Leaflet
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLeafletReady) return;

    // Clear old circles
    if (layersRef.current.circles) {
      layersRef.current.circles.forEach((circleLayer) => circleLayer.remove());
    }

    layersRef.current.circles = [];

    // Distinct colors for concentric rings representing pricing tiers
    const colors = ["#10b981", "#10b981", "#f59e0b", "#f97316", "#ef4444"];

    // Draw active concentric circles in back-to-front order (largest first to prevent pointer blocking issues)
    const sortedCirclesDesc = [...deliveryCircles]
      .filter((c) => c.isActive !== false)
      .sort((a, b) => b.maxDistanceKm - a.maxDistanceKm);

    sortedCirclesDesc.forEach((circle, idx) => {
      const color = colors[idx % colors.length];
      const circleLayer = L.circle([RESTAURANT_CENTER.lat, RESTAURANT_CENTER.lng], {
        radius: circle.maxDistanceKm * 1000, // Leaflet needs radius in meters
        color: color,
        weight: 2,
        fillColor: color,
        fillOpacity: 0.05,
        dashArray: "6, 6",
      })
        .addTo(map)
        .bindTooltip(
          `${circle.name}: R$ ${circle.fee.toFixed(2)} (${circle.maxDistanceKm}km)`,
          {
            permanent: false,
            direction: "top",
            opacity: 0.85,
          }
        );

      layersRef.current.circles?.push(circleLayer);
    });
  }, [deliveryCircles, isLeafletReady]);

  // Synchronize client pin coordinate or testing marker visual placement
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLeafletReady) return;

    const currentCoords = clientCoords || testCoords;

    if (layersRef.current.markerClient) {
      layersRef.current.markerClient.remove();
      layersRef.current.markerClient = null;
    }

    if (currentCoords) {
      const evaluation = evaluateCoordinates(currentCoords.lat, currentCoords.lng, currentClientNeighborhood);

      const clientIcon = L.divIcon({
        html: `<div class="${evaluation.isExcluded ? "bg-red-500" : "bg-emerald-600"} text-white rounded-full p-2 border-2 border-white shadow-lg flex items-center justify-center font-bold text-xs" style="width: 32px; height: 32px; animation: bounce-subtle 1.5s ease infinite;">📍</div>`,
        className: "custom-client-pin",
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });

      const markerClient = L.marker([currentCoords.lat, currentCoords.lng], {
        icon: clientIcon,
        draggable: true,
      }).addTo(map);

      // Handle client dragging marker
      markerClient.on("dragend", (e: any) => {
        const marker = e.target;
        const position = marker.getLatLng();
        handleMapPinCoordinateSelection(position.lat, position.lng);
      });

      const statusHTML = evaluation.isExcluded
        ? `<strong style="color:#ef4444;">⚠️ FORA DA ÁREA DE ENTREGA</strong>`
        : `<strong style="color:#10b981;">🛵 Taxa: R$ ${evaluation.fee.toFixed(2)}</strong><br/>⏱️ Estimativa: ${evaluation.deliveryTime}`;

      markerClient.bindPopup(
        `<div class="font-sans text-xs p-1" style="color: #0f172a">
          <strong>📍 Endereço de Entrega</strong><br/>
          Distância: ${evaluation.distanceKm.toFixed(2)} km<br/>
          Zona: ${evaluation.matchedZone}<br/>
          ${statusHTML}
        </div>`
      ).openPopup();

      layersRef.current.markerClient = markerClient;

      // Pan view slightly to include both pins
      const bounds = L.latLngBounds([
        [RESTAURANT_CENTER.lat, RESTAURANT_CENTER.lng],
        [currentCoords.lat, currentCoords.lng],
      ]);
      map.fitBounds(bounds, { padding: [50, 50] });
    }
  }, [clientCoords, testCoords, deliveryCircles, excludedNeighborhoods, isLeafletReady]);

  useEffect(() => {
    if (mapRef.current) {
      setTimeout(() => {
        mapRef.current.invalidateSize();
      }, 300);
    }
  }, [isFullscreen]);

  // Method to update address and geocode via open nominatim api
  const handleAddressGeocodeSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    setSelectedResultIndex(null);
    try {
      // Nominatim free search filtered to Curitiba Region PR
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
          searchQuery + ", Curitiba, PR, Brasil"
        )}&format=json&limit=5&addressdetails=1`
      );
      const data = await response.json();
      setSearchResults(data);
    } catch (e) {
      console.error("Geocoding fetch error:", e);
    } finally {
      setIsSearching(false);
    }
  };

  // Helper when clicking or dragging coordinates on the map
  const handleMapPinCoordinateSelection = (lat: number, lng: number, addressDetails?: any) => {
    setTestCoords({ lat, lng });

    // Deduce neighborhood from Nominatim payload if available
    let neighborhoodName = currentClientNeighborhood;
    if (addressDetails) {
      neighborhoodName =
        addressDetails.suburb ||
        addressDetails.neighbourhood ||
        addressDetails.city_district ||
        "";
    }

    const evaluation = evaluateCoordinates(lat, lng, neighborhoodName);

    if (onSelectCoords) {
      onSelectCoords({
        lat,
        lng,
        fee: evaluation.fee,
        matchedZone: evaluation.matchedZone,
        deliveryTime: evaluation.deliveryTime,
        isExcluded: evaluation.isExcluded,
      });
    }
  };

  // Select item from Geocoding lookup dropdown search list
  const chooseSearchResult = (index: number) => {
    const item = searchResults[index];
    if (!item) return;

    const lat = parseFloat(item.lat);
    const lng = parseFloat(item.lon);

    setSelectedResultIndex(index);
    setSearchResults([]);
    setSearchQuery(item.display_name.split(",")[0] || searchQuery);

    playSound("success");
    handleMapPinCoordinateSelection(lat, lng, item.address);
  };

  // Add customized neighborhood names to exclusions list
  const handleAddNeighborhoodExclusion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExclusion.trim() || !onUpdateExclusions) return;

    const updated = [...excludedNeighborhoods, newExclusion.trim()];
    onUpdateExclusions(updated);
    setNewExclusion("");
    playSound("status-change");
  };

  const handleRemoveExclusion = (index: number) => {
    if (!onUpdateExclusions) return;
    const updated = excludedNeighborhoods.filter((_, idx) => idx !== index);
    onUpdateExclusions(updated);
    playSound("error");
  };

  // Render Splash error screen if leaflet CDN did not sync correctly
  if (!isLeafletReady) {
    return (
      <div className="bg-slate-900 border border-slate-800 text-slate-100 p-6 rounded-2xl flex flex-col items-center justify-center min-h-[300px] text-center space-y-4">
        <AlertTriangle className="w-10 h-10 text-amber-500 animate-pulse" />
        <div>
          <h3 className="font-extrabold text-sm uppercase">Inicializando Servidor do Mapa...</h3>
          <p className="text-[10px] text-slate-400 mt-1 max-w-sm leading-normal">
            Conectando aos servidores do satélite mundial para renderizar mapa de taxas e geocoder instantâneo.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={isFullscreen 
      ? "fixed inset-0 z-[99999] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 md:p-6 outline-none" 
      : "bg-white rounded-2xl border border-slate-200 shadow-sm p-4 text-left space-y-4"
    }>
      <div className={isFullscreen 
        ? "bg-white w-full max-w-7xl h-[92vh] rounded-[24px] shadow-2xl p-5 md:p-6 overflow-y-auto space-y-4 text-left flex flex-col" 
        : "space-y-4"
      }>
      {/* Top action header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
        <div>
          <h4 className="text-sm font-black uppercase text-slate-800 flex items-center gap-1.5">
            <span className="text-lg text-red-500">🗺️</span> {isFullscreen ? "PAINEL DE CONFIGURAÇÃO DE TAXAS EM TELA CHEIA" : "Configuração de Taxas de Entrega e Raios no Mapa"}
          </h4>
          <p className="text-xs text-slate-500 leading-tight">
            Configure raios de entrega concêntricos e gerencie bairros bloqueados/excluídos abaixo. Clique no mapa ou busque para testar valores.
          </p>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
          <button
            type="button"
            onClick={() => { setIsFullscreen(!isFullscreen); playSound("click"); }}
            className="bg-red-650 hover:bg-red-700 text-xs text-white font-extrabold py-2 px-4 rounded-xl flex items-center gap-1.5 transition cursor-pointer shadow-sm uppercase font-black"
          >
            {isFullscreen ? "🗎 Minimizar Painel" : "🖥️ Maximizar Tela"}
          </button>
        </div>
      </div>

      {/* Geocode Search Component */}
      <form onSubmit={handleAddressGeocodeSearch} className="relative z-[1000] space-y-2">
        <div className="flex gap-2">
          <div className="relative flex-grow">
            <input
              type="text"
              placeholder="Digite um Endereço para testar ou localizar... (Ex: Av Paraná, 1200 - Centro)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-slate-100 focus:bg-white text-slate-800 placeholder-slate-400 font-bold border border-slate-250 focus:border-red-500 focus:ring-1 focus:ring-red-200 rounded-xl px-4 py-2.5 text-xs w-full pl-9 outline-none transition"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
          </div>
          <button
            type="submit"
            disabled={isSearching}
            className="bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs uppercase px-5 py-2.5 rounded-xl transition duration-150 shadow-sm flex items-center gap-1 shrink-0 cursor-pointer"
          >
            {isSearching ? "Buscando..." : "Buscar"}
          </button>
        </div>

        {/* Results query dropdown panel representation */}
        {searchResults.length > 0 && (
          <div className="absolute left-0 right-0 top-full bg-white border border-slate-200 mt-1 rounded-xl shadow-xl z-[999999] overflow-hidden max-h-[190px] overflow-y-auto">
            {searchResults.map((item, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => chooseSearchResult(idx)}
                className="w-full text-left p-3 hover:bg-red-50/50 border-b border-slate-100 text-xs text-slate-700 font-bold flex items-center gap-2 transition"
              >
                <span>📍</span>
                <span className="truncate">{item.display_name}</span>
              </button>
            ))}
          </div>
        )}
      </form>

      {/* Grid Layout map and control panel container */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 flex-grow min-h-0">
        {/* Leaflet instance mount element block */}
        <div className="lg:col-span-7 flex flex-col">
          <div
            ref={mapContainerRef}
            className={`w-full rounded-2xl overflow-hidden border-2 border-slate-200 shadow-inner z-10 transition-all ${
              isFullscreen ? "h-[50vh] lg:h-[65vh] flex-grow" : "h-[520px]"
            }`}
            style={{ minHeight: isFullscreen ? "450px" : "520px" }}
          />
        </div>

        {/* Informative Stats & Dynamic controls widget block */}
        <div className={`lg:col-span-5 bg-slate-50 p-4 rounded-2xl border border-slate-200 flex flex-col justify-start space-y-4 text-xs text-slate-700 font-sans ${
          isFullscreen ? "h-[50vh] lg:h-[65vh] overflow-y-auto" : "min-h-[520px]"
        }`}>
          
          {/* Subtabs for map control (circles config vs exclusions tab vs distance testing) */}
          {editable && (
            <div className="flex gap-1.5 bg-slate-200/80 p-1.5 rounded-xl w-full border border-slate-350 shadow-xs">
              <button
                type="button"
                onClick={() => { setMapSubTab("circles"); playSound("click"); }}
                className={`flex-1 py-2 text-[11px] font-black uppercase rounded-lg transition-all duration-150 ${
                  mapSubTab === "circles"
                    ? "bg-slate-900 text-white shadow-md font-extrabold"
                    : "text-slate-600 hover:bg-slate-300/50 hover:text-slate-900"
                }`}
              >
                ⚙️ Raios (Frete)
              </button>
              {onUpdateExclusions && (
                <button
                  type="button"
                  onClick={() => { setMapSubTab("exclusions"); playSound("click"); }}
                  className={`flex-1 py-2 text-[11px] font-black uppercase rounded-lg transition-all duration-150 ${
                    mapSubTab === "exclusions"
                      ? "bg-red-650 text-white shadow-md font-extrabold"
                      : "text-slate-600 hover:bg-slate-300/50 hover:text-slate-900"
                  }`}
                >
                  🚫 Excluir Regiões
                </button>
              )}
              <button
                type="button"
                onClick={() => { setMapSubTab("test"); playSound("click"); }}
                className={`flex-1 py-2 text-[11px] font-black uppercase rounded-lg transition-all duration-150 ${
                  mapSubTab === "test"
                    ? "bg-slate-900 text-white shadow-md font-extrabold"
                    : "text-slate-600 hover:bg-slate-300/50 hover:text-slate-900"
                }`}
              >
                🧪 Testar Frete
              </button>
            </div>
          )}

          {/* Render Active Tab Panel Component */}
          {mapSubTab === "exclusions" && onUpdateExclusions ? (
            <div className="space-y-4 text-slate-800 flex-grow flex flex-col justify-between">
              <div className="space-y-3">
                <div className="border-b border-slate-250 pb-2">
                  <h5 className="font-extrabold text-xs uppercase text-red-650 flex items-center gap-1.5">
                    🚫 Bloquear Bairros (Exclusões de Frete)
                  </h5>
                  <p className="text-[11px] text-slate-500 mt-1 leading-normal">
                    Bairros listados aqui serão identificados como <strong>fora da área de entrega</strong> durante o fechamento de pedidos, bloqueando o envio automático de forma segura.
                  </p>
                </div>

                <form onSubmit={handleAddNeighborhoodExclusion} className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Nome exato do bairro para bloquear..."
                    value={newExclusion}
                    onChange={(e) => setNewExclusion(e.target.value)}
                    className="bg-white border-2 border-slate-250 font-bold rounded-xl px-3 py-2 text-xs w-full outline-none focus:border-red-500 focus:ring-1 focus:ring-red-100 placeholder:text-slate-400"
                  />
                  <button
                    type="submit"
                    className="bg-red-600 hover:bg-red-700 text-white font-extrabold rounded-xl px-4 py-2 flex items-center justify-center transition active:scale-95 cursor-pointer text-xs uppercase shadow-sm"
                  >
                    Bloquear
                  </button>
                </form>

                <div className="space-y-2 max-h-[300px] overflow-y-auto pr-0.5">
                  {excludedNeighborhoods.length === 0 ? (
                    <div className="text-center p-6 bg-white border-2 border-dashed border-slate-250 rounded-2xl">
                      <p className="text-xs text-slate-400 font-medium italic">Nenhum bairro está bloqueado no momento.</p>
                      <p className="text-[10px] text-slate-400 mt-1 leading-normal">Todos os endereços dentro dos limites de raio serão atendidos normalmente!</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-2">
                      {excludedNeighborhoods.map((nbh, index) => (
                        <div key={index} className="flex items-center justify-between p-3 bg-red-50/70 hover:bg-red-50 text-red-950 font-bold rounded-xl border border-red-100 text-xs transition duration-100">
                          <span className="flex items-center gap-1.5">
                            <span className="text-red-500">🚷</span> 
                            <span>{nbh}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveExclusion(index)}
                            className="bg-white hover:bg-red-150 text-red-600 hover:text-red-800 p-1.5 rounded-lg border border-red-150 transition shadow-xs cursor-pointer"
                            title="Remover Bloqueio"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-amber-50 border border-amber-200 p-3 rounded-xl text-[11px] leading-relaxed text-amber-950 font-bold flex items-start gap-1.5">
                <span>💡</span>
                <span><strong>Dica:</strong> O frete para os bairros adicionados aqui será recusado automaticamente tanto no painel do administrador quanto no aplicativo do cliente.</span>
              </div>
            </div>
          ) : mapSubTab === "circles" ? (
            /* Sub Tab 1: Circular ranges management visual workspace */
            <div className="space-y-3 flex-grow flex flex-col justify-between">
              <div className="space-y-2.5">
                <h5 className="font-extrabold text-xs uppercase text-slate-800 border-b border-slate-155 pb-1.5 flex items-center justify-between">
                  <span>⚙️ Raios de Frete Cadastrados</span>
                  <span className="text-[9px] font-mono text-indigo-500 bg-indigo-50 px-2 py-0.5 rounded uppercase font-black">Métrica Circular</span>
                </h5>

                {/* Circles List */}
                <div className="space-y-2 max-h-[280px] overflow-y-auto pr-0.5">
                  {deliveryCircles.length === 0 ? (
                    <p className="text-[10px] text-slate-400 font-medium italic text-center p-4 bg-white rounded-xl border border-dashed border-slate-200">
                      Nenhum raio cadastrado. Adicione um abaixo.
                    </p>
                  ) : (
                    deliveryCircles.map((circle, index) => {
                      const fallbackId = `fallback_${index}`;
                      const circleId = circle.id || fallbackId;
                      const isEditing = editingCircleId === circleId;

                      if (isEditing) {
                        return (
                          <div key={circleId} className="bg-white p-3 rounded-xl border border-indigo-200 space-y-2 text-[10px] text-left">
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="text-[8px] uppercase font-black text-slate-400 block mb-0.5">Identificador</label>
                                <input
                                  type="text"
                                  className="w-full bg-slate-50 text-slate-800 border border-slate-200 rounded px-1.5 py-0.5 text-[10px] font-bold"
                                  value={editCircleName}
                                  onChange={(e) => setEditCircleName(e.target.value)}
                                />
                              </div>
                              <div>
                                <label className="text-[8px] uppercase font-black text-slate-400 block mb-0.5">Raio Máximo (Km)</label>
                                <input
                                  type="number"
                                  step="0.1"
                                  min="0.1"
                                  className="w-full bg-slate-50 text-slate-800 border border-slate-200 rounded px-1.5 py-0.5 text-[10px] font-mono font-bold"
                                  value={editCircleDistance}
                                  onChange={(e) => setEditCircleDistance(e.target.value)}
                                />
                              </div>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="text-[8px] uppercase font-black text-slate-400 block mb-0.5">Taxa de Entrega (R$)</label>
                                <input
                                  type="number"
                                  step="0.5"
                                  min="0"
                                  className="w-full bg-slate-50 text-slate-800 border border-slate-200 rounded px-1.5 py-0.5 text-[10px] font-mono font-bold"
                                  value={editCircleFee}
                                  onChange={(e) => setEditCircleFee(e.target.value)}
                                />
                              </div>
                              <div>
                                <label className="text-[8px] uppercase font-black text-slate-400 block mb-0.5">Tempo Estimado</label>
                                <input
                                  type="text"
                                  className="w-full bg-slate-50 text-slate-800 border border-slate-200 rounded px-1.5 py-0.5 text-[10px]"
                                  value={editCircleTime}
                                  onChange={(e) => setEditCircleTime(e.target.value)}
                                />
                              </div>
                            </div>
                            <div className="flex justify-end gap-1.5 pt-1 border-t border-slate-100">
                              <button
                                type="button"
                                onClick={() => { setEditingCircleId(null); playSound("click"); }}
                                className="px-2.5 py-1 text-[9px] font-bold text-slate-500 hover:bg-slate-100 rounded"
                              >
                                Cancelar
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveCircle(circleId)}
                                className="px-3 py-1 bg-red-600 hover:bg-red-700 text-white text-[9px] font-black rounded uppercase"
                              >
                                Salvar
                              </button>
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div key={circleId} className="bg-white p-2 text-[10.5px] rounded-xl border border-slate-200 flex items-center justify-between hover:border-slate-300 transition text-left">
                          <div className="space-y-0.5 font-bold">
                            <div className="flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 shrink-0" />
                              <span className="font-extrabold text-slate-800">{circle.name}</span>
                              <span className="text-[9px] text-indigo-600 font-mono font-bold">({circle.maxDistanceKm} km)</span>
                            </div>
                            <div className="flex gap-2 text-[9.5px] text-zinc-500 font-bold">
                              <span>💰 Frete: R$ {circle.fee.toFixed(2)}</span>
                              <span>⏱️ {circle.deliveryTime || "35min"}</span>
                            </div>
                          </div>
                          <div className="flex gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleStartEditCircle(circle, fallbackId)}
                              className="text-slate-500 hover:text-black py-0.5 px-1.5 text-[9px] font-bold hover:bg-slate-100 rounded border border-slate-100 transition"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveCircle(circleId)}
                              className="text-red-500 hover:text-red-700 p-0.5 hover:bg-red-50 rounded"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Add New Circle Form */}
              <form onSubmit={handleAddCircle} className="bg-white p-4 rounded-xl border border-indigo-100 text-xs space-y-3 mt-3 shadow-xs">
                <p className="font-black uppercase text-indigo-700 text-[10px] border-b border-indigo-50 pb-1.5 flex items-center gap-1.5">
                  <span>➕</span> Criar Novo Raio de Frete
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[9.5px] uppercase font-black text-slate-500 block mb-1 font-bold">Nome do Raio (Opcional)</label>
                    <input
                      type="text"
                      placeholder="Ex: Raio de 4km"
                      value={newCircleName}
                      onChange={(e) => setNewCircleName(e.target.value)}
                      className="w-full bg-slate-50 hover:bg-slate-100/50 focus:bg-white text-slate-800 border border-slate-200 rounded-lg py-2 px-3 text-xs outline-none focus:border-indigo-500 transition font-medium"
                    />
                  </div>
                  <div>
                    <label className="text-[9.5px] uppercase font-black text-slate-500 block mb-1 font-bold">Distância Max (Km)</label>
                    <input
                      type="number"
                      step="0.1"
                      required
                      placeholder="Ex: 4.0"
                      value={newCircleDistance}
                      onChange={(e) => setNewCircleDistance(e.target.value)}
                      className="w-full bg-slate-50 hover:bg-slate-100/50 focus:bg-white text-slate-800 border border-slate-200 rounded-lg py-2 px-3 text-xs font-mono font-bold outline-none focus:border-indigo-500 transition"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[9.5px] uppercase font-black text-slate-500 block mb-1 font-bold">Taxa de Frete (R$)</label>
                    <input
                      type="number"
                      step="0.10"
                      required
                      placeholder="Ex: 7.00"
                      value={newCircleFee}
                      onChange={(e) => setNewCircleFee(e.target.value)}
                      className="w-full bg-slate-50 hover:bg-slate-100/50 focus:bg-white text-slate-800 border border-slate-200 rounded-lg py-2 px-3 text-xs font-mono font-bold outline-none focus:border-indigo-500 transition"
                    />
                  </div>
                  <div>
                    <label className="text-[9.5px] uppercase font-black text-slate-500 block mb-1 font-bold">Tempo de Entrega</label>
                    <input
                      type="text"
                      placeholder="Ex: 35-45 min"
                      value={newCircleTime}
                      onChange={(e) => setNewCircleTime(e.target.value)}
                      className="w-full bg-slate-50 hover:bg-slate-100/50 focus:bg-white text-slate-800 border border-slate-200 rounded-lg py-2 px-3 text-xs outline-none focus:border-indigo-500 transition font-medium"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white py-2 px-4 rounded-xl text-xs uppercase font-black transition tracking-wide shadow-sm flex items-center justify-center gap-1.5 cursor-pointer mt-1"
                >
                  <Plus className="w-4 h-4" /> Adicionar Raio de Frete
                </button>
              </form>
            </div>
          ) : (
            /* Sub Tab 2: Testador / Calculadora layout */
            <div className="space-y-3 flex-grow flex flex-col justify-between">
              <div className="space-y-2.5 font-bold">
                <h5 className="font-extrabold text-[10.5px] uppercase text-slate-800 border-b border-slate-100 pb-1 flex items-center gap-1 justify-between">
                  <span>⚡ Testador de Coordenadas</span>
                  <span className="text-[8.5px] font-mono text-emerald-500 bg-emerald-50 px-1.5 py-0.5 rounded uppercase font-black">Tempo Real</span>
                </h5>

                {testCoords || clientCoords ? (
                  <div className="space-y-2 text-[10.5px]">
                    {(() => {
                      const activePoint = clientCoords || testCoords;
                      if (!activePoint) return null;
                      const evalInfo = evaluateCoordinates(activePoint.lat, activePoint.lng, currentClientNeighborhood);
                      return (
                        <>
                          <div className="bg-white p-2.5 rounded-xl border border-slate-150 space-y-1.5">
                            <div className="flex justify-between border-b border-slate-100 pb-1">
                              <span className="text-slate-400 font-medium">Distância em Linha Reta</span>
                              <span className="font-extrabold text-slate-800">{evalInfo.distanceKm.toFixed(2)} km</span>
                            </div>
                            <div className="flex justify-between border-b border-slate-100 pb-1">
                              <span className="text-slate-400 font-medium">Zona Diagnosticada</span>
                              <span className="font-black text-slate-900">{evalInfo.matchedZone}</span>
                            </div>
                            <div className="flex justify-between border-b border-slate-100 pb-1">
                              <span className="text-slate-400 font-medium">Estimativa Média</span>
                              <span className="font-extrabold text-slate-700">⏱️ {evalInfo.deliveryTime}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-400 font-medium">Valor do Frete Estimado</span>
                              <span className="font-black text-red-650 text-xs">
                                {evalInfo.isExcluded ? "Não Atendido" : `R$ ${evalInfo.fee.toFixed(2)}`}
                              </span>
                            </div>
                          </div>

                          {evalInfo.isExcluded ? (
                            <div className="bg-red-50 text-red-900 p-2 rounded-xl border border-red-100 flex items-start gap-1 font-bold animate-pulse-subtle text-left">
                              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                              <div className="text-[9.5px] leading-snug">
                                <p className="uppercase text-red-950 font-black">Fora da Área de Entrega!</p>
                                <p className="font-medium text-red-800 mt-0.5">
                                  Este endereço ultrapassa as distâncias cadastradas ou pertence a um bairro excluído.
                                </p>
                              </div>
                            </div>
                          ) : (
                            <div className="bg-emerald-50 text-emerald-900 p-2 rounded-xl border border-emerald-100 flex items-start gap-1 font-bold text-left">
                              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                              <div className="text-[9.5px] leading-snug">
                                <p className="uppercase text-emerald-950 font-black">Área Atendida!</p>
                                <p className="font-medium text-emerald-700 mt-0.5">
                                  A taxa será calculada automaticamente neste valor ao confirmar o checkout.
                                </p>
                              </div>
                            </div>
                          )}
                        </>
                      );
                    })()}
                  </div>
                ) : (
                  <div className="p-4 text-center bg-white border border-dashed border-slate-200 rounded-xl text-slate-400 italic font-medium leading-normal">
                    Clique em qualquer ponto do mapa ou faça uma busca acima para calcular taxas e tempo em tempo real.
                  </div>
                )}
              </div>

              {/* Map Rings Legend / pricing ranges widget info box block */}
              <div className="bg-white p-3 rounded-xl border border-slate-200 text-xs space-y-2 text-left shadow-xs">
                <p className="font-black uppercase text-slate-500 text-[10px] border-b border-slate-100 pb-1.5 matches-label">Legenda de Limites e Valores</p>
                <div className="space-y-1.5 max-h-[180px] overflow-y-auto pr-0.5 font-mono text-[11px]">
                  {deliveryCircles.map((circle, index) => (
                    <div key={index} className="flex justify-between border-b border-dotted border-slate-200 pb-1 font-bold">
                      <span className="text-slate-800">Até {circle.maxDistanceKm} km</span>
                      <span className="text-slate-550 font-sans font-medium">{circle.deliveryTime || "35min"}</span>
                      <span className="text-red-600 font-extrabold">R$ {circle.fee.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

        </div>

      </div>
    </div>
    </div>
  );
}
