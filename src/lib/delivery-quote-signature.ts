import { z } from "zod";
import { calculateRouteDeliveryFee, deliveryDestinationKey, type DeliveryDestination } from "./route-delivery";

const payloadSchema = z.object({
  version: z.literal(1),
  destination: z.string(),
  distanceMeters: z.number().finite().nonnegative(),
  expiresAt: z.number().int().positive(),
});

function encode(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function decode(text: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0));
}
async function key(secret: string) {
  return crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

export async function signDeliveryQuote(input: DeliveryDestination, distanceMeters: number, secret: string, now = Date.now()): Promise<string> {
  const payload = payloadSchema.parse({ version: 1, destination: deliveryDestinationKey(input), distanceMeters, expiresAt: now + 15 * 60_000 });
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const signature = await crypto.subtle.sign("HMAC", await key(secret), bytes);
  return `${encode(bytes)}.${encode(new Uint8Array(signature))}`;
}

export async function verifyDeliveryQuote(token: string, input: DeliveryDestination, secret: string, now = Date.now()) {
  try {
    const [payloadPart, signaturePart, extra] = token.split(".");
    if (!payloadPart || !signaturePart || extra || token.length > 4000) throw new Error();
    const bytes = decode(payloadPart);
    if (!await crypto.subtle.verify("HMAC", await key(secret), decode(signaturePart), bytes)) throw new Error();
    const payload = payloadSchema.parse(JSON.parse(new TextDecoder().decode(bytes)));
    if (payload.expiresAt <= now || payload.destination !== deliveryDestinationKey(input)) throw new Error();
    const distanceKm = payload.distanceMeters / 1000;
    return { distanceKm, taxa: calculateRouteDeliveryFee(distanceKm) };
  } catch {
    throw new Error("O cálculo de frete expirou ou o endereço mudou. Calcule o frete novamente.");
  }
}