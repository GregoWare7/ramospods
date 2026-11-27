import { useState } from "react";
import { Check, Minus, Plus, X } from "lucide-react";
import type { ProdutoComSabores, Sabor } from "@/lib/catalog";
import { formatBRL } from "@/lib/rms-order";

interface FlavorModalProps {
  produto: ProdutoComSabores;
  onClose: () => void;
  onAdd: (produto: ProdutoComSabores, sabor: Sabor, quantidade: number) => void;
}

export function FlavorModal({ produto, onClose, onAdd }: FlavorModalProps) {
  const disponiveis = produto.sabores.filter((s) => s.disponivel);
  const [selectedId, setSelectedId] = useState<string>(disponiveis[0]?.id ?? "");
  const [quantidade, setQuantidade] = useState<number>(1);

  const selectedSabor = produto.sabores.find((s) => s.id === selectedId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/45 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="flavor-modal-title"
    >
      <div className="flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-card shadow-2xl sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3 border-b border-border p-5">
          <div className="min-w-0">
            <span className="text-xs font-semibold uppercase tracking-wider text-primary">
              {produto.marca} {produto.puffs ? `• ${produto.puffs}` : ""}
            </span>
            <h2 id="flavor-modal-title" className="rms-display mt-0.5 text-xl text-foreground">
              {produto.nome}
            </h2>
            <span className="rms-price-pill mt-2 inline-block rounded-full px-3 py-0.5 text-xs font-bold">
              {formatBRL(produto.preco)}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-foreground transition-colors hover:bg-muted"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Escolha o sabor
          </p>
          <div className="space-y-2">
            {produto.sabores.map((sabor) => {
              const active = sabor.id === selectedId;
              return (
                <button
                  key={sabor.id}
                  type="button"
                  disabled={!sabor.disponivel}
                  onClick={() => setSelectedId(sabor.id)}
                  className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left text-sm font-medium transition-all ${
                    active
                      ? "border-primary bg-secondary text-foreground ring-2 ring-primary/25"
                      : "border-border bg-card text-foreground hover:border-primary/40"
                  } disabled:cursor-not-allowed disabled:opacity-45`}
                >
                  <span className="truncate pr-2">{sabor.nome}</span>
                  {!sabor.disponivel ? (
                    <span className="shrink-0 text-xs font-semibold text-destructive">
                      Esgotado
                    </span>
                  ) : active ? (
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full rms-gradient-bg text-primary-foreground">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        <div className="border-t border-border bg-secondary/40 p-4">
          <div className="flex items-center gap-3">
            <div className="flex items-center rounded-2xl border border-border bg-card">
              <button
                type="button"
                onClick={() => setQuantidade((q) => Math.max(1, q - 1))}
                aria-label="Diminuir quantidade"
                className="flex h-11 w-10 items-center justify-center text-foreground hover:text-primary"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-8 text-center text-sm font-bold">{quantidade}</span>
              <button
                type="button"
                onClick={() => setQuantidade((q) => q + 1)}
                aria-label="Aumentar quantidade"
                className="flex h-11 w-10 items-center justify-center text-foreground hover:text-primary"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={!selectedSabor}
              onClick={() => {
                if (!selectedSabor) return;
                onAdd(produto, selectedSabor, quantidade);
                onClose();
              }}
              className="flex h-11 flex-1 items-center justify-center rounded-2xl rms-gradient-bg px-4 text-sm font-bold text-primary-foreground shadow-md transition-opacity hover:opacity-95 disabled:opacity-45"
            >
              Adicionar • {formatBRL(produto.preco * quantidade)}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}