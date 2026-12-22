import React, { useState } from "react";
import { 
  Plus, 
  Search, 
  Camera, 
  Upload, 
  Link2, 
  Edit, 
  Trash2, 
  Power, 
  AlertTriangle, 
  X, 
  CheckCircle2, 
  Sparkles, 
  Send, 
  Pizza, 
  Heart, 
  ThumbsUp, 
  MessageSquare, 
  Share2,
  Flame,
  Star,
  ExternalLink
} from "lucide-react";
import { MenuItem, Category, compressImage, formatPizzaName, getFixedPizzaFlavorType, enhanceFoodPhoto, isDrinkItem, isPizzaItem } from "../types";
import { saveProductImageToStorage, uploadProductImage } from "../utils/imageStorage";

interface AdminFeedSocialManagerProps {
  menuItems: MenuItem[];
  categories: Category[];
  onUpdateMenuItem: (id: string, updatedItem: MenuItem) => Promise<{ ok: boolean; error?: string }>;
  onDeleteMenuItem: (id: string) => void;
  onAddMenuItem: (item: Omit<MenuItem, "id">) => void;
  playSound: (type: any) => void;
  pizzaCategoryPrices?: any;
}

export default function AdminFeedSocialManager({
  menuItems,
  categories,
  onUpdateMenuItem,
  onDeleteMenuItem,
  onAddMenuItem,
  playSound,
  pizzaCategoryPrices
}: AdminFeedSocialManagerProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState("all");
  const [showOnlyPaused, setShowOnlyPaused] = useState(false);

  // Modals state
  const [isCreatingPost, setIsCreatingPost] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [editingPhotoItem, setEditingPhotoItem] = useState<MenuItem | null>(null);
  const [customPhotoInput, setCustomPhotoInput] = useState("");
  const [isCompressingPhoto, setIsCompressingPhoto] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<MenuItem | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // New item form state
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

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleSavePhoto = async (item: MenuItem, newPhotoUrl: string) => {
    if (!item || !newPhotoUrl.trim()) return;
    const finalUrl = newPhotoUrl.trim();
    // Save to App state and Firestore, aguardando a confirmação do servidor
    let result: { ok: boolean; error?: string } | undefined;
    try {
      result = await onUpdateMenuItem(item.id, { ...item, image: finalUrl });
    } catch (err) {
      result = { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
    if (result && !result.ok) {
      // Não gravou no servidor: volta a foto anterior na tela e restaura o cache
      // local com a foto anterior (o upload pode já ter cacheado a foto nova).
      try { await onUpdateMenuItem(item.id, { ...item }); } catch {}
      if (item.image) {
        await saveProductImageToStorage(item.id, item.image).catch(() => {});
      }
      playSound("error");
      alert(`Não foi possível trocar a foto de "${item.name}".\n\nA foto NÃO foi gravada no servidor e o item continua com a foto anterior. Confira a conexão e tente de novo.${result.error ? `\n\nDetalhe: ${result.error}` : ""}`);
      return;
    }
    // Só grava no cache local (IndexedDB) DEPOIS da confirmação do servidor
    await saveProductImageToStorage(item.id, finalUrl).catch(() => {});
    playSound("status-change");
    showToast(`Foto de "${item.name}" atualizada com sucesso! 📸`);
    setEditingPhotoItem(null);
    setCustomPhotoInput("");
  };

  const handleToggleAvailability = async (item: MenuItem) => {
    const nextStatus = item.isAvailable === false ? true : false;
    let result: { ok: boolean; error?: string } | undefined;
    try {
      result = await onUpdateMenuItem(item.id, { ...item, isAvailable: nextStatus });
    } catch (err) {
      result = { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
    if (result && !result.ok) {
      // Não salvou no servidor: reverte o estado local para o valor anterior
      try { await onUpdateMenuItem(item.id, { ...item }); } catch {}
      playSound("error");
      alert(`Não foi possível ${nextStatus ? "despausar" : "pausar"} "${item.name}".\n\nA alteração NÃO foi salva no servidor e o item continua como estava. Confira a conexão e tente de novo.${result.error ? `\n\nDetalhe: ${result.error}` : ""}`);
      return;
    }
    playSound(nextStatus ? "status-change" : "click");
    showToast(`"${item.name}" agora está ${nextStatus ? "DISPONÍVEL" : "PAUSADO / ESGOTADO"}!`);
  };

  const handleConfirmDelete = () => {
    if (!itemToDelete) return;
    onDeleteMenuItem(itemToDelete.id);
    playSound("error");
    showToast(`"${itemToDelete.name}" foi removido do cardápio e do feed! 🗑️`);
    setItemToDelete(null);
  };

  const handleSaveFullEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    if (editingItem.image) {
      await saveProductImageToStorage(editingItem.id, editingItem.image).catch(() => {});
    }
    onUpdateMenuItem(editingItem.id, editingItem);
    playSound("status-change");
    showToast(`Produto "${editingItem.name}" atualizado com sucesso! ✅`);
    setEditingItem(null);
  };

  const handleCreateProductSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nameTrimmed = newItemName.trim();
    if (!nameTrimmed) return;

    const isDrink = isDrinkItem(nameTrimmed, newItemCategoryId, categories);
    let effectiveCatId = newItemCategoryId;
    if (isDrink) {
      const currentCatObj = categories.find(c => c.id === newItemCategoryId);
      if (!effectiveCatId || currentCatObj?.type === "pizza" || effectiveCatId === "cat_salgada" || effectiveCatId === "cat_doce") {
        const refriCat = categories.find(c => c.id === "cat_refri" || c.id.includes("refri") || c.name.toLowerCase().includes("refrigerante") || c.name.toLowerCase().includes("refri") || c.type === "bebida");
        effectiveCatId = refriCat?.id || "cat_refri";
      }
    } else if (!effectiveCatId) {
      effectiveCatId = categories[0]?.id || "cat_salgada";
    }

    const catObj = categories.find(c => c.id === effectiveCatId);
    const isPizza = !isDrink && (catObj?.type === "pizza" || effectiveCatId.includes("salgada") || effectiveCatId.includes("doce"));

    const price30 = parseFloat(newItemPrice30cm.replace(",", ".")) || 0;
    const price40 = parseFloat(newItemPrice40cm.replace(",", ".")) || 0;
    const delivPrice30 = parseFloat(newItemDeliveryPrice30cm.replace(",", ".")) || price30;
    const delivPrice40 = parseFloat(newItemDeliveryPrice40cm.replace(",", ".")) || price40;
    let singlePrice = parseFloat(newItemSinglePrice.replace(",", ".")) || 0;
    if (singlePrice <= 0 && price40 > 0) singlePrice = price40;
    if (singlePrice <= 0 && price30 > 0) singlePrice = price30;
    let singleDelivPrice = parseFloat(newItemDeliverySinglePrice.replace(",", ".")) || singlePrice;
    if (singleDelivPrice <= 0) singleDelivPrice = singlePrice;

    const defaultImg = isPizza 
      ? "/pizzabar_logo.webp" 
      : "https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=500&auto=format&fit=crop&q=80";

    const finalImage = newItemImage.trim() || defaultImg;

    const newProd: Omit<MenuItem, "id"> = {
      name: isPizza ? formatPizzaName(nameTrimmed) : nameTrimmed,
      description: newItemDescription.trim(),
      categoryId: effectiveCatId,
      image: finalImage,
      isAvailable: true,
      price: isPizza ? price40 : singlePrice,
      deliveryPrice: isPizza ? delivPrice40 : singleDelivPrice,
      price30cm: isPizza ? price30 : undefined,
      deliveryPrice30cm: isPizza ? delivPrice30 : undefined,
      flavorType: isPizza ? newItemFlavorType : undefined
    };

    onAddMenuItem(newProd);
    playSound("new-order");
    showToast(`Novo produto "${nameTrimmed}" publicado no feed e cardápio! 🚀`);
    setIsCreatingPost(false);

    // Reset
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

  // Contagem ao vivo dos itens pausados (chip "⏸️ Pausados (N)")
  const pausedCount = menuItems.filter(item => item.isAvailable === false).length;

  // Filter items
  const filteredItems = menuItems.filter(item => {
    const matchesSearch = (item.name || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
                          (item.description || "").toLowerCase().includes(searchTerm.toLowerCase());
    if (!matchesSearch) return false;

    if (showOnlyPaused && item.isAvailable !== false) return false;

    if (selectedCategoryFilter === "all") return true;
    if (selectedCategoryFilter === "pizza") {
      return item.categoryId === "cat_salgada" || item.categoryId === "cat_doce";
    }
    return item.categoryId === selectedCategoryFilter;
  });

  return (
    <div className="space-y-6 text-left">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white text-xs font-bold px-4 py-2.5 rounded-full shadow-2xl flex items-center gap-2 border border-slate-700 animate-bounce">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header explicativo */}
      <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white p-5 rounded-2xl shadow-md border border-blue-800/50 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-2xl">📱</span>
            <h2 className="text-lg md:text-xl font-black tracking-tight">
              Gerenciador do Feed Social (Cardápio Interativo)
            </h2>
            <span className="bg-blue-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full uppercase">
              Área Administrativa
            </span>
          </div>
          <p className="text-xs text-blue-200 mt-1 max-w-2xl leading-relaxed">
            Aqui você gerencia como o Feed Social aparece no site dos clientes. Você pode publicar novos sabores, trocar fotos, editar preços, pausar itens esgotados ou excluir do cardápio.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setNewItemCategoryId(categories[0]?.id || "cat_salgada");
            setIsCreatingPost(true);
          }}
          className="bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs px-4 py-2.5 rounded-xl transition shadow-md flex items-center gap-2 cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Publicar Novo Sabor / Post</span>
        </button>
      </div>

      {/* Caixa de Criação Rápida estilo Facebook */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-red-600 flex items-center justify-center text-white font-black text-lg shadow-sm shrink-0">
            🍕
          </div>
          <button
            type="button"
            onClick={() => setIsCreatingPost(true)}
            className="flex-1 bg-slate-100 hover:bg-slate-200/80 transition rounded-full px-4 py-2.5 text-xs text-slate-600 font-medium text-left cursor-pointer flex items-center justify-between border border-slate-200"
          >
            <span>Publicar nova pizza ou bebida no Feed Social e Cardápio...</span>
            <span className="bg-blue-600 text-white p-1 rounded-full text-xs shadow-xs">
              <Plus className="w-3.5 h-3.5" />
            </span>
          </button>
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-xs font-bold text-slate-600">
          <button
            type="button"
            onClick={() => {
              setNewItemCategoryId("cat_salgada");
              setIsCreatingPost(true);
            }}
            className="flex-1 flex items-center justify-center gap-1.5 py-1.5 hover:bg-red-50 rounded-xl hover:text-red-600 transition cursor-pointer"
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
            className="flex-1 flex items-center justify-center gap-1.5 py-1.5 hover:bg-pink-50 rounded-xl hover:text-pink-600 transition cursor-pointer"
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
            className="flex-1 flex items-center justify-center gap-1.5 py-1.5 hover:bg-blue-50 rounded-xl hover:text-blue-600 transition cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-blue-500" />
            <span>Bebida / Refri</span>
          </button>
        </div>
      </div>

      {/* Barra de Filtros e Busca */}
      <div className="bg-white rounded-2xl p-3 border border-slate-200 shadow-xs space-y-2.5">
        <div className="flex flex-col sm:flex-row items-center gap-2">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input 
              type="text" 
              placeholder="Buscar sabor ou produto no feed..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 outline-none focus:border-blue-500 font-medium"
            />
          </div>

          <span className="text-[11px] font-bold text-slate-500 shrink-0">
            {filteredItems.length} post(s) encontrado(s)
          </span>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-0.5 text-xs">
          <button
            type="button"
            onClick={() => setSelectedCategoryFilter("all")}
            className={`px-3 py-1 rounded-full font-bold whitespace-nowrap transition cursor-pointer ${
              selectedCategoryFilter === "all" ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            Todas as Publicações ({menuItems.length})
          </button>
          <button
            type="button"
            onClick={() => setSelectedCategoryFilter("pizza")}
            className={`px-3 py-1 rounded-full font-bold whitespace-nowrap transition cursor-pointer ${
              selectedCategoryFilter === "pizza" ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            🍕 Apenas Pizzas
          </button>
          <button
            type="button"
            onClick={() => setShowOnlyPaused(prev => !prev)}
            title="Mostrar somente os itens pausados, para despausar sem caçar na lista"
            className={`px-3 py-1 rounded-full font-bold whitespace-nowrap transition cursor-pointer ${
              showOnlyPaused ? "bg-amber-500 text-white" : "bg-amber-100 text-amber-800 hover:bg-amber-200"
            }`}
          >
            ⏸️ Pausados ({pausedCount})
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedCategoryFilter(c.id)}
              className={`px-3 py-1 rounded-full font-bold whitespace-nowrap transition cursor-pointer ${
                selectedCategoryFilter === c.id ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>

      {/* Grade de Postagens com Ferramentas Administrativas */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredItems.map((item) => {
          const isPizza = item.categoryId === "cat_salgada" || item.categoryId === "cat_doce";
          const catName = categories.find(c => c.id === item.categoryId)?.name || "Produto";
          const flavorType = item.flavorType || getFixedPizzaFlavorType(item.name);
          let default30 = 46.90;
          let default40 = 54.90;
          if (flavorType === "promocional") {
            default30 = Number(pizzaCategoryPrices?.promocional30cm ?? 41.90);
            default40 = Number(pizzaCategoryPrices?.promocional40cm ?? 49.90);
          } else if (flavorType === "especial") {
            default30 = Number(pizzaCategoryPrices?.especial30cm ?? 58.90);
            default40 = Number(pizzaCategoryPrices?.especial40cm ?? 73.90);
          } else {
            default30 = Number(pizzaCategoryPrices?.tradicional30cm ?? 46.90);
            default40 = Number(pizzaCategoryPrices?.tradicional40cm ?? 54.90);
          }
          const p30 = (item.price30cm !== undefined && item.price30cm > 0) ? item.price30cm : default30;
          const p40 = (item.price40cm !== undefined && item.price40cm > 0) ? item.price40cm : ((item.price && item.price > default30) ? item.price : default40);
          const del30 = (item.deliveryPrice30cm !== undefined && item.deliveryPrice30cm > 0) ? item.deliveryPrice30cm : p30;
          const del40 = (item.deliveryPrice !== undefined && item.deliveryPrice > 0) ? item.deliveryPrice : p40;

          return (
            <article 
              key={item.id}
              className={`bg-white rounded-2xl border transition duration-200 overflow-hidden shadow-sm flex flex-col justify-between ${
                item.isAvailable === false ? "border-amber-300 bg-amber-50/20" : "border-slate-200 hover:border-blue-300"
              }`}
            >
              <div>
                {/* Banner de status */}
                {item.isAvailable === false && (
                  <div className="bg-amber-500 text-white font-black text-[10px] py-1 px-3 text-center uppercase tracking-wider flex items-center justify-center gap-1.5">
                    <span>⏸️</span>
                    <span>Item Pausado / Esgotado no Cardápio</span>
                  </div>
                )}

                {/* Header do Post */}
                <div className="p-3 flex items-center justify-between border-b border-slate-100 bg-slate-50/50">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-red-600 flex items-center justify-center text-white font-black text-sm shadow-xs">
                      🍕
                    </div>
                    <div>
                      <h4 className="font-black text-xs text-slate-900 leading-tight">
                        {item.name}
                      </h4>
                      <span className="text-[10px] text-slate-500 font-medium">
                        {catName} {item.flavorType ? `• ${item.flavorType.toUpperCase()}` : ""}
                      </span>
                    </div>
                  </div>

                  <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                    item.isAvailable === false ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"
                  }`}>
                    {item.isAvailable === false ? "Pausado" : "Disponível"}
                  </span>
                </div>

                {/* Imagem do Produto com Botão de Trocar Foto */}
                <div className="relative aspect-video sm:aspect-[16/10] bg-slate-100 overflow-hidden group">
                  <img
                    src={item.image || "/pizzabar_logo.webp"}
                    alt={item.name}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      const target = e.currentTarget;
                      if (!target.src.includes("pizzabar_logo")) {
                        target.src = "/pizzabar_logo.webp";
                      }
                    }}
                  />

                  {/* Botão de Trocar Foto */}
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPhotoItem(item);
                      setCustomPhotoInput(item.image || "");
                    }}
                    className="absolute top-2.5 right-2.5 bg-black/75 hover:bg-black text-white text-[11px] font-bold px-3 py-1.5 rounded-xl backdrop-blur-xs flex items-center gap-1.5 shadow-md cursor-pointer transition"
                    title="Clique para trocar a foto"
                  >
                    <Camera className="w-3.5 h-3.5 text-red-400" />
                    <span>Trocar Foto</span>
                  </button>

                  <div className="absolute bottom-2.5 left-2.5 bg-black/60 backdrop-blur-xs text-white px-2.5 py-1 rounded-lg text-xs font-black shadow-xs">
                    {isPizza ? (
                      <span>R$ {Number(p30 || 0).toFixed(2)} (30cm) / R$ {Number(p40 || 0).toFixed(2)} (40cm)</span>
                    ) : (
                      <span>R$ {Number(item?.price || 0).toFixed(2)}</span>
                    )}
                  </div>
                </div>

                {/* Conteúdo - apenas para itens que não sejam pizzas */}
                {!isPizza && item.description && (
                  <div className="p-3.5 space-y-2">
                    <p className="text-xs text-slate-600 line-clamp-2">
                      {item.description}
                    </p>
                  </div>
                )}
              </div>

              {/* Barra de Ações do Post */}
              <div className="p-3 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleToggleAvailability(item)}
                  className={`flex-1 py-1.5 px-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    item.isAvailable === false
                      ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200"
                      : "bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200"
                  }`}
                  title={item.isAvailable === false ? "Reativar no cardápio" : "Pausar / marcar esgotado"}
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>{item.isAvailable === false ? "Reativar" : "Pausar"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setEditingItem({ ...item })}
                  className="flex-1 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 py-1.5 px-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                  title="Editar nome, preços, descrição e categoria"
                >
                  <Edit className="w-3.5 h-3.5" />
                  <span>Editar</span>
                </button>

                <button
                  type="button"
                  onClick={() => setItemToDelete(item)}
                  className="bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 p-2 rounded-xl transition cursor-pointer"
                  title="Excluir produto do cardápio e do feed"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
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
                  <h3 className="font-black text-sm text-slate-900">Trocar Foto do Post</h3>
                  <p className="text-[11px] text-slate-500 font-medium truncate max-w-[240px]">
                    {editingPhotoItem.name}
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
            <div className="flex items-center justify-between gap-3 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={customPhotoInput || editingPhotoItem.image || "/pizzabar_logo.webp"}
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

              {(customPhotoInput || editingPhotoItem.image) && (
                <button
                  type="button"
                  disabled={isCompressingPhoto}
                  onClick={async () => {
                    try {
                      setIsCompressingPhoto(true);
                      const targetImg = customPhotoInput || editingPhotoItem.image;
                      const enhanced = await enhanceFoodPhoto(targetImg, { saturation: 1.35, contrast: 1.10, brightness: 1.05, warmth: 1.06 });
                      const permanentUrl = await uploadProductImage(editingPhotoItem.id, enhanced);
                      setCustomPhotoInput(permanentUrl);
                      await handleSavePhoto(editingPhotoItem, permanentUrl);
                    } catch (e) {
                      console.error(e);
                    } finally {
                      setIsCompressingPhoto(false);
                    }
                  }}
                  className="bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white font-black text-[10px] uppercase px-2.5 py-1.5 rounded-xl flex items-center gap-1 shrink-0 transition-all shadow-xs cursor-pointer"
                  title="Realçar cores, saturação e apetite da foto"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>{isCompressingPhoto ? "Salvando..." : "+ Cores"}</span>
                </button>
              )}
            </div>

            {/* Opção Recomendada: Colar Link Direto da Internet (ImgBB, PostImages, etc.) */}
            <div className="space-y-2 text-left bg-emerald-50/70 p-3 rounded-xl border border-emerald-200">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-black text-emerald-900 flex items-center gap-1.5">
                  <span className="bg-emerald-600 text-white text-[9px] px-1.5 py-0.5 rounded font-black uppercase">Recomendado</span>
                  <span>Cole o Link Direto da Imagem (HTTPS)</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <a
                    href="https://imgbb.com"
                    target="_blank"
                    rel="noreferrer"
                    className="text-[10px] font-bold text-blue-700 bg-white border border-blue-200 hover:bg-blue-50 px-2 py-0.5 rounded-lg flex items-center gap-1 transition"
                    title="Site gratuito para hospedar fotos e pegar o link direto"
                  >
                    <span>🌐 ImgBB</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                  <a
                    href="https://postimages.org"
                    target="_blank"
                    rel="noreferrer"
                    className="text-[10px] font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 px-2 py-0.5 rounded-lg flex items-center gap-1 transition"
                    title="Outro site gratuito excelente para hospedar imagens"
                  >
                    <span>PostImages</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>
              </div>

              <p className="text-[10px] text-emerald-800 leading-snug">
                <strong>Por que usar link direto?</strong> Fotos com link de sites como <strong>ImgBB</strong> ou <strong>PostImages</strong> abrem instantaneamente no celular de qualquer cliente, nunca quebram e não dependem do servidor da aplicação!
              </p>

              <div className="flex gap-2 pt-1">
                <div className="relative flex-1">
                  <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    placeholder="Ex: https://i.ibb.co/xyz/minha-pizza.jpg"
                    value={customPhotoInput}
                    onChange={(e) => setCustomPhotoInput(e.target.value)}
                    className="w-full bg-white border border-emerald-300 rounded-xl pl-8 pr-2.5 py-2 text-xs text-slate-800 outline-none focus:border-emerald-600 font-mono shadow-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    if (editingPhotoItem && customPhotoInput.trim()) {
                      const permanentUrl = await uploadProductImage(editingPhotoItem.id, customPhotoInput.trim());
                      await handleSavePhoto(editingPhotoItem, permanentUrl);
                    }
                  }}
                  disabled={!customPhotoInput.trim() || customPhotoInput === editingPhotoItem.image}
                  className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-extrabold text-xs px-3.5 py-2 rounded-xl transition cursor-pointer shrink-0 shadow-sm flex items-center gap-1"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Salvar Link</span>
                </button>
              </div>
            </div>

            {/* Opção 2: Upload de Arquivo do Dispositivo */}
            <div className="space-y-1.5 text-left border-t border-slate-100 pt-3">
              <label className="text-[11px] font-bold text-slate-700 block">
                Opção 2: Ou Enviar Foto Direto do Celular / Computador
              </label>
              <label className="w-full bg-slate-50 hover:bg-slate-100 border-2 border-dashed border-slate-200 rounded-xl p-3 flex flex-col items-center justify-center gap-1.5 cursor-pointer transition text-center group">
                <Upload className="w-5 h-5 text-slate-500 group-hover:scale-110 transition" />
                <span className="text-xs font-bold text-slate-700">
                  {isCompressingPhoto ? "Otimizando e salvando imagem..." : "Clique para escolher uma foto do seu aparelho"}
                </span>
                <span className="text-[10px] text-slate-400">
                  A imagem é otimizada para carregamento rápido
                </span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={isCompressingPhoto}
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file && editingPhotoItem) {
                      try {
                        setIsCompressingPhoto(true);
                        const compressed = await compressImage(file, 640, 0.80, true);
                        if (compressed) {
                          const permanentUrl = await uploadProductImage(editingPhotoItem.id, compressed);
                          setCustomPhotoInput(permanentUrl);
                          await handleSavePhoto(editingPhotoItem, permanentUrl);
                        }
                      } catch (err) {
                        console.error("Erro ao enviar foto:", err);
                      } finally {
                        setIsCompressingPhoto(false);
                        e.target.value = "";
                      }
                    }
                  }}
                />
              </label>
            </div>

            {/* Opção 3: Escolher da Galeria de Fotos Oficiais da Pizzaria */}
            <div className="space-y-2 text-left border-t border-slate-100 pt-3">
              <label className="text-[11px] font-bold text-slate-700 block">
                Opção 3: Escolher da Galeria Oficial de Fotos Reais
              </label>
              <div className="grid grid-cols-4 sm:grid-cols-4 gap-2">
                {[
                  { name: "2 Amores", url: "/pizza_2_amores.jpg" },
                  { name: "Calabresa Aceb.", url: "/pizza_calabresa_acebolada.jpg" },
                  { name: "Alho", url: "/pizza_alho.jpg" },
                  { name: "Calabresa", url: "/pizza_calabresa.jpg" },
                  { name: "Marguerita", url: "/pizza_marguerita.jpg" },
                  { name: "4 Queijos", url: "/pizza_quatro_queijos.jpg" },
                  { name: "Bacon", url: "/pizza_bacon.jpg" },
                  { name: "Logo Pizza Bar", url: "/pizzabar_logo.webp" },
                ].map((photo) => (
                  <button
                    key={photo.url}
                    type="button"
                    onClick={async () => {
                      setCustomPhotoInput(photo.url);
                      await handleSavePhoto(editingPhotoItem, photo.url);
                    }}
                    className={`p-1.5 rounded-xl border flex flex-col items-center gap-1 transition cursor-pointer text-center group hover:border-red-500 hover:bg-red-50 ${
                      editingPhotoItem.image === photo.url ? "border-red-600 bg-red-50 ring-2 ring-red-400" : "border-slate-200 bg-slate-50"
                    }`}
                  >
                    <img 
                      src={photo.url} 
                      alt={photo.name} 
                      className="w-12 h-12 rounded-lg object-cover bg-slate-200 border border-slate-200 group-hover:scale-105 transition"
                      referrerPolicy="no-referrer"
                    />
                    <span className="text-[10px] font-extrabold text-slate-700 leading-tight truncate w-full">
                      {photo.name}
                    </span>
                  </button>
                ))}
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

      {/* MODAL PARA CRIAR / PUBLICAR NOVO PRODUTO */}
      {isCreatingPost && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-4 sm:p-5 border border-slate-200 shadow-2xl space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-black">
                  <Plus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-sm sm:text-base text-slate-900">Publicar Novo Produto no Feed e Cardápio</h3>
                  <p className="text-[11px] text-slate-500">Aparecerá automaticamente para seus clientes</p>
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
              <div>
                <label className="font-bold text-slate-700 block mb-1">Nome do Produto / Sabor *</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Pizza Bacon Especial"
                  value={newItemName}
                  onChange={(e) => {
                    const val = e.target.value;
                    setNewItemName(val);
                    if (isDrinkItem(val) && (!newItemCategoryId || newItemCategoryId.includes("salgada") || newItemCategoryId.includes("doce"))) {
                      const refriCat = categories.find(c => c.id === "cat_refri" || c.id.includes("refri") || c.name.toLowerCase().includes("refrigerante") || c.name.toLowerCase().includes("refri"));
                      if (refriCat) setNewItemCategoryId(refriCat.id);
                    }
                  }}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 outline-none focus:border-blue-500 font-semibold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Categoria *</label>
                  <select
                    value={newItemCategoryId}
                    onChange={(e) => setNewItemCategoryId(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs text-slate-900 outline-none focus:border-blue-500 font-bold"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                {(newItemCategoryId.includes("salgada") || newItemCategoryId.includes("doce") || newItemCategoryId.includes("pizza")) && (
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Tipo de Pizza</label>
                    <select
                      value={newItemFlavorType}
                      onChange={(e) => setNewItemFlavorType(e.target.value as any)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs text-slate-900 outline-none focus:border-blue-500 font-bold"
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
                      <label className="text-[10px] text-slate-600 block">30cm (R$)</label>
                      <input
                        type="text"
                        placeholder="Ex: 41,90"
                        value={newItemPrice30cm}
                        onChange={(e) => setNewItemPrice30cm(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-900 outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-600 block">40cm (R$)</label>
                      <input
                        type="text"
                        placeholder="Ex: 49,90"
                        value={newItemPrice40cm}
                        onChange={(e) => setNewItemPrice40cm(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-900 outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-600 block">Delivery 30cm (R$)</label>
                      <input
                        type="text"
                        placeholder="Ex: 41,90"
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
                    <label className="font-bold text-slate-700 block mb-1">Preço (R$)</label>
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

              <div>
                <label className="font-bold text-slate-700 block mb-1">Descrição</label>
                <textarea
                  rows={2}
                  placeholder="Ingredientes e detalhes especiais do sabor..."
                  value={newItemDescription}
                  onChange={(e) => setNewItemDescription(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 outline-none focus:border-blue-500"
                />
              </div>

              {/* Foto */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 block">Foto do Produto (Arquivo ou Link)</label>
                <div className="flex gap-2">
                  <label className="bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 px-3 py-2 rounded-xl text-xs font-black cursor-pointer flex items-center gap-1.5 shrink-0 transition">
                    <Camera className="w-3.5 h-3.5" />
                    <span>Upload Foto</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          try {
                            const compressed = await compressImage(file, 640, 0.80, true);
                            if (compressed) {
                              const permanentUrl = await uploadProductImage("feed_" + Date.now(), compressed);
                              setNewItemImage(permanentUrl);
                            }
                          } catch (err) {
                            console.error(err);
                          } finally {
                            e.target.value = "";
                          }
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
                  className="bg-blue-600 hover:bg-blue-700 text-white font-black px-5 py-2 rounded-xl transition shadow-md cursor-pointer flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Publicar no Feed</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL PARA EDITAR PRODUTO */}
      {editingItem && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full p-4 sm:p-5 border border-slate-200 shadow-2xl space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-black">
                  <Edit className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-black text-sm sm:text-base text-slate-900">Editar Post / Produto</h3>
                  <p className="text-[11px] text-slate-500">Alterações são sincronizadas em tempo real</p>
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
                    className={`w-full border rounded-xl px-2.5 py-2 text-xs outline-none font-black ${
                      editingItem.isAvailable === false ? "bg-amber-50 border-amber-300 text-amber-800" : "bg-emerald-50 border-emerald-300 text-emerald-800"
                    }`}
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
                      <label className="text-[10px] text-slate-600 block">30cm (R$)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={editingItem.price30cm || ""}
                        onChange={(e) => setEditingItem({ ...editingItem, price30cm: parseFloat(e.target.value) || 0 })}
                        className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-900 outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-600 block">40cm (R$)</label>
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
                    <label className="font-bold text-slate-700 block mb-1">Preço (R$)</label>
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
                  <label className="bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 px-3 py-2 rounded-xl text-xs font-black cursor-pointer flex items-center gap-1.5 shrink-0 transition">
                    <Camera className="w-3.5 h-3.5" />
                    <span>Upload Foto</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (file && editingItem) {
                          try {
                            const compressed = await compressImage(file, 640, 0.80, true);
                            if (compressed) {
                              const permanentUrl = await uploadProductImage(editingItem.id, compressed);
                              setEditingItem({ ...editingItem, image: permanentUrl });
                            }
                          } catch (err) {
                            console.error(err);
                          } finally {
                            e.target.value = "";
                          }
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

                {/* Galeria Oficial de Fotos Reais para escolha rápida */}
                <div className="pt-1.5">
                  <span className="text-[10px] font-bold text-slate-600 block mb-1">Ou selecione uma foto oficial da pizzaria:</span>
                  <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                    {[
                      { name: "2 Amores", url: "/pizza_2_amores.jpg" },
                      { name: "Calabresa Aceb.", url: "/pizza_calabresa_acebolada.jpg" },
                      { name: "Alho", url: "/pizza_alho.jpg" },
                      { name: "Calabresa", url: "/pizza_calabresa.jpg" },
                      { name: "Marguerita", url: "/pizza_marguerita.jpg" },
                      { name: "4 Queijos", url: "/pizza_quatro_queijos.jpg" },
                      { name: "Bacon", url: "/pizza_bacon.jpg" },
                      { name: "Logo", url: "/pizzabar_logo.webp" },
                    ].map((photo) => (
                      <button
                        key={photo.url}
                        type="button"
                        onClick={() => setEditingItem({ ...editingItem, image: photo.url })}
                        className={`p-1 rounded-lg border flex flex-col items-center gap-0.5 transition cursor-pointer text-center hover:border-red-500 hover:bg-red-50 ${
                          editingItem.image === photo.url ? "border-red-600 bg-red-50 ring-2 ring-red-400" : "border-slate-200 bg-slate-50"
                        }`}
                      >
                        <img 
                          src={photo.url} 
                          alt={photo.name} 
                          className="w-8 h-8 rounded object-cover bg-slate-200 border border-slate-200"
                          referrerPolicy="no-referrer"
                        />
                        <span className="text-[8.5px] font-extrabold text-slate-700 leading-tight truncate w-full">
                          {photo.name}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {editingItem.image && (
                  <div className="flex items-center gap-2 mt-1 bg-slate-50 p-1.5 rounded-lg border border-slate-200">
                    <img src={editingItem.image} alt="Prévia" className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0" referrerPolicy="no-referrer" />
                    <div className="text-[10px] text-slate-600 truncate min-w-0">
                      <span className="font-bold block text-slate-800">Foto selecionada:</span>
                      <span className="truncate block font-mono text-[9px]">{editingItem.image.startsWith("data:") ? "Imagem carregada (base64)" : editingItem.image}</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-between items-center pt-3 border-t border-slate-100">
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
