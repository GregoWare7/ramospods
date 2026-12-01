import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Webhook } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { adminRegisterAsaasWebhook } from "@/lib/ecommerce.functions";

export function AdminCustomersWebhookTab() {
  const registerWebhookFn = useServerFn(adminRegisterAsaasWebhook);
  const [webhookEmail, setWebhookEmail] = useState("");
  const [registering, setRegistering] = useState(false);

  const { data: customers = [], isLoading } = useQuery({
    queryKey: ["admin-customers"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("customers")
        .select("id, nome, cpf, email, telefone, created_at")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data ?? [];
    },
  });

  async function handleRegisterWebhook(e: FormEvent) {
    e.preventDefault();
    if (!webhookEmail.trim()) return;
    setRegistering(true);
    try {
      await registerWebhookFn({ data: { email: webhookEmail.trim() } });
      toast.success("Webhook registrado no Asaas com sucesso!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao registrar webhook no Asaas.");
    } finally {
      setRegistering(false);
    }
  }

  return (
    <div className="mt-6 space-y-6">
      <form onSubmit={handleRegisterWebhook} className="rms-card space-y-3 rounded-2xl p-4">
        <div className="flex items-center gap-2">
          <Webhook className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-bold text-foreground">Webhook automático Asaas</h2>
        </div>
        <p className="text-xs text-muted-foreground">
          Publique o site primeiro e clique abaixo para registrar o webhook seguro no Asaas com seu e-mail de alertas.
        </p>
        <div className="flex flex-wrap gap-2">
          <input
            type="email"
            required
            value={webhookEmail}
            onChange={(e) => setWebhookEmail(e.target.value)}
            placeholder="Seu e-mail para alertas do Asaas"
            className="flex-1 rounded-xl border border-input bg-background px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={registering}
            className="rounded-xl rms-gradient-bg px-4 py-2 text-xs font-bold text-primary-foreground disabled:opacity-50"
          >
            {registering ? "Registrando..." : "Registrar Webhook"}
          </button>
        </div>
      </form>

      <div className="space-y-2">
        <h2 className="text-sm font-bold text-foreground">Clientes ({customers.length})</h2>
        {isLoading ? (
          <p className="text-xs text-muted-foreground">Carregando clientes...</p>
        ) : customers.length === 0 ? (
          <div className="rms-card rounded-2xl p-6 text-center text-xs text-muted-foreground">
            Nenhum cliente cadastrado ainda.
          </div>
        ) : (
          customers.map((c) => (
            <div key={c.id} className="rms-card flex flex-wrap items-center justify-between gap-2 rounded-2xl p-3.5 text-xs">
              <div>
                <p className="font-bold text-foreground">{c.nome}</p>
                <p className="text-muted-foreground">
                  CPF/CNPJ: {c.cpf}
                  {c.telefone ? ` • ${c.telefone}` : ""}
                  {c.email ? ` • ${c.email}` : ""}
                </p>
              </div>
              <span className="text-muted-foreground">
                {new Date(c.created_at).toLocaleDateString("pt-BR")}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}