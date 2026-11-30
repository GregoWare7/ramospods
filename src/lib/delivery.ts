import { supabase } from "@/integrations/supabase/client";

export interface DeliveryRegion {
  id: string;
  nome: string;
  bairros: string[];
  cep_inicio: string | null;
  cep_fim: string | null;
  taxa: number;
  prazo: string;
  frete_gratis_acima: number | null;
  ativo: boolean;
  ordem: number;
}

export interface StoreSettings {
  retirada_ativa: boolean;
  endereco_retirada: string;
  prazo_retirada: string;
  frete_gratis_acima: number | null;
}

export interface DeliveryQuote {
  taxa: number;
  prazo: string;
  freteGratis: boolean;
  regionId: string | null;
  regionNome: string;
}

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

export function isValidCpfCnpj(raw: string): boolean {
  const d = digitsOnly(raw);
  return d.length === 11 || d.length === 14;
}

export function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

export function findDeliveryRegion(
  regions: DeliveryRegion[],
  input: { regionId?: string; cep?: string; bairro?: string },
): DeliveryRegion | null {
  const active = regions.filter((r) => r.ativo);
  if (input.regionId) {
    const byId = active.find((r) => r.id === input.regionId);
    if (byId) return byId;
  }
  const cepDigits = input.cep ? digitsOnly(input.cep) : "";
  if (cepDigits.length === 8) {
    const byCep = active.find(
      (r) =>
        r.cep_inicio &&
        r.cep_fim &&
        cepDigits >= digitsOnly(r.cep_inicio) &&
        cepDigits <= digitsOnly(r.cep_fim),
    );
    if (byCep) return byCep;
  }
  const bairroNorm = input.bairro ? normalizeText(input.bairro) : "";
  if (bairroNorm) {
    const byBairro = active.find((r) =>
      r.bairros.some((b) => normalizeText(b) === bairroNorm || normalizeText(b).includes(bairroNorm)),
    );
    if (byBairro) return byBairro;
  }
  return null;
}

export function calculateDeliveryQuote(params: {
  tipoEntrega: "entrega" | "retirada";
  subtotal: number;
  region: DeliveryRegion | null;
  settings: StoreSettings;
}): DeliveryQuote | null {
  const { tipoEntrega, subtotal, region, settings } = params;
  if (tipoEntrega === "retirada") {
    if (!settings.retirada_ativa) return null;
    return {
      taxa: 0,
      prazo: settings.prazo_retirada,
      freteGratis: true,
      regionId: null,
      regionNome: "Retirada na loja",
    };
  }
  if (!region) return null;
  const threshold = region.frete_gratis_acima ?? settings.frete_gratis_acima;
  const freteGratis = threshold !== null && threshold >= 0 && subtotal >= threshold;
  return {
    taxa: freteGratis ? 0 : Number(region.taxa),
    prazo: region.prazo,
    freteGratis,
    regionId: region.id,
    regionNome: region.nome,
  };
}

export async function fetchDeliveryOptions(): Promise<{
  regions: DeliveryRegion[];
  settings: StoreSettings;
}> {
  const [{ data: regions, error: regErr }, { data: settingsRow, error: setErr }] = await Promise.all([
    supabase
      .from("delivery_regions")
      .select("id, nome, bairros, cep_inicio, cep_fim, taxa, prazo, frete_gratis_acima, ativo, ordem")
      .eq("ativo", true)
      .order("ordem", { ascending: true }),
    supabase
      .from("store_settings")
      .select("retirada_ativa, endereco_retirada, prazo_retirada, frete_gratis_acima")
      .eq("id", 1)
      .maybeSingle(),
  ]);
  if (regErr) throw regErr;
  if (setErr) throw setErr;
  return {
    regions: (regions ?? []).map((r) => ({
      ...r,
      taxa: Number(r.taxa),
      frete_gratis_acima: r.frete_gratis_acima !== null ? Number(r.frete_gratis_acima) : null,
    })),
    settings: settingsRow
      ? {
          ...settingsRow,
          frete_gratis_acima:
            settingsRow.frete_gratis_acima !== null ? Number(settingsRow.frete_gratis_acima) : null,
        }
      : {
          retirada_ativa: true,
          endereco_retirada: "RMS Smoke — Cuiabá/MT",
          prazo_retirada: "Pronto em até 30 min",
          frete_gratis_acima: null,
        },
  };
}