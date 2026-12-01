import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, LogOut, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AdminCustomersWebhookTab } from "@/components/AdminCustomersWebhookTab";
import { AdminDeliveryTab } from "@/components/AdminDeliveryTab";
import { AdminOrdersTab } from "@/components/AdminOrdersTab";
import { fetchCatalogo, type ProdutoComSabores } from "@/lib/catalog";
import { formatBRL } from "@/lib/rms-order";

export const Route = createFileRoute("/admin")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Painel do Dono — RMS Smoke" },
      { name: "description", content: "Gerenciamento de produtos, preços e sabores da RMS Smoke." },
      { property: "og:title", content: "Painel do Dono — RMS Smoke" },
      { property: "og:description", content: "Área restrita da RMS Smoke." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  const queryClient = useQueryClient();
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  const [tab, setTab] = useState<"pods" | "destilados" | "pedidos" | "entregas" | "clientes">("pods");
  const [editing, setEditing] = useState<ProdutoComSabores | null>(null);
  const [newFlavorName, setNewFlavorName] = useState("");
  const [creating, setCreating] = useState(false);
  const [novoNome, setNovoNome] = useState("");
  const [novaMarca, setNovaMarca] = useState("");
  const [novoPreco, setNovoPreco] = useState("");
  const [novosPuffs, setNovosPuffs] = useState("");
  const [novaFoto, setNovaFoto] = useState("");

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUserEmail(data.user?.email ?? null);
      setAuthChecked(true);
    });
  }, []);

  const { data: produtos = [], isLoading } = useQuery({
    queryKey: ["catalogo"],
    queryFn: fetchCatalogo,
    enabled: Boolean(userEmail),
  });

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setAuthLoading(true);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    setAuthLoading(false);
    if (error) {
      toast.error("Não foi possível entrar. Verifique e-mail e senha.");
      return;
    }
    setUserEmail(data.user?.email ?? null);
    toast.success("Login realizado!");
  }

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    setUserEmail(null);
  }

  async function toggleProdutoDisponivel(p: ProdutoComSabores) {
    const { error } = await supabase
      .from("produtos")
      .update({ disponivel: !p.disponivel, updated_at: new Date().toISOString() })
      .eq("id", p.id);
    if (error) {
      toast.error("Sem permissão de administrador para editar este produto.");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["catalogo"] });
    toast.success(p.disponivel ? "Marcado como esgotado." : "Marcado como disponível.");
  }

  async function handleSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const { error } = await supabase
      .from("produtos")
      .update({
        nome: editing.nome.trim(),
        marca: editing.marca.trim(),
        preco: Number(editing.preco),
        puffs: editing.puffs?.trim() || null,
        descricao: editing.descricao?.trim() || null,
        imagem_url: editing.imagem_url?.trim() || null,
        disponivel: editing.disponivel,
        updated_at: new Date().toISOString(),
      })
      .eq("id", editing.id);
    if (error) {
      toast.error("Erro ao salvar. Confirme que sua conta tem permissão de admin.");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["catalogo"] });
    toast.success("Produto atualizado!");
    setEditing(null);
  }

  async function handleCreateProduct(e: FormEvent) {
    e.preventDefault();
    const precoNum = Number(novoPreco.replace(",", "."));
    if (!novoNome.trim() || !novaMarca.trim() || Number.isNaN(precoNum) || precoNum < 0) {
      toast.error("Preencha nome, marca e um preço válido.");
      return;
    }
    const { error } = await supabase.from("produtos").insert({
      nome: novoNome.trim(),
      marca: novaMarca.trim(),
      categoria: tab === "destilados" ? "destilados" : "pods",
      preco: precoNum,
      puffs: novosPuffs.trim() || null,
      imagem_url: novaFoto.trim() || null,
      disponivel: true,
    });
    if (error) {
      toast.error("Erro ao criar produto. Verifique se sua conta é admin.");
      return;
    }
    setNovoNome("");
    setNovaMarca("");
    setNovoPreco("");
    setNovosPuffs("");
    setNovaFoto("");
    setCreating(false);
    await queryClient.invalidateQueries({ queryKey: ["catalogo"] });
    toast.success("Produto criado!");
  }

  async function handleAddFlavor(produtoId: string) {
    if (!newFlavorName.trim()) return;
    const { error } = await supabase.from("sabores").insert({
      produto_id: produtoId,
      nome: newFlavorName.trim(),
      disponivel: true,
    });
    if (error) {
      toast.error("Erro ao adicionar sabor.");
      return;
    }
    setNewFlavorName("");
    await queryClient.invalidateQueries({ queryKey: ["catalogo"] });
    toast.success("Sabor adicionado!");
  }

  async function handleToggleFlavor(saborId: string, atual: boolean) {
    const { error } = await supabase
      .from("sabores")
      .update({ disponivel: !atual })
      .eq("id", saborId);
    if (error) {
      toast.error("Erro ao atualizar sabor.");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["catalogo"] });
  }

  async function handleDeleteFlavor(saborId: string) {
    const { error } = await supabase.from("sabores").delete().eq("id", saborId);
    if (error) {
      toast.error("Erro ao remover sabor.");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["catalogo"] });
  }

  if (!authChecked) {
    return <div className="flex min-h-screen items-center justify-center bg-background" />;
  }

  if (!userEmail) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="rms-card w-full max-w-sm rounded-3xl p-6">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar ao cardápio
          </Link>
          <h1 className="rms-display rms-gradient-text mt-3 text-2xl uppercase">
            Painel RMS Smoke
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Entre com a conta de administrador para editar preços, fotos e sabores.
          </p>

          <form onSubmit={handleLogin} className="mt-5 space-y-3">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="E-mail do administrador"
              className="w-full rounded-2xl border border-input bg-background px-4 py-3 text-sm outline-hidden focus:border-primary"
            />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Senha"
              className="w-full rounded-2xl border border-input bg-background px-4 py-3 text-sm outline-hidden focus:border-primary"
            />
            <button
              type="submit"
              disabled={authLoading}
              className="w-full rounded-2xl rms-gradient-bg py-3 text-sm font-bold text-primary-foreground shadow-md disabled:opacity-50"
            >
              {authLoading ? "Entrando..." : "Entrar no painel"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const lista = produtos.filter((p) => p.categoria === tab);
  const editingFresh = editing ? produtos.find((p) => p.id === editing.id) ?? editing : null;

  return (
    <div className="min-h-screen bg-background pb-16 text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-4">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-secondary text-foreground hover:bg-muted"
              aria-label="Voltar ao cardápio"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="rms-display text-lg uppercase">Painel RMS Smoke</h1>
              <p className="text-xs text-muted-foreground">{userEmail}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-xs font-semibold hover:bg-secondary"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sair
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap rounded-2xl bg-secondary p-1">
            <button
              type="button"
              onClick={() => setTab("pods")}
              className={`rounded-xl px-4 py-2 text-xs font-bold ${
                tab === "pods" ? "rms-gradient-bg text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              Pods
            </button>
            <button
              type="button"
              onClick={() => setTab("destilados")}
              className={`rounded-xl px-4 py-2 text-xs font-bold ${
                tab === "destilados"
                  ? "rms-gradient-bg text-primary-foreground"
                  : "text-muted-foreground"
              }`}
            >
              Destilados
            </button>
            <button
              type="button"
              onClick={() => setTab("pedidos")}
              className={`rounded-xl px-4 py-2 text-xs font-bold ${
                tab === "pedidos"
                  ? "rms-gradient-bg text-primary-foreground"
                  : "text-muted-foreground"
              }`}
            >
              Pedidos
            </button>
            <button
              type="button"
              onClick={() => setTab("entregas")}
              className={`rounded-xl px-4 py-2 text-xs font-bold ${
                tab === "entregas"
                  ? "rms-gradient-bg text-primary-foreground"
                  : "text-muted-foreground"
              }`}
            >
              Entregas
            </button>
            <button
              type="button"
              onClick={() => setTab("clientes")}
              className={`rounded-xl px-4 py-2 text-xs font-bold ${
                tab === "clientes"
                  ? "rms-gradient-bg text-primary-foreground"
                  : "text-muted-foreground"
              }`}
            >
              Clientes & Asaas
            </button>
          </div>

          {(tab === "pods" || tab === "destilados") && (
            <button
              type="button"
              onClick={() => setCreating((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-2xl rms-gradient-bg px-4 py-2.5 text-xs font-bold text-primary-foreground"
            >
              <Plus className="h-4 w-4" />
              Novo {tab === "pods" ? "Pod" : "Destilado"}
            </button>
          )}
        </div>

        {tab === "pedidos" && <AdminOrdersTab />}
        {tab === "entregas" && <AdminDeliveryTab />}
        {tab === "clientes" && <AdminCustomersWebhookTab />}

        {(tab === "pods" || tab === "destilados") && creating && (
          <form
            onSubmit={handleCreateProduct}
            className="mt-4 grid gap-3 rounded-3xl border border-border bg-card p-4 sm:grid-cols-2"
          >
            <input
              value={novoNome}
              onChange={(e) => setNovoNome(e.target.value)}
              placeholder="Nome do produto"
              required
              className="rounded-xl border border-input bg-background px-3 py-2 text-sm"
            />
            <input
              value={novaMarca}
              onChange={(e) => setNovaMarca(e.target.value)}
              placeholder="Marca (ex: Ignite, Elfbar, Jack Daniel's)"
              required
              className="rounded-xl border border-input bg-background px-3 py-2 text-sm"
            />
            <input
              value={novoPreco}
              onChange={(e) => setNovoPreco(e.target.value)}
              placeholder="Preço (ex: 125.00)"
              required
              className="rounded-xl border border-input bg-background px-3 py-2 text-sm"
            />
            <input
              value={novosPuffs}
              onChange={(e) => setNovosPuffs(e.target.value)}
              placeholder="Puffs / Volume (opcional)"
              className="rounded-xl border border-input bg-background px-3 py-2 text-sm"
            />
            <input
              value={novaFoto}
              onChange={(e) => setNovaFoto(e.target.value)}
              placeholder="URL da foto (opcional)"
              className="rounded-xl border border-input bg-background px-3 py-2 text-sm sm:col-span-2"
            />
            <button
              type="submit"
              className="rounded-xl rms-gradient-bg py-2.5 text-xs font-bold text-primary-foreground sm:col-span-2"
            >
              Salvar novo produto
            </button>
          </form>
        )}

        {(tab === "pods" || tab === "destilados") && (
          <div className="mt-5 space-y-3">
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Carregando catálogo...</p>
          ) : (
            lista.map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-foreground">
                    {p.nome}{" "}
                    <span className="font-normal text-muted-foreground">• {p.marca}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatBRL(p.preco)}
                    {p.categoria === "pods" ? ` • ${p.sabores.length} sabores` : ""}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleProdutoDisponivel(p)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                      p.disponivel
                        ? "bg-open/15 text-open"
                        : "bg-destructive/15 text-destructive"
                    }`}
                  >
                    {p.disponivel ? "Disponível" : "Esgotado"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(p)}
                    className="rounded-xl border border-border px-3 py-1.5 text-xs font-semibold hover:bg-secondary"
                  >
                    Editar
                  </button>
                </div>
              </div>
            ))
          )}
          </div>
        )}
      </main>

      {editing && editingFresh && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/45 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-card p-5 shadow-2xl">
            <h2 className="rms-display text-lg">Editar {editing.nome}</h2>
            <form onSubmit={handleSaveEdit} className="mt-4 space-y-3">
              <input
                value={editing.nome}
                onChange={(e) => setEditing({ ...editing, nome: e.target.value })}
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={editing.marca}
                  onChange={(e) => setEditing({ ...editing, marca: e.target.value })}
                  className="rounded-xl border border-input bg-background px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  step="0.01"
                  value={editing.preco}
                  onChange={(e) => setEditing({ ...editing, preco: Number(e.target.value) })}
                  className="rounded-xl border border-input bg-background px-3 py-2 text-sm"
                />
              </div>
              <input
                value={editing.imagem_url ?? ""}
                onChange={(e) => setEditing({ ...editing, imagem_url: e.target.value })}
                placeholder="URL da foto do produto"
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="rounded-xl border border-border px-4 py-2 text-xs font-semibold"
                >
                  Fechar
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl rms-gradient-bg px-4 py-2 text-xs font-bold text-primary-foreground"
                >
                  <Save className="h-3.5 w-3.5" />
                  Salvar
                </button>
              </div>
            </form>

            {editingFresh.categoria === "pods" && (
              <div className="mt-5 border-t border-border pt-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Sabores ({editingFresh.sabores.length})
                </h3>
                <div className="mt-2 flex gap-2">
                  <input
                    value={newFlavorName}
                    onChange={(e) => setNewFlavorName(e.target.value)}
                    placeholder="Novo sabor..."
                    className="flex-1 rounded-xl border border-input bg-background px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddFlavor(editingFresh.id)}
                    className="rounded-xl rms-gradient-bg px-3 py-2 text-xs font-bold text-primary-foreground"
                  >
                    Adicionar
                  </button>
                </div>
                <div className="mt-3 space-y-1.5">
                  {editingFresh.sabores.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between rounded-xl border border-border px-3 py-2 text-xs"
                    >
                      <span>{s.nome}</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleFlavor(s.id, s.disponivel)}
                          className={`rounded-lg px-2 py-1 font-semibold ${
                            s.disponivel
                              ? "bg-open/15 text-open"
                              : "bg-destructive/15 text-destructive"
                          }`}
                        >
                          {s.disponivel ? "Ativo" : "Esgotado"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteFlavor(s.id)}
                          aria-label="Remover sabor"
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}