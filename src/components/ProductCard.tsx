import { Plus, Sparkles, Wine } from "lucide-react";
import type { ProdutoComSabores } from "@/lib/catalog";
import { formatBRL } from "@/lib/rms-order";

interface ProductCardProps {
  produto: ProdutoComSabores;
  onSelect: (produto: ProdutoComSabores) => void;
}

export function ProductCard({ produto, onSelect }: ProductCardProps) {
  const saboresDisponiveis = produto.sabores.filter((s) => s.disponivel);
  const isPod = produto.categoria === "pods";
  const semSabores = isPod && produto.sabores.length > 0 && saboresDisponiveis.length === 0;
  const esgotado = !produto.disponivel || semSabores;

  return (
    <article
      className={`rms-card relative flex flex-col overflow-hidden rounded-3xl ${
        esgotado ? "opacity-65" : ""
      }`}
    >
      <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden bg-gradient-to-br from-secondary via-background to-accent/70 p-4">
        {produto.imagem_url ? (
          <img
            src={produto.imagem_url}
            alt={produto.nome}
            className="h-full w-full object-contain transition-transform duration-300 hover:scale-105"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center rounded-2xl border border-primary/15 bg-gradient-to-br from-electric/10 via-cyan-glow/12 to-violet-glow/15 px-3 text-center">
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-2xl rms-gradient-bg text-primary-foreground shadow-sm">
              {isPod ? <Sparkles className="h-5 w-5" /> : <Wine className="h-5 w-5" />}
            </div>
            <span className="rms-display text-lg uppercase tracking-wide text-foreground">
              {produto.marca}
            </span>
            {produto.puffs && (
              <span className="mt-0.5 text-xs font-medium text-muted-foreground">
                {produto.puffs}
              </span>
            )}
          </div>
        )}

        <span className="rms-price-pill absolute top-3 right-3 rounded-full px-3 py-1 text-xs font-bold tracking-tight">
          {formatBRL(produto.preco)}
        </span>

        {esgotado && (
          <span className="absolute top-3 left-3 rounded-full bg-destructive px-2.5 py-0.5 text-[11px] font-semibold text-destructive-foreground">
            Esgotado
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">
            {produto.marca}
          </span>
          {produto.puffs && (
            <span className="text-[11px] font-medium text-muted-foreground">{produto.puffs}</span>
          )}
        </div>

        <h3 className="rms-display mt-1 text-base leading-snug text-foreground">
          {produto.nome}
        </h3>

        {produto.descricao && (
          <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{produto.descricao}</p>
        )}

        <div className="mt-auto pt-3">
          <button
            type="button"
            disabled={esgotado}
            onClick={() => onSelect(produto)}
            className="flex w-full items-center justify-center gap-1.5 rounded-2xl rms-gradient-bg px-3 py-2.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Plus className="h-4 w-4" />
            {esgotado
              ? "Indisponível"
              : isPod && produto.sabores.length > 0
                ? `Escolher sabor (${saboresDisponiveis.length})`
                : "Adicionar ao carrinho"}
          </button>
        </div>
      </div>
    </article>
  );
}