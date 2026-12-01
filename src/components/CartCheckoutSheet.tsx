import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CreditCard, Minus, Plus, Send, ShoppingBag, Store, Trash2, Truck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DeliveryMap } from "@/components/DeliveryMap";
import { CheckoutFreightLogin } from "@/components/CheckoutFreightLogin";
import { supabase } from "@/integrations/supabase/client";
import { quoteRouteDelivery } from "@/lib/route-delivery.functions";
import { deliveryDestinationKey, deliveryDestinationSchema, formatRouteDistance } from "@/lib/route-delivery";
import {
  calculateDeliveryQuote,
  fetchDeliveryOptions,
  isValidCpfCnpj,
} from "@/lib/delivery";
import { createOrderCheckout } from "@/lib/ecommerce.functions";
import {
  buildWhatsAppUrl,
  calculateCartTotals,
  calculateOrderTotal,
  formatBRL,
  type CartItem,
  type PaymentMethod,
  type DeliveryLocation,
} from "@/lib/rms-order";

interface CartCheckoutSheetProps {
  items: CartItem[];
  onClose: () => void;
  onUpdateQty: (key: string, delta: number) => void;
  onRemove: (key: string) => void;
  onClear: () => void;
}

const PAYMENT_OPTIONS: PaymentMethod[] = ["Pix", "Cartão na entrega", "Dinheiro"];
const ONLINE_PAYMENT_OPTIONS = [
  { value: "UNDEFINED" as const, label: "Pix ou Cartão" },
  { value: "PIX" as const, label: "Pix" },
  { value: "CREDIT_CARD" as const, label: "Cartão" },
];

export function CartCheckoutSheet({
  items,
  onClose,
  onUpdateQty,
  onRemove,
  onClear,
}: CartCheckoutSheetProps) {
  const navigate = useNavigate();
  const checkoutFn = useServerFn(createOrderCheckout);
  const { data: deliveryOptions } = useQuery({
    queryKey: ["delivery-options"],
    queryFn: fetchDeliveryOptions,
  });

  const [modoCheckout, setModoCheckout] = useState<"online" | "whatsapp">("online");
  const [tipoEntrega, setTipoEntrega] = useState<"entrega" | "retirada">("entrega");
  const [cep, setCep] = useState("");
  const [bairro, setBairro] = useState("");
  const [nome, setNome] = useState("");
  const [cpf, setCpf] = useState("");
  const [telefone, setTelefone] = useState("");
  const [email, setEmail] = useState("");
  const [endereco, setEndereco] = useState("");
  const [pagamento, setPagamento] = useState<PaymentMethod>("Pix");
  const [formaOnline, setFormaOnline] = useState<"UNDEFINED" | "PIX" | "CREDIT_CARD">("UNDEFINED");
  const [troco, setTroco] = useState("");
  const [observacoes, setObservacoes] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [localizacao, setLocalizacao] = useState<DeliveryLocation | null>(null);

  const { subtotal } = calculateCartTotals(items);
  const [userId, setUserId] = useState<string | null>(null);
  const [debouncedDestination, setDebouncedDestination] = useState("");
  const quoteFn = useServerFn(quoteRouteDelivery);
  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => { if (active) setUserId(data.session?.user.id ?? null); });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setUserId(session?.user.id ?? null));
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, []);
  const parsedDestination = deliveryDestinationSchema.safeParse({
    endereco, bairro, cep, ...(localizacao ? { lat: localizacao.lat, lng: localizacao.lng } : {}),
  });
  const destination = parsedDestination.success ? parsedDestination.data : null;
  const destinationKey = destination ? deliveryDestinationKey(destination) : "";
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedDestination(destinationKey), 700);
    return () => window.clearTimeout(timer);
  }, [destinationKey]);
  const routeQuery = useQuery({
    queryKey: ["route-delivery", userId, debouncedDestination],
    queryFn: async () => {
      if (!destination || !userId || destinationKey !== debouncedDestination) throw new Error("Informe o endereço e entre na loja.");
      return quoteFn({ data: destination });
    },
    enabled: Boolean(userId && destination && destinationKey === debouncedDestination && (modoCheckout === "whatsapp" || tipoEntrega === "entrega")),
    retry: false, staleTime: 14 * 60_000, refetchOnWindowFocus: false,
  });
  const [quoteClock, setQuoteClock] = useState(0);
  useEffect(() => {
    if (!userId || !routeQuery.data || (modoCheckout === "online" && tipoEntrega === "retirada")) return;
    const timer = window.setTimeout(() => { setQuoteClock(Date.now()); void routeQuery.refetch(); }, Math.max(0, routeQuery.data.expiresAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [routeQuery.data?.expiresAt, userId, modoCheckout, tipoEntrega]);
  const routeQuote = userId && destinationKey === debouncedDestination && routeQuery.data && routeQuery.data.expiresAt > Math.max(quoteClock, Date.now()) ? routeQuery.data : null;
  const settings = deliveryOptions?.settings ?? {
    retirada_ativa: true,
    endereco_retirada: "RMS Smoke — Cuiabá/MT",
    prazo_retirada: "Pronto em até 30 min",
    frete_gratis_acima: null,
  };

  const isPickup = modoCheckout === "online" && tipoEntrega === "retirada";
  const deliveryQuote = isPickup
    ? calculateDeliveryQuote({ tipoEntrega: "retirada", subtotal, region: null, settings })
    : routeQuote ? { taxa: routeQuote.taxa, freteGratis: false, prazo: "" } : null;
  const totalOnline = calculateOrderTotal(items, deliveryQuote?.taxa ?? 0);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (items.length === 0) return;

    if (modoCheckout === "whatsapp") {
      if (!nome.trim() || !endereco.trim()) {
        setErro("Informe seu nome e endereço completo para entrega.");
        return;
      }
      setErro("");
      const checkoutPayload = {
        nome,
        endereco,
        pagamento,
        ...(localizacao ? { localizacao } : {}),
        ...(routeQuote ? { frete: routeQuote.taxa, distanciaKm: routeQuote.distanceKm } : {}),
        ...(pagamento === "Dinheiro" && troco.trim() ? { troco: troco.trim() } : {}),
        ...(observacoes.trim() ? { observacoes: observacoes.trim() } : {}),
      };
      const url = buildWhatsAppUrl(items, checkoutPayload);
      window.location.assign(url);
      return;
    }

    if (!nome.trim()) {
      setErro("Informe seu nome completo.");
      return;
    }
    if (!isValidCpfCnpj(cpf)) {
      setErro("Informe um CPF (11 dígitos) ou CNPJ (14 dígitos) válido para emitir a cobrança.");
      return;
    }
    if (tipoEntrega === "entrega" && (!deliveryQuote || !endereco.trim())) {
      setErro("Entre na loja e aguarde o cálculo do frete para seu endereço completo.");
      return;
    }

    setErro("");
    setEnviando(true);
    try {
      const result = await checkoutFn({
        data: {
          items: items.map((it) => ({
            produtoId: it.produtoId,
            ...(it.saborId ? { saborId: it.saborId } : {}),
            quantidade: it.quantidade,
          })),
          nome: nome.trim(),
          cpf: cpf.trim(),
          ...(email.trim() ? { email: email.trim() } : {}),
          ...(telefone.trim() ? { telefone: telefone.trim() } : {}),
          tipoEntrega,
          ...(routeQuote && tipoEntrega === "entrega" ? { deliveryQuoteToken: routeQuote.token } : {}),
          ...(cep.trim() ? { cep: cep.trim() } : {}),
          ...(bairro.trim() ? { bairro: bairro.trim() } : {}),
          ...(tipoEntrega === "entrega" ? { endereco: endereco.trim() } : {}),
          ...(localizacao ? { lat: localizacao.lat, lng: localizacao.lng } : {}),
          ...(observacoes.trim() ? { observacoes: observacoes.trim() } : {}),
          formaPagamento: formaOnline,
        },
      });
      onClear();
      onClose();
      if (result.invoiceUrl) {
        window.open(result.invoiceUrl, "_blank", "noopener,noreferrer");
      }
      await navigate({
        to: "/pedido/$orderId",
        params: { orderId: result.orderId },
        search: { token: result.publicToken },
      });
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não foi possível gerar o pagamento.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/45 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-sheet-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-card shadow-2xl sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl rms-gradient-bg text-primary-foreground">
              <ShoppingBag className="h-4 w-4" />
            </span>
            <h2 id="cart-sheet-title" className="rms-display text-xl text-foreground">
              Seu Pedido
            </h2>
          </div>
          <Button
            type="button"
            onClick={onClose}
            aria-label="Fechar carrinho"
            variant="ghost" size="icon"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary text-foreground hover:bg-muted"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {items.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-muted-foreground">
                Seu carrinho está vazio. Escolha seus pods ou destilados no cardápio.
              </p>
            </div>
          ) : (
            <form id="rms-checkout-form" onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Itens selecionados
                  </span>
                  <Button
                    type="button"
                    onClick={onClear}
                    variant="ghost" size="sm"
                    className="text-xs font-medium text-destructive hover:underline"
                  >
                    Limpar carrinho
                  </Button>
                </div>

                {items.map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-background/70 p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-foreground">{item.nome}</p>
                      {item.saborNome && (
                        <p className="truncate text-xs text-primary">{item.saborNome}</p>
                      )}
                      <p className="mt-0.5 text-xs font-bold text-muted-foreground">
                        {formatBRL(item.precoUnitario * item.quantidade)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <div className="flex items-center rounded-xl border border-border bg-card">
                        <Button
                          type="button"
                          onClick={() => onUpdateQty(item.key, -1)}
                          aria-label="Diminuir"
                          variant="ghost" size="icon"
                            className="flex h-8 w-7 items-center justify-center p-0 text-foreground"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </Button>
                        <span className="w-6 text-center text-xs font-bold">{item.quantidade}</span>
                        <Button
                          type="button"
                          onClick={() => onUpdateQty(item.key, 1)}
                          aria-label="Aumentar"
                          variant="ghost" size="icon"
                            className="flex h-8 w-7 items-center justify-center p-0 text-foreground"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      <Button
                        type="button"
                        onClick={() => onRemove(item.key)}
                        aria-label="Remover item"
                        variant="ghost" size="icon"
                        className="flex h-8 w-8 items-center justify-center rounded-xl text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-primary/20 bg-secondary/50 p-3.5 text-sm">
                <div className="flex justify-between text-muted-foreground">
                  <span>Subtotal</span>
                  <span className="font-semibold text-foreground">{formatBRL(subtotal)}</span>
                </div>
                <div className="mt-1 flex justify-between text-muted-foreground">
                  <span>Entrega (frete)</span>
                  <span className="max-w-[60%] text-right font-medium text-primary">
                    {deliveryQuote ? deliveryQuote.freteGratis ? "Grátis (retirada)" : formatBRL(deliveryQuote.taxa)
                      : !userId ? modoCheckout === "whatsapp" ? "A combinar no WhatsApp" : "Entre para calcular"
                      : routeQuery.isFetching || destinationKey !== debouncedDestination ? "Calculando…" : "Informe o endereço"}
                  </span>
                </div>
                {!isPickup && routeQuote && <div className="mt-1 flex justify-between gap-2 text-muted-foreground"><span>Distância da rota</span><span>{formatRouteDistance(routeQuote.distanceKm)}</span></div>}
                {!isPickup && routeQuery.error && userId && <p role="alert" className="mt-2 break-words text-xs text-destructive">{routeQuery.error instanceof Error ? routeQuery.error.message : "Não foi possível calcular o frete."}</p>}
                <div className="mt-2 flex justify-between border-t border-border pt-2 text-base font-bold text-foreground">
                  <span>{modoCheckout === "whatsapp" && !routeQuote ? "Total dos produtos" : "Total do pedido"}</span>
                  <span>{formatBRL(totalOnline)}</span>
                </div>
                {!isPickup && !userId && <CheckoutFreightLogin />}
                {!isPickup && userId && <Button type="button" variant="ghost" size="sm" onClick={() => { if (destination) void routeQuery.refetch(); }} disabled={!destination || destinationKey !== debouncedDestination || routeQuery.isFetching}>Atualizar frete</Button>}
              </div>

              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2 rounded-2xl bg-secondary p-1">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setModoCheckout("online")}
                    className={`h-auto rounded-xl py-2 text-xs font-bold ${
                      modoCheckout === "online"
                        ? "rms-gradient-bg text-primary-foreground"
                        : "text-muted-foreground"
                    }`}
                  >
                    <CreditCard className="mr-1.5 h-3.5 w-3.5" />
                    Pagar online
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setModoCheckout("whatsapp")}
                    className={`h-auto rounded-xl py-2 text-xs font-bold ${
                      modoCheckout === "whatsapp"
                        ? "rms-gradient-bg text-primary-foreground"
                        : "text-muted-foreground"
                    }`}
                  >
                    <Send className="mr-1.5 h-3.5 w-3.5" />
                    Via WhatsApp
                  </Button>
                </div>

                <span className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Dados para entrega
                </span>

                <input
                  type="text"
                  required
                  value={nome}
                  aria-label="Seu nome"
                  autoComplete="name"
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Seu nome"
                  className="w-full rounded-2xl border border-input bg-background px-4 py-3 text-sm text-foreground outline-hidden focus:border-primary focus:ring-2 focus:ring-primary/20"
                />

                {modoCheckout === "online" && (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        required
                        value={cpf}
                        aria-label="CPF ou CNPJ"
                        onChange={(e) => setCpf(e.target.value)}
                        placeholder="CPF ou CNPJ (obrigatório)"
                        className="w-full rounded-2xl border border-input bg-background px-4 py-3 text-sm text-foreground outline-hidden focus:border-primary focus:ring-2 focus:ring-primary/20"
                      />
                      <input
                        type="tel"
                        value={telefone}
                        aria-label="WhatsApp"
                        onChange={(e) => setTelefone(e.target.value)}
                        placeholder="WhatsApp (opcional)"
                        className="w-full rounded-2xl border border-input bg-background px-4 py-3 text-sm text-foreground outline-hidden focus:border-primary focus:ring-2 focus:ring-primary/20"
                      />
                    </div>
                    <input
                      type="email"
                      value={email}
                      aria-label="E-mail"
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="E-mail para recibo (opcional)"
                      className="w-full rounded-2xl border border-input bg-background px-4 py-3 text-sm text-foreground outline-hidden focus:border-primary focus:ring-2 focus:ring-primary/20"
                    />

                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setTipoEntrega("entrega")}
                        className={`h-auto rounded-2xl py-2.5 text-xs font-semibold ${
                          tipoEntrega === "entrega"
                            ? "border-primary bg-secondary text-primary ring-2 ring-primary/20"
                            : "border-border bg-background text-foreground"
                        }`}
                      >
                        <Truck className="mr-1.5 h-3.5 w-3.5" />
                        Entrega
                      </Button>
                      {settings.retirada_ativa && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setTipoEntrega("retirada")}
                          className={`h-auto rounded-2xl py-2.5 text-xs font-semibold ${
                            tipoEntrega === "retirada"
                              ? "border-primary bg-secondary text-primary ring-2 ring-primary/20"
                              : "border-border bg-background text-foreground"
                          }`}
                        >
                          <Store className="mr-1.5 h-3.5 w-3.5" />
                          Retirar na loja
                        </Button>
                      )}
                    </div>

                    {tipoEntrega === "retirada" ? (
                      <div className="rounded-2xl border border-border bg-secondary/40 p-3 text-xs text-muted-foreground">
                        <p className="font-semibold text-foreground">{settings.endereco_retirada}</p>
                        <p className="mt-0.5">{settings.prazo_retirada} • Frete grátis</p>
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={cep}
                            onChange={(e) => { setCep(e.target.value); setLocalizacao(null); }}
                            placeholder="CEP (opcional)"
                            className="w-full rounded-2xl border border-input bg-background px-4 py-3 text-sm text-foreground outline-hidden focus:border-primary focus:ring-2 focus:ring-primary/20"
                          />
                          <input
                            type="text"
                            value={bairro}
                            onChange={(e) => { setBairro(e.target.value); setLocalizacao(null); }}
                            placeholder="Bairro (opcional)"
                            className="w-full rounded-2xl border border-input bg-background px-4 py-3 text-sm text-foreground outline-hidden focus:border-primary focus:ring-2 focus:ring-primary/20"
                          />
                        </div>
                      </>
                    )}
                  </>
                )}

                {(modoCheckout === "whatsapp" || tipoEntrega === "entrega") && (
                  <>
                    <input
                      type="text"
                      required
                      value={endereco}
                      aria-label="Endereço completo"
                      autoComplete="street-address"
                      onChange={(e) => { setEndereco(e.target.value); setLocalizacao(null); }}
                      placeholder="Endereço completo e bairro (Cuiabá)"
                      className="w-full rounded-2xl border border-input bg-background px-4 py-3 text-sm text-foreground outline-hidden focus:border-primary focus:ring-2 focus:ring-primary/20"
                    />
                    <DeliveryMap value={localizacao} onChange={setLocalizacao} />
                  </>
                )}

                <div>
                  <span className="mb-1.5 block text-xs font-medium text-muted-foreground">
                    Forma de pagamento
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {modoCheckout === "online"
                      ? ONLINE_PAYMENT_OPTIONS.map((opt) => (
                          <Button
                            key={opt.value}
                            type="button"
                            onClick={() => setFormaOnline(opt.value)}
                            variant="outline"
                            aria-pressed={formaOnline === opt.value}
                            className={`h-auto whitespace-normal rounded-2xl border px-2 py-2.5 text-xs font-semibold transition-all ${
                              formaOnline === opt.value
                                ? "border-primary bg-secondary text-primary ring-2 ring-primary/20"
                                : "border-border bg-background text-foreground hover:border-primary/40"
                            }`}
                          >
                            {opt.label}
                          </Button>
                        ))
                      : PAYMENT_OPTIONS.map((option) => (
                          <Button
                            key={option}
                            type="button"
                            onClick={() => setPagamento(option)}
                            variant="outline"
                            aria-pressed={pagamento === option}
                            className={`h-auto whitespace-normal rounded-2xl border px-2 py-2.5 text-xs font-semibold transition-all ${
                              pagamento === option
                                ? "border-primary bg-secondary text-primary ring-2 ring-primary/20"
                                : "border-border bg-background text-foreground hover:border-primary/40"
                            }`}
                          >
                            {option}
                          </Button>
                        ))}
                  </div>
                </div>

                {modoCheckout === "whatsapp" && pagamento === "Dinheiro" && (
                  <input
                    type="text"
                    value={troco}
                    onChange={(e) => setTroco(e.target.value)}
                    placeholder="Precisa de troco para quanto? (opcional)"
                    className="w-full rounded-2xl border border-input bg-background px-4 py-3 text-sm text-foreground outline-hidden focus:border-primary focus:ring-2 focus:ring-primary/20"
                  />
                )}

                <input
                  type="text"
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  placeholder="Observações ou ponto de referência (opcional)"
                  className="w-full rounded-2xl border border-input bg-background px-4 py-3 text-sm text-foreground outline-hidden focus:border-primary focus:ring-2 focus:ring-primary/20"
                />

                {erro && <p className="text-xs font-medium text-destructive">{erro}</p>}
              </div>
            </form>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-border bg-card p-4">
            <Button
              type="submit"
              form="rms-checkout-form"
              disabled={enviando || (modoCheckout === "online" && !deliveryQuote)}
              className="flex h-auto min-h-12 w-full items-center justify-center gap-2 whitespace-normal rounded-2xl rms-gradient-bg px-5 py-3.5 text-sm font-bold text-primary-foreground shadow-lg transition-opacity hover:opacity-95"
            >
              {modoCheckout === "whatsapp" ? (
                <>
                  <Send className="h-4 w-4" />
                  Enviar no WhatsApp • {formatBRL(totalOnline)}
                </>
              ) : (
                <>
                  <CreditCard className="h-4 w-4" />
                  {enviando ? "Gerando cobrança..." : `Pagar com Asaas • ${formatBRL(totalOnline)}`}
                </>
              )}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}