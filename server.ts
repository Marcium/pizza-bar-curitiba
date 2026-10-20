import express from "express";
import path from "path";
import dotenv from "dotenv";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";

dotenv.config();

const app = express();
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

const uploadsDir = path.join(process.cwd(), "public", "uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
app.use("/uploads", express.static(uploadsDir));

// API to permanently store food and product images on disk
app.post("/api/upload-image", (req, res) => {
  try {
    const { image, id } = req.body;
    if (!image || typeof image !== "string") {
      return res.status(400).json({ success: false, error: "Nenhuma imagem fornecida." });
    }

    const trimmed = image.trim();
    // If it is already a clean static URL or HTTP URL, return as-is
    if (trimmed.startsWith("/uploads/") || trimmed.startsWith("http://") || trimmed.startsWith("https://") || (trimmed.startsWith("/") && !trimmed.startsWith("data:"))) {
      return res.json({ success: true, url: trimmed });
    }

    // Parse base64
    const matches = trimmed.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
    if (!matches || matches.length !== 3) {
      return res.status(400).json({ success: false, error: "Formato base64 inválido." });
    }

    const mimeType = matches[1];
    const base64Data = matches[2];
    const buffer = Buffer.from(base64Data, "base64");

    let ext = "jpg";
    if (mimeType.includes("png")) ext = "png";
    else if (mimeType.includes("webp")) ext = "webp";

    const safeId = (id || "img").toString().replace(/[^a-zA-Z0-9_-]/g, "_").substring(0, 32);
    const filename = `${safeId}_${Date.now()}.${ext}`;
    const filePath = path.join(uploadsDir, filename);

    fs.writeFileSync(filePath, buffer);
    const publicUrl = `/uploads/${filename}`;
    console.log(`[Upload Image] Foto salva com sucesso em disco: ${publicUrl} (${(buffer.length / 1024).toFixed(1)} KB)`);
    return res.json({ success: true, url: publicUrl });
  } catch (err: any) {
    console.error("[Upload Image Error]:", err);
    return res.status(500).json({ success: false, error: err.message || "Erro ao salvar imagem." });
  }
});

const PORT = 3000;

// Lazy initialization of Gemini Client to prevent crashing on boot when API key is not present
let aiInstance: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!aiInstance) {
    const key = process.env.GEMINI_API_KEY;
    if (!key || key.trim() === "") {
      throw new Error("GEMINI_API_KEY não configurada.");
    }
    aiInstance = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiInstance;
}

// Hardcoded reference items for Gemini to perform exact matching
let MENU_ITEMS_REFERENCE_RAW = [
  { id: "p_2_amores", name: "2 Amores", type: "pizza", price: 39.50 },
  { id: "p_3_amores", name: "3 Amores", type: "pizza", price: 45.00 },
  { id: "p_4_queijos", name: "4 Queijos", type: "pizza", price: 46.50 },
  { id: "p_alho", name: "Alho", type: "pizza", price: 38.00 },
  { id: "p_azeitona", name: "Azeitona", type: "pizza", price: 37.00 },
  { id: "p_bacon", name: "Bacon", type: "pizza", price: 42.90 },
  { id: "p_bacon_cheddar_catupiry", name: "Bacon Cheddar e Catupiry", type: "pizza", price: 46.50 },
  { id: "p_bacon_crocante", name: "BACON CROCANTE", type: "pizza", price: 43.90 },
  { id: "p_bacom_milho", name: "Bacom Milho", type: "pizza", price: 41.90 },
  { id: "p_banana_canela", name: "Banana com Canela", type: "pizza", price: 39.00 },
  { id: "p_choconana", name: "Choconana", type: "pizza", price: 39.90 },
  { id: "p_beijinho", name: "Beijinho", type: "pizza", price: 40.00 },
  { id: "p_bolonhesa", name: "Bolonhesa", type: "pizza", price: 45.90 },
  { id: "p_brigadeiro", name: "Brigadeiro", type: "pizza", price: 41.50 },
  { id: "p_brocolis_alho_catupiry", name: "Brocolis Alho e Catupiry", type: "pizza", price: 44.00 },
  { id: "p_brocolis_bacom_catupiry", name: "Brocolis Bacom e Catupiry", type: "pizza", price: 45.90 },
  { id: "p_calabresa", name: "Calabresa", type: "pizza", price: 39.90 },
  { id: "p_calabresa_acebolada", name: "Calabresa Acebolada", type: "pizza", price: 40.90 },
  { id: "p_calabresa_cheddar", name: "CALABRESA CHEDDAR", type: "pizza", price: 44.50 },
  { id: "p_catubresa", name: "Catubresa", type: "pizza", price: 44.90 },
  { id: "p_catupiry", name: "Catupiry", type: "pizza", price: 41.00 },
  { id: "p_cheddar", name: "Cheddar", type: "pizza", price: 41.00 },
  { id: "p_chocolate_branco", name: "Chocolate Branco", type: "pizza", price: 41.90 },
  { id: "p_chocolate_preto", name: "Chocolate Preto", type: "pizza", price: 41.90 },
  { id: "p_confete", name: "Confete", type: "pizza", price: 42.50 },
  { id: "p_doce_leite", name: "Doce de Leite", type: "pizza", price: 40.00 },
  { id: "p_fraldinha_provolone", name: "Fraldinha com Provolone", type: "pizza", price: 48.90 },
  { id: "p_fraldinha_mostarda", name: "Fraldinha na Mostarda", type: "pizza", price: 48.90 },
  { id: "p_frango", name: "Frango", type: "pizza", price: 41.00 },
  { id: "p_frango_acebolado", name: "Frango Acebolado", type: "pizza", price: 42.00 },
  { id: "p_frango_catupiry", name: "Frango Catupiry", type: "pizza", price: 44.90 },
  { id: "p_frango_cheddar", name: "Frango Cheddar", type: "pizza", price: 44.50 },
  { id: "p_frango_milho", name: "Frango Milho", type: "pizza", price: 42.90 },
  { id: "p_frescor_verao", name: "Frescor de Verão", type: "pizza", price: 43.50 },
  { id: "p_largo_ordem", name: "Largo da Ordem", type: "pizza", price: 46.90 },
  { id: "p_lombo", name: "Lombo", type: "pizza", price: 42.50 },
  { id: "p_lombo_acebolado", name: "Lombo Acebolado", type: "pizza", price: 43.50 },
  { id: "p_lombo_catupiry", name: "LOMBO CATUPIRY", type: "pizza", price: 45.50 },
  { id: "p_lombo_cheddar", name: "LOMBO CHEDDAR", type: "pizza", price: 45.50 },
  { id: "p_marguerita", name: "Marguerita", type: "pizza", price: 38.00 },
  { id: "p_milho", name: "Milho", type: "pizza", price: 36.50 },
  { id: "p_mussacrante", name: "Mussacrante", type: "pizza", price: 45.00 },
  { id: "p_mussarela", name: "Mussarela", type: "pizza", price: 36.00 },
  { id: "p_nachos", name: "Nachos", type: "pizza", price: 47.90 },
  { id: "p_napolitana", name: "Napolitana", type: "pizza", price: 38.90 },
  { id: "p_palmito", name: "Palmito", type: "pizza", price: 44.90 },
  { id: "p_pacoca", name: "Paçoca", type: "pizza", price: 39.50 },
  { id: "p_paulista", name: "Paulista", type: "pizza", price: 42.00 },
  { id: "p_piza_bar", name: "PIZZA BAR", type: "pizza", price: 46.50 },
  { id: "p_portuguesa", name: "Portuguesa", type: "pizza", price: 43.90 },
  { id: "p_presunto", name: "Presunto", type: "pizza", price: 38.00 },
  { id: "p_prestigio", name: "Prestigio", type: "pizza", price: 41.50 },
  { id: "p_provolone", name: "Provolone", type: "pizza", price: 44.00 },
  { id: "p_sao_francisco", name: "Sao Francisco", type: "pizza", price: 45.90 },
  { id: "p_sensacao", name: "Sensação", type: "pizza", price: 42.90 },
  { id: "p_strogonoff_carne", name: "STROGONOFF DE CARNE", type: "pizza", price: 48.00 },
  { id: "p_strogonoff_frango", name: "Strogonoff Frango", type: "pizza", price: 46.00 },
  { id: "p_trajano_reis", name: "Trajano Reis", type: "pizza", price: 46.90 },
  { id: "p_tudao", name: "Tudão", type: "pizza", price: 49.90 },
  { id: "p_vegetariana", name: "Vegetariana", type: "pizza", price: 44.00 },
 
  // Drinks / Bebidas
  { id: "d1", name: "Cerveja Heineken Long Neck 330ml", type: "bebida", price: 9.50 },
  { id: "d2", name: "Cerveja Brahma Duplo Malte Lata 350ml", type: "bebida", price: 6.90 },
  { id: "d3", name: "Coca-Cola Original 2 Litros", type: "bebida", price: 13.00 },
  { id: "d4", name: "Coca-Cola Zero Lata 350ml", type: "bebida", price: 6.00 },
  { id: "d5", name: "Suco Del Valle Laranja Lata", type: "bebida", price: 6.50 },
  { id: "d6", name: "Suco uva integral Lata", type: "bebida", price: 7.00 }
];

function formatPizzaNameBackend(rawName: string): string {
  if (!rawName) return "";
  const name = rawName.trim().toUpperCase();
  const lower = name.toLowerCase();

  // 1. BACON CROCANTE
  if (lower === "crocante de bacon" || lower === "bacon crocante" || lower.includes("crocante de bacon") || lower.includes("crocante bacon")) {
    return "BACON CROCANTE";
  }

  // 2. CALABRESA CHEDDAR
  if (lower === "queijo cheddar calabresa" || lower === "calabresa cheddar" || lower.includes("cheddar calabresa") || lower.includes("calabresa cheddar") || lower.includes("calabresa de cheddar") || lower.includes("calabresa cheddar")) {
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

  // 8. EXCLUIR CATUPIRIA
  if (lower === "catupiria") {
    return "CATUPIRY";
  }

  // 9. STROGONOFF DE CARNE
  if (
    lower === "carne strogonoff" ||
    lower === "strogonoff carne" ||
    lower === "strogonoff de carne" ||
    lower.includes("carne strogonoff") ||
    lower.includes("strogonoff carne") ||
    lower.includes("strogonoff de carne") ||
    (lower.includes("strogonoff") && !lower.includes("frango") && !lower.includes("chocolate") && !lower.includes("doce"))
  ) {
    return "STROGONOFF DE CARNE";
  }

  return name.normalize("NFD").toUpperCase();
}

const MENU_ITEMS_REFERENCE = MENU_ITEMS_REFERENCE_RAW.map(item => {
  if (item.type === "pizza") {
    const name = formatPizzaNameBackend(item.name);
    return { ...item, name };
  }
  return item;
});

const BORDERS_REFERENCE = [
  { id: "b0", name: "Sem Borda Recheada", price: 0.0 },
  { id: "b_catupiry", name: "borda de catupiry", price: 12.0 },
  { id: "b_cheddar", name: "borda cheddar", price: 12.0 },
  { id: "b_choc_branco", name: "borda chocolate branco", price: 13.0 },
  { id: "b_choc_preto", name: "borda chocolate preto", price: 13.0 }
];

// Health Check
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

// Robust Geocoding API for Curitiba delivery address & neighborhood mapping
const geocodeCache = new Map<string, { data: any[]; timestamp: number }>();
const CACHE_TTL = 1000 * 60 * 60 * 24; // 24 hours

const CURITIBA_FALLBACK_BAIRROS: Record<string, { lat: number; lon: number; name: string }> = {
  "sao francisco": { lat: -25.424859, lon: -49.274182, name: "São Francisco" },
  "centro": { lat: -25.430000, lon: -49.270000, name: "Centro" },
  "centro historico": { lat: -25.427500, lon: -49.271500, name: "Centro Histórico" },
  "largo da ordem": { lat: -25.427500, lon: -49.271500, name: "Centro Histórico" },
  "merces": { lat: -25.424000, lon: -49.290000, name: "Mercês" },
  "batel": { lat: -25.443000, lon: -49.285000, name: "Batel" },
  "agua verde": { lat: -25.452000, lon: -49.282000, name: "Água Verde" },
  "portao": { lat: -25.475000, lon: -49.295000, name: "Portão" },
  "jardim botanico": { lat: -25.442000, lon: -49.240000, name: "Jardim Botânico" },
  "cabral": { lat: -25.410000, lon: -49.255000, name: "Cabral" },
  "santa felicidade": { lat: -25.405000, lon: -49.330000, name: "Santa Felicidade" },
  "bairro alto": { lat: -25.412000, lon: -49.215000, name: "Bairro Alto" },
  "vila nova": { lat: -25.445000, lon: -49.250000, name: "Vila Nova" },
  "jardim america": { lat: -25.460000, lon: -49.290000, name: "Jardim América" },
  "vista alegre": { lat: -25.415000, lon: -49.300000, name: "Vista Alegre" },
  "bom retiro": { lat: -25.418000, lon: -49.277000, name: "Bom Retiro" },
  "centro civico": { lat: -25.418000, lon: -49.268000, name: "Centro Cívico" },
  "alto da gloria": { lat: -25.421000, lon: -49.262000, name: "Alto da Glória" },
  "juveve": { lat: -25.415000, lon: -49.260000, name: "Juvevê" },
  "ahu": { lat: -25.405000, lon: -49.265000, name: "Ahú" },
  "reboucas": { lat: -25.444000, lon: -49.268000, name: "Rebouças" },
  "alto da xv": { lat: -25.428000, lon: -49.248000, name: "Alto da XV" },
  "bigorrilho": { lat: -25.433000, lon: -49.298000, name: "Bigorrilho" },
  "champagnat": { lat: -25.433000, lon: -49.298000, name: "Bigorrilho" },
  "cristo rei": { lat: -25.435000, lon: -49.245000, name: "Cristo Rei" },
  "prado velho": { lat: -25.455000, lon: -49.255000, name: "Prado Velho" }
};

app.get("/api/geocode", async (req, res) => {
  const rawQ = String(req.query.q || "").trim();
  if (!rawQ) {
    return res.json([]);
  }

  const cacheKey = rawQ.toLowerCase();
  const cached = geocodeCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return res.json(cached.data);
  }

  // 1. Check if the query is a Brazilian CEP
  const cepMatch = rawQ.match(/\b\d{5}-?\d{3}\b/);
  if (cepMatch) {
    try {
      const cleanCep = cepMatch[0].replace(/\D/g, "");
      const cepRes = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`, {
        signal: AbortSignal.timeout(3000)
      });
      if (cepRes.ok) {
        const cepData = await cepRes.json();
        if (cepData && !cepData.erro && cepData.bairro) {
          const normB = cepData.bairro.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
          const fallbackMatch = CURITIBA_FALLBACK_BAIRROS[normB];
          const lat = fallbackMatch ? String(fallbackMatch.lat) : "-25.4284";
          const lon = fallbackMatch ? String(fallbackMatch.lon) : "-49.2730";
          const synthetic = [{
            place_id: 888888,
            lat,
            lon,
            display_name: `${cepData.logradouro || ""}, ${cepData.bairro}, Curitiba, Paraná, ${cepData.cep}, Brasil`,
            address: {
              road: cepData.logradouro || "",
              suburb: cepData.bairro,
              neighbourhood: cepData.bairro,
              city: "Curitiba",
              state: "Paraná",
              postcode: cepData.cep,
              country: "Brasil"
            }
          }];
          geocodeCache.set(cacheKey, { data: synthetic, timestamp: Date.now() });
          return res.json(synthetic);
        }
      }
    } catch (e) {
      // Continue to OSM geocoding
    }
  }

  // 2. Query OpenStreetMap Nominatim with valid RFC server-side headers
  try {
    const formattedQuery = rawQ.toLowerCase().includes("curitiba") ? rawQ : `${rawQ}, Curitiba, PR, Brasil`;
    const osmUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(formattedQuery)}&format=json&addressdetails=1&limit=5`;
    
    const osmRes = await fetch(osmUrl, {
      headers: {
        "User-Agent": "PizzaBarCuritiba-Delivery/1.0 (contact: filmesgrp@gmail.com)",
        "Accept": "application/json",
        "Accept-Language": "pt-BR,pt;q=0.9"
      },
      signal: AbortSignal.timeout(3500)
    });

    if (osmRes.ok) {
      const data = await osmRes.json();
      if (Array.isArray(data) && data.length > 0) {
        geocodeCache.set(cacheKey, { data, timestamp: Date.now() });
        return res.json(data);
      }
    }
  } catch (err) {
    console.warn("OSM Nominatim fetch warning, resorting to local fallback:", err);
  }

  // 3. Resilient Local Curitiba Fallback Matcher
  const normRaw = rawQ.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  for (const [key, val] of Object.entries(CURITIBA_FALLBACK_BAIRROS)) {
    if (normRaw.includes(key)) {
      const fallbackResult = [{
        place_id: 999000,
        lat: String(val.lat),
        lon: String(val.lon),
        display_name: `${rawQ}, ${val.name}, Curitiba, Paraná, Brasil`,
        address: {
          suburb: val.name,
          neighbourhood: val.name,
          city: "Curitiba",
          state: "Paraná",
          country: "Brasil"
        }
      }];
      geocodeCache.set(cacheKey, { data: fallbackResult, timestamp: Date.now() });
      return res.json(fallbackResult);
    }
  }

  return res.json([]);
});

// Run a robust, high-performance local parser when Gemini API is not configured or fails
function runFallbackParser(text: string) {
  const normalized = text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  
  const warnings: string[] = [];
  const unmatchedItems: string[] = [];
  const items: any[] = [];
  
  // 1. Detect Payment Method
  let hasPayment = false;
  const paymentKeywords = ["dinheiro", "pix", "cartao", "credito", "debito", "troco", "pagar com", "forma de pagamento"];
  for (const kw of paymentKeywords) {
    if (normalized.includes(kw)) {
      hasPayment = true;
      break;
    }
  }
  if (!hasPayment) {
    warnings.push("O atendente de plantão gostaria de confirmar: qual seria a forma de pagamento para este pedido? (Dinheiro, Cartão ou Pix). Ele já vai falar com você para registrar!");
  }

  // 2. Size Detection
  let size: "30cm" | "40cm" = "30cm";
  let sizeSpecified = false;
  if (normalized.includes("40cm") || normalized.includes("40 cm") || normalized.includes("grande") || normalized.includes("gigante")) {
    size = "40cm";
    sizeSpecified = true;
  } else if (normalized.includes("30cm") || normalized.includes("30 cm") || normalized.includes("media") || normalized.includes("broto")) {
    size = "30cm";
    sizeSpecified = true;
  } else {
    if (normalized.includes("pizza") || normalized.includes("meia") || normalized.includes("meio") || normalized.includes("sabor")) {
      warnings.push("Para a pizza solicitada, assumimos o tamanho padrão de 30cm. O atendente já vai falar com você e pode alterar para 40cm se preferir!");
    }
  }

  // 3. Border Detection
  let selectedBorderId = "b0";
  if (normalized.includes("borda")) {
    if (normalized.includes("catup") || normalized.includes("katup")) {
      selectedBorderId = "b_catupiry";
    } else if (normalized.includes("cheddar") || normalized.includes("cedar")) {
      selectedBorderId = "b_cheddar";
    } else if (normalized.includes("choco") && (normalized.includes("branco") || normalized.includes("branc"))) {
      selectedBorderId = "b_choc_branco";
    } else if (normalized.includes("choco") || normalized.includes("preto") || normalized.includes("escura")) {
      selectedBorderId = "b_choc_preto";
    }
  }

  // 4. Pizza Flavor Matching
  const pizzasRef = MENU_ITEMS_REFERENCE.filter(i => i.type === "pizza");
  const foundPizzaFlavors: string[] = [];

  pizzasRef.forEach(p => {
    const pNameNorm = p.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    
    // We do some smart mappings for common short names
    let matched = false;
    if (pNameNorm === "2 amores" && (normalized.includes("2 amores") || normalized.includes("dois amores"))) matched = true;
    else if (pNameNorm === "3 amores" && normalized.includes("3 amores")) matched = true;
    else if (pNameNorm === "4 queijos" && (normalized.includes("4 queijos") || normalized.includes("quatro queijos"))) matched = true;
    else if (pNameNorm === "calabresa" && normalized.includes("calabresa") && !normalized.includes("calabresa acebolada") && !normalized.includes("calabresa cheddar")) matched = true;
    else if (pNameNorm === "calabresa acebolada" && (normalized.includes("calabresa acebolada") || (normalized.includes("calabresa") && normalized.includes("cebola")))) matched = true;
    else if (pNameNorm === "calabresa cheddar" && normalized.includes("calabresa") && normalized.includes("cheddar")) matched = true;
    else if (pNameNorm === "frango catupiry" && (normalized.includes("frango catupiry") || normalized.includes("frango com catupiry") || (normalized.includes("frango") && normalized.includes("catu")))) matched = true;
    else if (pNameNorm === "frango cheddar" && normalized.includes("frango") && normalized.includes("cheddar")) matched = true;
    else if (pNameNorm === "frango milho" && normalized.includes("frango") && normalized.includes("milho")) matched = true;
    else if (pNameNorm === "mussarela" && (normalized.includes("mussarela") || normalized.includes("mozarela") || normalized.includes("muzarela"))) matched = true;
    else if (pNameNorm === "lombo acebolado" && normalized.includes("lombo") && normalized.includes("cebola")) matched = true;
    else if (pNameNorm === "lombo catupiry" && normalized.includes("lombo") && normalized.includes("catu")) matched = true;
    else if (pNameNorm === "lombo cheddar" && normalized.includes("lombo") && normalized.includes("cheddar")) matched = true;
    else if (pNameNorm === "lombo" && normalized.includes("lombo") && !normalized.includes("cebola") && !normalized.includes("catu") && !normalized.includes("cheddar")) matched = true;
    else if (pNameNorm === "chocolate preto" && normalized.includes("chocolate preto")) matched = true;
    else if (pNameNorm === "chocolate branco" && normalized.includes("chocolate branco")) matched = true;
    else if (pNameNorm === "banana com canela" && (normalized.includes("banana") || normalized.includes("canela"))) matched = true;
    else if (pNameNorm === "portuguesa" && normalized.includes("portuguesa")) matched = true;
    else if (pNameNorm === "marguerita" && (normalized.includes("marguerita") || normalized.includes("margherita"))) matched = true;
    else if (pNameNorm === "alho" && normalized.includes("alho") && !normalized.includes("brocolis")) matched = true;
    else if (pNameNorm === "strogonoff de carne" && normalized.includes("strogonoff") && (normalized.includes("carne") || normalized.includes("boi"))) matched = true;
    else if (pNameNorm === "strogonoff frango" && normalized.includes("strogonoff") && normalized.includes("frango")) matched = true;
    else if (pNameNorm.length > 3 && normalized.includes(pNameNorm)) matched = true;

    if (matched) {
      foundPizzaFlavors.push(p.id);
    }
  });

  const uniquePizzaFlavors = Array.from(new Set(foundPizzaFlavors));

  if (uniquePizzaFlavors.length > 0) {
    const limit = size === "30cm" ? 2 : 3;
    if (uniquePizzaFlavors.length > limit) {
      warnings.push(`A pizza de ${size} aceita no máximo ${limit} sabores. O atendente já vai falar com você para ajustar, mantendo as opções prioritárias.`);
      while (uniquePizzaFlavors.length > limit) {
        uniquePizzaFlavors.pop();
      }
    }

    // Map matched flavors to actual names
    const mappedFlavors = uniquePizzaFlavors.map(fid => {
      const p = pizzasRef.find(x => x.id === fid);
      return p ? p.name : fid;
    });

    items.push({
      type: "pizza_multi",
      name: `Pizza ${size} (${mappedFlavors.join(" / ")})`,
      size: size,
      flavors: uniquePizzaFlavors,
      selectedBorderId: selectedBorderId,
      quantity: 1,
      observations: ""
    });
  }

  // 5. Drinks Matching
  const drinksRef = MENU_ITEMS_REFERENCE.filter(i => i.type !== "pizza");
  drinksRef.forEach(d => {
    const dNameNorm = d.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    let matched = false;
    
    if (dNameNorm.includes("coca-cola original 2 litros") && (normalized.includes("coca 2l") || normalized.includes("coca-cola 2") || normalized.includes("coca de 2") || normalized.includes("coca 2 litros") || normalized.includes("coca grande"))) {
      matched = true;
    } else if (dNameNorm.includes("coca-cola zero lata") && (normalized.includes("coca zero") || normalized.includes("coca-cola zero") || normalized.includes("coca lata"))) {
      matched = true;
    } else if (dNameNorm.includes("heineken") && (normalized.includes("heineken") || normalized.includes("cerveja verde") || normalized.includes("long neck"))) {
      matched = true;
    } else if (dNameNorm.includes("brahma") && (normalized.includes("brahma") || normalized.includes("duplo malte"))) {
      matched = true;
    } else if (dNameNorm.includes("laranja") && (normalized.includes("laranja") && (normalized.includes("suco") || normalized.includes("del valle")))) {
      matched = true;
    } else if (dNameNorm.includes("uva") && (normalized.includes("uva") && (normalized.includes("suco") || normalized.includes("del valle")))) {
      matched = true;
    }

    if (matched) {
      items.push({
        type: "simple",
        menuItemId: d.id,
        name: d.name,
        quantity: 1,
        observations: ""
      });
    }
  });

  // 6. Detect potential unmatched items
  const words = normalized.split(/[\s,.;:!?]+/);
  // Detect known unavailable foods/drinks
  const invalidFlavors = ["pepperoni", "peperone", "peperoni", "fanta", "guarana", "sprite", "escarola", "palmito", "strogonof de carne"];
  invalidFlavors.forEach(term => {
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

  return {
    success: items.length > 0,
    warnings: warnings,
    unmatchedItems: unmatchedItems,
    items: items
  };
}

// Parse voice or text order using Gemini 3.5 Flash
app.post("/api/gemini/order", async (req, res) => {
  let textValue = "";
  try {
    const { text, context } = req.body || {};
    textValue = text || "";
    
    // Log request to file to debug
    fs.appendFileSync("order_log.txt", `[${new Date().toISOString()}] REQUEST text: "${textValue}", context: "${context || "client"}"\n`);
    
    if (!textValue || typeof textValue !== "string" || !textValue.trim()) {
      fs.appendFileSync("order_log.txt", `[${new Date().toISOString()}] Bad Request: Empty text\n`);
      return res.status(400).json({ error: "O texto do pedido é obrigatório." });
    }

    // Graceful fallback if GEMINI_API_KEY is missing/empty
    if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY.trim() === "") {
      const fallbackResult = runFallbackParser(textValue);
      fs.appendFileSync("order_log.txt", `[${new Date().toISOString()}] Fallback result returned: ${JSON.stringify(fallbackResult)}\n`);
      return res.json(fallbackResult);
    }

    const systemInstruction = `
Você é o atendente virtual do Pizza Bar Curitiba. Sua principal função é agir com presteza, cordialidade e precisão de um atendente humano.
Sua tarefa é analisar a fala transcrita ou texto escrito do cliente e mapear com precisão exata para o nosso cardápio oficial, sem NUNCA mencionar "IA", "inteligência artificial", "robô", "modelo de linguagem" ou "Gemini". Você é apenas o "atendente do estabelecimento".

CARDÁPIO OFICIAL DE PIZZAS:
${JSON.stringify(MENU_ITEMS_REFERENCE.filter(i => i.type === "pizza"), null, 2)}

CARDÁPIO OFICIAL DE BEBIDAS/OUTROS:
${JSON.stringify(MENU_ITEMS_REFERENCE.filter(i => i.type !== "pizza"), null, 2)}

CARDÁPIO OFICIAL DE BORDAS:
${JSON.stringify(BORDERS_REFERENCE, null, 2)}

REGRAS CRÍTICAS:
1. TAMANHO DE PIZZA: Apenas "30cm" ou "40cm" são válidos. Se o cliente não disser o tamanho, anote uma mensagem em "warnings" como se fosse o atendente falando: "Assumi o tamanho padrão de 30cm para sua pizza, o atendente já responderá para alterar se você preferir a de 40cm!".
2. NÚMERO DE SABORES: 30cm suporta até 2 sabores. 40cm suporta até 3 sabores. Se exceder, remova com educação e crie um warning.
3. FORMA DE PAGAMENTO: Se o cliente não disser como quer pagar (Dinheiro, Cartão, Pix), avise-o no array de "warnings". NÃO mencione IA nem robôs. Escreva algo como: "O atendente gostaria de saber: qual será a forma de pagamento (Dinheiro, Cartão Pix ou Crédito/Débito)? Ele já vai lhe responder para registrar!".
4. ITENS ESGOTADOS OU NÃO EXISTENTES: Se o sabor ou item solicitado não existe no cardápio de referência oficial, passe o nome exato do produto solicitado no array "unmatchedItems" e adicione um aviso em "warnings" como: "O item '<nome_do_item>' não está disponível ou está esgotado no momento. O atendente já entrará em contato!".

Retorne estritamente o JSON Schema.
`;

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `Pedido: "${textValue}"\nContexto: ${context || "cliente"}`,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          description: "Estrutura do resultado do processamento do pedido",
          properties: {
            success: { type: Type.BOOLEAN },
            warnings: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            },
            unmatchedItems: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            },
            clientName: { type: Type.STRING },
            tableOrMesa: { type: Type.STRING },
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  type: { type: Type.STRING },
                  menuItemId: { type: Type.STRING },
                  name: { type: Type.STRING },
                  size: { type: Type.STRING },
                  flavors: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING }
                  },
                  selectedBorderId: { type: Type.STRING },
                  quantity: { type: Type.INTEGER },
                  observations: { type: Type.STRING }
                },
                required: ["type", "quantity"]
              }
            }
          },
          required: ["success", "warnings", "items"]
        }
      }
    });

    const parsedResponse = JSON.parse(response.text || "{}");
    fs.appendFileSync("order_log.txt", `[${new Date().toISOString()}] Gemini API Success returned: ${JSON.stringify(parsedResponse)}\n`);
    res.json(parsedResponse);
  } catch (error: any) {
    fs.appendFileSync("order_log.txt", `[${new Date().toISOString()}] ERROR: ${error?.message || error}\n`);
    // On any error, return the output of runFallbackParser so the app works 100% smoothly!
    try {
      const fallbackResult = runFallbackParser(textValue);
      fs.appendFileSync("order_log.txt", `[${new Date().toISOString()}] Handled error via fallback: ${JSON.stringify(fallbackResult)}\n`);
      res.json(fallbackResult);
    } catch (parseErr: any) {
      fs.appendFileSync("order_log.txt", `[${new Date().toISOString()}] FATAL parser error: ${parseErr?.message || parseErr}\n`);
      res.status(500).json({ error: "Erro interno no processamento do pedido.", details: error?.message || "" });
    }
  }
});

// Serve frontend with Vite middleware
async function startWeb() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    
    // Serve static files with proper Cache-Control headers:
    // - HTML files are never cached (no-store) to ensure clients always get the newest index.html referencing the latest JS/CSS hashes
    // - Hashed assets (JS, CSS, images, fonts) are cached for up to a year since their filenames contain content hashes
    app.use(express.static(distPath, {
      etag: true,
      lastModified: true,
      setHeaders: (res, filePath) => {
        const lowerPath = filePath.toLowerCase();
        if (lowerPath.endsWith(".html") || lowerPath.includes("index.html")) {
          res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
          res.setHeader("Pragma", "no-cache");
          res.setHeader("Expires", "0");
        } else if (
          lowerPath.endsWith(".js") ||
          lowerPath.endsWith(".css") ||
          lowerPath.endsWith(".png") ||
          lowerPath.endsWith(".jpg") ||
          lowerPath.endsWith(".jpeg") ||
          lowerPath.endsWith(".webp") ||
          lowerPath.endsWith(".svg") ||
          lowerPath.endsWith(".woff") ||
          lowerPath.endsWith(".woff2")
        ) {
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        }
      }
    }));

    // Fallback handler for Single Page Application routing - must never cache index.html
    app.get("*", (req, res) => {
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startWeb();
