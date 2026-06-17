# Instruções para Agente de Codificação (AGENTS.md)

Este arquivo contém as regras e as configurações críticas de persistência para o correto funcionamento da aplicação, especificamente para o fluxo de atendimento presencial de balcão, mesa e retirada.

## Requisito Crítico: ACERTO BALCÃO

Se o usuário mencionar **"ACERTO BALCÃO"**, o agente deve garantir ou reestabelecer as seguintes correções no arquivo `src/components/AdminPanel.tsx` e `src/components/ClientApp.tsx`:

1. **Agrupamento de Pedidos por Status (`ordersByStatus` no `AdminPanel.tsx`)**:
   As listas de `pending`, `preparing` e `finished` devem filtrar tanto `entrega` quanto os tipos de retirada, balcão, mesa e viagem.
   ```typescript
   pending: orders.filter(o => o.status === "pending" && (o.orderType === "entrega" || o.orderType === "retirada" || o.orderType === "mesa" || o.orderType === "viagem")),
   preparing: orders.filter(o => o.status === "preparing" && (o.orderType === "entrega" || o.orderType === "retirada" || o.orderType === "mesa" || o.orderType === "viagem")),
   delivery: orders.filter(o => o.status === "delivery" && o.orderType === "entrega"),
   finished: orders.filter(o => (o.status === "completed" || o.status === "cancelled") && (o.orderType === "entrega" || o.orderType === "retirada" || o.orderType === "mesa" || o.orderType === "viagem"))
   ```

2. **Atendimento Local / PDV no Painel Lateral**:
   O botão do Balcão no menu de navegação deve alternar a aba ativa localmente sem forçar uma nova janela em branco que confunda o operador:
   ```typescript
   setActiveTab("vendas_presenciais");
   setPresencialType("retirada");
   ```

3. **Renderização Segura do Endereço do Cliente (`order.address`)**:
   Evitar quebras de renderização (crashing) para pedidos criados sem endereço físico (como consumo local, mesa ou retirada rápida) usando encadeamento opcional:
   ```typescript
   // Sempre usar:
   order.address?.clientName || order.clientName || "Não informado"
   order.address?.street || "Balcão (Consumo Local)"
   order.address?.neighborhood || ""
   order.address?.reference
   ```

4. **Impressão Térmica de Comando / Estufa (`directPrintMarkup`)**:
   Detecção precisa e uniforme da modalidade do pedido para vias do balcão/mesa/cozinha:
   ```typescript
   const isActualEstufa = directPrintMarkup.isEstufa || directPrintMarkup.orderType === "estufa";
   const otCleanPrint = (directPrintMarkup.orderType || "").toLowerCase().trim();
   const isViagemOrMesaOrEstufa = 
     otCleanPrint.includes("retirada") || 
     otCleanPrint.includes("mesa") || 
     otCleanPrint.includes("viagem") || 
     isActualEstufa;
   ```

Ao efetuar modificações subsequentes nestas áreas, **nunca rompa ou remova** estas verificações sob pena de reintroduzir regressões no painel de pedidos presenciais e no fluxo de impressão térmica de comandas.
