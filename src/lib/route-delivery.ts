import { z } from "zod";

export const DELIVERY_ORIGIN = { lat: -15.667435, lng: -56.090679 };
export const deliveryDestinationSchema = z.object({
  endereco: z.string().trim().min(8, "Informe o endereço completo.").max(250),
  bairro: z.string().trim().max(100).default(""),
  cep: z.string().trim().max(15).default(""),
  lat: z.number().finite().min(-90).max(90).optional(),
  lng: z.number().finite().min(-180).max(180).optional(),
}).refine((value) => (value.lat === undefined) === (value.lng === undefined), "Informe as duas coordenadas.");

export type DeliveryDestination = z.infer<typeof deliveryDestinationSchema>;

/** Uses the full route distance, without rounding before applying a bracket. */
export function calculateRouteDeliveryFee(distanceKm: number): number {
  if (!Number.isFinite(distanceKm) || distanceKm < 0) throw new Error("Distância de entrega inválida.");
  if (distanceKm <= 3) return 5;
  if (distanceKm <= 5) return 10;
  if (distanceKm <= 7) return 15;
  if (distanceKm <= 8) return 20;
  if (distanceKm <= 10) return 30;
  return 30 + Math.ceil(distanceKm - 10) * 3;
}

export function deliveryDestinationKey(input: DeliveryDestination): string {
  const clean = (text: string) => text.trim().replace(/\s+/g, " ").toLowerCase();
  return JSON.stringify([
    DELIVERY_ORIGIN.lat, DELIVERY_ORIGIN.lng,
    clean(input.endereco), clean(input.bairro), input.cep.replace(/\D/g, ""),
    input.lat ?? null, input.lng ?? null,
  ]);
}

export function formatRouteDistance(distanceKm: number): string {
  return `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 }).format(distanceKm)} km`;
}