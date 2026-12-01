import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { digitsOnly } from "@/lib/delivery";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/asaas";
export const ASAAS_WEBHOOK_URL =
  "https://project--d78aae2c-4fa7-4d94-92a5-7538f7435bf4.lovable.app/api/public/asaas-webhook";

const WEBHOOK_EVENTS = [
  "PAYMENT_CONFIRMED",
  "PAYMENT_RECEIVED",
  "PAYMENT_OVERDUE",
  "PAYMENT_REFUNDED",
  "PAYMENT_DELETED",
  "PAYMENT_CHARGEBACK_REQUESTED",
  "PAYMENT_CHARGEBACK_DISPUTE",
  "PAYMENT_AWAITING_CHARGEBACK_REVERSAL",
];

export interface AsaasPayment {
  id: string;
  status: string;
  billingType: string;
  value: number;
  originalValue?: number | null;
  invoiceUrl?: string | null;
  externalReference?: string | null;
}

export async function asaasRequest<T>(
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<T> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const asaasKey = process.env["ASAAS_CONNECTION_KEY"];
  if (!lovableKey || !asaasKey) {
    throw new Error("Asaas não está configurado no servidor.");
  }
  const response = await fetch(`${GATEWAY_URL}/${path}`, {
    method: init.method ?? "GET",
    headers: {
      Authorization: `Bearer ${lovableKey}`,
      "X-Connection-Api-Key": asaasKey,
      "Content-Type": "application/json",
    },
    ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
  });
  if (!response.ok) {
    const text = await response.text();
    console.error(`Asaas ${path} failed [${response.status}]: ${text}`);
    throw new Error(`Asaas ${path} falhou [${response.status}]: ${text}`);
  }
  return (await response.json()) as T;
}

export async function findOrCreateAsaasCustomer(input: {
  nome: string;
  cpf: string;
  email?: string;
  telefone?: string;
}): Promise<string> {
  const cpfCnpj = digitsOnly(input.cpf);
  const existing = await asaasRequest<{ data?: Array<{ id: string }> }>(
    `customers?cpfCnpj=${encodeURIComponent(cpfCnpj)}`,
  );
  const first = existing.data?.[0];
  if (first?.id) return first.id;

  const created = await asaasRequest<{ id: string }>("customers", {
    method: "POST",
    body: {
      name: input.nome.trim(),
      cpfCnpj,
      ...(input.email?.trim() ? { email: input.email.trim() } : {}),
      ...(input.telefone?.trim() ? { mobilePhone: digitsOnly(input.telefone) } : {}),
      notificationDisabled: true,
    },
  });
  return created.id;
}

function todayInCuiaba(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Cuiaba",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export async function createOrReuseAsaasCharge(input: {
  orderId: string;
  customerId: string;
  billingType: "PIX" | "CREDIT_CARD" | "UNDEFINED";
  value: number;
  description: string;
}): Promise<AsaasPayment> {
  if (input.value < 5) {
    throw new Error("O valor mínimo para pagamento online no Asaas é R$ 5,00.");
  }
  const existing = await asaasRequest<{ data?: AsaasPayment[] }>(
    `payments?externalReference=${encodeURIComponent(input.orderId)}`,
  );
  const reusable = existing.data?.find((p) => p.status !== "DELETED");
  if (reusable) return reusable;

  return asaasRequest<AsaasPayment>("payments", {
    method: "POST",
    body: {
      customer: input.customerId,
      billingType: input.billingType,
      value: Number(input.value.toFixed(2)),
      dueDate: todayInCuiaba(),
      externalReference: input.orderId,
      description: input.description,
    },
  });
}

function mapAsaasToOrderStatus(asaasStatus: string): string | null {
  switch (asaasStatus) {
    case "RECEIVED":
    case "CONFIRMED":
    case "RECEIVED_IN_CASH":
    case "AWAITING_CHARGEBACK_REVERSAL":
      return "paid";
    case "REFUNDED":
    case "REFUND_REQUESTED":
    case "REFUND_IN_PROGRESS":
      return "refunded";
    case "CHARGEBACK_REQUESTED":
    case "CHARGEBACK_DISPUTE":
      return "disputed";
    case "OVERDUE":
      return "overdue";
    case "DELETED":
      return "cancelled";
    default:
      return null;
  }
}

export async function confirmAsaasPayment(
  paymentId: string,
  eventId: string | null = null,
  eventName = "MANUAL_CHECK",
): Promise<{ matched: boolean; status?: string }> {
  const payment = await asaasRequest<AsaasPayment>(`payments/${encodeURIComponent(paymentId)}`);
  const orderId = payment.externalReference?.trim();
  if (!orderId) return { matched: false };

  const { data: order, error } = await supabaseAdmin
    .from("orders")
    .select("id, total, status")
    .eq("id", orderId)
    .maybeSingle();
  if (error) throw error;
  if (!order) return { matched: false };

  let newStatus = mapAsaasToOrderStatus(payment.status);
  if (newStatus === "paid") {
    const chargedCents = Math.round((payment.originalValue ?? payment.value) * 100);
    const orderCents = Math.round(Number(order.total) * 100);
    if (chargedCents !== orderCents) {
      console.error(`Asaas amount mismatch for order ${orderId}: ${chargedCents} !== ${orderCents}`);
      newStatus = null;
    }
  }

  const { error: rpcErr } = await supabaseAdmin.rpc("apply_payment_status", {
    _event_id: (eventId ?? null) as unknown as string,
    _event: eventName,
    _order_id: order.id,
    _payment_id: payment.id,
    _asaas_status: payment.status,
    _new_status: newStatus ?? order.status,
  });
  if (rpcErr) throw rpcErr;

  return { matched: true, status: newStatus ?? order.status };
}

export async function registerAsaasWebhook(email: string): Promise<{ id: string; url: string }> {
  const authToken = process.env["ASAAS_CONNECTION_WEBHOOK_TOKEN"];
  if (!authToken) throw new Error("Segredo ASAAS_CONNECTION_WEBHOOK_TOKEN não encontrado.");

  const list = await asaasRequest<{ data?: Array<{ id: string; url: string }> }>("webhooks");
  const existing = list.data?.find((w) => w.url === ASAAS_WEBHOOK_URL);
  const payload = {
    name: "RMS Smoke E-commerce",
    url: ASAAS_WEBHOOK_URL,
    email: email.trim(),
    enabled: true,
    interrupted: false,
    apiVersion: 3,
    sendType: "SEQUENTIALLY",
    authToken,
    events: WEBHOOK_EVENTS,
  };
  if (existing) {
    return asaasRequest<{ id: string; url: string }>(`webhooks/${existing.id}`, {
      method: "PUT",
      body: payload,
    });
  }
  return asaasRequest<{ id: string; url: string }>("webhooks", {
    method: "POST",
    body: payload,
  });
}