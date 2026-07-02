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
        fee = dist <= 2.0 ? 0.00 : match.fee;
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
      ? "fixed inset-0 z-[99999] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-5 md:p-8 outline-none" 
      : "bg-white rounded-[32px] border-2 border-slate-200 shadow-md p-6 sm:p-8 text-left space-y-6"
    }>
      <div className={isFullscreen 
        ? "bg-white w-full max-w-7xl h-[94vh] rounded-[32px] shadow-2xl p-6 md:p-8 overflow-y-auto space-y-6 text-left flex flex-col" 
        : "space-y-6"
      }>
      {/* Top action header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 border-b border-slate-100 pb-4">
        <div>
          <h4 className="text-lg md:text-2xl font-black uppercase text-slate-900 flex items-center gap-2">
            <span className="text-xl md:text-3xl text-red-500">🗺️</span> {isFullscreen ? "CONFIGURAÇÃO DE TAXAS EM TELA CHEIA" : "Configuração de Taxas de Entrega e Raios no Mapa"}
          </h4>
          <p className="text-sm md:text-base text-slate-500 leading-relaxed mt-1">
            Configure raios de entrega concêntricos e gerencie bairros bloqueados/excluídos abaixo. Clique no mapa ou busque para testar valores de frete em tempo real.
          </p>
        </div>

        <div className="flex items-center gap-3 self-end sm:self-auto shrink-0">
          <button
            type="button"
            onClick={() => { setIsFullscreen(!isFullscreen); playSound("click"); }}
            className="bg-red-650 hover:bg-red-700 active:scale-95 duration-105 text-sm md:text-base text-white font-extrabold py-3.5 px-6 rounded-2xl flex items-center gap-2 transition cursor-pointer shadow-md uppercase font-black"
          >
            {isFullscreen ? "🗎 Minimizar Painel" : "🖥️ Maximizar Tela"}
          </button>
        </div>
      </div>

      {/* Geocode Search Component */}
      <form onSubmit={handleAddressGeocodeSearch} className="relative z-[1000] space-y-3">
        <div className="flex gap-3">
          <div className="relative flex-grow">
            <input
              type="text"
              placeholder="Digite um Endereço para testar ou localizar... (Ex: Av Paraná, 1200 - Centro)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-slate-100 focus:bg-white text-slate-900 placeholder-slate-450 font-bold border-2 border-slate-250 focus:border-red-500 focus:ring-4 focus:ring-red-150 rounded-2xl px-5 py-4.5 text-sm md:text-base w-full pl-14 outline-none transition"
            />
            <Search className="w-5 h-5 text-slate-400 absolute left-5 top-1/2 -translate-y-1/2" />
          </div>
          <button
            type="submit"
            disabled={isSearching}
            className="bg-red-600 hover:bg-red-700 text-white font-extrabold text-sm md:text-base uppercase px-8 py-4.5 rounded-2xl transition duration-150 shadow-md flex items-center gap-2 shrink-0 cursor-pointer active:scale-95"
          >
            {isSearching ? "Buscando..." : "Buscar Endereço"}
          </button>
        </div>

        {/* Results query dropdown panel representation */}
        {searchResults.length > 0 && (
          <div className="absolute left-0 right-0 top-full bg-white border-2 border-slate-200 mt-2 rounded-2xl shadow-2xl z-[999999] overflow-hidden max-h-[300px] overflow-y-auto">
            {searchResults.map((item, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => chooseSearchResult(idx)}
                className="w-full text-left p-4 hover:bg-red-50 border-b border-slate-100 text-sm md:text-base text-slate-800 font-bold flex items-center gap-3 transition"
              >
                <span className="text-lg">📍</span>
                <span className="truncate">{item.display_name}</span>
              </button>
            ))}
          </div>
        )}
      </form>

      {/* Grid Layout map and control panel container */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 flex-grow min-h-0">
        {/* Leaflet instance mount element block */}
        <div className="lg:col-span-7 flex flex-col">
          <div
            ref={mapContainerRef}
            className={`w-full rounded-[28px] overflow-hidden border-2 border-slate-300 shadow-inner z-10 transition-all ${
              isFullscreen ? "h-[60vh] lg:h-[75vh] flex-grow" : "h-[600px]"
            }`}
            style={{ minHeight: isFullscreen ? "550px" : "550px" }}
          />
        </div>

        {/* Informative Stats & Dynamic controls widget block */}
        <div className={`lg:col-span-5 bg-slate-50 p-6 rounded-[28px] border-2 border-slate-200 flex flex-col justify-start space-y-6 text-sm text-slate-800 font-sans ${
          isFullscreen ? "h-[60vh] lg:h-[75vh] overflow-y-auto" : "min-h-[600px]"
        }`}>
          
          {/* Subtabs for map control (circles config vs exclusions tab vs distance testing) */}
          {editable && (
            <div className="flex gap-2 bg-slate-200/80 p-2 rounded-2xl w-full border-2 border-slate-300 shadow-sm">
              <button
                type="button"
                onClick={() => { setMapSubTab("circles"); playSound("click"); }}
                className={`flex-1 py-3 px-3 text-xs md:text-sm font-black uppercase rounded-xl transition-all duration-150 ${
                  mapSubTab === "circles"
                    ? "bg-slate-900 text-white shadow-lg font-black"
                    : "text-slate-600 hover:bg-slate-300/60 hover:text-slate-900"
                }`}
              >
                ⚙️ Raios (Frete)
              </button>
              {onUpdateExclusions && (
                <button
                  type="button"
                  onClick={() => { setMapSubTab("exclusions"); playSound("click"); }}
                  className={`flex-1 py-3 px-3 text-xs md:text-sm font-black uppercase rounded-xl transition-all duration-150 ${
                    mapSubTab === "exclusions"
                      ? "bg-red-650 text-white shadow-lg font-black"
                      : "text-slate-600 hover:bg-slate-300/60 hover:text-slate-900"
                  }`}
                >
                  🚫 Excluir Bairros
                </button>
              )}
              <button
                type="button"
                onClick={() => { setMapSubTab("test"); playSound("click"); }}
                className={`flex-1 py-3 px-3 text-xs md:text-sm font-black uppercase rounded-xl transition-all duration-150 ${
                  mapSubTab === "test"
                    ? "bg-slate-900 text-white shadow-lg font-black"
                    : "text-slate-600 hover:bg-slate-300/60 hover:text-slate-900"
                }`}
              >
                🧪 Testar Frete
              </button>
            </div>
          )}

          {/* Render Active Tab Panel Component */}
          {mapSubTab === "exclusions" && onUpdateExclusions ? (
            <div className="space-y-6 text-slate-800 flex-grow flex flex-col justify-between">
              <div className="space-y-4">
                <div className="border-b-2 border-slate-200 pb-3">
                  <h5 className="font-extrabold text-base md:text-lg uppercase text-red-650 flex items-center gap-2">
                    🚫 Bloquear Bairros (Exclusões de Frete)
                  </h5>
                  <p className="text-xs md:text-sm text-slate-500 mt-1.5 leading-relaxed">
                    Bairros listados aqui serão identificados como <strong className="text-red-700 font-extrabold">fora da área de entrega</strong> durante o fechamento de pedidos, bloqueando o envio automático de forma segura.
                  </p>
                </div>

                <form onSubmit={handleAddNeighborhoodExclusion} className="flex gap-3">
                  <input
                    type="text"
                    placeholder="Nome exato do bairro para bloquear... (Ex: Centro)"
                    value={newExclusion}
                    onChange={(e) => setNewExclusion(e.target.value)}
                    className="bg-white border-2 border-slate-300 font-bold rounded-2xl px-5 py-4 text-sm md:text-base w-full outline-none focus:border-red-500 focus:ring-4 focus:ring-red-100 placeholder:text-slate-400"
                  />
                  <button
                    type="submit"
                    className="bg-red-600 hover:bg-red-700 active:scale-95 text-white font-extrabold rounded-2xl px-6 py-4 flex items-center justify-center transition cursor-pointer text-sm md:text-base uppercase shadow-md shrink-0 tracking-wider"
                  >
                    Bloquear Bairro
                  </button>
                </form>

                <div className="space-y-2.5 max-h-[450px] overflow-y-auto pr-1 bg-slate-100/60 p-3 rounded-2xl border border-slate-200 shadow-inner">
                  {excludedNeighborhoods.length === 0 ? (
                    <div className="text-center p-8 bg-white border-2 border-dashed border-slate-300 rounded-2xl my-2">
                      <p className="text-sm text-slate-450 font-bold italic">Nenhum bairro está bloqueado no momento.</p>
                      <p className="text-xs text-slate-400 mt-1.5 leading-relaxed max-w-sm mx-auto">Todos os endereços dentro dos limites dos raios serão atendidos pelo motoboy normalmente!</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-2.5">
                      {excludedNeighborhoods.map((nbh, index) => (
                        <div key={index} className="flex items-center justify-between p-4 bg-white hover:bg-red-50/50 text-red-950 font-extrabold rounded-2xl border-2 border-slate-100 text-sm md:text-base transition duration-100 shadow-sm">
                          <span className="flex items-center gap-2">
                            <span className="text-lg text-red-500 animate-pulse">🚷</span> 
                            <span className="tracking-wide text-zinc-900">{nbh}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveExclusion(index)}
                            className="bg-white hover:bg-red-100 text-red-650 hover:text-red-800 p-2.5 rounded-xl border-2 border-slate-200 hover:border-red-200 transition shadow-sm cursor-pointer hover:scale-105 active:scale-95"
                            title="Remover Bloqueio"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-amber-50 border-2 border-amber-200 p-4 rounded-2xl text-xs md:text-sm leading-relaxed text-amber-950 font-bold flex items-start gap-2 shadow-xs">
                <span className="text-base">💡</span>
                <span><strong>Dica Importante:</strong> O frete para os bairros adicionados aqui será bloqueado automaticamente tanto no checkout do cliente quanto nas simulações dentro do Painel Admin.</span>
              </div>
            </div>
          ) : mapSubTab === "circles" ? (
            /* Sub Tab 1: Circular ranges management visual workspace */
            <div className="space-y-6 flex-grow flex flex-col justify-between">
              <div className="space-y-4">
                <h5 className="font-extrabold text-sm md:text-base uppercase text-slate-900 border-b-2 border-slate-200 pb-2.5 flex items-center justify-between">
                  <span>⚙️ Raios de Frete Cadastrados</span>
                  <span className="text-[10px] md:text-xs font-mono text-indigo-650 bg-indigo-50 px-2.5 py-1 rounded-xl uppercase font-black">Métrica Circular</span>
                </h5>
 
                {/* Circles List */}
                <div className="space-y-3 max-h-[450px] overflow-y-auto pr-1 bg-slate-100/60 p-3 rounded-2xl border border-slate-200 shadow-inner">
                  {deliveryCircles.length === 0 ? (
                    <p className="text-xs md:text-sm text-slate-400 font-medium italic text-center p-8 bg-white rounded-2xl border-2 border-dashed border-slate-355">
                      Nenhum raio cadastrado no momento. Adicione um abaixo.
                    </p>
                  ) : (
                    deliveryCircles.map((circle, index) => {
                      const fallbackId = `fallback_${index}`;
                      const circleId = circle.id || fallbackId;
                      const isEditing = editingCircleId === circleId;
 
                      if (isEditing) {
                        return (
                          <div key={circleId} className="bg-white p-4 sm:p-5 rounded-2xl border-2 border-indigo-300 space-y-4 text-xs md:text-sm text-left shadow-lg">
                            <div className="grid grid-cols-2 gap-3.5">
                              <div>
                                <label className="text-[10px] md:text-xs uppercase font-black text-slate-500 block mb-1 font-bold">Identificador</label>
                                <input
                                  type="text"
                                  className="w-full bg-slate-50 text-slate-900 font-bold border-2 border-slate-250 rounded-xl px-3 py-2 text-xs md:text-sm focus:bg-white focus:border-indigo-500 outline-none transition"
                                  value={editCircleName}
                                  onChange={(e) => setEditCircleName(e.target.value)}
                                />
                              </div>
                              <div>
                                <label className="text-[10px] md:text-xs uppercase font-black text-slate-500 block mb-1 font-bold">Raio Máximo (Km)</label>
                                <input
                                  type="number"
                                  step="0.1"
                                  min="0.1"
                                  className="w-full bg-slate-50 text-slate-900 font-mono font-bold border-2 border-slate-250 rounded-xl px-3 py-2 text-xs md:text-sm focus:bg-white focus:border-indigo-500 outline-none transition"
                                  value={editCircleDistance}
                                  onChange={(e) => setEditCircleDistance(e.target.value)}
                                />
                              </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3.5">
                              <div>
                                <label className="text-[10px] md:text-xs uppercase font-black text-slate-500 block mb-1 font-bold">Taxa de Entrega (R$)</label>
                                <input
                                  type="number"
                                  step="0.5"
                                  min="0"
                                  className="w-full bg-slate-50 text-slate-900 font-mono font-bold border-2 border-slate-250 rounded-xl px-3 py-2 text-xs md:text-sm focus:bg-white focus:border-indigo-500 outline-none transition"
                                  value={editCircleFee}
                                  onChange={(e) => setEditCircleFee(e.target.value)}
                                />
                              </div>
                              <div>
                                <label className="text-[10px] md:text-xs uppercase font-black text-slate-500 block mb-1 font-bold">Tempo Estimado</label>
                                <input
                                  type="text"
                                  className="w-full bg-slate-50 text-slate-900 font-bold border-2 border-slate-250 rounded-xl px-3 py-2 text-xs md:text-sm focus:bg-white focus:border-indigo-500 outline-none transition"
                                  value={editCircleTime}
                                  onChange={(e) => setEditCircleTime(e.target.value)}
                                />
                              </div>
                            </div>
                            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 md:gap-3">
                              <button
                                type="button"
                                onClick={() => { setEditingCircleId(null); playSound("click"); }}
                                className="px-4 py-2.5 text-xs md:text-sm font-extrabold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition cursor-pointer active:scale-95"
                              >
                                Cancelar
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveCircle(circleId)}
                                className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs md:text-sm font-black rounded-xl uppercase transition cursor-pointer shadow-md active:scale-95"
                              >
                                Salvar Alterações
                              </button>
                            </div>
                          </div>
                        );
                      }
 
                      return (
                        <div key={circleId} className="bg-white p-4 text-xs md:text-sm rounded-2xl border-2 border-slate-200 flex items-center justify-between hover:border-slate-350 transition text-left shadow-sm hover:shadow">
                          <div className="space-y-1 font-bold">
                            <div className="flex items-center gap-2">
                              <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 shrink-0" />
                              <span className="font-extrabold text-slate-900 text-sm md:text-base leading-tight">{circle.name}</span>
                              <span className="text-xs md:text-sm text-indigo-700 font-mono font-black bg-indigo-50 px-2 py-0.5 rounded-lg border border-indigo-100">({circle.maxDistanceKm} km)</span>
                            </div>
                            <div className="flex gap-3 text-xs md:text-sm text-medium text-slate-500 font-bold">
                              <span>💰 Frete: <strong className="text-red-650 font-black">R$ {circle.fee.toFixed(2)}</strong></span>
                              <span>⏱️ {circle.deliveryTime || "35min"}</span>
                            </div>
                          </div>
                          <div className="flex gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleStartEditCircle(circle, fallbackId)}
                              className="text-slate-700 hover:text-indigo-900 py-1.5 px-3 md:px-4 text-xs font-black bg-slate-100 hover:bg-indigo-50 rounded-xl border border-slate-205 hover:border-indigo-150 transition active:scale-95 cursor-pointer shadow-xs"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveCircle(circleId)}
                              className="text-red-500 hover:text-red-700 p-2 hover:bg-red-50 rounded-xl transition border border-transparent hover:border-red-100 cursor-pointer active:scale-95"
                            >
                              <Trash2 className="w-4.5 h-4.5 md:w-5 md:h-5" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
 
              {/* Add New Circle Form */}
              <form onSubmit={handleAddCircle} className="bg-white p-5 rounded-2xl border-2 border-indigo-100 text-sm space-y-4 shadow-sm mt-1">
                <p className="font-black uppercase text-indigo-805 text-xs md:text-sm border-b-2 border-indigo-50/65 pb-2 flex items-center gap-2">
                  <span>➕</span> Criar Novo Raio de Frete
                </p>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs uppercase font-black text-slate-600 block mb-1.5 font-extrabold">Nome do Raio (Opcional)</label>
                    <input
                      type="text"
                      placeholder="Ex: Raio de 4km"
                      value={newCircleName}
                      onChange={(e) => setNewCircleName(e.target.value)}
                      className="w-full bg-slate-50 hover:bg-slate-100/55 focus:bg-white text-slate-900 border-2 border-slate-250 rounded-xl py-3 px-4 text-xs md:text-sm outline-none focus:border-indigo-500 transition font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-xs uppercase font-black text-slate-600 block mb-1.5 font-extrabold">Distância Max (Km)</label>
                    <input
                      type="number"
                      step="0.1"
                      required
                      placeholder="Ex: 4.0"
                      value={newCircleDistance}
                      onChange={(e) => setNewCircleDistance(e.target.value)}
                      className="w-full bg-slate-50 hover:bg-slate-100/55 focus:bg-white text-slate-900 border-2 border-slate-250 rounded-xl py-3 px-4 text-xs md:text-sm font-mono font-black outline-none focus:border-indigo-500 transition"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs uppercase font-black text-slate-600 block mb-1.5 font-extrabold">Taxa de Frete (R$)</label>
                    <input
                      type="number"
                      step="0.10"
                      required
                      placeholder="Ex: 7.00"
                      value={newCircleFee}
                      onChange={(e) => setNewCircleFee(e.target.value)}
                      className="w-full bg-slate-50 hover:bg-slate-100/55 focus:bg-white text-slate-900 border-2 border-slate-250 rounded-xl py-3 px-4 text-xs md:text-sm font-mono font-black outline-none focus:border-indigo-500 transition"
                    />
                  </div>
                  <div>
                    <label className="text-xs uppercase font-black text-slate-600 block mb-1.5 font-extrabold">Tempo de Entrega</label>
                    <input
                      type="text"
                      placeholder="Ex: 35-45 min"
                      value={newCircleTime}
                      onChange={(e) => setNewCircleTime(e.target.value)}
                      className="w-full bg-slate-50 hover:bg-slate-100/55 focus:bg-white text-slate-900 border-2 border-slate-250 rounded-xl py-3 px-4 text-xs md:text-sm outline-none focus:border-indigo-500 transition font-bold"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white py-3.5 px-5 rounded-2xl text-xs md:text-sm uppercase font-black transition tracking-wider shadow-md flex items-center justify-center gap-2 cursor-pointer mt-1 active:scale-95 duration-75"
                >
                  <Plus className="w-5 h-5" /> Adicionar Raio de Frete
                </button>
              </form>
            </div>
          ) : (
            /* Sub Tab 2: Testador / Calculadora layout */
            <div className="space-y-6 flex-grow flex flex-col justify-between">
              <div className="space-y-4 font-bold font-sans">
                <h5 className="font-extrabold text-sm md:text-base uppercase text-slate-900 border-b-2 border-slate-200 pb-2.5 flex items-center justify-between">
                  <span>⚡ Testador de Endereços & Frete</span>
                  <span className="text-[10px] md:text-xs font-mono text-emerald-650 bg-emerald-50 px-2.5 py-1 rounded-xl uppercase font-black">Em Tempo Real</span>
                </h5>

                {testCoords || clientCoords ? (
                  <div className="space-y-4">
                    {(() => {
                      const activePoint = clientCoords || testCoords;
                      if (!activePoint) return null;
                      const evalInfo = evaluateCoordinates(activePoint.lat, activePoint.lng, currentClientNeighborhood);
                      return (
                        <>
                          <div className="bg-white p-5 rounded-3xl border border-slate-200 space-y-3.5 shadow-sm">
                            <div className="flex justify-between border-b border-slate-100 pb-2 text-sm">
                              <span className="text-slate-450 font-bold">Distância em Linha Reta</span>
                              <span className="font-black text-slate-900 text-base">{evalInfo.distanceKm.toFixed(2)} km</span>
                            </div>
                            <div className="flex justify-between border-b border-slate-100 pb-2 text-sm">
                              <span className="text-slate-450 font-bold">Bairro Diagnosticado</span>
                              <span className="font-black text-slate-950 text-base">{currentClientNeighborhood || "Não Identificado"}</span>
                            </div>
                            <div className="flex justify-between border-b border-slate-100 pb-2 text-sm">
                              <span className="text-slate-450 font-bold">Faixa / Raio Identificado</span>
                              <span className="font-black text-slate-900 text-base">{evalInfo.matchedZone}</span>
                            </div>
                            <div className="flex justify-between border-b border-slate-100 pb-2 text-sm">
                              <span className="text-slate-450 font-bold">Estimativa Média de Tempo</span>
                              <span className="font-black text-indigo-750 text-base">⏱️ {evalInfo.deliveryTime}</span>
                            </div>
                            <div className="flex justify-between pt-1">
                              <span className="text-slate-455 font-black text-base">Taxa de Frete para o Local</span>
                              <span className={`font-black text-lg md:text-xl ${evalInfo.isExcluded ? "text-red-650 animate-pulse" : "text-emerald-700"}`}>
                                {evalInfo.isExcluded ? "Não Atendemos Aqui 🚫" : `R$ ${evalInfo.fee.toFixed(2)}`}
                              </span>
                            </div>
                          </div>

                          {evalInfo.isExcluded ? (
                            <div className="bg-red-50 text-red-900 p-4 rounded-2xl border-2 border-red-200 flex items-start gap-3 font-bold text-left shadow-sm">
                              <AlertTriangle className="w-6 h-6 text-red-600 shrink-0 mt-0.5" />
                              <div className="text-xs md:text-sm leading-relaxed">
                                <p className="uppercase text-red-955 font-black text-sm md:text-base">ENTREGA BLOQUEADA!</p>
                                <p className="font-bold text-red-800 mt-1">
                                  Este ponto ultrapassa os limites circulares cadastrados ou pertence a um bairro expressamente bloqueado para novos envios.
                                </p>
                              </div>
                            </div>
                          ) : (
                            <div className="bg-emerald-50 text-emerald-900 p-4 rounded-2xl border-2 border-emerald-200 flex items-start gap-3 font-bold text-left shadow-sm">
                              <CheckCircle className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                              <div className="text-xs md:text-sm leading-relaxed">
                                <p className="uppercase text-emerald-955 font-black text-sm md:text-base">ENTREGA PERFEITAMENTE DISPONÍVEL!</p>
                                <p className="font-bold text-emerald-700 mt-1">
                                  Tudo certo! A taxa de frete de R$ {evalInfo.fee.toFixed(2)} e o tempo serão aplicados automaticamente na finalização do pedido.
                                </p>
                              </div>
                            </div>
                          )}
                        </>
                      );
                    })()}
                  </div>
                ) : (
                  <div className="p-8 text-center bg-white border-2 border-dashed border-slate-205 rounded-3xl text-slate-400 italic font-bold leading-relaxed text-xs md:text-sm shadow-inner max-w-md mx-auto my-6">
                    Clique em qualquer rua ou ponto do mapa à esquerda, ou busque o endereço na barra superior para simular a taxa de frete instantaneamente.
                  </div>
                )}
              </div>

              {/* Map Rings Legend / pricing ranges widget info box block */}
              <div className="bg-white p-5 rounded-2xl border-2 border-slate-200 text-sm space-y-3.5 text-left shadow-sm">
                <p className="font-black uppercase text-slate-700 text-xs md:text-sm border-b-2 border-slate-100 pb-2">Legenda de Limites e Valores Ativos</p>
                <div className="space-y-2.5 max-h-[220px] overflow-y-auto pr-1 font-mono text-xs md:text-sm">
                  {deliveryCircles.map((circle, index) => (
                    <div key={index} className="flex justify-between border-b border-dotted border-slate-200 pb-1.5 font-bold">
                      <span className="text-slate-805">Até {circle.maxDistanceKm} km ({circle.name})</span>
                      <span className="text-slate-550 font-sans font-medium">{circle.deliveryTime || "35min"}</span>
                      <span className="text-red-650 font-black">R$ {circle.fee.toFixed(2)}</span>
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
