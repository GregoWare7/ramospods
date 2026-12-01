export const RMS_WHATSAPP_NUMBER = "5565992144210";
export const RMS_WHATSAPP_DISPLAY = "(65) 99214-4210";
export const RMS_INSTAGRAM = "@rms_smoke";
export const RMS_HOURS_TEXT = "Seg a Sáb • 12h às 23h";

export type PaymentMethod = "Pix" | "Cartão na entrega" | "Dinheiro";

export interface CartItem {
  key: string;
  produtoId: string;
  nome: string;
  marca: string;
  categoria: "pods" | "destilados";
  saborId?: string;
  saborNome?: string;
  precoUnitario: number;
  quantidade: number;
}

export interface CheckoutData {
  nome: string;
  endereco: string;
  pagamento: PaymentMethod;
  troco?: string;
  observacoes?: string;
  localizacao?: DeliveryLocation;
  frete?: number;
  distanciaKm?: number;
}

export interface DeliveryLocation {
  lat: number;
  lng: number;
}

export function isValidDeliveryLocation(location: DeliveryLocation): boolean {
  return Number.isFinite(location.lat) && Number.isFinite(location.lng)
    && Math.abs(location.lat) <= 90 && Math.abs(location.lng) <= 180;
}

export function deliveryMapUrl(location: DeliveryLocation): string {
  if (!isValidDeliveryLocation(location)) throw new Error("Localização inválida");
  return `https://www.google.com/maps?q=${location.lat.toFixed(6)},${location.lng.toFixed(6)}`;
}

export function formatBRL(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

export function calculateCartTotals(items: CartItem[]): {
  itemCount: number;
  subtotal: number;
  total: number;
} {
  let itemCount = 0;
  let subtotalCents = 0;

  for (const item of items) {
    const qty = Math.max(0, Math.floor(item.quantidade));
    if (qty === 0) continue;
    itemCount += qty;
    subtotalCents += Math.round(item.precoUnitario * 100) * qty;
  }

  const subtotal = subtotalCents / 100;
  return { itemCount, subtotal, total: subtotal };
}

export function calculateOrderTotal(items: CartItem[], frete: number): number {
  if (!Number.isFinite(frete) || frete < 0) throw new Error("Frete inválido");
  return (Math.round(calculateCartTotals(items).subtotal * 100) + Math.round(frete * 100)) / 100;
}

/**
 * RMS Smoke Cuiabá (America/Cuiaba, UTC-4):
 * Aberto de segunda (1) a sábado (6), das 12:00 às 23:00.
 */
export function isStoreOpen(now: Date = new Date()): boolean {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Cuiaba",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = formatter.formatToParts(now);
  const weekday = parts.find((p) => p.type === "weekday")?.value ?? "Sun";
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");

  if (weekday === "Sun") return false;
  const totalMinutes = hour * 60 + minute;
  return totalMinutes >= 12 * 60 && totalMinutes < 23 * 60;
}

export function buildWhatsAppOrderMessage(items: CartItem[], checkout: CheckoutData): string {
  const { itemCount, subtotal, total } = calculateCartTotals(items);
  const lines: string[] = [
    "🛍️ *NOVO PEDIDO — RMS SMOKE*",
    "━━━━━━━━━━━━━━━━━━━━",
    "",
    `📦 *Itens do pedido (${itemCount}):*`,
  ];

  for (const item of items) {
    const saborParte = item.saborNome ? ` — Sabor: ${item.saborNome}` : "";
    const lineTotal = formatBRL(item.precoUnitario * item.quantidade);
    lines.push(`• ${item.quantidade}x ${item.nome}${saborParte} (${lineTotal})`);
    lines.push(`  ${formatBRL(item.precoUnitario)} cada`);
  }

  lines.push("");
  lines.push(`*Subtotal:* ${formatBRL(subtotal)}`);
  if (checkout.frete !== undefined) {
    if (checkout.distanciaKm !== undefined) lines.push(`*Distância da rota:* ${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 }).format(checkout.distanciaKm)} km`);
    lines.push(`*Frete:* ${formatBRL(checkout.frete)}`);
    lines.push(`*Total:* ${formatBRL(calculateOrderTotal(items, checkout.frete))}`);
  } else {
    lines.push(`*Total:* ${formatBRL(total)} (+ frete a combinar)`);
  }
  lines.push("");
  lines.push("📍 *Dados para entrega*");
  lines.push(`*Cliente:* ${checkout.nome.trim()}`);
  lines.push(`*Endereço:* ${checkout.endereco.trim()}`);
  if (checkout.localizacao && isValidDeliveryLocation(checkout.localizacao)) {
    lines.push(`*Localização no mapa:* ${deliveryMapUrl(checkout.localizacao)}`);
  }
  lines.push(`*Pagamento:* ${checkout.pagamento}`);

  if (checkout.pagamento === "Dinheiro" && checkout.troco?.trim()) {
    lines.push(`*Troco para:* ${checkout.troco.trim()}`);
  }

  if (checkout.observacoes?.trim()) {
    lines.push(`*Observações:* ${checkout.observacoes.trim()}`);
  }

  lines.push("");
  if (checkout.frete === undefined) lines.push("_Frete a combinar na conversa._");
  lines.push("_Aguardo a confirmação de disponibilidade, frete e prazo de entrega. Obrigado!_ 🌟");

  return lines.join("\n");
}

export function buildWhatsAppUrl(items: CartItem[], checkout: CheckoutData): string {
  const text = buildWhatsAppOrderMessage(items, checkout);
  return `https://wa.me/${RMS_WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}

export interface OnlineOrderWhatsAppData {
  numero: number;
  status: string;
  tipo_entrega: string;
  region_nome: string | null;
  endereco: string | null;
  prazo: string | null;
  subtotal: number | string;
  frete: number | string;
  total: number | string;
  distancia_km?: number | null;
  items: Array<{
    nome: string;
    sabor_nome: string | null;
    preco_unitario: number | string;
    quantidade: number;
  }>;
}

export function buildOnlineOrderWhatsAppMessage(order: OnlineOrderWhatsAppData): string {
  const statusText = order.status === "paid" ? "PAGO (Confirmado)" : "Aguardando pagamento";
  const lines: string[] = [
    `⚡ *PEDIDO ONLINE #${order.numero} — RMS SMOKE*`,
    "━━━━━━━━━━━━━━━━━━━━",
    `*Pagamento:* ${statusText}`,
    "",
    "📦 *Itens do pedido:*",
  ];

  for (const item of order.items) {
    const saborParte = item.sabor_nome ? ` — Sabor: ${item.sabor_nome}` : "";
    const unit = Number(item.preco_unitario);
    lines.push(`• ${item.quantidade}x ${item.nome}${saborParte} (${formatBRL(unit * item.quantidade)})`);
  }

  const freteNum = Number(order.frete);
  lines.push("");
  lines.push(`*Subtotal:* ${formatBRL(Number(order.subtotal))}`);
  if (order.distancia_km !== undefined && order.distancia_km !== null) lines.push(`*Distância da rota:* ${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 }).format(order.distancia_km)} km`);
  lines.push(`*Frete:* ${freteNum === 0 ? "Grátis" : formatBRL(freteNum)}`);
  lines.push(`*Total:* ${formatBRL(Number(order.total))}`);
  lines.push("");
  lines.push(
    order.tipo_entrega === "retirada"
      ? `📍 *Retirada:* ${order.region_nome ?? "Loja"}`
      : `📍 *Entrega:* ${order.region_nome ?? "Cuiabá"}`,
  );
  if (order.endereco) lines.push(`*Endereço:* ${order.endereco}`);
  if (order.prazo) lines.push(`*Prazo:* ${order.prazo}`);

  return lines.join("\n");
}

export function buildOnlineOrderWhatsAppUrl(order: OnlineOrderWhatsAppData): string {
  const text = buildOnlineOrderWhatsAppMessage(order);
  return `https://wa.me/${RMS_WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}