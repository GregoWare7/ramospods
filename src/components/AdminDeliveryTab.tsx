import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { formatBRL } from "@/lib/rms-order";

export function AdminDeliveryTab() {
  const queryClient = useQueryClient();
  const [nome, setNome] = useState("");
  const [bairros, setBairros] = useState("");
  const [taxa, setTaxa] = useState("15");
  const [prazo, setPrazo] = useState("40 a 60 min");
  const [freteGratis, setFreteGratis] = useState("");

  const { data: regions = [] } = useQuery({
    queryKey: ["admin-delivery-regions"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("delivery_regions")
        .select("*")
        .order("ordem", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: settings } = useQuery({
    queryKey: ["admin-store-settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("store_settings").select("*").eq("id", 1).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const [retiradaAtiva, setRetiradaAtiva] = useState<boolean | null>(null);
  const [enderecoRetirada, setEnderecoRetirada] = useState<string | null>(null);
  const [prazoRetirada, setPrazoRetirada] = useState<string | null>(null);
  const [freteGratisGlobal, setFreteGratisGlobal] = useState<string | null>(null);

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    const fgVal = (freteGratisGlobal ?? (settings?.frete_gratis_acima?.toString() ?? "")).trim();
    const { error } = await supabase
      .from("store_settings")
      .update({
        retirada_ativa: retiradaAtiva ?? settings?.retirada_ativa ?? true,
        endereco_retirada: (enderecoRetirada ?? settings?.endereco_retirada ?? "").trim(),
        prazo_retirada: (prazoRetirada ?? settings?.prazo_retirada ?? "").trim(),
        frete_gratis_acima: fgVal ? Number(fgVal.replace(",", ".")) : null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", 1);
    if (error) {
      toast.error("Erro ao salvar configurações da loja.");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["admin-store-settings"] });
    await queryClient.invalidateQueries({ queryKey: ["delivery-options"] });
    toast.success("Configurações de entrega salvas.");
  }

  async function handleAddRegion(e: FormEvent) {
    e.preventDefault();
    const taxaNum = Number(taxa.replace(",", "."));
    if (!nome.trim() || Number.isNaN(taxaNum) || taxaNum < 0) {
      toast.error("Informe nome e taxa válida.");
      return;
    }
    const { error } = await supabase.from("delivery_regions").insert({
      nome: nome.trim(),
      bairros: bairros
        .split(",")
        .map((b) => b.trim())
        .filter(Boolean),
      taxa: taxaNum,
      prazo: prazo.trim() || "45 min",
      frete_gratis_acima: freteGratis.trim() ? Number(freteGratis.replace(",", ".")) : null,
      ativo: true,
      ordem: regions.length + 1,
    });
    if (error) {
      toast.error("Erro ao criar região.");
      return;
    }
    setNome("");
    setBairros("");
    setTaxa("15");
    setPrazo("40 a 60 min");
    setFreteGratis("");
    await queryClient.invalidateQueries({ queryKey: ["admin-delivery-regions"] });
    await queryClient.invalidateQueries({ queryKey: ["delivery-options"] });
    toast.success("Região adicionada!");
  }

  async function toggleRegion(id: string, ativo: boolean) {
    const { error } = await supabase.from("delivery_regions").update({ ativo: !ativo }).eq("id", id);
    if (error) {
      toast.error("Erro ao atualizar região.");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["admin-delivery-regions"] });
    await queryClient.invalidateQueries({ queryKey: ["delivery-options"] });
  }

  async function deleteRegion(id: string) {
    const { error } = await supabase.from("delivery_regions").delete().eq("id", id);
    if (error) {
      toast.error("Erro ao excluir região.");
      return;
    }
    await queryClient.invalidateQueries({ queryKey: ["admin-delivery-regions"] });
    await queryClient.invalidateQueries({ queryKey: ["delivery-options"] });
    toast.success("Região removida.");
  }

  return (
    <div className="mt-6 space-y-6">
      <form onSubmit={handleSaveSettings} className="rms-card space-y-3 rounded-2xl p-4">
        <h2 className="text-sm font-bold text-foreground">Retirada na loja e frete grátis</h2>
        <label className="flex items-center gap-2 text-xs font-medium">
          <input
            type="checkbox"
            checked={retiradaAtiva ?? settings?.retirada_ativa ?? true}
            onChange={(e) => setRetiradaAtiva(e.target.checked)}
          />
          Permitir retirada na loja
        </label>
        <div className="grid gap-2 sm:grid-cols-3">
          <input
            type="text"
            value={enderecoRetirada ?? settings?.endereco_retirada ?? ""}
            onChange={(e) => setEnderecoRetirada(e.target.value)}
            placeholder="Endereço para retirada"
            className="rounded-xl border border-input bg-background px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={prazoRetirada ?? settings?.prazo_retirada ?? ""}
            onChange={(e) => setPrazoRetirada(e.target.value)}
            placeholder="Prazo da retirada"
            className="rounded-xl border border-input bg-background px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={freteGratisGlobal ?? (settings?.frete_gratis_acima?.toString() ?? "")}
            onChange={(e) => setFreteGratisGlobal(e.target.value)}
            placeholder="Frete grátis acima de (R$)"
            className="rounded-xl border border-input bg-background px-3 py-2 text-xs"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-xl rms-gradient-bg px-4 py-2 text-xs font-bold text-primary-foreground"
        >
          <Save className="h-3.5 w-3.5" />
          Salvar configurações
        </button>
      </form>

      <form onSubmit={handleAddRegion} className="rms-card space-y-3 rounded-2xl p-4">
        <h2 className="text-sm font-bold text-foreground">Nova região de entrega</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          <input
            type="text"
            required
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Nome da região (ex: Zona Sul)"
            className="rounded-xl border border-input bg-background px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={bairros}
            onChange={(e) => setBairros(e.target.value)}
            placeholder="Bairros separados por vírgula"
            className="rounded-xl border border-input bg-background px-3 py-2 text-xs"
          />
          <input
            type="text"
            required
            value={taxa}
            onChange={(e) => setTaxa(e.target.value)}
            placeholder="Taxa (R$)"
            className="rounded-xl border border-input bg-background px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={prazo}
            onChange={(e) => setPrazo(e.target.value)}
            placeholder="Prazo (ex: 30 a 50 min)"
            className="rounded-xl border border-input bg-background px-3 py-2 text-xs"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-xl rms-gradient-bg px-4 py-2 text-xs font-bold text-primary-foreground"
        >
          <Plus className="h-3.5 w-3.5" />
          Adicionar região
        </button>
      </form>

      <div className="space-y-2">
        {regions.map((r) => (
          <div key={r.id} className="rms-card flex flex-wrap items-center justify-between gap-2 rounded-2xl p-4">
            <div>
              <p className="text-sm font-bold text-foreground">
                {r.nome} • {formatBRL(Number(r.taxa))} ({r.prazo})
              </p>
              <p className="text-xs text-muted-foreground">
                {r.bairros.length > 0 ? r.bairros.join(", ") : "Sem bairros listados"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void toggleRegion(r.id, r.ativo)}
                className="rounded-xl border border-border px-3 py-1.5 text-xs font-semibold hover:bg-secondary"
              >
                {r.ativo ? "Ativa" : "Inativa"}
              </button>
              <button
                type="button"
                onClick={() => void deleteRegion(r.id)}
                aria-label="Excluir região"
                className="rounded-xl p-1.5 text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}