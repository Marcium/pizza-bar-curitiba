/**
 * PIZZA BAR CURITIBA - AI & REGULAR CONTENT MODERATION UTILITY
 * Designed to identify and block xenophobia, racism, insults, curse words,
 * and any inappropriate content/profanity in Brazilian Portuguese.
 */

// Categories of forbidden terms
export interface ModerationResult {
  isValid: boolean;
  category?: "racista" | "xenofobica" | "ofensiva" | "vulgar" | "inadequada";
  matchedPattern?: string;
  explanation?: string;
}

// 1. Precise offensive words and roots (Brazilian Portuguese)
const BANNED_TERMS = [
  // RACISMO / RACIAL SLURS
  "macac", "crioul", "preto fdp", "preto safado", "preto lixo", "negro imundo", "negro fdp", "macaco fdp", "curupira de asfalto", "serviço de preto",
  
  // XENOFOBIA / REGIONAL SLURS
  "nordestin", "paraiba", "comedor de farinha", "baiano maldito", "povo preguiçoso", "norte de bosta", "nordeste imundo", "volta pro seu estado",
  "baiano de bosta", "carioca ladrao", "carioca safado", "sulista babaca", "cearense cabeçudo", "cabeça de cearense", "nordestino porco",
  
  // INSULTS / SEVERE PROFANITY / CURSING
  "filho da puta", "filho de uma puta", "fdp", "arrombado", "arrombada", "cuzao", "cuzão", "caralho", "porra", "puta que pariu", "pqp",
  "puta", "putas", "vagabundo", "vagabunda", "otario", "otaria", "otários", "imbecil", "retardado", "retardada", "corno", "canalha", 
  "bosta", "merda", "lixo humano", "lixo de bosta", "verme", "safado", "safada", "chupa meu", "chupa pau", "mamador", "babaca",
  "paneleiro", "boiola", "viadinho", "viado", "veado", "putinha", "vtnc", "vtnm", "tomar no cu", "tmnc", "foder", "fodido", "fodida",
  "cacete", "punheteiro", "cabron", "desgraçado", "desgraçada", "maldido", "maldida", "miseravel", "miserável", "ordinario", "ordinaria",
  "vai se foder", "vai se foderem", "enfia no cu", "va de retro"
];

// 2. Full phrase semantic triggers for dangerous/hostile customer behavior
const TOXIC_PHRASES = [
  /preto de (merda|bosta|lixo)/i,
  /nordestino de (merda|bosta|lixo)/i,
  /volta par?a? (sua|o)? (terra|estado|nordeste)/i,
  /seu? (lixo|bosta|merda|verme|macaco|retardado|idiota|imbecil)/i,
  /sua? (lixa|bosta|merda|verme|macaca|retardada|idiota|imbecil)/i,
  /comedor?a? de farinha/i,
  /serviço de (preto|indio)/i,
  /baiano de (merda|bosta|lixo)/i,
  /carioca (ladrão|ladrao|safado)/i,
  /bando de (nordestinos|macacos|retardados|vadios|vagabundos)/i,
  /tem que morrer/i,
  /da um tiro/i,
  /bater nesse/i,
  /atropelar o/i,
  /esfaquear/i
];

export function moderateChatMessage(text: string): ModerationResult {
  const normalized = text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // Clear accents (e.g. cuzão -> cuzao)
    .trim();

  // A. Check absolute terms
  for (const term of BANNED_TERMS) {
    // Escape term for regex safety
    const cleanTerm = term.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    
    // Check if the term forms a word or is embedded in a hostile sequence
    const regex = new RegExp(`\\b${cleanTerm}\\b|${cleanTerm}`, "i");
    if (regex.test(normalized)) {
      // Classify the match type
      if (term.includes("macac") || term.includes("criou") || term.includes("preto") || term.includes("negro")) {
        return {
          isValid: false,
          category: "racista",
          matchedPattern: term,
          explanation: "Injeção de discurso ou ofensa de cunho racista discriminatório."
        };
      }
      if (term.includes("nordest") || term.includes("paraiba") || term.includes("baiano") || term.includes("estado") || term.includes("farinha")) {
        return {
          isValid: false,
          category: "xenofobica",
          matchedPattern: term,
          explanation: "Injeção de assédio ou ofensa xenofóbica de origem geográfica."
        };
      }
      return {
        isValid: false,
        category: "ofensiva",
        matchedPattern: term,
        explanation: "Termo de calúnia, xingamento ou vulgaridade imprópria detectado."
      };
    }
  }

  // B. Case phrase semantic regex matcher (Simulating complex NLP patterns)
  for (const regex of TOXIC_PHRASES) {
    if (regex.test(normalized)) {
      if (regex.source.includes("nordest") || regex.source.includes("baiano") || regex.source.includes("terra")) {
        return {
          isValid: false,
          category: "xenofobica",
          matchedPattern: regex.source,
          explanation: "Heurística de comportamento xenofóbico identificada."
        };
      }
      if (regex.source.includes("preto") || regex.source.includes("macaco")) {
        return {
          isValid: false,
          category: "racista",
          matchedPattern: regex.source,
          explanation: "Heurística de discriminação por injúria racial detectada."
        };
      }
      return {
        isValid: false,
        category: "ofensiva",
        matchedPattern: regex.source,
        explanation: "Padrão de agressividade ou hostilidade incompatível."
      };
    }
  }

  return { isValid: true };
}
