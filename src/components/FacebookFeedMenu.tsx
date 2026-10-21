import React, { useState, useEffect, useMemo } from "react";
import { 
  ThumbsUp, 
  MessageSquare, 
  Share2, 
  ShoppingCart, 
  Pizza, 
  Heart, 
  MoreHorizontal, 
  Sparkles, 
  Send, 
  CheckCircle2, 
  Flame, 
  Star,
  Check,
  Search,
  MessageCircle,
  X,
  Image as ImageIcon
} from "lucide-react";
import { MenuItem, Category, getFixedPizzaFlavorType, isDrinkItem, isComboItem, isPizzaItem, isSweetPizzaName } from "../types";

interface FacebookFeedMenuProps {
  menuItems: MenuItem[];
  categories: Category[];
  onQuickAddSingle: (item: MenuItem) => void;
  formatDisplayName: (name: string, categoryId?: string) => string;
  isNoImageProduct: (name: string, id: string) => boolean;
  playSound: (type: "error" | "click" | "new-order" | "message-beep" | "status-change" | "print-beep") => void;
  onOpenCart?: () => void;
  cartCount?: number;
  pizzaCategoryPrices?: any;
}

interface FeedComment {
  id: string;
  author: string;
  avatarColor: string;
  text: string;
  time: string;
  likes: number;
  userLiked?: boolean;
}

// Realistic baseline customer reviews tailored to Curitiba pizza lovers
const INITIAL_COMMENTS_POOL: Record<string, FeedComment[]> = {
  default: [
    {
      id: "c_1",
      author: "Camila Rocha",
      avatarColor: "bg-pink-500",
      text: "Pedimos ontem à noite e estava simplesmente maravilhosa! Chegou super quentinha e muito recheada! 😋",
      time: "Há 45 min",
      likes: 6
    },
    {
      id: "c_2",
      author: "Rodrigo Mendes",
      avatarColor: "bg-blue-600",
      text: "A massa é no ponto perfeito, bem crocante na borda e fininha. Melhor custo-benefício de Curitiba!",
      time: "Há 2 horas",
      likes: 4
    }
  ],
  calabresa: [
    {
      id: "cal_1",
      author: "Lucas Ferreira",
      avatarColor: "bg-emerald-600",
      text: "A calabresa é de primeira, bem sequinha e fatiada no capricho. Com requeijão na borda fica imbativel!",
      time: "Há 30 min",
      likes: 9
    },
    {
      id: "cal_2",
      author: "Mariana Souza",
      avatarColor: "bg-purple-600",
      text: "Minha favorita de sempre aqui em casa. Não sobra nem a borda! 🍕❤️",
      time: "Há 3 horas",
      likes: 7
    }
  ],
  frango: [
    {
      id: "fr_1",
      author: "Beatriz Lima",
      avatarColor: "bg-amber-600",
      text: "Frango desfiado bem temperadinho e o requeijão é cremoso de verdade, nada de gordura vegetal! Nota 10!",
      time: "Há 1 hora",
      likes: 12
    },
    {
      id: "fr_2",
      author: "Thiago Ramos",
      avatarColor: "bg-cyan-600",
      text: "Super recomendo com a borda de catupiry. Chega estalando de quente!",
      time: "Há 4 horas",
      likes: 5
    }
  ],
  doce: [
    {
      id: "dc_1",
      author: "Juliana Becker",
      avatarColor: "bg-rose-500",
      text: "A sobremesa perfeita! O chocolate derrete na boca e a massa não fica enjoativa. Peço em todo pedido!",
      time: "Há 20 min",
      likes: 15
    },
    {
      id: "dc_2",
      author: "Felipe Nogueira",
      avatarColor: "bg-indigo-600",
      text: "Sensacional! As crianças aqui em casa brigam pelo último pedaço haha 🍫",
      time: "Há 2 horas",
      likes: 8
    }
  ]
};

export default function FacebookFeedMenu({
  menuItems,
  categories,
  onQuickAddSingle,
  formatDisplayName,
  isNoImageProduct,
  playSound,
  onOpenCart,
  cartCount = 0,
  pizzaCategoryPrices
}: FacebookFeedMenuProps) {
  // Feed search and category filter
  const [feedCategoryFilter, setFeedCategoryFilter] = useState<string>("all");
  const [feedSearchTerm, setFeedSearchTerm] = useState<string>("");
  const [openMenuPostId, setOpenMenuPostId] = useState<string | null>(null);

  // Persistent likes state { [itemId]: { count: number, userLiked: boolean } }
  const [feedLikes, setFeedLikes] = useState<Record<string, { count: number; userLiked: boolean }>>(() => {
    try {
      const saved = localStorage.getItem("pizza_feed_likes_v1");
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return {};
  });

  // Persistent comments state { [itemId]: FeedComment[] }
  const [feedComments, setFeedComments] = useState<Record<string, FeedComment[]>>(() => {
    try {
      const saved = localStorage.getItem("pizza_feed_comments_v1");
      if (saved) return JSON.parse(saved);
    } catch (e) {}
    return {};
  });

  // Active open comment accordion for a post
  const [expandedCommentPostId, setExpandedCommentPostId] = useState<string | null>(null);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [userName, setUserName] = useState(() => localStorage.getItem("pizza_client_name") || "");
  const [heartBurstPostId, setHeartBurstPostId] = useState<string | null>(null);
  const [copyToast, setCopyToast] = useState<string | null>(null);

  // Synchronize likes to localStorage
  useEffect(() => {
    try {
      localStorage.setItem("pizza_feed_likes_v1", JSON.stringify(feedLikes));
    } catch (e) {}
  }, [feedLikes]);

  // Synchronize comments to localStorage
  useEffect(() => {
    try {
      localStorage.setItem("pizza_feed_comments_v1", JSON.stringify(feedComments));
    } catch (e) {}
  }, [feedComments]);

  // Pre-seed pseudo-random realistic like counts and comments per item based on ID
  const getItemMetrics = (item: MenuItem) => {
    const hash = (item.id || item.name).split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const defaultLikesCount = 45 + (hash % 110);
    const currentLike = feedLikes[item.id] || { count: defaultLikesCount, userLiked: false };

    // Resolve comments
    let comments = feedComments[item.id];
    if (!comments) {
      const norm = item.name.toLowerCase();
      if (norm.includes("calabresa")) {
        comments = INITIAL_COMMENTS_POOL.calabresa;
      } else if (norm.includes("frango")) {
        comments = INITIAL_COMMENTS_POOL.frango;
      } else if (norm.includes("chocolate") || norm.includes("doce") || norm.includes("banana") || item.categoryId === "cat_doce") {
        comments = INITIAL_COMMENTS_POOL.doce;
      } else {
        comments = INITIAL_COMMENTS_POOL.default;
      }
    }

    const sharesCount = 12 + (hash % 25);

    return {
      likesCount: currentLike.count,
      userLiked: currentLike.userLiked,
      comments,
      sharesCount
    };
  };

  const handleToggleLike = (item: MenuItem) => {
    playSound("click");
    setFeedLikes(prev => {
      const hash = (item.id || item.name).split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
      const current = prev[item.id] || { count: 45 + (hash % 110), userLiked: false };
      const nextUserLiked = !current.userLiked;
      const nextCount = nextUserLiked ? current.count + 1 : Math.max(0, current.count - 1);
      return {
        ...prev,
        [item.id]: {
          count: nextCount,
          userLiked: nextUserLiked
        }
      };
    });
  };

  // Double tap heart on image
  const handleDoubleTapPhoto = (item: MenuItem) => {
    setHeartBurstPostId(item.id);
    setTimeout(() => setHeartBurstPostId(null), 900);
    
    // Ensure like is on
    setFeedLikes(prev => {
      const hash = (item.id || item.name).split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
      const current = prev[item.id] || { count: 45 + (hash % 110), userLiked: false };
      if (!current.userLiked) {
        playSound("click");
        return {
          ...prev,
          [item.id]: { count: current.count + 1, userLiked: true }
        };
      }
      return prev;
    });
  };

  const handleShare = async (item: MenuItem) => {
    playSound("click");
    const title = formatDisplayName(item.name, item.categoryId);
    const text = `🍕 Olha essa delícia da Pizza Bar Curitiba: *${title}*! Dá água na boca só de olhar. Peça no site agora!`;
    const url = window.location.href;

    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (e) {}
    }

    // WhatsApp fallback share
    const whatsappUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(`${text}\n${url}`)}`;
    window.open(whatsappUrl, "_blank");

    // Show toast feedback
    setCopyToast(`Link de ${title} pronto para compartilhar!`);
    setTimeout(() => setCopyToast(null), 3500);
  };

  const handleAddComment = (itemId: string) => {
    const draft = (commentDrafts[itemId] || "").trim();
    if (!draft) return;

    playSound("click");
    const authorName = userName.trim() || "Cliente Pizza Bar";
    const newComment: FeedComment = {
      id: "usr_" + Date.now().toString(),
      author: authorName,
      avatarColor: "bg-red-600",
      text: draft,
      time: "Agora mesmo",
      likes: 1,
      userLiked: true
    };

    setFeedComments(prev => {
      const existing = prev[itemId] || INITIAL_COMMENTS_POOL.default;
      return {
        ...prev,
        [itemId]: [newComment, ...existing]
      };
    });

    setCommentDrafts(prev => ({ ...prev, [itemId]: "" }));
  };

  const handleToggleCommentLike = (itemId: string, commentId: string) => {
    playSound("click");
    setFeedComments(prev => {
      const currentList = prev[itemId] || INITIAL_COMMENTS_POOL.default;
      const updated = currentList.map(c => {
        if (c.id === commentId) {
          const userLiked = !c.userLiked;
          return {
            ...c,
            userLiked,
            likes: userLiked ? c.likes + 1 : Math.max(0, c.likes - 1)
          };
        }
        return c;
      });
      return {
        ...prev,
        [itemId]: updated
      };
    });
  };

  // Filtered pizzas and items for the feed
  const displayFeedItems = useMemo(() => {
    let list = menuItems.filter(item => {
      if (item.isAvailable === false) return false;
      return true;
    });

    // Category filter
    if (feedCategoryFilter !== "all") {
      const selectedCat = categories.find(c => c.id.toLowerCase() === feedCategoryFilter.toLowerCase() || c.name.toLowerCase() === feedCategoryFilter.toLowerCase());
      list = list.filter(item => {
        if (feedCategoryFilter === "pizza") {
          return isPizzaItem(item, categories);
        }
        if (feedCategoryFilter === "cat_salgada") {
          return isPizzaItem(item, categories) && !isSweetPizzaName(item.name);
        }
        if (feedCategoryFilter === "cat_doce") {
          return isPizzaItem(item, categories) && isSweetPizzaName(item.name);
        }
        if (feedCategoryFilter === "cat_combos") {
          return isComboItem(item);
        }

        const normFilter = feedCategoryFilter.toLowerCase();
        const selectedIsBebida = normFilter === "cat_refri" ||
                                 normFilter === "cat_cerveja" ||
                                 normFilter === "cat_suco" ||
                                 normFilter === "cat_sucos" ||
                                 normFilter.includes("refri") ||
                                 normFilter.includes("bebida") ||
                                 (selectedCat && (selectedCat.type === "bebida" || selectedCat.name.toLowerCase().includes("refrigerante") || selectedCat.name.toLowerCase().includes("bebida") || selectedCat.name.toLowerCase().includes("cerveja") || selectedCat.name.toLowerCase().includes("suco")));

        if (selectedIsBebida) {
          // MUST BE A DRINK - NEVER MATCH PIZZAS!
          if (!isDrinkItem(item.name, item.categoryId, categories)) return false;

          const cat = categories.find(c => c.id.toLowerCase() === (item.categoryId || "").toLowerCase());
          const nameLower = (item.name || "").toLowerCase();
          const isBeer = (cat && (cat.name.toLowerCase().includes("cerveja") || cat.name.toLowerCase().includes("chopp"))) || nameLower.includes("cerveja") || nameLower.includes("heineken") || nameLower.includes("brahma") || nameLower.includes("skol") || nameLower.includes("amstel");
          const isJuice = (cat && cat.name.toLowerCase().includes("suco")) || (nameLower.includes("suco") && !nameLower.includes("refri"));

          const targetName = (selectedCat?.name || feedCategoryFilter).toLowerCase();
          if (targetName.includes("cerveja")) return isBeer;
          if (targetName.includes("suco")) return isJuice;
          // Refrigerantes / Bebidas geral
          return !isBeer && !isJuice;
        }

        const itemCatId = (item.categoryId || "").toLowerCase();
        const cat = categories.find(c => c.id.toLowerCase() === itemCatId);

        return (
          itemCatId === normFilter ||
          (cat && cat.id.toLowerCase() === normFilter) ||
          (cat && cat.name.toLowerCase() === normFilter) ||
          (selectedCat && itemCatId === selectedCat.id.toLowerCase()) ||
          (selectedCat && cat && cat.id.toLowerCase() === selectedCat.id.toLowerCase())
        );
      });
    }

    // Search term
    if (feedSearchTerm.trim()) {
      const term = feedSearchTerm.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      list = list.filter(item => {
        const name = (item.name || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        const desc = (item.description || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        return name.includes(term) || desc.includes(term);
      });
    }

    return list;
  }, [menuItems, feedCategoryFilter, feedSearchTerm, categories]);

  return (
    <div className="max-w-2xl mx-auto space-y-4 pb-12 animate-fade-in font-sans">
      {/* Toast Alert */}
      {copyToast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white text-xs font-bold px-4 py-2.5 rounded-full shadow-2xl flex items-center gap-2 border border-slate-700 animate-bounce">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{copyToast}</span>
        </div>
      )}

      {/* AVISO DE CARDÁPIO EXPERIMENTAL (EM FASE DE TESTES) */}
      <div className="bg-amber-50 border border-amber-300 rounded-2xl p-3 text-amber-950 shadow-xs flex items-center gap-3 text-left">
        <div className="w-9 h-9 rounded-xl bg-amber-200/90 flex items-center justify-center text-amber-800 font-black text-lg shrink-0">
          ⚠️
        </div>
        <div className="flex-1 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-black text-amber-900 uppercase tracking-wide">Cardápio Experimental</span>
            <span className="bg-amber-200 text-amber-800 text-[9.5px] font-black px-2 py-0.5 rounded-full uppercase">Em fase de testes</span>
          </div>
          <p className="text-[11px] text-amber-900 font-semibold mt-0.5 leading-snug">
            Este é o novo formato interativo em estilo Feed Social. Você pode curtir, comentar e fazer pedidos rápidos!
          </p>
        </div>
      </div>

      {/* Stories Carousel (Estilo Facebook Stories) */}
      <div className="bg-white rounded-2xl p-3 border border-slate-200/80 shadow-xs">
        <div className="flex items-center justify-between mb-2 px-1">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-800">
            <span className="flex h-2 w-2 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-red-600"></span>
            </span>
            <span>Stories do Forno • Fornadas de Hoje</span>
          </div>
          <span className="text-[10px] text-slate-400 font-semibold">Atualizado ao vivo</span>
        </div>

        <div className="flex gap-2.5 overflow-x-auto pb-1 scrollbar-thin">
          {/* Story 1: Pizza Bar Oficial */}
          <div className="shrink-0 w-20 flex flex-col items-center gap-1 group cursor-pointer text-center">
            <div className="w-14 h-14 rounded-full p-0.5 bg-gradient-to-tr from-yellow-400 via-red-500 to-purple-600 shadow-xs transition transform group-hover:scale-105">
              <div className="w-full h-full rounded-full bg-red-600 flex items-center justify-center text-white font-black text-xl border-2 border-white">
                🍕
              </div>
            </div>
            <span className="text-[10px] font-bold text-slate-700 truncate w-full">Pizza Bar</span>
          </div>

          {/* Dynamic stories from highlighted pizzas */}
          {menuItems.slice(0, 6).map((item, idx) => (
            <div 
              key={item.id || idx}
              onClick={() => onQuickAddSingle(item)}
              className="shrink-0 w-20 flex flex-col items-center gap-1 group cursor-pointer text-center"
            >
              <div className="w-14 h-14 rounded-full p-0.5 bg-gradient-to-tr from-amber-400 via-red-600 to-rose-600 shadow-xs transition transform group-hover:scale-105">
                <img 
                  src={item.image || "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=200&auto=format&fit=crop&q=80"} 
                  alt={item.name} 
                  className="w-full h-full rounded-full object-cover border-2 border-white"
                  referrerPolicy="no-referrer"
                />
              </div>
              <span className="text-[10px] font-medium text-slate-600 truncate w-full">{formatDisplayName(item.name, item.categoryId)}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Feed Filters & Search Bar */}
      <div className="bg-white rounded-2xl p-3 border border-slate-200/80 shadow-xs space-y-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input 
            type="text" 
            placeholder="Buscar sabor, recheio ou bebida no feed social..."
            value={feedSearchTerm}
            onChange={(e) => setFeedSearchTerm(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 outline-none focus:border-red-400 focus:bg-white font-medium"
          />
        </div>

        {/* Category Pills - Totalmente sincronizadas com as categorias dinâmicas */}
        <div className="flex gap-1.5 overflow-x-auto pb-0.5 scrollbar-thin text-xs">
          <button
            onClick={() => { playSound("click"); setFeedCategoryFilter("all"); }}
            className={`px-3 py-1 rounded-full font-bold whitespace-nowrap transition cursor-pointer ${
              feedCategoryFilter === "all" ? "bg-red-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            🔥 Todas as Postagens
          </button>
          <button
            onClick={() => { playSound("click"); setFeedCategoryFilter("pizza"); }}
            className={`px-3 py-1 rounded-full font-bold whitespace-nowrap transition cursor-pointer ${
              feedCategoryFilter === "pizza" ? "bg-red-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            🍕 Pizzas
          </button>
          {categories
            .filter(c => c.isAvailable !== false)
            .map(cat => {
              const icon = cat.id === "cat_salgada" 
                ? "🧀" 
                : cat.id === "cat_doce" 
                ? "🍫" 
                : cat.id === "cat_refri" 
                ? "🥤" 
                : cat.id === "cat_cerveja" 
                ? "🍺" 
                : cat.id === "cat_combos" 
                ? "🔥" 
                : "🍽️";
              return (
                <button
                  key={cat.id}
                  onClick={() => { playSound("click"); setFeedCategoryFilter(cat.id); }}
                  className={`px-3 py-1 rounded-full font-bold whitespace-nowrap transition cursor-pointer ${
                    feedCategoryFilter === cat.id ? "bg-red-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {cat.name.startsWith(icon) ? cat.name : `${icon} ${cat.name}`}
                </button>
              );
            })}
        </div>
      </div>

      {/* Empty State */}
      {displayFeedItems.length === 0 && (
        <div className="bg-white rounded-2xl p-8 border border-slate-200 text-center space-y-2">
          <span className="text-4xl">🍕</span>
          <h4 className="font-bold text-slate-800 text-sm">Nenhum post encontrado no feed</h4>
          <p className="text-slate-400 text-xs">Tente buscar por outro termo ou mude a categoria acima.</p>
        </div>
      )}

      {/* Posts Stream */}
      <div className="space-y-4">
        {displayFeedItems.map((item) => {
          const metrics = getItemMetrics(item);
          const isPizza = isPizzaItem(item, categories);
          const isDrink = isDrinkItem(item.name, item.categoryId, categories);
          const isCombo = isComboItem(item);
          const displayName = formatDisplayName(item.name, item.categoryId);
          const isCommentOpen = expandedCommentPostId === item.id;
          const flavorType = item.flavorType || getFixedPizzaFlavorType(item.name);
          let price30 = 46.90;
          let price40 = 54.90;
          if (flavorType === "promocional") {
            price30 = Number(pizzaCategoryPrices?.promocional30cm ?? 41.90);
            price40 = Number(pizzaCategoryPrices?.promocional40cm ?? 49.90);
          } else if (flavorType === "especial") {
            price30 = Number(pizzaCategoryPrices?.especial30cm ?? 58.90);
            price40 = Number(pizzaCategoryPrices?.especial40cm ?? 73.90);
          } else {
            price30 = Number(pizzaCategoryPrices?.tradicional30cm ?? 46.90);
            price40 = Number(pizzaCategoryPrices?.tradicional40cm ?? 54.90);
          }

          const resolvedPrice30 = item.price30cm && item.price30cm > 0 ? item.price30cm : price30;
          const resolvedPrice40 = item.price && item.price > 0 && item.price !== resolvedPrice30 ? item.price : price40;
          const startingPrice = item.priceStartingAt || resolvedPrice30;

          const displayPrice = isPizza
            ? startingPrice
            : ((item.deliveryPrice !== undefined && item.deliveryPrice > 0) ? item.deliveryPrice : item.price);

          return (
            <article 
              key={item.id} 
              className={`bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden transition duration-200 ${item.isAvailable === false ? "opacity-80 bg-slate-50/80" : "hover:shadow-md"}`}
            >
              {/* Status de Disponibilidade Banner */}
              {item.isAvailable === false && (
                <div className="bg-amber-500 text-white font-black text-[11px] py-1 px-3 text-center uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-inner">
                  <span>⏸️</span>
                  <span>Item Pausado / Esgotado no Cardápio</span>
                </div>
              )}

              {/* 1. Header do Post (Padrão Facebook) */}
              <div className="p-3.5 flex items-center justify-between border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <div className="relative">
                    <div className="w-10 h-10 rounded-full bg-red-600 flex items-center justify-center text-white font-black text-lg shadow-sm border border-red-500">
                      {isDrink ? "🥤" : isCombo ? "🔥" : "🍕"}
                    </div>
                    <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 border-2 border-white rounded-full"></span>
                  </div>

                  <div>
                    <div className="flex items-center gap-1.5">
                      <h3 className="font-extrabold text-[13px] text-slate-900 leading-tight">
                        Pizza Bar Curitiba
                      </h3>
                      <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 fill-blue-600 text-white shrink-0" />
                    </div>
                    <div className="flex items-center gap-1.5 text-[10.5px] text-slate-400 font-medium">
                      <span>Publicado hoje</span>
                      <span>•</span>
                      <span>Curitiba, PR</span>
                      <span>•</span>
                      <span>🌎</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <span className={`border text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                    isPizza 
                      ? "bg-red-50 text-red-700 border-red-100" 
                      : isDrink 
                      ? "bg-blue-50 text-blue-700 border-blue-100" 
                      : "bg-amber-50 text-amber-700 border-amber-100"
                  }`}>
                    {isPizza ? (flavorType ? flavorType.toUpperCase() : "PIZZA") : isDrink ? "BEBIDA GELADA" : "COMBO"}
                  </span>

                  <div className="relative">
                    <button 
                      onClick={() => setOpenMenuPostId(openMenuPostId === item.id ? null : item.id)}
                      className="text-slate-400 hover:text-slate-600 p-1 rounded-full cursor-pointer hover:bg-slate-100 transition"
                      title="Opções do Post"
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </button>
                    {openMenuPostId === item.id && (
                      <div className="absolute right-0 top-7 w-48 bg-white border border-slate-200 rounded-xl shadow-xl z-30 py-1.5 animate-scale-in text-xs">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenMenuPostId(null);
                            handleShare(item);
                          }}
                          className="w-full px-3 py-2 text-left hover:bg-slate-50 text-slate-800 font-bold flex items-center gap-2 cursor-pointer transition"
                        >
                          <Share2 className="w-3.5 h-3.5 text-blue-500" />
                          <span>Compartilhar Post</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* 2. Conteúdo e Storytelling do Post */}
              <div className="px-3.5 pt-2.5 pb-2 text-left space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <h2 className="text-base font-black text-slate-950 uppercase tracking-tight flex items-center gap-1.5">
                    <span>{displayName}</span>
                  </h2>
                  {isPizza ? (
                    <div className="text-red-700 font-black text-xs sm:text-sm bg-red-50 border border-red-100 px-2 py-0.5 rounded-lg whitespace-nowrap">
                      A partir de R$ {startingPrice.toFixed(2)}
                    </div>
                  ) : (
                    <div className="text-red-700 font-black text-sm bg-red-50 border border-red-100 px-2 py-0.5 rounded-lg whitespace-nowrap">
                      R$ {Number(displayPrice || 0).toFixed(2)}
                    </div>
                  )}
                </div>

                {!isPizza && (
                  <p className="text-xs text-slate-700 leading-relaxed font-normal">
                    {item.description || (
                      isDrink
                        ? "Bebida refrescante, entregue trincando de gelada para acompanhar perfeitamente o seu pedido!"
                        : "Combo exclusivo com o melhor custo-benefício para compartilhar momentos inesquecíveis!"
                    )}
                  </p>
                )}

                {/* Tags / Destaques com emojis */}
                <div className="flex flex-wrap gap-1.5 pt-1 text-[10px] font-bold text-slate-500">
                  {isPizza ? (
                    <>
                      <span className="bg-slate-100 px-2 py-0.5 rounded-md flex items-center gap-1">
                        <Flame className="w-3 h-3 text-red-500" /> Forno Quente
                      </span>
                      <span className="bg-slate-100 px-2 py-0.5 rounded-md flex items-center gap-1">
                        <Star className="w-3 h-3 text-amber-500" /> 4.9 de Avaliação
                      </span>
                    </>
                  ) : isDrink ? (
                    <>
                      <span className="bg-blue-50 text-blue-700 border border-blue-100 px-2 py-0.5 rounded-md font-extrabold flex items-center gap-1">
                        🧊 Gelada no Ponto
                      </span>
                      <span className="bg-slate-100 px-2 py-0.5 rounded-md flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-blue-500" /> Bebida Oficial
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-md font-extrabold flex items-center gap-1">
                        🔥 Combo Pizza Bar
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* 3. Mídia do Post (Foto com efeito duplo toque para curtir) */}
              {!isNoImageProduct(item.name, item.id) && item.image && (
                <div 
                  className="relative group bg-slate-900 overflow-hidden cursor-pointer select-none"
                  onDoubleClick={() => handleDoubleTapPhoto(item)}
                >
                  <img 
                    src={item.image} 
                    alt={displayName} 
                    className="w-full max-h-[360px] object-cover transition duration-300 group-hover:scale-[1.01]"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      const target = e.currentTarget;
                      if (!target.src.includes("pizzabar_logo")) {
                        target.src = "/pizzabar_logo.webp";
                      }
                    }}
                  />

                  {/* Badge com Informação de Preços na Foto para Pizzas (30cm e 40cm com 'A partir de') */}
                  {isPizza && (
                    <div className="absolute bottom-3 left-3 z-10 pointer-events-none">
                      <div className="bg-black/80 hover:bg-black/90 backdrop-blur-md text-white px-3 py-1.5 rounded-xl border border-white/20 shadow-xl flex items-center gap-2.5 transition">
                        <div className="text-left">
                          <span className="block text-[9.5px] font-black uppercase tracking-wider text-amber-400">
                            A partir de
                          </span>
                          <span className="block text-base sm:text-lg font-black text-white leading-tight">
                            R$ {startingPrice.toFixed(2)}
                          </span>
                        </div>
                        <div className="h-7 w-px bg-white/25" />
                        <div className="text-[10px] sm:text-[11px] font-bold text-slate-200 text-left flex flex-col justify-center leading-tight">
                          <span>30cm • R$ {resolvedPrice30.toFixed(2)}</span>
                          <span>40cm • R$ {resolvedPrice40.toFixed(2)}</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Floating CTA badge on photo */}
                  <div className="absolute top-3 right-3 bg-black/60 backdrop-blur-md text-white px-2.5 py-1 rounded-full text-[10px] font-black border border-white/20 shadow-md flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-yellow-300" /> Pedido Rápido
                  </div>

                  {/* Heart Burst Animation upon double tap */}
                  {heartBurstPostId === item.id && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/25 pointer-events-none animate-ping duration-700">
                      <Heart className="w-24 h-24 text-white fill-red-600 drop-shadow-2xl" />
                    </div>
                  )}
                </div>
              )}

              {/* 4. Barra de Métricas de Engajamento (Estilo Facebook) */}
              <div className="px-3.5 py-2 flex items-center justify-between text-[11px] text-slate-500 border-b border-slate-100 select-none">
                <div className="flex items-center gap-1.5">
                  <div className="flex -space-x-1 items-center">
                    <span className="w-4 h-4 rounded-full bg-blue-600 flex items-center justify-center text-[9px] text-white shadow-xs">
                      👍
                    </span>
                    <span className="w-4 h-4 rounded-full bg-red-500 flex items-center justify-center text-[9px] text-white shadow-xs">
                      ❤️
                    </span>
                  </div>
                  <span className="font-medium text-slate-600">
                    {metrics.likesCount} {metrics.likesCount === 1 ? "pessoa curtiu" : "pessoas curtiram"}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-slate-400 font-medium text-[10.5px]">
                  <span 
                    onClick={() => setExpandedCommentPostId(isCommentOpen ? null : item.id)}
                    className="hover:underline cursor-pointer"
                  >
                    {metrics.comments.length} comentários
                  </span>
                  <span>•</span>
                  <span>{metrics.sharesCount} compartilhamentos</span>
                </div>
              </div>

              {/* 5. Barra de Ações do Post: Curtir, Comentar, Compartilhar e Comprar */}
              <div className="p-1 px-2 grid grid-cols-4 gap-1 border-b border-slate-100 bg-slate-50/50">
                {/* BOTÃO CURTIR */}
                <button
                  type="button"
                  onClick={() => handleToggleLike(item)}
                  className={`py-2 rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    metrics.userLiked 
                      ? "text-blue-600 bg-blue-50/80 font-black" 
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                  title="Curtir esta pizza"
                >
                  <ThumbsUp className={`w-4 h-4 ${metrics.userLiked ? "fill-blue-600 stroke-blue-600" : ""}`} />
                  <span>Curtir</span>
                </button>

                {/* BOTÃO COMENTAR */}
                <button
                  type="button"
                  onClick={() => setExpandedCommentPostId(isCommentOpen ? null : item.id)}
                  className={`py-2 rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    isCommentOpen 
                      ? "text-red-700 bg-red-50 font-black" 
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                  title="Ver ou adicionar comentários"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Comentar</span>
                </button>

                {/* BOTÃO COMPARTILHAR */}
                <button
                  type="button"
                  onClick={() => handleShare(item)}
                  className="py-2 rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                  title="Compartilhar pelo WhatsApp ou redes"
                >
                  <Share2 className="w-4 h-4" />
                  <span>Compartilhar</span>
                </button>

                {/* BOTÃO COMPRAR / PEDIR AGORA */}
                <button
                  type="button"
                  onClick={() => {
                    playSound("click");
                    onQuickAddSingle(item);
                  }}
                  className="py-2 rounded-lg font-black text-xs flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition transform hover:scale-[1.02] active:scale-95 cursor-pointer"
                  title="Adicionar ao pedido ou montar pizza"
                >
                  <ShoppingCart className="w-4 h-4" />
                  <span>Comprar</span>
                </button>
              </div>

              {/* 6. Seção de Comentários (Estilo Facebook) */}
              {isCommentOpen && (
                <div className="p-3.5 bg-slate-50 space-y-3 text-left border-t border-slate-100 animate-fade-in">
                  {/* Caixa para escrever novo comentário */}
                  <div className="flex items-start gap-2">
                    <div className="w-8 h-8 rounded-full bg-slate-800 text-white flex items-center justify-center font-bold text-xs shrink-0">
                      {userName.trim() ? userName.charAt(0).toUpperCase() : "👤"}
                    </div>
                    <div className="flex-grow space-y-1.5">
                      <div className="relative flex items-center">
                        <input
                          type="text"
                          placeholder="Escreva um comentário sobre esta pizza..."
                          value={commentDrafts[item.id] || ""}
                          onChange={(e) => setCommentDrafts({ ...commentDrafts, [item.id]: e.target.value })}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleAddComment(item.id);
                            }
                          }}
                          className="w-full bg-white border border-slate-200 rounded-full pl-3.5 pr-10 py-1.5 text-xs text-slate-800 outline-none focus:border-blue-500 font-medium placeholder-slate-400"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddComment(item.id)}
                          disabled={!(commentDrafts[item.id] || "").trim()}
                          className="absolute right-1.5 text-blue-600 disabled:text-slate-300 p-1 hover:bg-blue-50 rounded-full cursor-pointer disabled:cursor-not-allowed"
                          title="Enviar comentário"
                        >
                          <Send className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between text-[10px] text-slate-400 px-1">
                        <span>Pressione Enter para publicar</span>
                        <input 
                          type="text"
                          placeholder="Seu nome (opcional)"
                          value={userName}
                          onChange={(e) => {
                            setUserName(e.target.value);
                            localStorage.setItem("pizza_client_name", e.target.value);
                          }}
                          className="bg-transparent border-b border-slate-200 text-slate-700 text-[10px] outline-none px-1 w-36 text-right"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Lista de Comentários */}
                  <div className="space-y-2.5 pt-1">
                    {metrics.comments.map((comm) => (
                      <div key={comm.id} className="flex items-start gap-2 text-xs">
                        <div className={`w-7 h-7 rounded-full ${comm.avatarColor} text-white flex items-center justify-center font-black text-[11px] shrink-0`}>
                          {comm.author.charAt(0).toUpperCase()}
                        </div>

                        <div className="flex-grow">
                          <div className="bg-white border border-slate-200/80 rounded-2xl px-3 py-2 shadow-xs">
                            <span className="font-black text-slate-900 text-[11px] block leading-tight">
                              {comm.author}
                            </span>
                            <p className="text-slate-700 text-xs mt-0.5 leading-snug font-normal">
                              {comm.text}
                            </p>
                          </div>

                          <div className="flex items-center gap-3 text-[10px] text-slate-400 font-bold px-2.5 mt-0.5">
                            <button
                              type="button"
                              onClick={() => handleToggleCommentLike(item.id, comm.id)}
                              className={`hover:underline cursor-pointer ${comm.userLiked ? "text-blue-600 font-black" : "text-slate-500"}`}
                            >
                              Curtir {comm.likes > 0 && `(${comm.likes})`}
                            </button>
                            <span>•</span>
                            <span>{comm.time}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
