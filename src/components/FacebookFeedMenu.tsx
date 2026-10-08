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
  Camera,
  Upload,
  Link2,
  X,
  Image as ImageIcon,
  Plus,
  Edit,
  Trash2,
  Power,
  AlertTriangle
} from "lucide-react";
import { MenuItem, Category, compressImage } from "../types";

interface FacebookFeedMenuProps {
  menuItems: MenuItem[];
  categories: Category[];
  onQuickAddSingle: (item: MenuItem) => void;
  formatDisplayName: (name: string, categoryId?: string) => string;
  isNoImageProduct: (name: string, id: string) => boolean;
  playSound: (type: "error" | "click" | "new-order" | "message-beep" | "status-change" | "print-beep") => void;
  onOpenCart?: () => void;
  cartCount?: number;
  onUpdateMenuItem?: (id: string, updatedItem: MenuItem) => void;
  onDeleteMenuItem?: (id: string) => void;
  onAddMenuItem?: (item: Omit<MenuItem, "id">) => void;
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
  onUpdateMenuItem,
  onDeleteMenuItem,
  onAddMenuItem
}: FacebookFeedMenuProps) {
  // Feed search and category filter
  const [feedCategoryFilter, setFeedCategoryFilter] = useState<string>("all");
  const [feedSearchTerm, setFeedSearchTerm] = useState<string>("");

  // Photo editing modal state
  const [editingPhotoItem, setEditingPhotoItem] = useState<MenuItem | null>(null);
  const [customPhotoInput, setCustomPhotoInput] = useState<string>("");
  const [isCompressingPhoto, setIsCompressingPhoto] = useState<boolean>(false);
  const [openMenuPostId, setOpenMenuPostId] = useState<string | null>(null);

  // Full Item Editing & Creation States
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [itemToDelete, setItemToDelete] = useState<MenuItem | null>(null);
  const [isCreatingPost, setIsCreatingPost] = useState<boolean>(false);

  // Form state for creating a new product directly from Facebook Feed
  const [newItemName, setNewItemName] = useState("");
  const [newItemDescription, setNewItemDescription] = useState("");
  const [newItemCategoryId, setNewItemCategoryId] = useState(categories[0]?.id || "cat_salgada");
  const [newItemFlavorType, setNewItemFlavorType] = useState<"promocional" | "tradicional" | "especial">("tradicional");
  const [newItemPrice30cm, setNewItemPrice30cm] = useState("");
  const [newItemPrice40cm, setNewItemPrice40cm] = useState("");
  const [newItemDeliveryPrice30cm, setNewItemDeliveryPrice30cm] = useState("");
  const [newItemDeliveryPrice40cm, setNewItemDeliveryPrice40cm] = useState("");
  const [newItemSinglePrice, setNewItemSinglePrice] = useState("");
  const [newItemDeliverySinglePrice, setNewItemDeliverySinglePrice] = useState("");
  const [newItemImage, setNewItemImage] = useState("");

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

  const handleSavePhoto = (item: MenuItem, newPhotoUrl: string) => {
    if (!newPhotoUrl.trim()) return;
    if (onUpdateMenuItem) {
      onUpdateMenuItem(item.id, { ...item, image: newPhotoUrl.trim() });
      playSound("status-change");
      setCopyToast(`Foto de ${formatDisplayName(item.name, item.categoryId)} atualizada com sucesso! 📸`);
      setTimeout(() => setCopyToast(null), 3500);
      setEditingPhotoItem(null);
      setCustomPhotoInput("");
    }
  };

  const handleToggleAvailability = (item: MenuItem) => {
    if (onUpdateMenuItem) {
      const nextStatus = item.isAvailable === false ? true : false;
      onUpdateMenuItem(item.id, { ...item, isAvailable: nextStatus });
      playSound(nextStatus ? "status-change" : "click");
      setCopyToast(`${formatDisplayName(item.name, item.categoryId)} agora está ${nextStatus ? "DISPONÍVEL" : "PAUSADO / ESGOTADO"}!`);
      setTimeout(() => setCopyToast(null), 3000);
    }
  };

  const handleConfirmDelete = () => {
    if (!itemToDelete) return;
    if (onDeleteMenuItem) {
      onDeleteMenuItem(itemToDelete.id);
      playSound("error");
      setCopyToast(`"${formatDisplayName(itemToDelete.name, itemToDelete.categoryId)}" foi removido do cardápio! 🗑️`);
      setTimeout(() => setCopyToast(null), 3500);
    }
    setItemToDelete(null);
  };

  const handleSaveFullEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem || !onUpdateMenuItem) return;
    onUpdateMenuItem(editingItem.id, editingItem);
    playSound("status-change");
    setCopyToast(`Produto "${editingItem.name}" atualizado com sucesso! ✅`);
    setTimeout(() => setCopyToast(null), 3500);
    setEditingItem(null);
  };

  const handleCreateProductSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddMenuItem) return;
    const nameTrimmed = newItemName.trim();
    if (!nameTrimmed) return;

    const catObj = categories.find(c => c.id === newItemCategoryId);
    const isPizza = catObj?.type === "pizza" || newItemCategoryId.includes("salgada") || newItemCategoryId.includes("doce");

    const price30 = parseFloat(newItemPrice30cm.replace(",", ".")) || 0;
    const price40 = parseFloat(newItemPrice40cm.replace(",", ".")) || 0;
    const delivPrice30 = parseFloat(newItemDeliveryPrice30cm.replace(",", ".")) || price30;
    const delivPrice40 = parseFloat(newItemDeliveryPrice40cm.replace(",", ".")) || price40;
    const singlePrice = parseFloat(newItemSinglePrice.replace(",", ".")) || 0;
    const singleDelivPrice = parseFloat(newItemDeliverySinglePrice.replace(",", ".")) || singlePrice;

    const newProd: Omit<MenuItem, "id"> = {
      name: nameTrimmed,
      description: newItemDescription.trim(),
      categoryId: newItemCategoryId,
      image: newItemImage.trim() || "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=600&auto=format&fit=crop&q=80",
      isAvailable: true,
      price: isPizza ? price40 : singlePrice,
      deliveryPrice: isPizza ? delivPrice40 : singleDelivPrice,
      price30cm: isPizza ? price30 : undefined,
      deliveryPrice30cm: isPizza ? delivPrice30 : undefined,
      flavorType: isPizza ? newItemFlavorType : undefined
    };

    onAddMenuItem(newProd);
    playSound("new-order");
    setCopyToast(`Novo produto "${nameTrimmed}" adicionado ao cardápio com sucesso! 🚀`);
    setTimeout(() => setCopyToast(null), 3500);
    setIsCreatingPost(false);

    // Reset form
    setNewItemName("");
    setNewItemDescription("");
    setNewItemPrice30cm("");
    setNewItemPrice40cm("");
    setNewItemDeliveryPrice30cm("");
    setNewItemDeliveryPrice40cm("");
    setNewItemSinglePrice("");
    setNewItemDeliverySinglePrice("");
    setNewItemImage("");
  };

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
      list = list.filter(item => {
        if (feedCategoryFilter === "pizza") {
          return item.categoryId === "cat_salgada" || item.categoryId === "cat_doce";
        }
        return item.categoryId === feedCategoryFilter;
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
  }, [menuItems, feedCategoryFilter, feedSearchTerm]);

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
          <p className="text-[11px] text-amber-800 font-medium mt-0.5 leading-snug">
            Este é o novo formato interativo em Feed Social estilo Facebook. Você pode curtir, comentar, trocar fotos, editar produtos e fazer pedidos rápidos!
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

      {/* FACEBOOK STYLE "CRIAR PUBLICAÇÃO / ADICIONAR AO CARDÁPIO" */}
      {onAddMenuItem && (
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-3.5 space-y-2.5 text-left animate-fade-in">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-red-600 to-amber-500 flex items-center justify-center text-white font-black text-sm shadow-xs shrink-0">
              🍕
            </div>
            <button
              type="button"
              onClick={() => {
                setNewItemCategoryId(categories[0]?.id || "cat_salgada");
                setIsCreatingPost(true);
              }}
              className="flex-1 bg-slate-100 hover:bg-slate-200/80 transition-all rounded-full px-4 py-2 text-xs text-slate-500 font-medium text-left cursor-pointer flex items-center justify-between border border-slate-200/60"
            >
              <span>No que está pensando? Adicionar novo item ao cardápio...</span>
              <span className="bg-red-600 text-white p-1 rounded-full text-xs shadow-xs">
                <Plus className="w-3.5 h-3.5" />
              </span>
            </button>
          </div>
          <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] font-bold text-slate-600">
            <button
              type="button"
              onClick={() => {
                setNewItemCategoryId("cat_salgada");
                setIsCreatingPost(true);
              }}
              className="flex-1 flex items-center justify-center gap-1.5 py-1 hover:bg-red-50 rounded-xl hover:text-red-600 transition cursor-pointer"
            >
              <Pizza className="w-4 h-4 text-amber-500" />
              <span>Nova Pizza Salgada</span>
            </button>
            <div className="w-px h-4 bg-slate-200" />
            <button
              type="button"
              onClick={() => {
                setNewItemCategoryId("cat_doce");
                setIsCreatingPost(true);
              }}
              className="flex-1 flex items-center justify-center gap-1.5 py-1 hover:bg-pink-50 rounded-xl hover:text-pink-600 transition cursor-pointer"
            >
              <Heart className="w-4 h-4 text-rose-500" />
              <span>Pizza Doce</span>
            </button>
            <div className="w-px h-4 bg-slate-200" />
            <button
              type="button"
              onClick={() => {
                setNewItemCategoryId("cat_refri");
                setIsCreatingPost(true);
              }}
              className="flex-1 flex items-center justify-center gap-1.5 py-1 hover:bg-blue-50 rounded-xl hover:text-blue-600 transition cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-blue-500" />
              <span>Bebida / Refri</span>
            </button>
          </div>
        </div>
      )}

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

        {/* Category Pills */}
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
            🍕 Apenas Pizzas
          </button>
          <button
            onClick={() => { playSound("click"); setFeedCategoryFilter("cat_salgada"); }}
            className={`px-3 py-1 rounded-full font-bold whitespace-nowrap transition cursor-pointer ${
              feedCategoryFilter === "cat_salgada" ? "bg-red-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            🧀 Salgadas
          </button>
          <button
            onClick={() => { playSound("click"); setFeedCategoryFilter("cat_doce"); }}
            className={`px-3 py-1 rounded-full font-bold whitespace-nowrap transition cursor-pointer ${
              feedCategoryFilter === "cat_doce" ? "bg-red-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            🍫 Doces
          </button>
          <button
            onClick={() => { playSound("click"); setFeedCategoryFilter("cat_refri"); }}
            className={`px-3 py-1 rounded-full font-bold whitespace-nowrap transition cursor-pointer ${
              feedCategoryFilter === "cat_refri" ? "bg-red-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            🥤 Bebidas
          </button>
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
          const isPizza = item.categoryId === "cat_salgada" || item.categoryId === "cat_doce" || item.isCustomPizzaMarker;
          const displayName = formatDisplayName(item.name, item.categoryId);
          const isCommentOpen = expandedCommentPostId === item.id;
          const displayPrice = item.isCustomPizzaMarker
            ? item.price
            : ((item.deliveryPrice !== undefined && item.deliveryPrice > 0) ? item.deliveryPrice : item.price);

          return (
            <article 
              key={item.id} 
              className={`bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden transition duration-200 ${item.isAvailable === false ? "opacity-80 bg-slate-50/80" : "hover:shadow-md"}`}
            >
              {/* Status de Disponibilidade Banner */}
              {item.isAvailable === false && (
                <div className="bg-amber-500 text-white font-black text-[11px] py-1 px-3 text-center uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-inner">
                  <Power className="w-3.5 h-3.5" />
                  <span>Item Pausado / Esgotado no Cardápio</span>
                </div>
              )}

              {/* 1. Header do Post (Padrão Facebook) */}
              <div className="p-3.5 flex items-center justify-between border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <div className="relative">
                    <div className="w-10 h-10 rounded-full bg-red-600 flex items-center justify-center text-white font-black text-lg shadow-sm border border-red-500">
                      🍕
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
                  <span className="bg-red-50 text-red-700 border border-red-100 text-[10px] font-black uppercase px-2 py-0.5 rounded-full">
                    {item.flavorType ? item.flavorType.toUpperCase() : "DESTAQUE"}
                  </span>

                  {/* Botão Rápido de Edição */}
                  {onUpdateMenuItem && (
                    <button
                      type="button"
                      onClick={() => setEditingItem({ ...item })}
                      className="text-slate-400 hover:text-blue-600 p-1 rounded-full cursor-pointer hover:bg-slate-100 transition"
                      title="Editar este produto"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                  )}

                  <div className="relative">
                    <button 
                      onClick={() => setOpenMenuPostId(openMenuPostId === item.id ? null : item.id)}
                      className="text-slate-400 hover:text-slate-600 p-1 rounded-full cursor-pointer hover:bg-slate-100 transition"
                      title="Opções do Post"
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </button>
                    {openMenuPostId === item.id && (
                      <div className="absolute right-0 top-7 w-56 bg-white border border-slate-200 rounded-xl shadow-xl z-30 py-1.5 animate-scale-in text-xs">
                        {onUpdateMenuItem && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuPostId(null);
                                setEditingItem({ ...item });
                              }}
                              className="w-full px-3 py-2 text-left hover:bg-blue-50 text-slate-800 hover:text-blue-600 font-bold flex items-center gap-2 cursor-pointer transition"
                            >
                              <Edit className="w-3.5 h-3.5 text-blue-500" />
                              <span>Editar Dados do Produto</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuPostId(null);
                                setEditingPhotoItem(item);
                                setCustomPhotoInput(item.image || "");
                              }}
                              className="w-full px-3 py-2 text-left hover:bg-red-50 text-slate-800 hover:text-red-600 font-bold flex items-center gap-2 cursor-pointer transition"
                            >
                              <Camera className="w-3.5 h-3.5 text-red-500" />
                              <span>Trocar Foto do Produto</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuPostId(null);
                                handleToggleAvailability(item);
                              }}
                              className="w-full px-3 py-2 text-left hover:bg-amber-50 text-slate-800 hover:text-amber-700 font-bold flex items-center gap-2 cursor-pointer transition"
                            >
                              <Power className="w-3.5 h-3.5 text-amber-500" />
                              <span>{item.isAvailable === false ? "Reativar no Cardápio" : "Pausar / Esgotar"}</span>
                            </button>
                          </>
                        )}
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
                        {onDeleteMenuItem && (
                          <div className="border-t border-slate-100 mt-1 pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuPostId(null);
                                setItemToDelete(item);
                              }}
                              className="w-full px-3 py-2 text-left hover:bg-rose-50 text-red-600 font-bold flex items-center gap-2 cursor-pointer transition"
                            >
                              <Trash2 className="w-3.5 h-3.5 text-red-500" />
                              <span>Excluir do Cardápio</span>
                            </button>
                          </div>
                        )}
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
                  <div className="text-red-700 font-black text-sm bg-red-50 border border-red-100 px-2 py-0.5 rounded-lg">
                    {isPizza ? "A partir de " : ""}R$ {displayPrice.toFixed(2)}
                  </div>
                </div>

                <p className="text-xs text-slate-700 leading-relaxed font-normal">
                  {item.description || "Feita com massa crocante de fermentação lenta, molho especial da casa e ingredientes selecionados com o padrão de qualidade Pizza Bar. Assada quentinha no forno especialmente para você!"}
                </p>

                {/* Tags / Destaques com emojis */}
                <div className="flex flex-wrap gap-1.5 pt-1 text-[10px] font-bold text-slate-500">
                  <span className="bg-slate-100 px-2 py-0.5 rounded-md flex items-center gap-1">
                    <Flame className="w-3 h-3 text-red-500" /> Forno Quente
                  </span>
                  <span className="bg-slate-100 px-2 py-0.5 rounded-md flex items-center gap-1">
                    <Star className="w-3 h-3 text-amber-500" /> 4.9 de Avaliação
                  </span>
                  {item.price30cm && (
                    <span className="bg-emerald-50 text-emerald-800 border border-emerald-100 px-2 py-0.5 rounded-md font-extrabold">
                      Disponível em 30cm e 40cm
                    </span>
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
                  />

                  {/* Floating CTA badge on photo */}
                  <div className="absolute top-3 right-3 bg-black/60 backdrop-blur-md text-white px-2.5 py-1 rounded-full text-[10px] font-black border border-white/20 shadow-md flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-yellow-300" /> Pedido Rápido
                  </div>

                  {/* Quick Change Photo Button on Image */}
                  {onUpdateMenuItem && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingPhotoItem(item);
                        setCustomPhotoInput(item.image || "");
                      }}
                      className="absolute top-3 left-3 bg-black/65 hover:bg-black/85 backdrop-blur-md text-white px-2.5 py-1 rounded-full text-[10px] font-black border border-white/25 shadow-md flex items-center gap-1 transition-all cursor-pointer z-10 active:scale-95"
                      title="Clique para trocar a foto desta pizza"
                    >
                      <Camera className="w-3 h-3 text-red-400" />
                      <span>Trocar Foto</span>
                    </button>
                  )}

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
      {/* MODAL PARA ALTERAR FOTO DO PRODUTO */}
      {editingPhotoItem && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-4 border border-slate-200 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-red-100 text-red-600 flex items-center justify-center">
                  <Camera className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-black text-sm text-slate-900">Trocar Foto da Pizza</h3>
                  <p className="text-[11px] text-slate-500 font-medium truncate max-w-[240px]">
                    {formatDisplayName(editingPhotoItem.name, editingPhotoItem.categoryId)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingPhotoItem(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-full cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Prévia Atual */}
            <div className="flex items-center gap-3 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
              <img
                src={customPhotoInput || editingPhotoItem.image}
                alt={editingPhotoItem.name}
                className="w-16 h-16 rounded-lg object-cover bg-slate-200 border border-slate-200 shrink-0"
                referrerPolicy="no-referrer"
              />
              <div className="text-left text-xs min-w-0">
                <span className="font-extrabold text-slate-800 block truncate">Prévia da Foto</span>
                <span className="text-[10px] text-slate-400 block mt-0.5">
                  Essa foto será atualizada em todo o sistema (Feed Social, Cardápio Tradicional e Pedidos).
                </span>
              </div>
            </div>

            {/* Opção 1: Upload do Arquivo / Foto do Celular */}
            <div className="space-y-1.5 text-left">
              <label className="text-[11px] font-bold text-slate-700 block">
                Opção 1: Enviar Foto do seu Celular ou Computador
              </label>
              <label className="w-full bg-red-50 hover:bg-red-100 border-2 border-dashed border-red-200 rounded-xl p-3 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition text-center group">
                <Upload className="w-5 h-5 text-red-600 group-hover:scale-110 transition" />
                <span className="text-xs font-black text-red-700">
                  {isCompressingPhoto ? "Otimizando imagem..." : "Clique para escolher uma foto"}
                </span>
                <span className="text-[10px] text-red-400">JPG, PNG ou WEBP (comprimida automaticamente)</span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={isCompressingPhoto}
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      try {
                        setIsCompressingPhoto(true);
                        const compressed = await compressImage(file, 700, 0.85);
                        if (compressed) {
                          setCustomPhotoInput(compressed);
                          handleSavePhoto(editingPhotoItem, compressed);
                        }
                      } catch (err) {
                        console.error(err);
                      } finally {
                        setIsCompressingPhoto(false);
                      }
                    }
                  }}
                />
              </label>
            </div>

            {/* Opção 2: Colar URL */}
            <div className="space-y-1.5 text-left border-t border-slate-100 pt-3">
              <label className="text-[11px] font-bold text-slate-700 block">
                Opção 2: Ou Cole um Link da Internet (URL)
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    placeholder="https://exemplo.com/foto-pizza.jpg"
                    value={customPhotoInput}
                    onChange={(e) => setCustomPhotoInput(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-red-500 font-mono"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleSavePhoto(editingPhotoItem, customPhotoInput)}
                  disabled={!customPhotoInput.trim() || customPhotoInput === editingPhotoItem.image}
                  className="bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-bold text-xs px-3 py-1.5 rounded-xl transition cursor-pointer shrink-0"
                >
                  Salvar Link
                </button>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingPhotoItem(null)}
                className="text-xs font-bold text-slate-500 hover:text-slate-800 px-3 py-1.5 rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PARA CRIAR / PUBLICAR NOVO PRODUTO NO CARDÁPIO */}
      {isCreatingPost && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-4 sm:p-5 border border-slate-200 shadow-2xl space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-red-100 text-red-600 flex items-center justify-center font-black">
                  <Plus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-sm sm:text-base text-slate-900">Publicar Novo Produto no Cardápio</h3>
                  <p className="text-[11px] text-slate-500">Adiciona ao Feed Social e ao Cardápio Geral</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCreatingPost(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-full cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateProductSubmit} className="space-y-3.5 text-left text-xs">
              {/* Nome */}
              <div>
                <label className="font-bold text-slate-700 block mb-1">Nome do Produto / Sabor *</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Pizza Bacon Especial ou Suco Natural"
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 outline-none focus:border-red-500 font-semibold"
                />
              </div>

              {/* Categoria */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Categoria *</label>
                  <select
                    value={newItemCategoryId}
                    onChange={(e) => setNewItemCategoryId(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs text-slate-900 outline-none focus:border-red-500 font-bold"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Tipo de Sabor (para pizzas) */}
                {(newItemCategoryId.includes("salgada") || newItemCategoryId.includes("doce") || newItemCategoryId.includes("pizza")) && (
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Tipo de Pizza</label>
                    <select
                      value={newItemFlavorType}
                      onChange={(e) => setNewItemFlavorType(e.target.value as any)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs text-slate-900 outline-none focus:border-red-500 font-bold"
                    >
                      <option value="tradicional">Tradicional</option>
                      <option value="promocional">Promocional</option>
                      <option value="especial">Especial</option>
                    </select>
                  </div>
                )}
              </div>

              {/* Preços */}
              {(newItemCategoryId.includes("salgada") || newItemCategoryId.includes("doce") || newItemCategoryId.includes("pizza")) ? (
                <div className="space-y-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <span className="font-black text-slate-800 text-[11px] block">Tabela de Preços (30cm e 40cm)</span>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-slate-600 block">Balcão 30cm (R$)</label>
                      <input
                        type="text"
                        placeholder="Ex: 39,90"
                        value={newItemPrice30cm}
                        onChange={(e) => setNewItemPrice30cm(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-900 outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-600 block">Balcão 40cm (R$)</label>
                      <input
                        type="text"
                        placeholder="Ex: 44,90"
                        value={newItemPrice40cm}
                        onChange={(e) => setNewItemPrice40cm(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-900 outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-600 block">Delivery 30cm (R$)</label>
                      <input
                        type="text"
                        placeholder="Ex: 42,90"
                        value={newItemDeliveryPrice30cm}
                        onChange={(e) => setNewItemDeliveryPrice30cm(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-900 outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-600 block">Delivery 40cm (R$)</label>
                      <input
                        type="text"
                        placeholder="Ex: 49,90"
                        value={newItemDeliveryPrice40cm}
                        onChange={(e) => setNewItemDeliveryPrice40cm(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-900 outline-none"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Preço Balcão (R$)</label>
                    <input
                      type="text"
                      placeholder="Ex: 6,00"
                      value={newItemSinglePrice}
                      onChange={(e) => setNewItemSinglePrice(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 outline-none"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Preço Delivery (R$)</label>
                    <input
                      type="text"
                      placeholder="Ex: 7,00"
                      value={newItemDeliverySinglePrice}
                      onChange={(e) => setNewItemDeliverySinglePrice(e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 outline-none"
                    />
                  </div>
                </div>
              )}

              {/* Descrição */}
              <div>
                <label className="font-bold text-slate-700 block mb-1">Descrição / Ingredientes</label>
                <textarea
                  rows={2}
                  placeholder="Descreva os ingredientes especiais ou detalhes deste produto..."
                  value={newItemDescription}
                  onChange={(e) => setNewItemDescription(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 outline-none focus:border-red-500"
                />
              </div>

              {/* Foto */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 block">Foto do Produto (Arquivo ou Link)</label>
                <div className="flex gap-2">
                  <label className="bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 px-3 py-2 rounded-xl text-xs font-black cursor-pointer flex items-center gap-1.5 shrink-0 transition">
                    <Camera className="w-3.5 h-3.5" />
                    <span>Upload Foto</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const compressed = await compressImage(file, 650, 0.85);
                          if (compressed) setNewItemImage(compressed);
                        }
                      }}
                    />
                  </label>
                  <input
                    type="text"
                    placeholder="Ou cole a URL da imagem..."
                    value={newItemImage}
                    onChange={(e) => setNewItemImage(e.target.value)}
                    className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none font-mono"
                  />
                </div>
                {newItemImage && (
                  <div className="mt-1 flex items-center gap-2">
                    <img src={newItemImage} alt="Prévia" className="w-10 h-10 rounded-lg object-cover border border-slate-200" />
                    <span className="text-[10px] text-emerald-600 font-bold">Foto selecionada ✓</span>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCreatingPost(false)}
                  className="px-4 py-2 rounded-xl text-slate-500 hover:text-slate-800 font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="bg-red-600 hover:bg-red-700 text-white font-black px-5 py-2 rounded-xl transition shadow-md cursor-pointer flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Publicar no Cardápio</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL PARA EDITAR PRODUTO COMPLETO */}
      {editingItem && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-4 sm:p-5 border border-slate-200 shadow-2xl space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-black">
                  <Edit className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-black text-sm sm:text-base text-slate-900">Editar Produto / Sabor</h3>
                  <p className="text-[11px] text-slate-500">Altera no Feed Social e no Cardápio Geral</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-full cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveFullEdit} className="space-y-3.5 text-left text-xs">
              {/* Nome */}
              <div>
                <label className="font-bold text-slate-700 block mb-1">Nome do Produto / Sabor *</label>
                <input
                  type="text"
                  required
                  value={editingItem.name}
                  onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 outline-none focus:border-blue-500 font-semibold"
                />
              </div>

              {/* Categoria e Disponibilidade */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Categoria *</label>
                  <select
                    value={editingItem.categoryId}
                    onChange={(e) => setEditingItem({ ...editingItem, categoryId: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs text-slate-900 outline-none focus:border-blue-500 font-bold"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Status no Cardápio</label>
                  <select
                    value={editingItem.isAvailable === false ? "false" : "true"}
                    onChange={(e) => setEditingItem({ ...editingItem, isAvailable: e.target.value === "true" })}
                    className={`w-full border rounded-xl px-2.5 py-2 text-xs outline-none font-black ${editingItem.isAvailable === false ? "bg-amber-50 border-amber-300 text-amber-800" : "bg-emerald-50 border-emerald-300 text-emerald-800"}`}
                  >
                    <option value="true">✓ Disponível</option>
                    <option value="false">⏸️ Pausado / Esgotado</option>
                  </select>
                </div>
              </div>

              {/* Preços */}
              {(editingItem.categoryId?.includes("salgada") || editingItem.categoryId?.includes("doce") || editingItem.price30cm !== undefined) ? (
                <div className="space-y-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <span className="font-black text-slate-800 text-[11px] block">Tabela de Preços (30cm e 40cm)</span>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-slate-600 block">Balcão 30cm (R$)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={editingItem.price30cm || ""}
                        onChange={(e) => setEditingItem({ ...editingItem, price30cm: parseFloat(e.target.value) || 0 })}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-900 outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-600 block">Balcão 40cm (R$)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={editingItem.price || ""}
                        onChange={(e) => setEditingItem({ ...editingItem, price: parseFloat(e.target.value) || 0 })}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-900 outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-600 block">Delivery 30cm (R$)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={editingItem.deliveryPrice30cm || ""}
                        onChange={(e) => setEditingItem({ ...editingItem, deliveryPrice30cm: parseFloat(e.target.value) || 0 })}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-900 outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-600 block">Delivery 40cm (R$)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={editingItem.deliveryPrice || ""}
                        onChange={(e) => setEditingItem({ ...editingItem, deliveryPrice: parseFloat(e.target.value) || 0 })}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-900 outline-none"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Preço Balcão (R$)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={editingItem.price || ""}
                      onChange={(e) => setEditingItem({ ...editingItem, price: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 outline-none"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Preço Delivery (R$)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={editingItem.deliveryPrice || ""}
                      onChange={(e) => setEditingItem({ ...editingItem, deliveryPrice: parseFloat(e.target.value) || 0 })}
                      className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 outline-none"
                    />
                  </div>
                </div>
              )}

              {/* Descrição */}
              <div>
                <label className="font-bold text-slate-700 block mb-1">Descrição</label>
                <textarea
                  rows={2}
                  value={editingItem.description || ""}
                  onChange={(e) => setEditingItem({ ...editingItem, description: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 outline-none focus:border-blue-500"
                />
              </div>

              {/* Foto */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 block">Foto do Produto (Arquivo ou Link)</label>
                <div className="flex gap-2">
                  <label className="bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 px-3 py-2 rounded-xl text-xs font-black cursor-pointer flex items-center gap-1.5 shrink-0 transition">
                    <Camera className="w-3.5 h-3.5" />
                    <span>Upload Foto</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const compressed = await compressImage(file, 650, 0.85);
                          if (compressed) setEditingItem({ ...editingItem, image: compressed });
                        }
                      }}
                    />
                  </label>
                  <input
                    type="text"
                    placeholder="https://exemplo.com/foto.jpg"
                    value={editingItem.image || ""}
                    onChange={(e) => setEditingItem({ ...editingItem, image: e.target.value })}
                    className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none font-mono"
                  />
                </div>
                {editingItem.image && (
                  <img src={editingItem.image} alt="Prévia" className="w-12 h-12 rounded-lg object-cover border border-slate-200 mt-1" />
                )}
              </div>

              <div className="flex justify-between items-center pt-3 border-t border-slate-100">
                {onDeleteMenuItem && (
                  <button
                    type="button"
                    onClick={() => {
                      const toDel = editingItem;
                      setEditingItem(null);
                      setItemToDelete(toDel);
                    }}
                    className="text-red-600 hover:text-red-700 font-bold text-xs flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Excluir Produto</span>
                  </button>
                )}
                <div className="flex gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => setEditingItem(null)}
                    className="px-4 py-2 rounded-xl text-slate-500 hover:text-slate-800 font-bold cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="bg-blue-600 hover:bg-blue-700 text-white font-black px-5 py-2 rounded-xl transition shadow-md cursor-pointer"
                  >
                    Salvar Alterações
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DE CONFIRMAÇÃO DE EXCLUSÃO */}
      {itemToDelete && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 border border-slate-200 shadow-2xl space-y-4 text-center">
            <div className="w-12 h-12 rounded-full bg-rose-100 text-red-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-black text-base text-slate-900">Excluir do Cardápio?</h3>
              <p className="text-xs text-slate-600 mt-1">
                Deseja realmente remover permanentemente o produto{" "}
                <strong className="text-slate-900 font-black">"{itemToDelete.name}"</strong>?
              </p>
              <p className="text-[10px] text-slate-400 mt-1">
                Essa ação apagará este produto do Feed Social, do Cardápio Geral e do banco de dados.
              </p>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setItemToDelete(null)}
                className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs py-2.5 rounded-xl transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="flex-1 bg-red-600 hover:bg-red-700 text-white font-black text-xs py-2.5 rounded-xl transition shadow-md cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Sim, Excluir</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
