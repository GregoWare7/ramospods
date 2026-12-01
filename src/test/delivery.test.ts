import { describe, expect, it } from "vitest";
import {
  calculateDeliveryQuote,
  findDeliveryRegion,
  isValidCpfCnpj,
  type DeliveryRegion,
  type StoreSettings,
} from "../lib/delivery";

const sampleRegions: DeliveryRegion[] = [
  {
    id: "r-centro",
    nome: "Centro / Goiabeiras",
    bairros: ["Centro", "Goiabeiras", "Duque de Caxias"],
    cep_inicio: "78005000",
    cep_fim: "78043999",
    taxa: 10,
    prazo: "30 a 45 min",
    frete_gratis_acima: 250,
    ativo: true,
    ordem: 1,
  },
  {
    id: "r-coxipo",
    nome: "Coxipó / Jardim das Palmeiras",
    bairros: ["Coxipó", "Jardim das Palmeiras"],
    cep_inicio: "78080000",
    cep_fim: "78095999",
    taxa: 18,
    prazo: "45 a 65 min",
    frete_gratis_acima: null,
    ativo: true,
    ordem: 2,
  },
];

const sampleSettings: StoreSettings = {
  retirada_ativa: true,
  endereco_retirada: "RMS Smoke — Cuiabá/MT",
  prazo_retirada: "Pronto em até 30 min",
  frete_gratis_acima: 350,
};

describe("Cálculo de frete regional, retirada e CPF/CNPJ", () => {
  it("encontra região por bairro (ignorando acentos) e por faixa de CEP", () => {
    expect(findDeliveryRegion(sampleRegions, { bairro: "coxipo" })?.id).toBe("r-coxipo");
    expect(findDeliveryRegion(sampleRegions, { cep: "78020-100" })?.id).toBe("r-centro");
  });

  it("aplica frete grátis quando atinge o valor mínimo da região ou da loja", () => {
    const pago = calculateDeliveryQuote({
      tipoEntrega: "entrega",
      subtotal: 150,
      region: sampleRegions[0] ?? null,
      settings: sampleSettings,
    });
    expect(pago?.taxa).toBe(10);
    expect(pago?.freteGratis).toBe(false);

    const gratis = calculateDeliveryQuote({
      tipoEntrega: "entrega",
      subtotal: 250,
      region: sampleRegions[0] ?? null,
      settings: sampleSettings,
    });
    expect(gratis?.taxa).toBe(0);
    expect(gratis?.freteGratis).toBe(true);
  });

  it("calcula retirada na loja com taxa zero e valida CPF/CNPJ", () => {
    const retirada = calculateDeliveryQuote({
      tipoEntrega: "retirada",
      subtotal: 80,
      region: null,
      settings: sampleSettings,
    });
    expect(retirada?.taxa).toBe(0);
    expect(retirada?.regionNome).toBe("Retirada na loja");
    expect(isValidCpfCnpj("123.456.789-01")).toBe(true);
    expect(isValidCpfCnpj("12.345.678/0001-99")).toBe(true);
    expect(isValidCpfCnpj("12345")).toBe(false);
  });
});