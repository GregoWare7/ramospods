import { webcrypto } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { signDeliveryQuote, verifyDeliveryQuote } from "../lib/delivery-quote-signature";

const destination = { endereco: "Rua de teste, 123", bairro: "Centro", cep: "78000000" };
const secret = "test-only-signing-fixture-not-a-runtime-credential";

describe("Validação de frete no servidor", () => {
  beforeAll(() => vi.stubGlobal("crypto", webcrypto));
  afterAll(() => vi.unstubAllGlobals());
  it("recalcula 10,5 km como R$ 33 a partir da distância assinada", async () => {
    const token = await signDeliveryQuote(destination, 10500, secret, 1000);
    expect(await verifyDeliveryQuote(token, destination, secret, 2000)).toEqual({ distanceKm: 10.5, taxa: 33 });
  });
  it("recusa cotação quando o endereço muda", async () => {
    const token = await signDeliveryQuote(destination, 3000, secret, 1000);
    await expect(verifyDeliveryQuote(token, { ...destination, endereco: "Outra rua, 456" }, secret, 2000)).rejects.toThrow();
  });
  it("recusa distância adulterada", async () => {
    const token = await signDeliveryQuote(destination, 10500, secret, 1000);
    const [payload, signature] = token.split(".");
    if (!payload || !signature) throw new Error("Missing signed fixture");
    const altered = JSON.parse(Buffer.from(payload, "base64url").toString()) as { distanceMeters: number };
    altered.distanceMeters = 2000;
    const forged = `${Buffer.from(JSON.stringify(altered)).toString("base64url")}.${signature}`;
    await expect(verifyDeliveryQuote(forged, destination, secret, 2000)).rejects.toThrow();
  });
  it("recusa cotação expirada", async () => {
    const token = await signDeliveryQuote(destination, 3000, secret, 1000);
    await expect(verifyDeliveryQuote(token, destination, secret, 901000)).rejects.toThrow();
  });
  it("recusa cotação quando o ponto no mapa muda", async () => {
    const point = { ...destination, lat: -15.6, lng: -56.1 };
    const token = await signDeliveryQuote(point, 3000, secret, 1000);
    await expect(verifyDeliveryQuote(token, { ...point, lat: -15.61 }, secret, 2000)).rejects.toThrow();
  });
});