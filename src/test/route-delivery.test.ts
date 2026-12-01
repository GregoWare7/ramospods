import { describe, expect, it } from "vitest";
import { calculateRouteDeliveryFee, DELIVERY_ORIGIN } from "../lib/route-delivery";

describe("Frete definitivo por distância real", () => {
  it.each([
    [0, 5], [2, 5], [3, 5], [3.001, 10], [4, 10], [5, 10],
    [5.001, 15], [6, 15], [7, 15], [7.001, 20], [7.5, 20], [8, 20],
    [8.001, 30], [9, 30], [10, 30], [10.001, 33], [10.5, 33], [11, 33],
    [11.001, 36], [12, 36], [12.01, 39],
  ])("%s km custa R$ %s", (km, fee) => expect(calculateRouteDeliveryFee(km)).toBe(fee));
  it.each([-1, NaN, Infinity])("recusa distância inválida %s", (km) => expect(() => calculateRouteDeliveryFee(km)).toThrow());
  it("usa a origem do link da loja", () => expect(DELIVERY_ORIGIN).toEqual({ lat: -15.667435, lng: -56.090679 }));
});