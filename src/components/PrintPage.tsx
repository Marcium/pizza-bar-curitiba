import React, { useEffect, useState } from "react";

export interface ComandaBlock {
  id: 'logo' | 'title' | 'date' | 'order_info' | 'items' | 'observations' | 'address' | 'totals';
  label: string;
  fontSizeScale: number;
  highlight: boolean;
  visible: boolean;
}

const defaultComandaBlocks: ComandaBlock[] = [
  { id: 'logo', label: '🍕 CABEÇALHO & LOGO DA LOJA', fontSizeScale: 1.0, highlight: false, visible: true },
  { id: 'title', label: '🏷️ TÍTULO PRINCIPAL (DELIVERY/MESA/VIA)', fontSizeScale: 1.0, highlight: false, visible: true },
  { id: 'date', label: '📅 DATA E HORA DE EMISSÃO', fontSizeScale: 1.0, highlight: false, visible: true },
  { id: 'order_info', label: '👤 NÚMERO DO PEDIDO E CLIENTE', fontSizeScale: 1.0, highlight: false, visible: true },
  { id: 'items', label: '🍕 LISTA DE PIZZAS & NÃO-PIZZAS', fontSizeScale: 1.0, highlight: false, visible: true },
  { id: 'observations', label: '⚠️ OBSERVAÇÕES GERAIS', fontSizeScale: 1.0, highlight: false, visible: true },
  { id: 'address', label: '📍 ENDEREÇO DE ENTREGA COMPLETO', fontSizeScale: 1.0, highlight: false, visible: true },
  { id: 'totals', label: '💰 TOTAL DA COMANDA E TROCO', fontSizeScale: 1.0, highlight: false, visible: true },
];

interface PrintPageProps {
  orderId: string | null;
  printType: string | null;
  motoboySettlement?: string | null;
}

export default function PrintPage({ orderId, printType, motoboySettlement }: PrintPageProps) {
  const [order, setOrder] = useState<any | null>(null);
  const [printSettings, setPrintSettings] = useState<any>({
    storeName: "PIZZA BAR",
    paperWidth: 76,
    showStoreHeader: true,
    showLogo: true,
    itemFontSize: 14,
    titleFontSize: 20,
    headerFontSize: 17,
  });
  const [categories, setCategories] = useState<any[]>([]);
  const [ordersList, setOrdersList] = useState<any[]>([]);

  useEffect(() => {
    // Load state from localStorage
    try {
      const savedOrders = localStorage.getItem("pizza_orders");
      const orders = savedOrders ? JSON.parse(savedOrders) : [];
      setOrdersList(orders);

      if (orderId) {
        const found = orders.find((o: any) => String(o.id) === String(orderId));
        setOrder(found || null);
      }

      const savedSettings = localStorage.getItem("pizza_print_settings");
      if (savedSettings) {
        setPrintSettings(JSON.parse(savedSettings));
      }

      const savedCategories = localStorage.getItem("pizza_categories");
      if (savedCategories) {
        setCategories(JSON.parse(savedCategories));
      }
    } catch (e) {
      console.error("Error loading data for PrintPage:", e);
    }
  }, [orderId]);

  // Auto trigger print
  useEffect(() => {
    if (order || motoboySettlement) {
      const timer = setTimeout(() => {
        window.print();
      }, 800);
      return () => clearTimeout(timer);
    }
  }, [order, motoboySettlement]);

  const handleClose = () => {
    window.close();
  };

  const isItemPizza = (it: any) => {
    if (!it) return false;
    if (it.type === "pizza_multi") return true;
    if (it.type === "simple") {
      const menuItem = it.menuItem;
      if (!menuItem) return false;
      const cat = categories.find(c => c.id === menuItem.categoryId);
      if (cat) {
        const catType = (cat.type || "").toLowerCase();
        const catName = (cat.name || "").toLowerCase();
        if (catType === "pizza" || catName.includes("pizza") || catName.includes("salgada") || catName.includes("doce")) return true;
      }
      if (menuItem.name?.toLowerCase().includes("pizza")) return true;
    }
    return false;
  };

  const renderUniversalComandaMarkup = (orderInfo: any, isKitchenCopyInput: boolean = false) => {
    const { 
      orderNumber, 
      createdAt, 
      clientName, 
      orderType, 
      items = [], 
      observations, 
      isEstufa, 
      tableNumber,
      total,
      paymentMethod,
      changeValue,
      address,
      deliveryFee,
      discount,
      subtotal,
      couponCode,
      assignedMotoboy
    } = orderInfo;

    const finalDiscount = typeof discount === "number" ? discount : 0;
    const finalDeliveryFee = typeof deliveryFee === "number" ? deliveryFee : 0;

    const computedTotalFromItems = items.reduce((sum: number, it: any) => {
      const p = typeof it.price === "number" ? it.price : (it.menuItem?.price || 0);
      const q = typeof it.quantity === "number" ? it.quantity : 1;
      return sum + (p * q);
    }, 0);

    const calculatedTotal = (typeof total === "number" && total > 0) ? total : Math.max(0, computedTotalFromItems + finalDeliveryFee - finalDiscount);
    const finalSubtotal = typeof subtotal === "number" ? subtotal : computedTotalFromItems;

    const isActualEstufa = isEstufa || orderType === "estufa";
    const otClean = String(orderType || "").toLowerCase();
    const nrClean = String(orderNumber || "").toLowerCase();
    const nameClean = String(clientName || "").toLowerCase();

    const isViagemOrMesaOrEstufa = 
      otClean.includes("retirada") || 
      otClean.includes("mesa") || 
      otClean.includes("estufa") ||
      otClean.includes("viagem") ||
      otClean.includes("balcao") ||
      isActualEstufa ||
      nrClean.includes("balcao") ||
      nrClean.includes("viagem") ||
      nrClean.includes("estufa") ||
      nameClean.includes("mesa") ||
      nameClean.includes("viagem") ||
      nameClean.includes("estufa") ||
      (address?.street?.toLowerCase()?.includes("mesa") || false) ||
      (address?.street?.toLowerCase()?.includes("viagem") || false) ||
      (address?.street?.toLowerCase()?.includes("estufa") || false) ||
      (address?.neighborhood?.toLowerCase()?.includes?.("mesa") || false) ||
      (address?.neighborhood?.toLowerCase()?.includes?.("viagem") || false) ||
      (address?.neighborhood?.toLowerCase()?.includes?.("estufa") || false) ||
      (address?.reference?.toLowerCase()?.includes?.("mesa") || false) ||
      (address?.reference?.toLowerCase()?.includes?.("balcão") || false) ||
      (address?.reference?.toLowerCase()?.includes?.("viagem") || false);

    const isKitchenCopy = isKitchenCopyInput && !isViagemOrMesaOrEstufa;

    const nonPizzaQty = items.reduce((sum: number, it: any) => {
      if (isItemPizza(it)) return sum;
      return sum + (it.quantity || 1);
    }, 0);

    let formattedDate = "";
    try {
      formattedDate = new Date(createdAt || new Date()).toLocaleString("pt-BR", {
        dateStyle: "short",
        timeStyle: "short"
      });
    } catch (e) {
      formattedDate = new Date().toLocaleString("pt-BR", {
        dateStyle: "short",
        timeStyle: "short"
      });
    }

    const headerTitle = isActualEstufa 
      ? "ESTUFA" 
      : orderType === "mesa" 
        ? "MESA" 
        : (orderType === "retirada" ? "VIAGEM" : "DELIVERY");

    const displayClientName = clientName || address?.clientName || "";
    const displayTableNumber = tableNumber || address?.number || "";

    const blocks = defaultComandaBlocks;

    return (
      <div className="relative text-black bg-white p-4 font-mono text-center select-text w-full">
        {nonPizzaQty > 0 && (
          <div 
            className="absolute top-2 right-4 w-12 h-12 rounded-full border-[3px] border-black text-black bg-white flex flex-col items-center justify-center font-sans z-10 select-none shadow-sm"
            style={{
              fontWeight: 900,
              fontSize: "18px",
              lineHeight: "1.0"
            }}
          >
            <span className="text-[7px] font-black tracking-wider text-zinc-800 uppercase leading-none mb-0.5">ITENS</span>
            <span className="leading-none font-black">{nonPizzaQty}</span>
          </div>
        )}

        {blocks
          .filter((block: ComandaBlock) => block.visible !== false)
          .map((block: ComandaBlock) => {
            const scale = block.fontSizeScale || 1.0;
            const isHighlighted = block.highlight || false;

            switch (block.id) {
              case 'logo':
                if (isActualEstufa) {
                  return (
                    <div key="logo" className="text-center py-2 border-b border-black border-dashed mb-4">
                      <p className="font-sans font-black tracking-widest uppercase text-black" style={{ fontSize: `${28 * scale}px`, fontWeight: 999 }}>
                        ESTUFA
                      </p>
                    </div>
                  );
                }
                return null;

              case 'title':
                return (isActualEstufa || headerTitle || isKitchenCopy) && (
                  <div key="title" className="text-center my-2">
                    <p 
                      className="text-center font-black uppercase tracking-widest my-0 py-1 inline-block mx-auto"
                      style={{
                        fontSize: `${(isActualEstufa ? 38 : (headerTitle === "DELIVERY" ? 18 : 32)) * scale}px`,
                        fontWeight: 999,
                        lineHeight: "1.1",
                        backgroundColor: (isActualEstufa || isKitchenCopy || isHighlighted) ? "black" : "transparent",
                        color: (isActualEstufa || isKitchenCopy || isHighlighted) ? "white" : "black",
                        padding: (isActualEstufa || isKitchenCopy || isHighlighted) ? "6px 12px" : "2px 6px",
                        border: "3px solid black",
                        borderRadius: "4px",
                        marginBottom: "8px"
                      }}
                    >
                      {isKitchenCopy ? "VIA COZINHA" : (isActualEstufa ? "🔥 ESTUFA 🔥" : headerTitle)}
                    </p>
                  </div>
                );

              case 'date':
                return (
                  <p 
                    key="date"
                    className={`print-date-text text-center font-bold mt-2 mb-2 font-mono leading-relaxed ${isHighlighted ? "bg-black text-white px-2 py-1 inline-block border-2 border-black rounded" : ""}`} 
                    style={{ fontSize: `${(printSettings.itemFontSize || 14) * scale}px` }}
                  >
                    {formattedDate}
                  </p>
                );

              case 'order_info':
                return (
                  <div 
                    key="order_info" 
                    className={`print-order-info ${isHighlighted ? "bg-zinc-100 border-3 border-black p-3 my-3" : "border-t border-b border-black border-dashed"} text-center py-2 space-y-1.5 my-2 leading-relaxed`}
                  >
                    {orderNumber !== "BALCÃO" && orderNumber !== "VIAGEM" && (
                      isActualEstufa ? (
                        <p className="font-black uppercase tracking-wider text-center" style={{ fontSize: `${((printSettings.titleFontSize || 20) + 2) * scale}px` }}>
                          ESTUFA
                        </p>
                      ) : (
                        <p className="font-black uppercase tracking-wider" style={{ fontSize: `${((printSettings.titleFontSize || 20) + 1) * scale}px` }}>
                          Nº: {orderNumber}
                        </p>
                      )
                    )}
                    {displayClientName.toUpperCase() !== "REPOSIÇÃO DE ESTUFA" && (
                      <p className="font-extrabold uppercase tracking-wide" style={{ fontSize: `${(printSettings.headerFontSize || 17) * scale}px` }}>
                        CLIENTE: {displayClientName.trim() === "" ? "Não informado" : displayClientName}
                      </p>
                    )}
                    {isKitchenCopy && (
                      <p className="font-semibold uppercase" style={{ fontSize: `${((printSettings.headerFontSize || 17) - 2) * scale}px` }}>
                        ESTILO: {orderType === "mesa" ? "MESA (LOCAL)" : orderType === "retirada" ? "VIAGEM" : "DELIVERY"}
                      </p>
                    )}
                    {orderType === "mesa" && displayTableNumber && (
                      <p className="font-black uppercase bg-black text-white px-3 py-1 inline-block mx-auto mt-1 rounded" style={{ fontSize: `${(printSettings.headerFontSize || 17) * scale}px` }}>
                        MESA: {displayTableNumber}
                      </p>
                    )}
                  </div>
                );

              case 'items':
                return (
                  <div 
                    key="items" 
                    className={`${isHighlighted ? "border-3 border-black p-3 bg-zinc-50" : ""} space-y-4 my-3 text-center`}
                  >
                    {items.length === 0 ? (
                      <p className="text-zinc-400 text-sm italic py-2">Nenhum item selecionado</p>
                    ) : (
                      items.map((it: any, idx: number) => {
                        const checkPizza = isItemPizza(it);

                        if (!checkPizza) {
                          let name = "";
                          if (it.type === "combo") {
                            const flavorList = (it.flavors || []).join(" e ");
                            name = `${it.menuItem?.name || "Combo"} (${it.targetSize}) - Pizza: ${flavorList || "Metade/Metade"} c/ ${it.border || "S/ Borda"} - Refri: ${it.drink || "S/ Refri"}`;
                          } else {
                            name = it.type === "simple" ? (it.menuItem?.name || "Bebida/Extra") : "Item Extra";
                          }
                          
                          if (isKitchenCopy) {
                            return (
                              <div key={idx} className="border-3 border-black p-2 my-2 bg-white text-black rounded-lg text-center flex flex-col items-center justify-center space-y-1">
                                <div className="w-8 h-8 rounded-full border-3 border-black bg-black text-white flex items-center justify-center font-bold text-sm font-sans">
                                  {it.quantity}X
                                </div>
                                <p className="font-extrabold uppercase text-black leading-tight text-sm">
                                  {name}
                                </p>
                                {it.observations && (
                                  <p className="italic font-black text-black bg-zinc-100 p-0.5 inline-block border border-black text-xs">
                                    OBS: {it.observations.toUpperCase()}
                                  </p>
                                )}
                              </div>
                            );
                          } else {
                            const unitPrice = it.price !== undefined ? it.price : (it.menuItem?.price || 0);
                            const itemSubtotal = unitPrice * (it.quantity || 1);
                            return (
                              <div key={idx} className="print-non-pizza-row text-center py-1.5 border-b border-zinc-200 last:border-0 flex items-center justify-between gap-2 w-full">
                                <div className="text-left min-w-0 flex-grow">
                                  <p className="print-non-pizza-text font-extrabold uppercase text-zinc-900 text-sm">
                                    • {it.quantity}x {name}
                                  </p>
                                  {it.observations && (
                                    <p className="print-non-pizza-obs italic font-black text-zinc-800 bg-zinc-100 p-0.5 inline-block rounded border border-zinc-300 text-xs mt-0.5">
                                      OBS: {it.observations.toUpperCase()}
                                    </p>
                                  )}
                                </div>
                                <div className="print-non-pizza-price text-right shrink-0 font-bold text-zinc-800 text-xs whitespace-nowrap">
                                  <span>R$ {unitPrice.toFixed(2)}</span>
                                  {it.quantity > 1 && (
                                    <span className="block text-[9px] text-zinc-500 font-medium font-sans">Subtotal: R$ {itemSubtotal.toFixed(2)}</span>
                                  )}
                                </div>
                              </div>
                            );
                          }
                        }

                        // Pizza representation
                        const flavorsArr = it.flavors || (it.menuItem ? [it.menuItem] : []);
                        const numFlavors = flavorsArr.length;

                        return (
                          <div key={idx} className="print-pizza-item py-3 border-b border-dashed border-zinc-350 last:border-0 text-left w-full mx-auto space-y-2">
                            <div className="print-pizza-header flex justify-between items-start w-full">
                              <div className="print-pizza-header-left flex flex-col space-y-0.5">
                                <span className="print-pizza-title font-extrabold uppercase text-zinc-950 text-base" style={{ fontWeight: 999 }}>
                                  {it.quantity}X PIZZA
                                </span>
                                {!isKitchenCopy && !isActualEstufa && (
                                  <span className="print-pizza-price font-black text-zinc-950 font-mono text-sm pt-0.5">
                                    R$ {((it.price || 0) * it.quantity).toFixed(2)}
                                  </span>
                                )}
                              </div>

                              <div className="print-pizza-size-circle border-[4px] border-black rounded-full flex items-center justify-center font-black select-none shrink-0" style={{
                                width: `${55 * scale}px`,
                                height: `${55 * scale}px`,
                                minWidth: `${55 * scale}px`,
                                minHeight: `${55 * scale}px`,
                              }}>
                                <span className="font-sans text-black font-extrabold text-center block leading-none text-base" style={{ fontWeight: 1000 }}>
                                  {it.size === "30cm" ? "30" : "40"}
                                  <span className="cm-unit block text-[6px] tracking-tighter" style={{ marginTop: '1px' }}>CM</span>
                                </span>
                              </div>
                            </div>

                            <div className="print-pizza-flavors pl-2 space-y-2">
                              {(() => {
                                const grouped: { name: string; count: number }[] = [];
                                flavorsArr.forEach((fl: any) => {
                                  const rawName = typeof fl === "string" ? fl : (fl?.name || fl?.menuItem?.name || JSON.stringify(fl) || "SABOR");
                                  const name = String(rawName).toUpperCase();
                                  const existing = grouped.find(g => g.name === name);
                                  if (existing) {
                                    existing.count += 1;
                                  } else {
                                    grouped.push({ name, count: 1 });
                                  }
                                });
                                const totalParts = flavorsArr.length || 1;
                                return grouped.map((g, fIdx) => {
                                  const fraction = isActualEstufa 
                                    ? "1/1"
                                    : (g.count === totalParts ? "1/1" : `${g.count}/${totalParts}`);
                                  return (
                                    <div 
                                      key={fIdx} 
                                      className="print-flavor-item flex items-center justify-between text-left text-black font-sans py-2 border-b border-black/10 last:border-0"
                                      style={{ fontSize: `${((printSettings.itemFontSize || 14) + 2) * scale}px`, fontWeight: 999 }}
                                    >
                                      <span className="font-sans text-black uppercase tracking-wider leading-normal">
                                        <strong>• [ {fraction} ] {g.name}</strong>
                                      </span>
                                    </div>
                                  );
                                });
                              })()}
                            </div>

                            {it.selectedBorder && it.selectedBorder !== "Sem Borda Recheada" && it.selectedBorder !== "Sem Borda" ? (
                              <div className="print-item-border-details pl-2 my-1 border-l-3 border-black bg-zinc-100 p-0.5 font-black text-black leading-none uppercase text-xs">
                                BORDA: {it.selectedBorder.toUpperCase()} {it.selectedBorderPrice > 0 && `(+ R$ ${it.selectedBorderPrice.toFixed(2)})`}
                              </div>
                            ) : null}

                            {it.observations && (
                              <p className="print-item-obs-details pl-2 uppercase tracking-tight font-black text-red-700 italic text-[10px]">
                                OBS: {it.observations.toUpperCase()}
                              </p>
                            )}

                            {!isActualEstufa && !isKitchenCopy && (
                              <div className="print-item-unit-price pl-2 text-[9px] text-zinc-500 font-medium">
                                <span>Preço Unitário: R$ {(it.price || 0).toFixed(2)}</span>
                                {it.quantity > 1 && (
                                  <span className="ml-2 font-bold text-zinc-700">(R$ {((it.price || 0) * it.quantity).toFixed(2)} total)</span>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                );

              case 'observations':
                return observations && (
                  <div 
                    key="observations" 
                    className={`border-2 border-black p-3 text-center mt-4 font-black uppercase mx-auto max-w-[280px] bg-zinc-50 leading-relaxed ${isHighlighted ? "bg-black text-white border-dashed border-2 border-white" : ""}`} 
                    style={{ fontSize: `${(printSettings.itemFontSize || 14) * scale}px` }}
                  >
                    ⚠️ OBSERVAÇÃO GERAL:<br />
                    {observations.toUpperCase()}
                  </div>
                );

              case 'address':
                return (orderType === "entrega" || orderType === "delivery") && address && !isKitchenCopy && (
                  <div 
                    key="address" 
                    className="border-3 border-black bg-white p-3 text-left my-3 font-mono leading-relaxed space-y-2.5"
                    style={{ fontSize: `${(printSettings.itemFontSize || 14) * scale}px` }}
                  >
                    <div className="border border-black p-2 bg-white text-black">
                      <p className="font-black text-sm">
                        📞 CONTATO: <span className="underline text-base">{address.phone}</span>
                      </p>
                    </div>

                    <div className="border-2 border-black p-2 space-y-1.5 bg-white text-black">
                      <p className="font-black uppercase tracking-wider text-center border-b border-black pb-1 text-xs">
                        📍 ENDEREÇO DE ENTREGA
                      </p>
                      
                      <p className="font-black text-base leading-tight">
                        RUA: <span className="underline">{address.street?.toUpperCase()}</span>
                      </p>
                      
                      <div className="flex gap-2 items-center border-t border-b border-black py-1 my-1">
                        <p className="font-black text-lg">
                          Nº: <span className="border border-black px-1.5 py-0.5">{address.number}</span>
                        </p>
                      </div>

                      <p className="font-black text-sm">
                        BAIRRO: {address.neighborhood?.toUpperCase()}
                      </p>
                    </div>

                    {address.reference && (
                      <div className="border border-black p-2 bg-white text-black">
                        <p className="font-bold uppercase text-[9px] text-zinc-600 tracking-wider">💡 COMPLEMENTO / REF:</p>
                        <p className="font-black leading-tight uppercase mt-0.5 text-xs">
                          {address.reference.toUpperCase()}
                        </p>
                      </div>
                    )}

                    {assignedMotoboy && (
                      <p className="font-black text-xs text-black border border-dashed border-black p-1 text-center">
                        👤 MOTOBOY: {assignedMotoboy.toUpperCase()}
                      </p>
                    )}
                  </div>
                );

              case 'totals':
                if (typeof calculatedTotal !== "number" || isKitchenCopy) return null;
                const isDeliveryOrder = orderType === "entrega" || orderType === "delivery";
                return (
                  <div 
                    key="totals" 
                    className="print-totals-block border-t-2 border-b-2 border-black py-2 my-3 leading-relaxed space-y-2 text-center text-black font-mono w-full"
                  >
                    {!isDeliveryOrder && (
                      <div className="h-12 bg-white border border-black border-dashed rounded-lg my-2 w-full">
                      </div>
                    )}

                    <div className="text-left space-y-1 py-0.5">
                      {typeof finalSubtotal === "number" && (
                        <p className="flex justify-between font-bold text-[11px] border-b border-dashed border-zinc-200 pb-0.5 text-black">
                          <span>SUBTOTAL ITENS:</span> <span>R$ {finalSubtotal.toFixed(2)}</span>
                        </p>
                      )}
                      {isDeliveryOrder && typeof finalDeliveryFee === "number" && (
                        <p className="flex justify-between font-bold text-[11px] border-b border-dashed border-zinc-200 pb-0.5 text-black">
                          <span>TAXA ENTREGA:</span> <span>R$ {finalDeliveryFee.toFixed(2)}</span>
                        </p>
                      )}
                      {typeof finalDiscount === "number" && finalDiscount > 0 && (
                        <p className="flex justify-between font-black text-[11px] text-black border-b border-dashed border-zinc-200 pb-0.5">
                          <span>DESCONTOS / CUPOM:</span> 
                          <span>- R$ {finalDiscount.toFixed(2)}</span>
                        </p>
                      )}
                      {couponCode && (
                        <p className="font-bold text-[9px] text-zinc-600">CUPOM APLICADO: {couponCode.toUpperCase()}</p>
                      )}
                    </div>

                    <div className="print-final-total-box border-2 border-black rounded-xl p-2.5 bg-white text-black select-none mt-1">
                      <div className="flex items-center justify-between">
                        <span className="font-black text-xs uppercase">
                          {isDeliveryOrder ? "COBRAR DO CLIENTE:" : "TOTAL DO PEDIDO:"}
                        </span>
                        <span className="font-black text-xl">R$ {calculatedTotal.toFixed(2)}</span>
                      </div>

                      {(paymentMethod === "dinheiro" || paymentMethod === "cartao_credito" || paymentMethod === "cartao_debito" || (typeof paymentMethod === "string" && paymentMethod.includes("cartao")) || paymentMethod === "pix") && (
                        <div className="mt-2 pt-2 border-t border-black border-dashed flex flex-col items-center justify-center py-0.5">
                          <p className="text-[9px] font-black text-black tracking-widest uppercase mb-1">FORMA DE PAGAMENTO</p>
                          <div className="flex items-center gap-2 justify-center w-full">
                            {paymentMethod === "dinheiro" && (
                              <div className="flex items-center justify-center font-black font-sans text-black text-4xl leading-none">
                                $
                              </div>
                            )}
                            {(paymentMethod === "cartao_credito" || paymentMethod === "cartao_debito" || (typeof paymentMethod === "string" && paymentMethod.includes("cartao"))) && (
                              <div className="flex items-center justify-center border-4 border-black rounded-full bg-white text-black font-black font-sans shrink-0 w-8 h-8 text-xl">
                                C
                              </div>
                            )}
                            {paymentMethod === "pix" && (
                              <div className="flex flex-col items-center justify-center border-2 border-black rounded p-1 font-black font-sans text-black text-center text-sm leading-none">
                                <span>PIX</span>
                              </div>
                            )}
                            <span className="text-sm font-black uppercase tracking-wider">
                              {paymentMethod === "dinheiro" ? "DINHEIRO" : 
                               paymentMethod === "cartao_credito" ? "CARTÃO CRÉDITO" : 
                               paymentMethod === "cartao_debito" ? "CARTÃO DÉBITO" : 
                               paymentMethod === "pix" ? "PIX" : String(paymentMethod).toUpperCase()}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>

                    {paymentMethod === "dinheiro" && changeValue && changeValue > 0 ? (
                      <div className="border border-black text-black p-1.5 rounded text-center mt-1 space-y-0.5">
                        <p className="font-black text-[11px]">💵 TROCO PARA: R$ {changeValue.toFixed(2)}</p>
                        <p className="font-black text-xs border border-black py-0.5 inline-block px-2">RETORNAR TROCO: R$ {(changeValue - calculatedTotal).toFixed(2)}</p>
                      </div>
                    ) : null}
                  </div>
                );

              default:
                return null;
            }
          })}

        <div className="print-cut-line border-t border-dashed border-zinc-350 pt-3 text-center text-zinc-500 font-extrabold select-none tracking-wider mt-4 text-xs">
          {isKitchenCopy ? "--- VIA IMPRESSÃO COZINHA ---" : "--- FINAL DE IMPRESSÃO ---"}
        </div>
      </div>
    );
  };

  const renderMotoboySettlement = (name: string) => {
    const unpaidOrders = ordersList.filter(
      o => o.assignedMotoboy === name && o.status === "completed" && !o.motoboySettled
    );
    const unpaidEarnings = unpaidOrders.reduce((sum, o) => sum + (o.deliveryFee || 0), 0);

    return (
      <div className="bg-white text-black p-4 font-mono text-left w-full max-w-sm mx-auto border-2 border-black">
        {printSettings.showStoreHeader && (
          <div className="text-center mb-4">
            {printSettings.showLogo && <p className="text-center text-3xl mb-1">🍕</p>}
            <p className="text-xl font-black border-b border-black pb-1 uppercase">{printSettings.storeName || "PIZZA BAR"}</p>
            <p className="text-xs">{printSettings.storeAddress || ""}</p>
            <p className="text-xs border-b border-black border-dashed pb-1">
              {new Date().toLocaleDateString("pt-BR")} - {new Date().toLocaleTimeString("pt-BR", {hour: "2-digit", minute: "2-digit"})}
            </p>
          </div>
        )}

        <div className="my-2 py-1 border-b border-black text-center font-black">
          <p className="text-base uppercase">💰 ACERTO DE CONTAS MOTOBOY</p>
          <p className="text-lg bg-black text-white py-1 px-3 mt-1 inline-block uppercase">{name}</p>
        </div>

        <div className="space-y-2 my-4">
          <p className="font-black text-sm">Resumo de Corridas Realizadas:</p>
          <div className="border-t border-b border-black py-2 space-y-1">
            {unpaidOrders.length === 0 ? (
              <p className="text-xs italic text-center py-2">Nenhuma corrida pendente encontrada.</p>
            ) : (
              unpaidOrders.map((o, idx) => (
                <div key={idx} className="flex justify-between text-xs font-bold">
                  <span>Pedido #{o.orderNumber} - {o.address?.neighborhood || "Sem bairro"}</span>
                  <span>R$ {(o.deliveryFee || 0).toFixed(2)}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="border-2 border-black p-3 rounded-lg text-center my-4">
          <p className="font-bold text-xs uppercase text-zinc-600">Total a Repassar ao Motoboy:</p>
          <p className="font-black text-2xl mt-0.5">R$ {unpaidEarnings.toFixed(2)}</p>
          <p className="text-[10px] text-zinc-500 font-bold mt-1">Soma de {unpaidOrders.length} taxa(s) de entrega.</p>
        </div>

        <div className="mt-8 border-t border-black pt-8 text-center space-y-4">
          <div className="border-b border-black w-3/4 mx-auto"></div>
          <p className="text-[10px] font-black uppercase text-zinc-500">Assinatura do Operador</p>
          <div className="border-b border-black w-3/4 mx-auto pt-6"></div>
          <p className="text-[10px] font-black uppercase text-zinc-500">Assinatura de {name}</p>
        </div>

        <div className="text-center text-zinc-500 text-[10px] font-bold mt-8 border-t border-dashed border-zinc-300 pt-4 uppercase tracking-widest">
          --- FIM DO COMPROVANTE ---
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col justify-start">
      {/* Non-printable action bar */}
      <div className="print:hidden w-full bg-slate-950 border-b border-slate-800 px-4 py-3 flex items-center justify-between shadow-lg sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-red-600/20 border border-red-500/20 flex items-center justify-center text-xl">
            🖨️
          </div>
          <div>
            <h1 className="text-sm font-black text-white uppercase tracking-wider">Painel Auxiliar de Impressão</h1>
            <p className="text-[10px] text-slate-400 font-medium">A janela de impressão foi aberta automaticamente. Caso não apareça, clique no botão ao lado.</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => window.print()}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase px-4 py-2.5 rounded-xl transition cursor-pointer flex items-center gap-1.5 shadow-md shadow-emerald-950/20 active:scale-[0.98]"
          >
            <span>🖨️</span> Reabrir Impressão
          </button>
          <button
            onClick={handleClose}
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 font-black text-xs uppercase px-4 py-2.5 rounded-xl transition cursor-pointer flex items-center gap-1.5 border border-slate-700 active:scale-[0.98]"
          >
            <span>✕</span> Fechar Janela
          </button>
        </div>
      </div>

      {/* Main Print Container */}
      <div className="flex-grow flex items-center justify-center p-4 bg-slate-900 overflow-y-auto">
        <div className="bg-white rounded-2xl shadow-2xl p-4 w-full max-w-md my-4 flex justify-center text-black font-mono">
          {motoboySettlement ? (
            renderMotoboySettlement(motoboySettlement)
          ) : order ? (
            <div className="w-full">
              {printType === "cozinha" ? (
                renderUniversalComandaMarkup(order, true)
              ) : printType === "motoboy" ? (
                renderUniversalComandaMarkup(order, false)
              ) : (
                <>
                  <div className="w-full">
                    {renderUniversalComandaMarkup(order, true)}
                  </div>
                  <div className="my-10 border-t-4 border-dashed border-black w-full print:page-break-after-always" style={{ pageBreakAfter: "always" }}></div>
                  <div className="w-full">
                    {renderUniversalComandaMarkup(order, false)}
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="text-center p-8 font-sans">
              <span className="text-4xl">🔍</span>
              <h2 className="text-base font-extrabold uppercase mt-4">Nenhum Pedido Selecionado</h2>
              <p className="text-xs text-slate-500 mt-1">Selecione um pedido válido no painel para efetuar a impressão térmica.</p>
              <button
                onClick={handleClose}
                className="mt-6 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase px-6 py-2.5 rounded-xl transition cursor-pointer"
              >
                Fechar Janela
              </button>
            </div>
          )}
        </div>
      </div>

      {/* CSS Rules specifically for high density isolated physical receipts */}
      <style>{`
        @page {
          margin: 0 !important;
          size: auto;
        }
        @media print {
          body, html {
            background-color: white !important;
            color: black !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          .print\\:hidden {
            display: none !important;
          }
          .print\\:page-break-after-always {
            page-break-after: always !important;
            break-after: page !important;
          }
          /* Override container styling for perfect thermal paper layout */
          body > div {
            min-height: auto !important;
            height: auto !important;
            background-color: white !important;
          }
          .flex-grow, .flex, .min-h-screen {
            display: block !important;
            min-height: auto !important;
            padding: 0 !important;
            margin: 0 !important;
            background-color: white !important;
          }
          .rounded-2xl, .shadow-2xl, .my-4 {
            border-radius: 0 !important;
            box-shadow: none !important;
            margin: 0 !important;
            padding: 0 !important;
            max-width: 100% !important;
          }
          
          #receipt-print-root {
            width: ${printSettings.paperWidth || 76}mm !important;
            margin: 0 auto !important;
            padding: 2mm !important;
            padding-bottom: 25mm !important;
            line-height: 1.25 !important;
            background-color: white !important;
            color: black !important;
          }
          p, li {
            margin: 4px 0 !important;
          }
          p, span, div, li, strong {
            font-weight: bold !important;
            color: black !important;
          }
          .print-title {
            font-size: 20px !important;
            font-weight: 950 !important;
            text-align: center !important;
            text-transform: uppercase !important;
          }
          .print-mini, .print-mini * {
            font-size: 11px !important;
            font-weight: bold !important;
          }
          .print-header-badge {
            font-size: 17px !important;
            font-weight: 950 !important;
          }
          .print-item-title {
            font-size: 14px !important;
            font-weight: 900 !important;
          }
          .print-total {
            font-size: 18px !important;
            font-weight: 950 !important;
          }
          hr {
            border: none !important;
            border-top: 1px dashed black !important;
            margin: 8px 0 !important;
            height: 0 !important;
          }
          
          /* thermal styling from index.css or AdminPanel */
          #receipt-print-root .print-pizza-item {
            border-left: 5px dotted black !important;
            border-bottom: 4px solid black !important;
            padding-top: 15px !important;
            padding-bottom: 20px !important;
            margin-top: 20px !important;
            margin-bottom: 20px !important;
            display: block !important;
            width: 100% !important;
            padding-left: 15px !important;
            box-sizing: border-box !important;
            text-align: left !important;
          }
          #receipt-print-root .print-pizza-size-circle {
            border: 8px solid black !important;
            border-radius: 9999px !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            background-color: transparent !important;
            width: 130px !important;
            height: 75px !important;
            min-width: 130px !important;
            min-height: 75px !important;
            box-sizing: border-box !important;
            margin: 10px auto !important;
          }
          #receipt-print-root .print-pizza-size-circle span {
            font-family: Arial, Helvetica, sans-serif !important;
            font-size: 44px !important;
            font-weight: 900 !important;
            color: black !important;
            line-height: 1 !important;
            text-align: center !important;
          }
          #receipt-print-root .print-pizza-size-circle span .cm-unit {
            display: none !important;
          }
          #receipt-print-root .print-flavor-item {
            display: block !important;
            text-align: left !important;
            padding-top: 5px !important;
            padding-bottom: 5px !important;
            width: 100% !important;
          }
          #receipt-print-root .print-flavor-item span,
          #receipt-print-root .print-flavor-item strong {
            font-family: 'Courier New', Courier, monospace !important;
            font-size: 18px !important;
            font-weight: 950 !important;
            text-align: left !important;
            letter-spacing: 0.02em !important;
            color: black !important;
            display: inline-block !important;
            width: 100% !important;
          }
          #receipt-print-root .print-item-border-details {
            font-size: 32px !important;
            font-weight: 1000 !important;
            padding-left: 10px !important;
            margin-top: 20px !important;
            text-align: left !important;
          }
          #receipt-print-root .print-item-obs-details {
            font-size: 32px !important;
            font-weight: 1000 !important;
            color: black !important;
            background-color: #eee !important;
            padding: 10px 20px !important;
            border: 4px solid black !important;
            margin-top: 20px !important;
            display: inline-block !important;
            text-align: left !important;
          }
          #receipt-print-root .print-item-unit-price {
            font-size: 26px !important;
            font-weight: 800 !important;
            padding-left: 10px !important;
            margin-top: 15px !important;
            text-align: left !important;
          }
          #receipt-print-root .print-non-pizza-row {
            padding-top: 25px !important;
            padding-bottom: 25px !important;
            border-bottom: 4px dashed black !important;
            display: flex !important;
            align-items: center !important;
            justify-content: space-between !important;
            width: 100% !important;
          }
          #receipt-print-root .print-non-pizza-text {
            font-size: 34px !important;
            font-weight: 1000 !important;
            text-align: left !important;
          }
          #receipt-print-root .print-non-pizza-price {
            font-size: 34px !important;
            font-weight: 1000 !important;
            text-align: right !important;
          }
          #receipt-print-root .print-non-pizza-price span {
            font-size: 34px !important;
          }
          #receipt-print-root .print-non-pizza-obs {
            font-size: 28px !important;
            font-weight: 1000 !important;
            background-color: #eee !important;
            border: 3px solid black !important;
            padding: 8px 15px !important;
            display: inline-block !important;
            margin-top: 10px !important;
          }
          #receipt-print-root .print-totals-details-box {
            border: 4px dashed black !important;
            padding: 25px !important;
            margin: 20px 0 !important;
            background-color: transparent !important;
          }
          #receipt-print-root .print-totals-line {
            font-size: 32px !important;
            font-weight: 1000 !important;
            display: flex !important;
            justify-content: space-between !important;
            margin-bottom: 12px !important;
          }
          #receipt-print-root .print-totals-line span {
            font-size: 32px !important;
          }
          #receipt-print-root .print-address-block {
            border: 6px solid black !important;
            padding: 30px !important;
            margin: 35px 0 !important;
            text-align: left !important;
          }
          #receipt-print-root .print-address-block p,
          #receipt-print-root .print-address-block div {
            font-size: 32px !important;
            font-weight: 950 !important;
            line-height: 1.4 !important;
          }
          #receipt-print-root .print-address-block h4,
          #receipt-print-root .print-address-block strong {
            font-size: 32px !important;
            font-weight: 1000 !important;
          }
          #receipt-print-root .print-cut-line {
            font-size: 26px !important;
            font-weight: 1000 !important;
            margin-top: 50px !important;
            padding-top: 30px !important;
            border-top: 5px dashed black !important;
            letter-spacing: 0.1em !important;
            color: black !important;
            text-align: center !important;
          }
        }
      `}</style>
    </div>
  );
}
