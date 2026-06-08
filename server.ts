import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";

dotenv.config();

const app = express();
app.use(express.json());

const PORT = 3000;

// Initialize Gemini Client
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// Hardcoded reference items for Gemini to perform exact matching
const MENU_ITEMS_REFERENCE = [
  { id: "p_3_amores", name: "3 Amores", type: "pizza", price: 45.00 },
  { id: "p_4_queijos", name: "4 Queijos", type: "pizza", price: 46.50 },
  { id: "p_alho", name: "Alho", type: "pizza", price: 38.00 },
  { id: "p_azeitona", name: "Azeitona", type: "pizza", price: 37.00 },
  { id: "p_bacon", name: "Bacon", type: "pizza", price: 42.90 },
  { id: "p_bacon_cheddar_catupiry", name: "Bacon Cheddar e Catupiry", type: "pizza", price: 46.50 },
  { id: "p_bacon_crocante", name: "Bacon Crocante", type: "pizza", price: 43.90 },
  { id: "p_bacom_milho", name: "Bacom Milho", type: "pizza", price: 41.90 },
  { id: "p_banana_canela", name: "Banana com Canela", type: "pizza", price: 39.00 },
  { id: "p_beijinho", name: "Beijinho", type: "pizza", price: 40.00 },
  { id: "p_bolonhesa", name: "Bolonhesa", type: "pizza", price: 45.90 },
  { id: "p_brigadeiro", name: "Brigadeiro", type: "pizza", price: 41.50 },
  { id: "p_brocolis_alho_catupiry", name: "Brocolis Alho e Catupiry", type: "pizza", price: 44.00 },
  { id: "p_brocolis_bacom_catupiry", name: "Brocolis Bacom e Catupiry", type: "pizza", price: 45.90 },
  { id: "p_calabresa", name: "Calabresa", type: "pizza", price: 39.90 },
  { id: "p_calabresa_acebolada", name: "Calabresa Acebolada", type: "pizza", price: 40.90 },
  { id: "p_calabresa_cheddar", name: "Calabresa Cheddar", type: "pizza", price: 44.50 },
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
  { id: "p_lombo_catupiry", name: "Lombo Catupiry", type: "pizza", price: 45.50 },
  { id: "p_lombo_cheddar", name: "Lombo Cheddar", type: "pizza", price: 45.50 },
  { id: "p_marguerita", name: "Marguerita", type: "pizza", price: 38.00 },
  { id: "p_milho", name: "Milho", type: "pizza", price: 36.50 },
  { id: "p_mussacrante", name: "Mussacrante", type: "pizza", price: 45.00 },
  { id: "p_mussarela", name: "Mussarela", type: "pizza", price: 36.00 },
  { id: "p_nachos", name: "Nachos", type: "pizza", price: 47.90 },
  { id: "p_napolitana", name: "Napolitana", type: "pizza", price: 38.90 },
  { id: "p_palmito", name: "Palmito", type: "pizza", price: 44.90 },
  { id: "p_pacoca", name: "Paçoca", type: "pizza", price: 39.50 },
  { id: "p_paulista", name: "Paulista", type: "pizza", price: 42.00 },
  { id: "p_piza_bar", name: "Piza Bar", type: "pizza", price: 46.50 },
  { id: "p_portuguesa", name: "Portuguesa", type: "pizza", price: 43.90 },
  { id: "p_presunto", name: "Presunto", type: "pizza", price: 38.00 },
  { id: "p_prestigio", name: "Prestigio", type: "pizza", price: 41.50 },
  { id: "p_provolone", name: "Provolone", type: "pizza", price: 44.00 },
  { id: "p_sao_francisco", name: "Sao Francisco", type: "pizza", price: 45.90 },
  { id: "p_sensacao", name: "Sensação", type: "pizza", price: 42.90 },
  { id: "p_strogonoff_carne", name: "Strogonoff Carne", type: "pizza", price: 48.00 },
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

// Parse voice or text order using Gemini 3.5 Flash
app.post("/api/gemini/order", async (req, res) => {
  try {
    const { text, context } = req.body;
    if (!text || typeof text !== "string" || !text.trim()) {
      return res.status(400).json({ error: "O texto do pedido é obrigatório." });
    }

    const systemInstruction = `
Você é uma inteligência artificial perfeitamente treinada para agir como atendente e caixa de uma pizzaria brasileira de elite de Curitiba chamada "Pizza Bar Curitiba".
Sua tarefa é analisar a fala transcrita de voz ou o texto escrito do pedido do cliente, identificar quais itens ele quer, mapear com precisão exata para o nosso cardápio oficial, validar regras locais e gerar uma resposta estruturada de pedidos.

CARDÁPIO OFICIAL DE PIZZAS (Identificadores e nomes):
${JSON.stringify(MENU_ITEMS_REFERENCE.filter(i => i.type === "pizza"), null, 2)}

CARDÁPIO OFICIAL DE OUTROS PRODUTOS / BEBIDAS (Identificadores e nomes):
${JSON.stringify(MENU_ITEMS_REFERENCE.filter(i => i.type !== "pizza"), null, 2)}

CARDÁPIO OFICIAL DE BORDAS RECHEADAS (Identificadores e nomes):
${JSON.stringify(BORDERS_REFERENCE, null, 2)}

REGRAS CRÍTICAS DE NEGÓCIO E VALIDAÇÕES:
1. TIPOS DE PIZZA:
   - Se o usuário pedir pizza, ela pode ter múltiplos sabores (meio a meio, 1/3, etc.).
   - Há apenas dois tamanhos válidos de pizza: "30cm" ou "40cm".
   - Se o usuário esquecer de explicitar o tamanho da pizza, anote um aviso (warning) avisando que assumiu o tamanho padrão de "30cm".
   - Pizza de "30cm" suporta no MÁXIMO 2 sabores (flavors).
   - Pizza de "40cm" suporta no MÁXIMO 3 sabores (flavors).
   - Se o usuário solicitar mais sabores do que o tamanho permite, anote um "warning" explicando por que isso é proibido e remova o sabor excedente ou sugira aumentar o tamanho da pizza.

2. COMBINAÇÃO DE BORDAS:
   - Se o cliente solicitar borda recheada (ex: borda de catupiry ou borda chocolate preto), combine com a pizza mapeando para o identificador correspondente no CARDÁPIO OFICIAL DE BORDAS.
   - Se não houver menção, use null para a borda recheada.

3. FUZZY MATCHING / TRANSLATIONS:
   - Corrija gírias, erros de digitação e variações comuns. Ex: "borda de catupiri" -> "borda de catupiry", "coca zero" -> "Coca-Cola Zero Lata 350ml", "heineken longue" -> "Cerveja Heineken Long Neck 330ml", "meia mussarela e meia brocolis" -> Flavors: ["Mussarela", "Brocolis Alho e Catupiry" ou "Brocolis Bacom e Catupiry" - use sua melhor analogia com base na descrição].
   - "Lombo Catupiry" ou "Bacom Milho" ou "Frango Catupiry" devem ser mapeados estritamente para seus respectivos sabores de pizza do cardápio.

4. DADOS COMPLEMENTARES:
   - Extraia observações como: "sem cebola", "bem assada", "borda queimadinha", "copo com gelo" e coloque no campo observations de cada item correspondente.
   - Analise se o cliente mencionou nome, endereço, ou mesa para atendimento (e passe essa informação se fornecido).

5. ITENS ESGOTADOS OU NÃO EXISTENTES:
   - Se o cliente pedir algum sabor de pizza, bebida ou borda que NÃO exista ou não esteja listado no cardápio de referência oficial, adicione o nome exato desse produto/sabor solicitado no array de campo "unmatchedItems".
   - Além disso, adicione um aviso no array de "warnings" dizendo exatamente: "O item '<nome_do_item>' não está disponível ou está esgotado no momento." para alertarmos o usuário.

Se estiver faltando informações vitais (como quais sabores ele quer, ou o que exatamente ele quer comprar), avise amigavelmente no campo "warnings" do JSON e defina "success" como true se o pedido foi minimamente compreensível, ou "success" como false se o texto era puramente sem sentido sobre pizzas ou bebidas.
Retorne SEMPRE a resposta estritamente formatada no JSON Schema fornecido. Siga fielmente a tipagem do schema.
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `Pedido: "${text}"\nContexto de quem pediu: ${context || "cliente"}`,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          description: "Estrutura do resultado do processamento do pedido",
          properties: {
            success: {
              type: Type.BOOLEAN,
              description: "Indica se o pedido pôde ser minimamente processado e mapeado"
            },
            warnings: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Avisos importantes sobre erros, detalhes faltantes, ajustes de tamanho ou sabores, etc."
            },
            unmatchedItems: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Lista de nomes de itens pedidos pelo usuário que não foram encontrados no cardápio ou estão esgotados."
            },
            clientName: {
              type: Type.STRING,
              description: "Nome do cliente extraído, se houver"
            },
            tableOrMesa: {
              type: Type.STRING,
              description: "Número da mesa se for consumo local, ou vazio"
            },
            items: {
              type: Type.ARRAY,
              description: "Lista de itens do pedido extraídos",
              items: {
                type: Type.OBJECT,
                properties: {
                  type: {
                    type: Type.STRING,
                    description: "Se for pizza com múltiplos sabores ou tamanho especial use 'pizza_multi', senão para bebidas ou outros use 'simple'"
                  },
                  menuItemId: {
                    type: Type.STRING,
                    description: "O id oficial do MenuItem do cardápio (ex: d3 para Coca 2L, p_mussarela se for simples pizza). Se for pizza_multi, deixe vazio ou use o id de uma das pizzas"
                  },
                  name: {
                    type: Type.STRING,
                    description: "O nome limpo correspondente ao cardápio"
                  },
                  size: {
                    type: Type.STRING,
                    description: "Exclusivo para pizza_multi: '30cm' ou '40cm'"
                  },
                  flavors: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: "Array de IDs das pizzas que compõem os sabores (ex: ['p_calabresa', 'p_frango_catupiry']) se for pizza_multi"
                  },
                  selectedBorderId: {
                    type: Type.STRING,
                    description: "ID oficial da borda do cardápio de bordas, ex: 'b_catupiry' ou 'b0' se não houver"
                  },
                  quantity: {
                    type: Type.INTEGER,
                    description: "Quantidade do item. Padrão 1"
                  },
                  observations: {
                    type: Type.STRING,
                    description: "Observações específicas para o preparo deste item (ex: 'sem cebola')"
                  }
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
    res.json(parsedResponse);
  } catch (error: any) {
    console.error("Erro ao chamar a API Gemini:", error);
    res.status(500).json({ error: "Erro interno ao processar o áudio/texto do pedido.", details: error.message });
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
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startWeb();
