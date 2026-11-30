import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const webhookPayloadSchema = z.object({
  id: z.string().min(1).optional(),
  event: z.string().min(1),
  payment: z
    .object({
      id: z.string().min(1),
    })
    .optional(),
});

function timingSafeEqualString(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export const Route = createFileRoute("/api/public/asaas-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const expectedToken = process.env["ASAAS_CONNECTION_WEBHOOK_TOKEN"];
        const receivedToken = request.headers.get("asaas-access-token") ?? "";
        if (!expectedToken || !timingSafeEqualString(receivedToken, expectedToken)) {
          return new Response("Unauthorized", { status: 401 });
        }

        let parsed: z.infer<typeof webhookPayloadSchema>;
        try {
          const json: unknown = await request.json();
          parsed = webhookPayloadSchema.parse(json);
        } catch {
          return new Response("Ignored invalid payload", { status: 200 });
        }

        if (!parsed.event.startsWith("PAYMENT_") || !parsed.payment?.id) {
          return new Response("Ignored non-payment event", { status: 200 });
        }

        try {
          const { confirmAsaasPayment } = await import("@/lib/asaas.server");
          await confirmAsaasPayment(parsed.payment.id, parsed.id ?? null, parsed.event);
          return new Response("ok", { status: 200 });
        } catch (err) {
          console.error("Erro no webhook Asaas:", err);
          return new Response("Temporary error", { status: 500 });
        }
      },
    },
  },
});