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

  // Excluded regions (Bairros excluídos)
  const [showExclusionModal, setShowExclusionModal] = useState(false);
  const [newExclusion, setNewExclusion] = useState("");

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
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 text-left space-y-4">
      {/* Top action header */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
        <div>
          <h4 className="text-xs font-black uppercase text-slate-800 flex items-center gap-1.5">
            <span className="text-base text-red-500">🗺️</span> Mapa Dinâmico Priscial de Taxas (Trajano Reis, 289)
          </h4>
          <p className="text-[9.5px] text-slate-500 leading-tight">
            Clique no mapa ou busque pelo endereço para calcular a taxa de entrega e tempo de percurso automáticos.
          </p>
        </div>

        {editable && onUpdateExclusions && (
          <button
            type="button"
            onClick={() => setShowExclusionModal(!showExclusionModal)}
            className="bg-slate-100 hover:bg-slate-200 text-[10px] text-slate-800 font-extrabold py-1.5 px-3 rounded-lg flex items-center gap-1 transition"
          >
            🚫 {showExclusionModal ? "Ocultar Exclusões" : "Lista de Bairros Excluídos"}
          </button>
        )}
      </div>

      {/* Geocode Search Component */}
      <form onSubmit={handleAddressGeocodeSearch} className="relative z-[1000] space-y-2">
        <div className="flex gap-2">
          <div className="relative flex-grow">
            <input
              type="text"
              placeholder="Digite sua Rua e Número... (Ex: Av Paraná 1200)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-slate-100 focus:bg-white text-slate-800 placeholder-slate-400 font-bold border border-slate-200 focus:border-red-500 focus:ring-1 focus:ring-red-200 rounded-xl px-3 py-2 text-xs w-full pl-8 outline-none transition"
            />
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-3" />
          </div>
          <button
            type="submit"
            disabled={isSearching}
            className="bg-red-600 hover:bg-red-700 text-white font-extrabold text-[10.5px] uppercase px-4 py-2 rounded-xl transition duration-150 shadow-xs flex items-center gap-1 shrink-0 cursor-pointer"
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
                className="w-full text-left p-2.5 hover:bg-red-50/50 border-b border-slate-100 text-[11px] text-slate-700 font-bold flex items-center gap-2 transition"
              >
                <span>📍</span>
                <span className="truncate">{item.display_name}</span>
              </button>
            ))}
          </div>
        )}
      </form>

      {/* Grid Layout map and control panel container */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Leaflet instance mount element block */}
        <div className="lg:col-span-8">
          <div
            ref={mapContainerRef}
            className="w-full h-[340px] rounded-2xl overflow-hidden border border-slate-200 shadow-inner z-10"
            style={{ minHeight: "340px" }}
          />
        </div>

        {/* Informative Stats & Dynamic controls widget block */}
        <div className="lg:col-span-4 bg-slate-50 p-3.5 rounded-2xl border border-slate-200 flex flex-col justify-between space-y-3.5 text-xs text-slate-700 font-sans">
          
          {/* Exclusions Sub-Manager inside Admin Panel */}
          {editable && showExclusionModal ? (
            <div className="space-y-3 text-slate-800 flex-grow">
              <h5 className="font-extrabold text-[10.5px] uppercase text-red-600 flex items-center gap-1 border-b border-slate-200 pb-1.5">
                🚫 Gerenciador de Exclusões de Frete
              </h5>
              <form onSubmit={handleAddNeighborhoodExclusion} className="flex gap-1.5">
                <input
                  type="text"
                  placeholder="Nome do Bairro a excluir..."
                  value={newExclusion}
                  onChange={(e) => setNewExclusion(e.target.value)}
                  className="bg-white border border-zinc-200 font-bold rounded-lg px-2 py-1 text-[11px] w-full outline-none focus:border-red-400"
                />
                <button
                  type="submit"
                  className="bg-red-650 text-white rounded-lg p-1.5 flex items-center justify-center hover:bg-red-700"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </form>
              <div className="space-y-1.5 max-h-[190px] overflow-y-auto pr-0.5">
                {excludedNeighborhoods.length === 0 ? (
                  <p className="text-[10px] text-slate-400 font-medium italic text-center p-3">Nenhum bairro bloqueado.</p>
                ) : (
                  excludedNeighborhoods.map((nbh, index) => (
                    <div key={index} className="flex items-center justify-between p-1.5 bg-red-50 text-red-950 font-bold rounded-lg border border-red-100 text-[10.5px]">
                      <span>🚷 {nbh}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveExclusion(index)}
                        className="text-red-500 hover:text-red-700 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3 flex-grow">
              <h5 className="font-extrabold text-[10.5px] uppercase text-slate-800 border-b border-slate-100 pb-1 flex items-center gap-1 justify-between">
                <span>⚡ Testador / Calculadora</span>
                <span className="text-[8.5px] font-mono text-slate-400 bg-slate-200/50 px-1.5 py-0.5 rounded uppercase">Tempo Real</span>
              </h5>

              {/* Real-time distance evaluation display and details inside Map block */}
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
                          <div className="bg-red-50 text-red-900 p-2.5 rounded-xl border border-red-200 flex items-start gap-1.5 font-bold animate-pulse-subtle">
                            <AlertTriangle className="w-6 h-6 text-red-600 shrink-0" />
                            <div className="text-[9.5px] leading-snug">
                              <p className="uppercase text-red-950 font-black">Fora da Área de Entrega!</p>
                              <p className="font-medium text-red-800 mt-0.5">
                                Este endereço ultrapassa os raios cadastrados ou pertence a um bairro com entrega desativada.
                              </p>
                            </div>
                          </div>
                        ) : (
                          <div className="bg-emerald-50 text-emerald-900 p-2.5 rounded-xl border border-emerald-100 flex items-start gap-1.5 font-bold">
                            <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                            <div className="text-[9.5px] leading-snug">
                              <p className="uppercase text-emerald-950 font-black">Área Atendida!</p>
                              <p className="font-medium text-emerald-700 mt-0.5">
                                O preço de entrega será computado automaticamente no carrinho com esta tarifa.
                              </p>
                            </div>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              ) : (
                <div className="p-4 text-center bg-white border border-dashed border-slate-200 rounded-xl text-slate-400 italic">
                  Clique em qualquer ponto do mapa para testar a distância e visualizar o preço do frete estimado instantaneamente.
                </div>
              )}
            </div>
          )}

          {/* Map Rings Legend / pricing ranges widget info box block */}
          <div className="bg-white p-2.5 rounded-xl border border-slate-200 text-[10px] space-y-1.5">
            <p className="font-black uppercase text-slate-500 text-[8.5px] border-b border-slate-100 pb-1">Tabela de Limites Cadastrados</p>
            <div className="space-y-1 max-h-[141px] overflow-y-auto pr-0.5 font-mono">
              {deliveryCircles.map((circle, index) => (
                <div key={index} className="flex justify-between border-b border-dotted border-slate-100 pb-0.5">
                  <span className="font-bold text-slate-800">{circle.maxDistanceKm} km</span>
                  <span className="font-medium text-zinc-500">{circle.deliveryTime || "35min"}</span>
                  <span className="font-black text-red-600">R$ {circle.fee.toFixed(2)}</span>
                </div>
              ))}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
