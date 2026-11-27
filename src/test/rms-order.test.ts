import { describe, expect, it } from "vitest";
import {
  buildWhatsAppOrderMessage,
  buildWhatsAppUrl,
  calculateCartTotals,
  isStoreOpen,
  type CartItem,
} from "../lib/rms-order";

const sampleItems: CartItem[] = [
  {
    key: "p1:s1",
    produtoId: "p1",
    nome: "Ignite V400 Dual",
    marca: "Ignite",
    categoria: "pods",
    saborId: "s1",
    saborNome: "Grape Ice + Blueberry Ice",
    precoUnitario: 175,
    quantidade: 2,
  },
  {
    key: "d1",
    produtoId: "d1",
    nome: "Johnnie Walker Red Label 1L",
    marca: "Johnnie Walker",
    categoria: "destilados",
    precoUnitario: 115.5,
    quantidade: 1,
  },
];

describe("RMS Smoke order calculations & WhatsApp message", () => {
  it("calcula quantidade de itens, subtotal e total corretamente", () => {
    const totals = calculateCartTotals(sampleItems);
    expect(totals.itemCount).toBe(3);
    expect(totals.subtotal).toBe(465.5);
    expect(totals.total).toBe(465.5);
  });

  it("monta mensagem completa do WhatsApp com sabores, troco e aviso de frete a combinar", () => {
    const msg = buildWhatsAppOrderMessage(sampleItems, {
      nome: "Lucas",
      endereco: "Av. Historiador Rubens de Mendonça, 1000 - Cuiabá",
      pagamento: "Dinheiro",
      troco: "R$ 500,00",
    });

    expect(msg).toContain("2x Ignite V400 Dual — Sabor: Grape Ice + Blueberry Ice");
    expect(msg).toContain("1x Johnnie Walker Red Label 1L");
    expect(msg).toContain("Troco para:* R$ 500,00");
    expect(msg).toContain("Frete a combinar na conversa");

    const url = buildWhatsAppUrl(sampleItems, {
      nome: "Lucas",
      endereco: "Centro",
      pagamento: "Pix",
    });
    expect(url.startsWith("https://wa.me/5565992144210?text=")).toBe(true);
  });

  it("calcula horário de funcionamento de Cuiabá (Seg a Sáb, 12h às 23h)", () => {
    // Sexta-feira 15:00 em Cuiabá (UTC-4 = 19:00 UTC) -> aberto
    expect(isStoreOpen(new Date("2026-11-27T19:00:00Z"))).toBe(true);
    // Sexta-feira 11:30 em Cuiabá (UTC-4 = 15:30 UTC) -> fechado
    expect(isStoreOpen(new Date("2026-11-27T15:30:00Z"))).toBe(false);
    // Domingo 16:00 em Cuiabá (UTC-4 = 20:00 UTC) -> fechado
    expect(isStoreOpen(new Date("2026-11-29T20:00:00Z"))).toBe(false);
  });
});