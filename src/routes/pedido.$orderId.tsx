import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, CheckCircle2, Clock, ExternalLink, MessageCircle, RefreshCw, XCircle } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { getPublicOrderStatus } from "@/lib/ecommerce.functions";
import { buildOnlineOrderWhatsAppUrl, formatBRL } from "@/lib/rms-order";
import { formatRouteDistance } from "@/lib/route-delivery";

const searchSchema = z.object({
  token: z.string().optional(),
});

export const Route = createFileRoute("/pedido/$orderId")({
  validateSearch: (search) => searchSchema.parse(search),
  head: () => ({
    meta: [
      { title: "Acompanhar Pedido — RMS Smoke" },
      { name: "description", content: "Acompanhe o status de pagamento e entrega do seu pedido na RMS Smoke." },
      { property: "og:title", content: "Acompanhar Pedido — RMS Smoke" },
      { property: "og:description", content: "Status do pedido na RMS Smoke." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PedidoStatusPage,
});

const STATUS_LABEL: Record<string, string> = {
  pending: "Aguardando pagamento",
  paid: "Pagamento confirmado",
  refunded: "Estornado",
  disputed: "Em disputa",
  overdue: "Vencido",
  cancelled: "Cancelado",
};

const FULFILLMENT_LABEL: Record<string, string> = {
  novo: "Recebido",
  preparando: "Preparando pedido",
  saiu_entrega: "Saiu para entrega",
  entregue: "Entregue",
  cancelado: "Cancelado",
};

function PedidoStatusPage() {
  const { orderId } = Route.useParams();
  const { token } = Route.useSearch();
  const fetchStatus = useServerFn(getPublicOrderStatus);

  const [data, setData] = useState<Awaited<ReturnType<typeof getPublicOrderStatus>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");

  async function load(forceCheck = false) {
    if (!token) {
      setError("Link do pedido inválido.");
      setLoading(false);
      return;
    }
    if (forceCheck) setChecking(true);
    try {
      const res = await fetchStatus({ data: { orderId, token, forceCheck } });
      setData(res);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível carregar o pedido.");
    } finally {
      setLoading(false);
      setChecking(false);
    }
  }

  useEffect(() => {
    void load(false);
  }, [orderId, token]);

  useEffect(() => {
    if (!data || data.order.status !== "pending") return;
    let ticks = 0;
    const id = window.setInterval(() => {
      ticks += 1;
      if (ticks > 20) {
        window.clearInterval(id);
        return;
      }
      void load(false);
    }, 15_000);
    return () => window.clearInterval(id);
  }, [data?.order.status, orderId, token]);

  const order = data?.order;
  const whatsappUrl =
    order && data
      ? buildOnlineOrderWhatsAppUrl({
          numero: order.numero,
          status: order.status,
          tipo_entrega: order.tipo_entrega,
          region_nome: order.region_nome,
          endereco: order.endereco,
          prazo: order.prazo,
          subtotal: order.subtotal,
          frete: order.frete,
          total: order.total,
          distancia_km: order.distancia_km,
          items: data.items,
        })
      : null;

  return (
    <div className="min-h-screen bg-background px-4 py-8 text-foreground">
      <div className="mx-auto max-w-lg space-y-5">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Voltar ao cardápio
        </Link>

        {loading ? (
          <div className="rms-card rounded-3xl p-8 text-center text-sm text-muted-foreground">
            Carregando pedido...
          </div>
        ) : error || !order ? (
          <div className="rms-card rounded-3xl p-8 text-center">
            <XCircle className="mx-auto h-8 w-8 text-destructive" />
            <p className="mt-3 text-sm font-medium text-destructive">{error || "Pedido não encontrado."}</p>
          </div>
        ) : (
          <div className="rms-card space-y-5 rounded-3xl p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Pedido #{order.numero}
                </p>
                <h1 className="rms-display mt-1 text-2xl text-foreground">
                  {STATUS_LABEL[order.status] ?? order.status}
                </h1>
              </div>
              {order.status === "paid" ? (
                <CheckCircle2 className="h-8 w-8 shrink-0 text-primary" />
              ) : (
                <Clock className="h-8 w-8 shrink-0 text-muted-foreground" />
              )}
            </div>

            {order.status === "pending" && (
              <div className="space-y-2.5 rounded-2xl border border-primary/20 bg-secondary/50 p-4">
                <p className="text-xs text-muted-foreground">
                  Finalize o pagamento na página segura do Asaas. A confirmação acontece automaticamente.
                </p>
                <div className="flex flex-wrap gap-2">
                  {order.invoice_url && (
                    <a
                      href={order.invoice_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl rms-gradient-bg px-4 py-2.5 text-xs font-bold text-primary-foreground shadow-sm"
                    >
                      Abrir pagamento Asaas
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={checking}
                    onClick={() => void load(true)}
                    className="rounded-xl text-xs font-semibold"
                  >
                    <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${checking ? "animate-spin" : ""}`} />
                    Já paguei
                  </Button>
                </div>
              </div>
            )}

            {whatsappUrl && (
              <div className="space-y-2 rounded-2xl border border-bolt-yellow/60 bg-bolt-yellow/15 p-4">
                <p className="text-xs font-medium text-foreground">
                  {order.status === "paid"
                    ? "Pagamento confirmado! Envie o resumo do seu pedido para o WhatsApp da loja agilizar a entrega."
                    : "Envie seu pedido para o WhatsApp da loja para acompanhar o atendimento."}
                </p>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rms-bolt-pill inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-opacity hover:opacity-95"
                >
                  <MessageCircle className="h-4 w-4" />
                  Enviar pedido no WhatsApp da loja
                </a>
              </div>
            )}

            <div className="rounded-2xl border border-border bg-background/70 p-4 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Status do pedido</span>
                <span className="font-semibold text-foreground">
                  {FULFILLMENT_LABEL[order.fulfillment_status] ?? order.fulfillment_status}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  {order.tipo_entrega === "retirada" ? "Retirada" : "Entrega"}
                </span>
                <span className="font-semibold text-foreground">{order.region_nome}</span>
              </div>
              {order.endereco && (
                <p className="text-muted-foreground">Endereço: {order.endereco}</p>
              )}
              {order.prazo && <p className="text-muted-foreground">Prazo estimado: {order.prazo}</p>}
              {order.distancia_km !== null && <p className="text-muted-foreground">Distância da rota: {formatRouteDistance(Number(order.distancia_km))}</p>}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Itens</p>
              {data.items.map((it) => (
                <div key={it.id} className="flex justify-between text-sm">
                  <span>
                    {it.quantidade}x {it.nome}
                    {it.sabor_nome ? ` (${it.sabor_nome})` : ""}
                  </span>
                  <span className="font-semibold">{formatBRL(Number(it.preco_unitario) * it.quantidade)}</span>
                </div>
              ))}
              <div className="border-t border-border pt-2 text-sm space-y-1">
                <div className="flex justify-between text-muted-foreground">
                  <span>Subtotal</span>
                  <span>{formatBRL(Number(order.subtotal))}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Frete</span>
                  <span>{Number(order.frete) === 0 ? "Grátis" : formatBRL(Number(order.frete))}</span>
                </div>
                <div className="flex justify-between font-bold text-foreground">
                  <span>Total</span>
                  <span>{formatBRL(Number(order.total))}</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}