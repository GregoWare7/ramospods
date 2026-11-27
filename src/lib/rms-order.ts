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
  const { subtotal, total } = calculateCartTotals(items);
  const lines: string[] = [
    "*NOVO PEDIDO — RMS SMOKE*",
    "",
    "*Itens do pedido:*",
  ];

  for (const item of items) {
    const saborParte = item.saborNome ? ` — Sabor: ${item.saborNome}` : "";
    const lineTotal = formatBRL(item.precoUnitario * item.quantidade);
    lines.push(`• ${item.quantidade}x ${item.nome}${saborParte} (${lineTotal})`);
  }

  lines.push("");
  lines.push(`*Subtotal:* ${formatBRL(subtotal)}`);
  lines.push(`*Total:* ${formatBRL(total)} (+ frete a combinar)`);
  lines.push("");
  lines.push(`*Cliente:* ${checkout.nome.trim()}`);
  lines.push(`*Endereço:* ${checkout.endereco.trim()}`);
  lines.push(`*Pagamento:* ${checkout.pagamento}`);

  if (checkout.pagamento === "Dinheiro" && checkout.troco?.trim()) {
    lines.push(`*Troco para:* ${checkout.troco.trim()}`);
  }

  if (checkout.observacoes?.trim()) {
    lines.push(`*Observações:* ${checkout.observacoes.trim()}`);
  }

  lines.push("");
  lines.push("_Frete a combinar na conversa._");

  return lines.join("\n");
}

export function buildWhatsAppUrl(items: CartItem[], checkout: CheckoutData): string {
  const text = buildWhatsAppOrderMessage(items, checkout);
  return `https://wa.me/${RMS_WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}