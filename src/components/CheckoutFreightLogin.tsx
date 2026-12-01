import { useState } from "react";
import { LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export function CheckoutFreightLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit() {
    if (!email.trim() || !password) { setMessage("Informe e-mail e senha."); return; }
    setBusy(true); setMessage("");
    try {
      const result = register
        ? await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: window.location.origin } })
        : await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (result.error) throw result.error;
      if (register && !result.data.session) setMessage("Confira seu e-mail para confirmar a conta e depois entre aqui.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Não foi possível entrar."); }
    finally { setBusy(false); }
  }
  const inputClass = "min-w-0 w-full rounded-2xl border border-input bg-background px-3 py-2.5 text-sm text-foreground";
  return <div className="space-y-2 border-t border-border pt-3">
    <p className="text-xs font-semibold text-foreground">{register ? "Criar conta na loja" : "Entre na loja para calcular o frete"}</p>
    <input type="email" aria-label="E-mail para calcular frete" autoComplete="email" placeholder="E-mail" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
    <input type="password" aria-label="Senha para calcular frete" autoComplete={register ? "new-password" : "current-password"} placeholder="Senha" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" size="sm" disabled={busy} onClick={() => void submit()}><LogIn />{busy ? "Aguarde…" : register ? "Criar conta" : "Entrar"}</Button>
      <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => { setRegister(!register); setMessage(""); }}>{register ? "Já tenho conta" : "Criar conta"}</Button>
    </div>
    {message && <p role="status" className="text-xs text-muted-foreground">{message}</p>}
  </div>;
}