import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { calculateRouteDeliveryFee, deliveryDestinationSchema } from "./route-delivery";

export const quoteRouteDelivery = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => deliveryDestinationSchema.parse(raw))
  .handler(async ({ data, context }) => {
    const secret = process.env["DELIVERY_QUOTE_SIGNING_SECRET"];
    if (!secret) throw new Error("A validação de frete não está configurada.");
    const [{ getDeliveryRoute }, { signDeliveryQuote }] = await Promise.all([
      import("./route-delivery.server"), import("./delivery-quote-signature"),
    ]);
    const route = await getDeliveryRoute(data, context.userId);
    const distanceKm = route.distanceMeters / 1000;
    return {
      distanceKm,
      taxa: calculateRouteDeliveryFee(distanceKm),
      percursoMinutos: Math.ceil(route.durationSeconds / 60),
      token: await signDeliveryQuote(data, route.distanceMeters, secret),
      expiresAt: Date.now() + 15 * 60_000,
    };
  });