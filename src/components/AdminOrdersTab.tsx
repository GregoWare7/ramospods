import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ExternalLink, RefreshCw, RotateCcw, XCircle } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { adminRefundOrCancelOrder, adminSyncOrderPayment } from "@/lib/ecommerce.functions";
import { formatBRL } from "@/lib/rms-order";
import { formatRouteDistance } from "@/lib/route-delivery";

const FULFILLMENT_OPTIONS = [
  { value: "novo", label: "Novo" },
  { value: "preparando", label: "Preparando" },
  { value: "saiu_entrega", label: "Saiu para entrega" },
  { value: "entregue", label: "Entregue" },
  { value: "cancelado", label: "Cancelado" },
];

const PAYMENT_BADGE: Record<string, string> = {
  pending: "Aguardando",
  paid: "Pago",
  refunded: "Estornado",
  disputed: "Disputa",
  overdue: "Vencido",
  cancelled: "Cancelado",
};

export function AdminOrdersTab() {
  const queryClient = useQueryClient();
  const syncFn = useServerFn(adminSyncOrderPayment);
  const actionFn = useServerFn(adminRefundOrCancelOrder);
  const [busyId, setBusyId] = useState<string | null>(null);

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["admin-orders"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("orders")
        .select(
          "id, numero, status, fulfillment_status, tipo_entrega, region_nome, endereco, prazo, subtotal, frete, distancia_km, total, invoice_url, asaas_payment_id, created_at, customers(nome, cpf, telefone, email), order_items(id, nome, sabor_nome, quantidade, preco_unitario)",
        )
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data ?? [];
    },
  });

  async function updateFulfillment(orderId: string, fulfillment_status: string) {
    const { error } = await supabase
      .from("orders")
      .update({ fulfillment_status, updated_at: new Date().toISOString() })
      .eq("id", orderId);
    if (error) {
      toast.error("Erro ao atualizar status de entrega.");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["admin-orders"] });
    toast.success("Status do pedido atualizado.");
  }

  async function handleSync(orderId: string) {
    setBusyId(orderId);
    try {
      const res = await syncFn({ data: { orderId } });
      await queryClient.invalidateQueries({ queryKey: ["admin-orders"] });
      toast.success(`Sincronizado com Asaas (${res.status ?? "sem alteração"}).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao sincronizar com Asaas.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRefundOrCancel(orderId: string, action: "refund" | "cancel") {
    setBusyId(orderId);
    try {
      await actionFn({ data: { orderId, action } });
      await queryClient.invalidateQueries({ queryKey: ["admin-orders"] });
      toast.success(action === "refund" ? "Pagamento estornado." : "Cobrança cancelada.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro na operação.");
    } finally {
      setBusyId(null);
    }
  }

  if (isLoading) {
    return <p className="mt-6 text-sm text-muted-foreground">Carregando pedidos...</p>;
  }

  if (orders.length === 0) {
    return (
      <div className="rms-card mt-6 rounded-2xl p-8 text-center text-sm text-muted-foreground">
        Nenhum pedido online registrado ainda.
      </div>
    );
  }

  return (
    <div className="mt-6 space-y-3">
      {orders.map((order) => {
        const customer = Array.isArray(order.customers) ? order.customers[0] : order.customers;
        const items = Array.isArray(order.order_items) ? order.order_items : [];
        return (
          <div key={order.id} className="rms-card space-y-3 rounded-2xl p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-foreground">
                  Pedido #{order.numero} • {formatBRL(Number(order.total))}
                </p>
                <p className="text-xs text-muted-foreground">
                  {customer?.nome ?? "Cliente"}
                  {customer?.telefone ? ` • ${customer.telefone}` : ""}
                  {" • "}
                  {new Date(order.created_at).toLocaleString("pt-BR")}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-xl bg-secondary px-2.5 py-1 text-xs font-bold text-primary">
                  {PAYMENT_BADGE[order.status] ?? order.status}
                </span>
                <select
                  aria-label={`Status do pedido ${order.numero}`}
                  value={order.fulfillment_status}
                  onChange={(e) => void updateFulfillment(order.id, e.target.value)}
                  className="rounded-xl border border-input bg-background px-2.5 py-1 text-xs font-semibold"
                >
                  {FULFILLMENT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="rounded-xl bg-secondary/40 p-3 text-xs space-y-1">
              {items.map((it) => (
                <p key={it.id}>
                  {it.quantidade}x {it.nome}
                  {it.sabor_nome ? ` (${it.sabor_nome})` : ""} — {formatBRL(Number(it.preco_unitario) * it.quantidade)}
                </p>
              ))}
              <p className="pt-1 text-muted-foreground">
                {order.tipo_entrega === "retirada" ? "Retirada na loja" : `Entrega (${order.region_nome})`}
                {order.endereco ? ` • ${order.endereco}` : ""} • Frete:{" "}
                {Number(order.frete) === 0 ? "Grátis" : formatBRL(Number(order.frete))}
                {order.distancia_km !== null ? ` • Rota: ${formatRouteDistance(Number(order.distancia_km))}` : ""}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {order.asaas_payment_id && (
                <button
                  type="button"
                  disabled={busyId === order.id}
                  onClick={() => void handleSync(order.id)}
                  className="inline-flex items-center gap-1 rounded-xl border border-border px-3 py-1.5 text-xs font-semibold hover:bg-secondary disabled:opacity-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Sincronizar Asaas
                </button>
              )}
              {order.status === "paid" && order.asaas_payment_id && (
                <button
                  type="button"
                  disabled={busyId === order.id}
                  onClick={() => void handleRefundOrCancel(order.id, "refund")}
                  className="inline-flex items-center gap-1 rounded-xl border border-destructive/30 px-3 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/10 disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Estornar
                </button>
              )}
              {order.status === "pending" && order.asaas_payment_id && (
                <button
                  type="button"
                  disabled={busyId === order.id}
                  onClick={() => void handleRefundOrCancel(order.id, "cancel")}
                  className="inline-flex items-center gap-1 rounded-xl border border-destructive/30 px-3 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/10 disabled:opacity-50"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Cancelar cobrança
                </button>
              )}
              {order.invoice_url && (
                <a
                  href={order.invoice_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl border border-border px-3 py-1.5 text-xs font-semibold text-primary hover:bg-secondary"
                >
                  Fatura Asaas
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}