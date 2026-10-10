/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Category, MenuItem, Border, Coupon, NeighborhoodFee, Ingredient, formatPizzaName, getFixedPizzaFlavorType, isDrinkItem, isPizzaItem } from "./types";

export const DEFAULT_PIZZA_CATEGORY_PRICES = {
  promocional30cm: 41.90,
  promocional40cm: 49.90,
  tradicional30cm: 46.90,
  tradicional40cm: 54.90,
  especial30cm: 58.90,
  especial40cm: 73.90
};

export const DEFAULT_CATEGORIES: Category[] = [
  { id: "cat_salgada", name: "Pizzas Salgadas", type: "pizza", isAvailable: true },
  { id: "cat_doce", name: "Pizzas Doces", type: "pizza", isAvailable: true },
  { id: "cat_combos", name: "🔥 COMBOS E PROMOS", type: "outros", isAvailable: true },
  { id: "cat_refri", name: "Refrigerantes", type: "bebida", isAvailable: true },
  { id: "cat_cerveja", name: "Cervejas", type: "bebida", isAvailable: true },
  { id: "cat_suco", name: "Sucos em Lata", type: "bebida", isAvailable: true }
];

const DEFAULT_MENU_ITEMS_RAW: MenuItem[] = [
  {
    id: "combo_pizza_refri_2l",
    name: "Combo Pizza calabresa 40cm + Refrigerante 2L",
    description: "Pizza 40 cm de calabresa cortada em 12 fatias + um refri cini do dia",
    price: 59.90,
    categoryId: "cat_combos",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
    allowedSizes: ["40cm"],
    includedSodas: ["d7"],
    allowedFlavorCategories: ["cat_salgada", "cat_doce"]
  },
  {
    id: "p_2_amores",
    name: "2 Amores",
    description: "Deliciosa combinação de chocolate preto e chocolate branco de alta qualidade.",
    price: 39.50,
    categoryId: "cat_doce",
    image: "/pizza_2_amores.jpg",
    isAvailable: true,
  },
  {
    id: "p_3_amores",
    name: "3 Amores",
    description: "Cobertura tripla de chocolate preto premium, chocolate branco belga e generosas colheres de doce de leite cremoso cozido.",
    price: 45.00,
    categoryId: "cat_doce",
    image: "https://images.unsplash.com/photo-1613564834361-9436948817d1?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_4_queijos",
    name: "4 Queijos",
    description: "Combinação deliciosa de quatro queijos nobres selecionados: muçarela cremosa, provolone defumado, gorgonzola italiano e legítimo Catupiry.",
    price: 46.50,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1534308983496-4fabb1a015ee?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_alho",
    name: "Alho",
    description: "Molho de tomate especial da casa com muçarela fatiada e generosa cobertura de alho frito crocante no azeite.",
    price: 38.00,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_azeitona",
    name: "Azeitona",
    description: "Molho de tomate especial, muçarela, generosas azeitonas pretas inteiras, orégano fatiado e azeite extra virgem.",
    price: 37.00,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_bacon",
    name: "Bacon",
    description: "Molho de tomate artesanal, muçarela derretida e cobertura de bacon fatiado crocante sequinho.",
    price: 42.90,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_bacon_cheddar_catupiry",
    name: "Bacon Cheddar e Catupiry",
    description: "Combinação imbatível de bacon defumado crocante, cheddar importado cremoso e requeijão Catupiry original.",
    price: 46.50,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1534308983496-4fabb1a015ee?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_bacon_crocante",
    name: "BACON CROCANTE",
    description: "Muçarela de alta qualidade coberta por cubos generosos de bacon assados até ficarem perfeitamente dourados e crocantes.",
    price: 43.90,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_bacom_milho",
    name: "Bacon Milho",
    description: "Deliciosa combinação de cubos de bacon dourados com milho verde macio e muçarela selecionada.",
    price: 41.90,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_banana_canela",
    name: "Banana com Canela",
    description: "Base doce coberta com fatias finas de banana prata selecionada, açúcar refinado e canela em pó salpicada.",
    price: 39.00,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1613564834361-9436948817d1?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_choconana",
    name: "Choconana",
    description: "Incrível combinação de chocolate ao leite cremoso coberto com deliciosas fatias de banana fresca.",
    price: 41.90,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1613564834361-9436948817d1?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_beijinho",
    name: "Beijinho",
    description: "Creme doce gourmet e coco ralado úmido ralado fino com doce de leite e cereja decorativa premium.",
    price: 40.00,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1613564834361-9436948817d1?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_bolonhesa",
    name: "Bolonhesa",
    description: "Molho rústico de carne moída selecionada refogada por horas com temperos especiais e muçarela gratinada.",
    price: 45.90,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_brigadeiro",
    name: "Brigadeiro",
    description: "Cremosa cobertura de brigadeiro de panela artesanal feito com chocolate 50% cacau e granulado belga.",
    price: 41.50,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1613564834361-9436948817d1?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_brocolis_alho_catupiry",
    name: "Brocolis Alho e Catupiry",
    description: "Brócolis frescos selecionados refogados no azeite de alho, queijo muçarela e catupiry original.",
    price: 44.00,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1534308983496-4fabb1a015ee?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_brocolis_bacom_catupiry",
    name: "Brocolis Bacon e Catupiry",
    description: "Brócolis temperados ao dente, catupiry cremoso original e tiras de bacon crocante no topo.",
    price: 45.90,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1534308983496-4fabb1a015ee?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_calabresa",
    name: "Calabresa",
    description: "Fatias finas de calabresa defumada artesanal selecionada, cebola sob medida, azeitonas pretas picadas e orégano.",
    price: 41.90,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_calabresa_acebolada",
    name: "Calabresa Acebolada",
    description: "Clássica calabresa defumada fatiada farta sob porção generosa de cebolas roxas frescas refogadas.",
    price: 40.90,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_calabresa_cheddar",
    name: "CALABRESA CHEDDAR",
    description: "Calabresa fatiada crocante temperada com deliciosa cobertura de cheddar de sabor marcante americano.",
    price: 44.50,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_catubresa",
    name: "Catubresa",
    description: "A união dos sonhos: calabresa defumada fatiada de alta qualidade com o legítimo requeijão Catupiry.",
    price: 44.90,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_catupiry",
    name: "Catupiry",
    description: "Molho de tomate artesanal rústico coberto em abundância pelo legítimo requeijão Catupiry cremoso.",
    price: 41.00,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_cheddar",
    name: "CALABRESA CHEDDAR",
    description: "Base cremosa de queijo Cheddar especial derretido no forno com orégano e tomate fatiado.",
    price: 41.00,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_chocolate_branco",
    name: "Chocolate Branco",
    description: "Massa doce coberta com ganache suave de chocolate branco belga e lascas de chocolate marfim.",
    price: 41.90,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1613564834361-9436948817d1?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_chocolate_preto",
    name: "Chocolate Preto",
    description: "Creme rico de chocolate ao leite gourmet bem cremoso com granulado fino por cima.",
    price: 41.90,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1613564834361-9436948817d1?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_confete",
    name: "Confete",
    description: "Chocolate ao leite suave coberto com confeitos coloridos M&Ms super crocantes que as crianças adoram.",
    price: 42.50,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1613564834361-9436948817d1?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_doce_leite",
    name: "Doce de Leite",
    description: "Delicioso doce de leite de fazenda artesanal cozido, cremoso e com bordas levemente douradas no forno.",
    price: 40.00,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1613564834361-9436948817d1?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_fraldinha_provolone",
    name: "Fraldinha com Provolone",
    description: "Fraldinha desfiada premium temperada na cerveja, queijo muçarela e provolone defumado gratinado.",
    price: 48.90,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_fraldinha_mostarda",
    name: "Fraldinha na Mostarda",
    description: "Iscas macias de fraldinha grelhada ao molho de mostarda escura artesanal Dijon sobre queijo derretido.",
    price: 48.90,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_frango",
    name: "Frango",
    description: "Peito de frango selecionado desfiado temperado com ervas do chef e queijo muçarela cremoso.",
    price: 41.00,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_frango_acebolado",
    name: "Frango Acebolado",
    description: "Frango desfiado temperado refogado com rodelas finas de cebola roxa fresca no forno.",
    price: 42.00,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_frango_catupiry",
    name: "Frango Catupiry",
    description: "O queridinho do Brasil: frango desfiado suculento com farta porção do legítimo requeijão Catupiry.",
    price: 44.90,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_frango_cheddar",
    name: "Frango Cheddar",
    description: "Suculento peito de frango desfiado com uma cobertura cremosa de queijo cheddar de altíssima qualidade.",
    price: 44.50,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_frango_milho",
    name: "Frango Milho",
    description: "Combinação suave e deliciosa de peito de frango temperado com grãos de milho verde crocantes.",
    price: 42.90,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_frescor_verao",
    name: "Frescor de Verão",
    description: "Queijo minas frescal rústico, finas rodelas de tomate cereja, rúcula fresca colhida e azeite de oliva.",
    price: 43.50,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_largo_ordem",
    name: "Largo da Ordem",
    description: "Homenagem ao centro histórico: muçarela, linguiça Blumenau artesanal fatiada, cebolinha frespa e mostarda preta.",
    price: 46.90,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_lombo",
    name: "Lombo",
    description: "Lombo canadense fatiado selecionado curado, molho de tomate caseiro e cobertura de muçarela rústica.",
    price: 42.50,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_lombo_acebolado",
    name: "Lombo Acebolado",
    description: "Deliciosas fatias de lombo canadense com cebola roxa macia refogada no vapor do forno a lenha.",
    price: 43.50,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_lombo_catupiry",
    name: "LOMBO CATUPIRY",
    description: "Lombo canadense de primeiríssima qualidade fatiado, com requintada cobertura de queijo Catupiry original.",
    price: 45.50,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_lombo_cheddar",
    name: "LOMBO CHEDDAR",
    description: "Lombo canadense curado magro fatiado com cobertura generosa de queijo cheddar picante cremoso.",
    price: 45.50,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_marguerita",
    name: "Marguerita",
    description: "A tradicional italiana: molho de tomate, muçarela, rodelas de tomate fresco, manjericão colhido na hora e azeite.",
    price: 38.00,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_milho",
    name: "Milho",
    description: "Molho de tomate especial da casa com queijo muçarela e milho verde macio e salpicado com orégano.",
    price: 36.50,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_mussacrante",
    name: "Mussacrante",
    description: "Sabor exclusivo Pizza Bar Curitiba: muçarela selada dourada com crocantes cubos de bacon e batata palha fina.",
    price: 45.00,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_mussarela",
    name: "Mussarela",
    description: "A rainha das pizzarias: queijo muçarela duplo derretido de alta qualidade sobre molho artesanal e azeitona.",
    price: 36.00,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_nachos",
    name: "Nachos",
    description: "Carne moída tex-mex condimentada ao cheddar com nachos crocantes salpicados após assar.",
    price: 47.90,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_napolitana",
    name: "Napolitana",
    description: "Muçarela de alta fusão, fatias de tomate fresco da estação, queijo parmesão ralado na hora e molho rústico.",
    price: 38.90,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_palmito",
    name: "Palmito",
    description: "Molho do chef, queijo muçarela derretido e pedaços nobres e macios de palmito pupunha selecionado.",
    price: 44.90,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_pacoca",
    name: "Paçoca",
    description: "Doce de leite cremoso suave coberto com paçoca de amendoim esfarelada e caramelizada.",
    price: 39.50,
    categoryId: "cat_doce",
    image: "https://images.unsplash.com/photo-1613564834361-9436948817d1?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_paulista",
    name: "Paulista",
    description: "Molho de tomate caseiro, muçarela derretida, milho verde e ervilhas frescas com catupiry.",
    price: 42.00,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_piza_bar",
    name: "Pizza Bar",
    description: "Exclusiva receita da casa: muçarela rústica, rúcula fresca desidratada e tomate seco premium.",
    price: 46.50,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_portuguesa",
    name: "Portuguesa",
    description: "Completa e farta: muçarela rústica, presunto magro cozido, ovos cozidos ralados, ervilhas, cebola roxa e azeite.",
    price: 43.90,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_presunto",
    name: "Presunto",
    description: "Molho artesanal fresco coberto com camadas de presunto magro cozido e queijo muçarela gratinado.",
    price: 38.00,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_prestigio",
    name: "Prestigio",
    description: "Base cremosa de chocolate gourmet com flocos de coco ralado doce umedecidos.",
    price: 41.50,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1613564834361-9436948817d1?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_provolone",
    name: "Provolone",
    description: "Fatias nobres de queijo provolone defumado na lenha sobre base de muçarela e molho de tomate.",
    price: 44.00,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_sao_francisco",
    name: "Sao Francisco",
    description: "Em homenagem à icônica praça: muçarela, escarola fresca, alho frito, bacon sequinho e provolone fatiado.",
    price: 45.90,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_sensacao",
    name: "Sensação",
    description: "Ganache quente de chocolate ao leite com morango fatiado fresco coroado por calda de morango.",
    price: 42.90,
    categoryId: "cat_doce",
    image: "https://images.unsplash.com/photo-1613564834361-9436948817d1?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_strogonoff_carne",
    name: "STROFONOFF DE CARNE",
    description: "Iscas macias de alcatra no molho cremoso rústico de strogonoff champignon cobertas com batata palha fina.",
    price: 48.00,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_strogonoff_frango",
    name: "Strogonoff Frango",
    description: "Pedaços suculentos de peito de frango grelhado no molho de creme de leite com champignon e batata palha.",
    price: 46.00,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_trajano_reis",
    name: "Trajano Reis",
    description: "Sabor boêmio marcante: muçarela dupla, pepperoni fatiado picante farto e anéis de pimentão doce amarelo.",
    price: 46.90,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_tudao",
    name: "Tudão",
    description: "A pizza monstro: muçarela, calabresa fatiada, presunto picado, frango desfiado, bacon crocante, milho, ovo e cebola.",
    price: 49.90,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "p_vegetariana",
    name: "Vegetariana",
    description: "Opção saudável rica: escarola refogada no azeite de alho, palmitos tenros fatiados, tomate cereja e milho.",
    price: 44.00,
    categoryId: "cat_salgada",
    image: "https://images.unsplash.com/photo-1534308983496-4fabb1a015ee?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "d1",
    name: "Cerveja Heineken Long Neck 330ml",
    description: "Cerveja premium lager importada super gelada de sabor limpo e refrescante.",
    price: 9.50,
    categoryId: "cat_cerveja",
    image: "https://images.unsplash.com/photo-1608270176051-14ca5099450b?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "d2",
    name: "Cerveja Brahma Duplo Malte Lata 350ml",
    description: "Lager puro malte de puro sabor, servida trincando de gelada.",
    price: 6.90,
    categoryId: "cat_cerveja",
    image: "https://images.unsplash.com/photo-1563227812-0ea4c22e6cc8?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "pepsi_lata_350ml",
    name: "PEPSI LATA 350ML",
    description: "Refrigerante de cola lata 350ml bem gelado.",
    price: 6.00,
    deliveryPrice: 6.00,
    categoryId: "cat_refri",
    image: "https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "guarana_lata_350ml",
    name: "GUARANA ANTARCTICA LATA 350ML",
    description: "Refrigerante de guaraná lata 350ml trincando de gelada.",
    price: 6.00,
    deliveryPrice: 6.00,
    categoryId: "cat_refri",
    image: "https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "coca_cola_2l",
    name: "COCA-COLA 2L",
    description: "Refrigerante Coca-Cola original garrafa 2 litros bem gelada.",
    price: 14.00,
    deliveryPrice: 14.00,
    categoryId: "cat_refri",
    image: "https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "guarana_2l",
    name: "GUARANA ANTARCTICA 2L",
    description: "Refrigerante Guaraná Antarctica garrafa 2 litros trincando de gelada.",
    price: 13.00,
    deliveryPrice: 13.00,
    categoryId: "cat_refri",
    image: "https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "coca_cola_lata",
    name: "COCA-COLA LATA 350ML",
    description: "Refrigerante Coca-Cola lata 350ml trincando de gelada.",
    price: 6.00,
    deliveryPrice: 6.00,
    categoryId: "cat_refri",
    image: "https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  },
  {
    id: "agua_mineral_500ml",
    name: "ÁGUA MINERAL SEM GÁS 500ML",
    description: "Água mineral natural sem gás garrafinha 500ml bem gelada.",
    price: 4.50,
    deliveryPrice: 4.50,
    categoryId: "cat_refri",
    image: "https://images.unsplash.com/photo-1548839140-29a749e1bc4e?w=500&auto=format&fit=crop&q=80",
    isAvailable: true,
  }
];

export function resolvePizzaImage(name: string, categoryId?: string, currentImage?: string): string {
  // Se o item já possui uma imagem definida pelo usuário (upload base64, blob ou URL externa):
  if (currentImage && typeof currentImage === "string" && currentImage.trim() !== "") {
    const trimmed = currentImage.trim();
    if (trimmed.startsWith("data:") || trimmed.startsWith("blob:") || trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
      return trimmed;
    }
    if (trimmed !== "/pizzabar_logo.webp") {
      return trimmed;
    }
  }

  // Se o item for uma bebida / refrigerante:
  if (isDrinkItem(name, categoryId)) {
    if (currentImage && typeof currentImage === "string" && currentImage.trim() !== "") {
      return currentImage.trim();
    }
    const n = (name || "").toLowerCase();
    if (n.includes("cerveja") || n.includes("chopp") || n.includes("heineken") || n.includes("brahma")) {
      return "https://images.unsplash.com/photo-1608270176051-14ca5099450b?w=500&auto=format&fit=crop&q=80";
    }
    if (n.includes("agua") || n.includes("água")) {
      return "https://images.unsplash.com/photo-1548839140-29a749e1bc4e?w=500&auto=format&fit=crop&q=80";
    }
    // Refrigerante padrão gelado
    return "https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=500&auto=format&fit=crop&q=80";
  }

  // Apenas se NÃO houver imagem ou se for o mock antigo do Unsplash para PIZZAS, aplica o padrão oficial inicial da pizzaria:
  const norm = (name || "").toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[-_ ]/g, " ");

  // 1. 2 Amores / Dois Amores -> Foto original enviada pelo usuário
  if (norm.includes("2 AMORES") || norm.includes("DOIS AMORES") || norm.includes("2AMORES") || norm.includes("DOISAMORES")) {
    return "/pizza_2_amores.jpg";
  }

  // 2. Calabresa Acebolada -> Foto enviada pelo usuário
  if (norm.includes("CALABRESA ACEBOLADA") || norm.includes("ACEBOLADA")) {
    return "/pizza_calabresa_acebolada.jpg";
  }

  // 3. Alho -> Foto enviada pelo usuário
  if (norm.includes("ALHO") && !norm.includes("PALMITO")) {
    return "/pizza_alho.jpg";
  }

  // 4. Calabresa -> Foto enviada pelo usuário
  if (norm.includes("CALABRESA")) {
    return "/pizza_calabresa.jpg";
  }

  // 5. Marguerita -> Foto enviada pelo usuário
  if (norm.includes("MARGUERITA") || norm.includes("MARGHERITA")) {
    return "/pizza_marguerita.jpg";
  }

  // 6. 4 Queijos / Quatro Queijos -> Foto enviada pelo usuário
  if (norm.includes("4 QUEIJOS") || norm.includes("QUATRO QUEIJOS") || norm.includes("CINCO QUEIJOS")) {
    return "/pizza_quatro_queijos.jpg";
  }

  // 7. Bacon -> Foto enviada pelo usuário
  if (norm.includes("BACON")) {
    return "/pizza_bacon.jpg";
  }

  // Demais pizzas e produtos: Foto oficial da Logo Pizza Bar!
  return "/pizzabar_logo.webp";
}

export const DEFAULT_MENU_ITEMS: MenuItem[] = DEFAULT_MENU_ITEMS_RAW.map(item => {
  const image = resolvePizzaImage(item.name, item.categoryId, item.image);
  if (item.categoryId === "cat_salgada" || item.categoryId === "cat_doce") {
    const name = formatPizzaName(item.name);
    const flavorType = getFixedPizzaFlavorType(item.name);
    let p30 = 46.90;
    let p40 = 54.90;
    if (flavorType === "promocional") {
      p30 = 41.90;
      p40 = 49.90;
    } else if (flavorType === "especial") {
      p30 = 58.90;
      p40 = 73.90;
    }
    return {
      ...item,
      name,
      image,
      flavorType,
      price: p30, // Menor valor da pizza (A partir de 30cm)
      price30cm: p30,
      price40cm: p40,
      deliveryPrice: p30,
      deliveryPrice30cm: p30,
      deliveryPrice40cm: p40
    };
  }
  return { ...item, image };
});

export const DEFAULT_BORDERS: Border[] = [
  { id: "b0", name: "Sem Borda Recheada", price: 0.00, isAvailable: true, price30cm: 0.00, price40cm: 0.00 },
  { id: "b_catupiry", name: "borda de catupiry", price: 12.00, isAvailable: true, price30cm: 12.00, price40cm: 15.00 },
  { id: "b_cheddar", name: "borda cheddar", price: 12.00, isAvailable: true, price30cm: 12.00, price40cm: 15.00 },
  { id: "b_choc_branco", name: "borda chocolate branco", price: 13.00, isAvailable: true, price30cm: 13.00, price40cm: 16.00 },
  { id: "b_choc_preto", name: "borda chocolate preto", price: 13.00, isAvailable: true, price30cm: 13.00, price40cm: 16.00 }
];

export const DEFAULT_COUPONS: Coupon[] = [
  {
    code: "PIZZA10",
    discountType: "fixed",
    value: 10,
    isActive: true,
    description: "Desconto de R$ 10,00 em pedidos a partir de R$ 45,00",
    minOrderValue: 45
  },
  {
    code: "PIZZA15",
    discountType: "fixed",
    value: 15,
    isActive: true,
    description: "Desconto de R$ 15,00 em pedidos a partir de R$ 60,00",
    minOrderValue: 60
  },
  {
    code: "PIZZA20",
    discountType: "fixed",
    value: 20,
    isActive: true,
    description: "Desconto de R$ 20,00 em pedidos a partir de R$ 75,00",
    minOrderValue: 75
  }
];

export const DEFAULT_NEIGHBORHOODS: NeighborhoodFee[] = [
  { name: "São Francisco", fee: 0.00, deliveryTime: "20-30 min", isActive: true, distanceKm: 0.5 },
  { name: "Centro", fee: 0.00, deliveryTime: "25-35 min", isActive: true, distanceKm: 1.5 },
  { name: "Centro Histórico", fee: 0.00, deliveryTime: "20-30 min", isActive: true, distanceKm: 0.8 },
  { name: "Mercês", fee: 5.00, deliveryTime: "25-35 min", isActive: true, distanceKm: 2.0 },
  { name: "Batel", fee: 6.00, deliveryTime: "30-40 min", isActive: true, distanceKm: 2.8 },
  { name: "Água Verde", fee: 7.00, deliveryTime: "35-45 min", isActive: true, distanceKm: 3.5 },
  { name: "Portão", fee: 8.50, deliveryTime: "40-50 min", isActive: true, distanceKm: 5.2 },
  { name: "Jardim Botânico", fee: 7.55, deliveryTime: "30-45 min", isActive: true, distanceKm: 4.1 },
  { name: "Cabral", fee: 8.00, deliveryTime: "35-45 min", isActive: true, distanceKm: 4.5 },
  { name: "Santa Felicidade", fee: 12.00, deliveryTime: "45-60 min", isActive: true, distanceKm: 7.5 },
  { name: "Bairro Alto", fee: 10.00, deliveryTime: "40-55 min", isActive: true, distanceKm: 6.8 },
  { name: "Vila Nova", fee: 9.00, deliveryTime: "35-50 min", isActive: true, distanceKm: 5.9 },
  { name: "Jardim América", fee: 11.00, deliveryTime: "45-60 min", isActive: true, distanceKm: 7.2 },
  { name: "Vista Alegre", fee: 8.00, deliveryTime: "30-45 min", isActive: true, distanceKm: 3.0 },
  { name: "Retirada no Balcão", fee: 0.00, deliveryTime: "15-25 min", isActive: true, distanceKm: 0.0 }
];

export const DEFAULT_INGREDIENTS: Ingredient[] = [
  { id: "tomate", name: "Tomate", isAvailable: true },
  { id: "queijo_mussarela", name: "Queijo Mussarela", isAvailable: true },
  { id: "oregano", name: "Orégano", isAvailable: true },
  { id: "manjericao", name: "Manjericão", isAvailable: true },
  { id: "calabresa", name: "Calabresa", isAvailable: true },
  { id: "frango", name: "Frango", isAvailable: true },
  { id: "bacon", name: "Bacon", isAvailable: true },
  { id: "catupiry", name: "Catupiry", isAvailable: true },
  { id: "presunto", name: "Presunto", isAvailable: true },
  { id: "palmito", name: "Palmito", isAvailable: true },
  { id: "cebola", name: "Cebola", isAvailable: true },
  { id: "milho", name: "Milho", isAvailable: true }
];
