import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(express.json());

const PORT = 3000;

// Initialize Gemini client safely
const apiKey = process.env.GEMINI_API_KEY;
const ai = apiKey
  ? new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    })
  : null;

// Endpoint for Scratchcard Drawing
app.post("/api/scratchcard/draw", async (req, res) => {
  try {
    const {
      customerName,
      allowedPrizes,
      winProbability,
      maxBonusesPerDay,
      bonusesDrawnTodayCount,
      customPrompt,
    } = req.body;

    if (!allowedPrizes || !Array.isArray(allowedPrizes) || allowedPrizes.length === 0) {
      return res.status(400).json({ error: "Nenhum prêmio configurado!" });
    }

    if (!ai) {
      // Fallback if API key is not configured yet
      // Use local randomized choice so the app stays functional
      const won = Math.random() < (Number(winProbability ?? 0.5));
      if (won && (bonusesDrawnTodayCount ?? 0) < (maxBonusesPerDay ?? 5)) {
        const prizeObj = allowedPrizes[Math.floor(Math.random() * allowedPrizes.length)];
        const prizeKey = typeof prizeObj === "object" && prizeObj !== null ? prizeObj.key : prizeObj;
        const prizeDescription = typeof prizeObj === "object" && prizeObj !== null ? prizeObj.title : getPrizeLabel(prizeKey, allowedPrizes);
        return res.json({
          won: true,
          prizeKey,
          prizeDescription,
          message: `Parabéns ${customerName ?? "Cliente"}! Você ganhou mais que o sol brilhando em Curitiba quente: ${prizeDescription}! 🍕🎉`,
        });
      } else {
        return res.json({
          won: false,
          prizeKey: null,
          prizeDescription: null,
          message: `Ih, quase, ${customerName ?? "amigo"}! Mas de frio e quase, Curitiba entende. Na próxima você leva! ❄️🍕`,
        });
      }
    }

    // Call Gemini to do the raffle and make a hilarious custom message!
    const prompt = `
      Você é a inteligência artificial da pizzaria "Pizza Bar Curitiba".
      Seu trabalho é fazer o sorteio da raspadinha (scratchcard) de forma justa e gerar uma mensagem extremamente divertida, bem-humorado e personalizada para o cliente chamado: "${customerName ?? "Cliente"}".

      Instruções do Sorteio:
      1. Probabilidade de ganhar configurada: ${winProbability ?? 0.5} (ex: 0.5 significa 50% de chance).
      2. Limite diário de bônus: ${maxBonusesPerDay ?? 5}. Bônus já entregues hoje: ${bonusesDrawnTodayCount ?? 0}.
      3. Prêmios disponíveis no pool do sorteio: ${JSON.stringify(allowedPrizes)}.
      
      Decisão do Sorteio (FAÇA ISSO DE FORMA SOBERANA E IMPARCIAL):
      - Simule internamente o sorteio com base na probabilidade de ${winProbability ?? 0.5} e se ainda resta bônus no limite diário (bônus hoje: ${bonusesDrawnTodayCount ?? 0} de ${maxBonusesPerDay ?? 5}).
      - Se o sorteio resultar em "perdedor" ou se o limite diário de hoje foi atingido/excedido, decida que ele NÃO ganhou ("won": false, "prizeKey": null, "prizeDescription": null).
      - Se o sorteio resultar em "ganhador", escolha exatamente UM item do pool de prêmios: ${JSON.stringify(allowedPrizes)}, e defina "won": true.
      - IMPORTANTE: Se o item escolhido do pool for um objeto, atribua à propriedade "prizeKey" o valor de "key" desse objeto e à propriedade "prizeDescription" o valor de "title" (ou descrição) desse objeto. Se for uma string simples, defina a string diretamente em "prizeKey" e seu título legível correspondente em "prizeDescription".

      Estilo da Mensagem Humorada (DIRETRIZ DE HUMOR):
      ${customPrompt ? `Siga estritamente estas diretrizes de tom e humor configuradas pelo administrador:\n"${customPrompt}"` : `Adapte ao clima de Curitiba, sotaque curitibano (piadas de frio, tempo bipolar, levar casaco que vai chover, capivaras do Parque Barigui, expresso tubular, Parque Tanguá, lamber asfalto, "vina" no cachorro quente, "bicho do Paraná", fã de pizza fria no café da manhã, etc.).`}
      
      Adicionais:
      - A mensagem deve ser curta, extremamente engraçada, de bom coração, capaz de fazer o cliente rir.
      - Se ganhou, comemore com piada e entusiasmo "guri/guria".
      - Se perdeu, console o cliente de forma muito cômica e calorosa ("Não fique triste piá, no frio a pizza esquenta o coração!").
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            won: {
              type: Type.BOOLEAN,
              description: "Indica se o cliente ganhou ou perdeu."
            },
            prizeKey: {
              type: Type.STRING,
              description: "A chave do prêmio escolhido do pool (ex: 'borda_gratis', 'cupom_10_00'). Deve ser null caso won seja false."
            },
            prizeDescription: {
              type: Type.STRING,
              description: "Nome legível do prêmio associado (ex: 'Borda Recheada Grátis', 'R$ 10,00 de desconto'). Deve ser null caso won seja false."
            },
            message: {
              type: Type.STRING,
              description: "Mensagem bem-humorada e personalizada para o cliente em português curitibano."
            }
          },
          required: ["won", "prizeKey", "prizeDescription", "message"]
        }
      }
    });

    const textOutput = response.text || "{}";
    const result = JSON.parse(textOutput);
    res.json(result);

  } catch (error) {
    console.error("Erro no sorteio da IA:", error);
    res.status(500).json({ error: "Falha na comunicação com a IA do sorteio." });
  }
});

function getPrizeLabel(key: string, allowedPrizes?: any[]): string {
  if (allowedPrizes && Array.isArray(allowedPrizes)) {
    const found = allowedPrizes.find(p => p !== null && (p === key || (typeof p === "object" && p.key === key)));
    if (found && typeof found === "object" && found.title) {
      return found.title;
    }
  }
  const map: Record<string, string> = {
    borda_gratis: "Borda Recheada Grátis",
    guarana_lata: "Guaraná Lata Grátis",
    cerveja_lata: "Cerveja Lata Grátis",
    cupom_0_50: "Desconto de R$ 0,50",
    cupom_1_00: "Desconto de R$ 1,00",
    cupom_10_00: "Desconto de R$ 10,00",
    cupom_15_00: "Desconto de R$ 15,00",
    cupom_20_00: "Desconto de R$ 20,00",
    cupom_30_00: "Desconto de R$ 30,00",
  };
  return map[key] || key;
}

async function startServer() {
  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
});
