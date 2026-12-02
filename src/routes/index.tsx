import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Clock, Lock, Search, ShoppingBag, Sparkles, Wine, Zap } from "lucide-react";
import rmsLogoAsset from "@/assets/rms-logo.png.asset.json";
import { CartCheckoutSheet } from "@/components/CartCheckoutSheet";
import { PurchaseOptionsDialog } from "@/components/PurchaseOptionsDialog";
import { FlavorModal } from "@/components/FlavorModal";
import { ProductCard } from "@/components/ProductCard";
import { fetchCatalogo, type ProdutoComSabores, type Sabor } from "@/lib/catalog";
import {
  calculateCartTotals,
  formatBRL,
  isStoreOpen,
  RMS_HOURS_TEXT,
  RMS_INSTAGRAM,
  RMS_WHATSAPP_DISPLAY,
  type CartItem,
} from "@/lib/rms-order";

const CART_STORAGE_KEY = "rms_smoke_cart_v1";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "RMS Smoke — Cardápio de Pods e Destilados em Cuiabá" },
      {
        name: "description",
        content:
          "Peça pods Ignite, Elfbar, Life Pod, Black Sheep e destilados na RMS Smoke Cuiabá. Pedido rápido pelo WhatsApp.",
      },
      { property: "og:title", content: "RMS Smoke — Pods e Destilados em Cuiabá" },
      {
        property: "og:description",
        content: "Escolha seus pods, sabores e destilados e finalize direto no WhatsApp.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: StorefrontPage,
});

function StorefrontPage() {
  const [categoria, setCategoria] = useState<"pods" | "destilados">("pods");
  const [busca, setBusca] = useState("");
  const [marcaAtiva, setMarcaAtiva] = useState<string>("Todas");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartLoaded, setCartLoaded] = useState(false);
  const [flavorProduct, setFlavorProduct] = useState<ProdutoComSabores | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [addedProductName, setAddedProductName] = useState<string | null>(null);
  const [abertoAgora, setAbertoAgora] = useState<boolean>(true);

  const { data: produtos = [], isLoading, isError } = useQuery({
    queryKey: ["catalogo"],
    queryFn: fetchCatalogo,
    staleTime: 60_000,
  });

  useEffect(() => {
    setAbertoAgora(isStoreOpen());
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as CartItem[];
        if (Array.isArray(parsed)) setCart(parsed);
      }
    } catch {
      // ignore corrupted storage
    }
    setCartLoaded(true);
  }, []);

  useEffect(() => {
    if (!cartLoaded) return;
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart, cartLoaded]);

  const produtosDaCategoria = useMemo(
    () => produtos.filter((p) => p.categoria === categoria),
    [produtos, categoria],
  );

  const marcas = useMemo(() => {
    const set = new Set<string>();
    for (const p of produtosDaCategoria) set.add(p.marca);
    return ["Todas", ...Array.from(set)];
  }, [produtosDaCategoria]);

  const produtosFiltrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return produtosDaCategoria.filter((p) => {
      if (marcaAtiva !== "Todas" && p.marca !== marcaAtiva) return false;
      if (!q) return true;
      const matchNome = p.nome.toLowerCase().includes(q) || p.marca.toLowerCase().includes(q);
      const matchSabor = p.sabores.some((s) => s.nome.toLowerCase().includes(q));
      return matchNome || matchSabor;
    });
  }, [produtosDaCategoria, marcaAtiva, busca]);

  const { itemCount, total } = calculateCartTotals(cart);

  function addToCart(produto: ProdutoComSabores, sabor?: Sabor, quantidade = 1) {
    const key = sabor ? `${produto.id}:${sabor.id}` : produto.id;
    setCart((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) =>
          i.key === key ? { ...i, quantidade: i.quantidade + quantidade } : i,
        );
      }
      return [
        ...prev,
        {
          key,
          produtoId: produto.id,
          nome: produto.nome,
          marca: produto.marca,
          categoria: produto.categoria,
          ...(sabor ? { saborId: sabor.id, saborNome: sabor.nome } : {}),
          precoUnitario: produto.preco,
          quantidade,
        },
      ];
    });
    setAddedProductName(`${produto.nome}${sabor ? ` (${sabor.nome})` : ""}`);
  }

  function handleSelectProduct(produto: ProdutoComSabores) {
    if (produto.categoria === "pods" && produto.sabores.length > 0) {
      setFlavorProduct(produto);
    } else {
      addToCart(produto);
    }
  }

  function updateQty(key: string, delta: number) {
    setCart((prev) =>
      prev
        .map((i) => (i.key === key ? { ...i, quantidade: i.quantidade + delta } : i))
        .filter((i) => i.quantidade > 0),
    );
  }

  function removeItem(key: string) {
    setCart((prev) => prev.filter((i) => i.key !== key));
  }

  return (
    <div className="relative isolate min-h-screen overflow-x-clip bg-background pb-28 text-foreground sm:pb-14">
      <div className="rms-lightning-background" aria-hidden="true">
        {Array.from({ length: 8 }, (_, index) => (
          <svg
            key={index}
            className="rms-background-bolt"
            viewBox="0 0 160 320"
            fill="none"
          >
            <path className="rms-bolt-shadow" d="M103 8 22 174h58L53 312l94-184H91Z" />
            <path className="rms-bolt-body" d="M91 4 10 170h58L41 308l94-184H79Z" />
            <path className="rms-bolt-highlight" d="m82 32-59 124h58l-22 91" />
          </svg>
        ))}
      </div>
      <header className="relative overflow-hidden border-b border-border bg-card">
        <div className="rms-smoke-cloud pointer-events-none absolute -inset-12 opacity-85" />
        <Zap
          aria-hidden="true"
          className="pointer-events-none absolute -top-2 right-12 h-24 w-24 rotate-12 fill-bolt/25 text-bolt/45 sm:right-28 sm:h-32 sm:w-32"
        />
        <Zap
          aria-hidden="true"
          className="pointer-events-none absolute bottom-1 left-4 h-12 w-12 -rotate-12 fill-bolt/20 text-bolt/40 sm:left-1/3"
        />
        <div className="h-1 w-full bg-bolt" />
        <div className="relative mx-auto flex max-w-6xl flex-col gap-5 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:py-8">
          <div className="flex items-center gap-4">
            <div className="relative shrink-0">
              <img
                src={rmsLogoAsset.url}
                alt="Logo RMS Smoke"
                className="h-20 w-20 rounded-3xl border-2 border-bolt object-cover shadow-lg sm:h-24 sm:w-24"
              />
              <span className="rms-bolt-pill absolute -right-1.5 -bottom-1.5 inline-flex h-7 w-7 items-center justify-center rounded-full">
                <Zap className="h-4 w-4 fill-current" />
              </span>
            </div>
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-foreground">
                <span
                  className={`h-2 w-2 rounded-full ${abertoAgora ? "bg-open" : "bg-closed"}`}
                />
                {abertoAgora ? "Aberto agora" : "Fechado no momento"}
              </div>
              <h1 className="rms-display mt-1.5 flex items-center gap-2 text-3xl uppercase sm:text-5xl">
                <span className="rms-gradient-text">RMS SMOKE</span>
                <Zap className="h-7 w-7 shrink-0 fill-bolt text-bolt sm:h-9 sm:w-9" />
              </h1>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs font-medium text-muted-foreground sm:text-sm">
                <span>Cuiabá • Pods &amp; Destilados</span>
                <span>•</span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-primary" />
                  {RMS_HOURS_TEXT}
                </span>
              </p>
            </div>
          </div>

          <div className="hidden sm:flex sm:items-center sm:gap-3">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-2.5 rounded-2xl rms-gradient-bg px-5 py-3 text-sm font-bold text-primary-foreground shadow-md transition-opacity hover:opacity-95"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>Carrinho ({itemCount})</span>
              {itemCount > 0 && <span className="opacity-90">• {formatBRL(total)}</span>}
            </button>
          </div>
        </div>
      </header>

      <main className="relative mx-auto max-w-6xl px-4 pt-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-secondary p-1.5 sm:w-80">
            <button
              type="button"
              onClick={() => {
                setCategoria("pods");
                setMarcaAtiva("Todas");
              }}
              className={`flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-all ${
                categoria === "pods"
                  ? "rms-gradient-bg text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Sparkles className="h-4 w-4" />
              Pods
            </button>
            <button
              type="button"
              onClick={() => {
                setCategoria("destilados");
                setMarcaAtiva("Todas");
              }}
              className={`flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-all ${
                categoria === "destilados"
                  ? "rms-gradient-bg text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Wine className="h-4 w-4" />
              Destilados
            </button>
          </div>

          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder={
                categoria === "pods"
                  ? "Buscar pod, marca ou sabor..."
                  : "Buscar whisky, vodka, gin..."
              }
              className="w-full rounded-2xl border border-input bg-card py-2.5 pr-4 pl-10 text-sm text-foreground outline-hidden focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>
        </div>

        <div className="mt-4 flex gap-2 overflow-x-auto pb-2">
          {marcas.map((marca) => (
            <button
              key={marca}
              type="button"
              onClick={() => setMarcaAtiva(marca)}
              className={`shrink-0 rounded-full border px-4 py-1.5 text-xs font-semibold transition-all ${
                marcaAtiva === marca
                  ? "border-transparent rms-gradient-bg text-primary-foreground shadow-xs"
                  : "border-border bg-card text-foreground hover:border-primary/40"
              }`}
            >
              {marca}
            </button>
          ))}
        </div>

        <section className="mt-5">
          {isLoading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 sm:gap-5">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div key={idx} className="h-64 animate-pulse rounded-3xl bg-secondary/70" />
              ))}
            </div>
          ) : isError ? (
            <div className="rounded-3xl border border-destructive/30 bg-card p-8 text-center">
              <p className="text-sm font-medium text-destructive">
                Não foi possível carregar o cardápio agora. Atualize a página para tentar novamente.
              </p>
            </div>
          ) : produtosFiltrados.length === 0 ? (
            <div className="rounded-3xl border border-border bg-card p-10 text-center">
              <p className="text-sm font-medium text-muted-foreground">
                Nenhum item encontrado para esse filtro.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 sm:gap-5">
              {produtosFiltrados.map((produto) => (
                <ProductCard
                  key={produto.id}
                  produto={produto}
                  onSelect={handleSelectProduct}
                />
              ))}
            </div>
          )}
        </section>
      </main>

      <footer className="relative mx-auto mt-12 max-w-6xl border-t border-border px-4 pt-6 text-center text-xs text-muted-foreground">
        <p className="font-semibold text-foreground">
          RMS Smoke • Cuiabá • WhatsApp {RMS_WHATSAPP_DISPLAY} • {RMS_INSTAGRAM}
        </p>
        <p className="mt-1">
          {RMS_HOURS_TEXT} • Frete calculado pela distância real da rota no checkout. Venda proibida para menores
          de 18 anos.
        </p>
        <div className="mt-3">
          <Link
            to="/admin"
            className="inline-flex items-center gap-1 text-muted-foreground hover:text-primary"
          >
            <Lock className="h-3 w-3" />
            Painel do dono
          </Link>
        </div>
      </footer>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 p-3 backdrop-blur-md sm:hidden">
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="flex w-full items-center justify-between rounded-2xl rms-gradient-bg px-4 py-3.5 text-sm font-bold text-primary-foreground shadow-lg"
        >
          <span className="flex items-center gap-2">
            <ShoppingBag className="h-4 w-4" />
            Ver carrinho ({itemCount})
          </span>
          <span>{formatBRL(total)}</span>
        </button>
      </div>

      {flavorProduct && (
        <FlavorModal
          produto={flavorProduct}
          onClose={() => setFlavorProduct(null)}
          onAdd={(prod, sabor, qty) => addToCart(prod, sabor, qty)}
        />
      )}

      {addedProductName && (
        <PurchaseOptionsDialog
          productName={addedProductName}
          onContinue={() => setAddedProductName(null)}
          onBuyNow={() => {
            setAddedProductName(null);
            setCartOpen(true);
          }}
        />
      )}

      {cartOpen && (
        <CartCheckoutSheet
          items={cart}
          onClose={() => setCartOpen(false)}
          onUpdateQty={updateQty}
          onRemove={removeItem}
          onClear={() => setCart([])}
        />
      )}
    </div>
  );
}
