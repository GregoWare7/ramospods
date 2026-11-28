import { useState, type FormEvent } from "react";
import { Minus, Plus, Send, ShoppingBag, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DeliveryMap } from "@/components/DeliveryMap";
import {
  buildWhatsAppUrl,
  calculateCartTotals,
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

export function CartCheckoutSheet({
  items,
  onClose,
  onUpdateQty,
  onRemove,
  onClear,
}: CartCheckoutSheetProps) {
  const [nome, setNome] = useState("");
  const [endereco, setEndereco] = useState("");
  const [pagamento, setPagamento] = useState<PaymentMethod>("Pix");
  const [troco, setTroco] = useState("");
  const [observacoes, setObservacoes] = useState("");
  const [erro, setErro] = useState("");
  const [localizacao, setLocalizacao] = useState<DeliveryLocation | null>(null);

  const { subtotal, total } = calculateCartTotals(items);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (items.length === 0) return;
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
      ...(pagamento === "Dinheiro" && troco.trim() ? { troco: troco.trim() } : {}),
      ...(observacoes.trim() ? { observacoes: observacoes.trim() } : {}),
    };
    const url = buildWhatsAppUrl(items, checkoutPayload);
    window.location.assign(url);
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
                  <span className="font-medium text-primary">A combinar no WhatsApp</span>
                </div>
                <div className="mt-2 flex justify-between border-t border-border pt-2 text-base font-bold text-foreground">
                  <span>Total dos produtos</span>
                  <span>{formatBRL(total)}</span>
                </div>
              </div>

              <div className="space-y-3">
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

                <input
                  type="text"
                  required
                  value={endereco}
                  aria-label="Endereço completo"
                  autoComplete="street-address"
                  onChange={(e) => setEndereco(e.target.value)}
                  placeholder="Endereço completo e bairro (Cuiabá)"
                  className="w-full rounded-2xl border border-input bg-background px-4 py-3 text-sm text-foreground outline-hidden focus:border-primary focus:ring-2 focus:ring-primary/20"
                />

                <DeliveryMap value={localizacao} onChange={setLocalizacao} />

                <div>
                  <span className="mb-1.5 block text-xs font-medium text-muted-foreground">
                    Forma de pagamento
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {PAYMENT_OPTIONS.map((option) => (
                      <Button
                        key={option}
                        type="button"
                        onClick={() => setPagamento(option)}
                        variant="outline" aria-pressed={pagamento === option}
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

                {pagamento === "Dinheiro" && (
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
              className="flex h-auto min-h-12 w-full items-center justify-center gap-2 whitespace-normal rounded-2xl rms-gradient-bg px-5 py-3.5 text-sm font-bold text-primary-foreground shadow-lg transition-opacity hover:opacity-95"
            >
              <Send className="h-4 w-4" />
              Enviar no WhatsApp • {formatBRL(total)}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}