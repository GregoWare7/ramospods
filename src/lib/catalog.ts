import { supabase } from "@/integrations/supabase/client";

export interface Sabor {
  id: string;
  produto_id: string;
  nome: string;
  disponivel: boolean;
  ordem: number;
}

export interface ProdutoComSabores {
  id: string;
  nome: string;
  marca: string;
  categoria: "pods" | "destilados";
  preco: number;
  descricao: string | null;
  puffs: string | null;
  imagem_url: string | null;
  disponivel: boolean;
  ordem: number;
  sabores: Sabor[];
}

export async function fetchCatalogo(): Promise<ProdutoComSabores[]> {
  const { data: produtos, error: prodError } = await supabase
    .from("produtos")
    .select("id, nome, marca, categoria, preco, descricao, puffs, imagem_url, disponivel, ordem")
    .order("ordem", { ascending: true })
    .order("nome", { ascending: true });

  if (prodError) throw prodError;

  const { data: sabores, error: sabError } = await supabase
    .from("sabores")
    .select("id, produto_id, nome, disponivel, ordem")
    .order("ordem", { ascending: true })
    .order("nome", { ascending: true });

  if (sabError) throw sabError;

  const saboresPorProduto = new Map<string, Sabor[]>();
  for (const s of sabores ?? []) {
    const list = saboresPorProduto.get(s.produto_id) ?? [];
    list.push(s);
    saboresPorProduto.set(s.produto_id, list);
  }

  return (produtos ?? []).map((p) => ({
    ...p,
    categoria: p.categoria === "destilados" ? "destilados" : "pods",
    preco: Number(p.preco),
    sabores: saboresPorProduto.get(p.id) ?? [],
  }));
}