CREATE TYPE public.app_role AS ENUM ('admin', 'user');

CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);

GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own roles"
ON public.user_roles FOR SELECT TO authenticated
USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.is_admin(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = 'admin'
  ) OR COALESCE((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
$$;

CREATE TABLE public.produtos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome TEXT NOT NULL,
  marca TEXT NOT NULL,
  categoria TEXT NOT NULL CHECK (categoria IN ('pods', 'destilados')),
  preco NUMERIC(10, 2) NOT NULL CHECK (preco >= 0),
  descricao TEXT,
  puffs TEXT,
  imagem_url TEXT,
  disponivel BOOLEAN NOT NULL DEFAULT true,
  ordem INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.produtos TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.produtos TO authenticated;
GRANT ALL ON public.produtos TO service_role;

ALTER TABLE public.produtos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can view produtos"
ON public.produtos FOR SELECT TO anon, authenticated
USING (true);

CREATE POLICY "Admins can insert produtos"
ON public.produtos FOR INSERT TO authenticated
WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "Admins can update produtos"
ON public.produtos FOR UPDATE TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "Admins can delete produtos"
ON public.produtos FOR DELETE TO authenticated
USING (public.is_admin(auth.uid()));

CREATE TABLE public.sabores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  produto_id UUID NOT NULL REFERENCES public.produtos(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  disponivel BOOLEAN NOT NULL DEFAULT true,
  ordem INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.sabores TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.sabores TO authenticated;
GRANT ALL ON public.sabores TO service_role;

ALTER TABLE public.sabores ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can view sabores"
ON public.sabores FOR SELECT TO anon, authenticated
USING (true);

CREATE POLICY "Admins can insert sabores"
ON public.sabores FOR INSERT TO authenticated
WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "Admins can update sabores"
ON public.sabores FOR UPDATE TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "Admins can delete sabores"
ON public.sabores FOR DELETE TO authenticated
USING (public.is_admin(auth.uid()));

CREATE INDEX idx_produtos_categoria_ordem ON public.produtos(categoria, ordem);
CREATE INDEX idx_sabores_produto_ordem ON public.sabores(produto_id, ordem);

-- Seed 15 Pods + flavors
WITH inserted_pods AS (
  INSERT INTO public.produtos (nome, marca, categoria, preco, puffs, descricao, ordem) VALUES
    ('Ignite V50', 'Ignite', 'pods', 85.00, '5.000 puffs', 'Compacto e intenso, recarregável via USB-C.', 1),
    ('Ignite V80', 'Ignite', 'pods', 105.00, '8.000 puffs', 'Design premium com fluxo de ar suave.', 2),
    ('Ignite V150', 'Ignite', 'pods', 125.00, '15.000 puffs', 'Display digital de bateria e líquido.', 3),
    ('Ignite V250', 'Ignite', 'pods', 145.00, '25.000 puffs', 'Modo Boost e tela LED inteligente.', 4),
    ('Ignite V300', 'Ignite', 'pods', 155.00, '30.000 puffs', 'Alta duração com sabor consistente até o fim.', 5),
    ('Ignite V400 Dual', 'Ignite', 'pods', 175.00, '40.000 puffs', 'Dois sabores no mesmo aparelho com chave seletora.', 6),
    ('Elfbar BC15', 'Elfbar', 'pods', 110.00, '15.000 puffs', 'Clássico Elfbar com bobina Dual Mesh.', 7),
    ('Elfbar 23K', 'Elfbar', 'pods', 135.00, '23.000 puffs', 'Tela curva e controle de potência.', 8),
    ('Elfbar TE30K', 'Elfbar', 'pods', 150.00, '30.000 puffs', 'Visual translúcido com vapor encorpado.', 9),
    ('Elfbar Ice King 40K', 'Elfbar', 'pods', 165.00, '40.000 puffs', 'Ajuste de nível de gelo em 5 níveis.', 10),
    ('Life Pod Eco II Kit', 'Life Pod', 'pods', 120.00, 'Kit + Bateria', 'Bateria recarregável compatível com cartuchos Life Pod.', 11),
    ('Cartucho Life Pod 10K', 'Life Pod', 'pods', 75.00, '10.000 puffs', 'Refil magnético de encaixe rápido.', 12),
    ('Cartucho Life Pod 20K', 'Life Pod', 'pods', 95.00, '20.000 puffs', 'Refil de longa duração para Life Pod Eco II.', 13),
    ('Black Sheep 20K', 'Black Sheep', 'pods', 130.00, '20.000 puffs', 'Sabor marcante e bateria de longa autonomia.', 14),
    ('Black Sheep 40K Dual', 'Black Sheep', 'pods', 170.00, '40.000 puffs', 'Dois sabores selecionáveis em um único pod.', 15)
  RETURNING id, nome
)
INSERT INTO public.sabores (produto_id, nome, ordem)
SELECT p.id, s.sabor, s.ord
FROM inserted_pods p
CROSS JOIN LATERAL (
  VALUES
    -- Ignite V50
    ('Ignite V50', 'Blueberry Ice', 1),
    ('Ignite V50', 'Grape Ice', 2),
    ('Ignite V50', 'Menthol', 3),
    ('Ignite V50', 'Strawberry Banana', 4),
    ('Ignite V50', 'Watermelon Ice', 5),
    -- Ignite V80
    ('Ignite V80', 'Blueberry Ice', 1),
    ('Ignite V80', 'Grape Ice', 2),
    ('Ignite V80', 'Green Apple', 3),
    ('Ignite V80', 'Icy Mint', 4),
    ('Ignite V80', 'Strawberry Kiwi', 5),
    -- Ignite V150
    ('Ignite V150', 'Berry Blast', 1),
    ('Ignite V150', 'Blue Dream', 2),
    ('Ignite V150', 'Cherry Banana', 3),
    ('Ignite V150', 'Menthol', 4),
    ('Ignite V150', 'Watermelon Mix', 5),
    -- Ignite V250
    ('Ignite V250', 'Banana Ice', 1),
    ('Ignite V250', 'Blueberry Ice', 2),
    ('Ignite V250', 'Grape Ice', 3),
    ('Ignite V250', 'Minty Melon', 4),
    ('Ignite V250', 'Strawberry Ice', 5),
    -- Ignite V300
    ('Ignite V300', 'Blueberry Mint', 1),
    ('Ignite V300', 'Grape Pop', 2),
    ('Ignite V300', 'Icy Mint', 3),
    ('Ignite V300', 'Peach Mango', 4),
    ('Ignite V300', 'Watermelon Ice', 5),
    -- Ignite V400 Dual
    ('Ignite V400 Dual', 'Grape Ice + Blueberry Ice', 1),
    ('Ignite V400 Dual', 'Watermelon Ice + Strawberry Kiwi', 2),
    ('Ignite V400 Dual', 'Icy Mint + Green Apple', 3),
    ('Ignite V400 Dual', 'Peach Mango + Pineapple Ice', 4),
    -- Elfbar BC15
    ('Elfbar BC15', 'Blue Razz Ice', 1),
    ('Elfbar BC15', 'Cherry Lemon', 2),
    ('Elfbar BC15', 'Grape Ice', 3),
    ('Elfbar BC15', 'Miami Mint', 4),
    ('Elfbar BC15', 'Watermelon Ice', 5),
    -- Elfbar 23K
    ('Elfbar 23K', 'Blue Razz Ice', 1),
    ('Elfbar 23K', 'Grape Ice', 2),
    ('Elfbar 23K', 'Kiwi Passion Fruit Guava', 3),
    ('Elfbar 23K', 'Miami Mint', 4),
    ('Elfbar 23K', 'Strawberry Banana', 5),
    -- Elfbar TE30K
    ('Elfbar TE30K', 'Blueberry Sour Raspberry', 1),
    ('Elfbar TE30K', 'Bubbaloo Grape', 2),
    ('Elfbar TE30K', 'Cool Mint', 3),
    ('Elfbar TE30K', 'Strawberry Ice', 4),
    -- Elfbar Ice King 40K
    ('Elfbar Ice King 40K', 'Blue Razz Ice', 1),
    ('Elfbar Ice King 40K', 'Grape Ice', 2),
    ('Elfbar Ice King 40K', 'Miami Mint', 3),
    ('Elfbar Ice King 40K', 'Watermelon Ice', 4),
    -- Life Pod Eco II Kit
    ('Life Pod Eco II Kit', 'Preto + Cartucho Mint', 1),
    ('Life Pod Eco II Kit', 'Azul + Cartucho Grape Ice', 2),
    ('Life Pod Eco II Kit', 'Roxo + Cartucho Blueberry Ice', 3),
    -- Cartucho Life Pod 10K
    ('Cartucho Life Pod 10K', 'Blueberry Ice', 1),
    ('Cartucho Life Pod 10K', 'Grape Ice', 2),
    ('Cartucho Life Pod 10K', 'Love 66', 3),
    ('Cartucho Life Pod 10K', 'Mint', 4),
    ('Cartucho Life Pod 10K', 'Watermelon Ice', 5),
    -- Cartucho Life Pod 20K
    ('Cartucho Life Pod 20K', 'Blueberry Ice', 1),
    ('Cartucho Life Pod 20K', 'Grape Ice', 2),
    ('Cartucho Life Pod 20K', 'Green Apple', 3),
    ('Cartucho Life Pod 20K', 'Miami Mint', 4),
    ('Cartucho Life Pod 20K', 'Strawberry Ice', 5),
    -- Black Sheep 20K
    ('Black Sheep 20K', 'Fresh Mint', 1),
    ('Black Sheep 20K', 'Grape Ice', 2),
    ('Black Sheep 20K', 'Passion Fruit', 3),
    ('Black Sheep 20K', 'Strawberry Banana', 4),
    -- Black Sheep 40K Dual
    ('Black Sheep 40K Dual', 'Grape Ice + Fresh Mint', 1),
    ('Black Sheep 40K Dual', 'Watermelon Ice + Blueberry Ice', 2),
    ('Black Sheep 40K Dual', 'Strawberry Kiwi + Peach Ice', 3),
    ('Black Sheep 40K Dual', 'Green Apple + Passion Fruit', 4)
) AS s(prod_nome, sabor, ord)
WHERE p.nome = s.prod_nome;

-- Seed 19 Destilados (no flavors)
INSERT INTO public.produtos (nome, marca, categoria, preco, descricao, ordem) VALUES
  ('Johnnie Walker Red Label 1L', 'Johnnie Walker', 'destilados', 115.00, 'Whisky escocês blended 1000ml.', 1),
  ('Johnnie Walker Black Label 1L', 'Johnnie Walker', 'destilados', 195.00, 'Whisky escocês 12 anos 1000ml.', 2),
  ('Jack Daniel''s Old No. 7 1L', 'Jack Daniel''s', 'destilados', 175.00, 'Tennessee Whiskey clássico 1000ml.', 3),
  ('Jack Daniel''s Honey 1L', 'Jack Daniel''s', 'destilados', 180.00, 'Whiskey com toque de mel 1000ml.', 4),
  ('Jack Daniel''s Apple 1L', 'Jack Daniel''s', 'destilados', 180.00, 'Whiskey com licor de maçã verde 1000ml.', 5),
  ('Old Parr 12 Anos 1L', 'Old Parr', 'destilados', 185.00, 'Whisky escocês 12 anos 1000ml.', 6),
  ('Buchanan''s Deluxe 12 Anos 1L', 'Buchanan''s', 'destilados', 210.00, 'Whisky escocês 12 anos 1000ml.', 7),
  ('Chivas Regal 12 Anos 1L', 'Chivas', 'destilados', 190.00, 'Whisky escocês 12 anos 1000ml.', 8),
  ('Ballantine''s Finest 1L', 'Ballantine''s', 'destilados', 110.00, 'Whisky escocês blended 1000ml.', 9),
  ('Absolut Original 1L', 'Absolut', 'destilados', 120.00, 'Vodka sueca premium 1000ml.', 10),
  ('Smirnoff Red 998ml', 'Smirnoff', 'destilados', 65.00, 'Vodka tridestilada 998ml.', 11),
  ('Cîroc Original 750ml', 'Cîroc', 'destilados', 195.00, 'Vodka francesa destilada de uvas 750ml.', 12),
  ('Orloff 1L', 'Orloff', 'destilados', 55.00, 'Vodka tradicional 1000ml.', 13),
  ('Tanqueray London Dry 750ml', 'Tanqueray', 'destilados', 145.00, 'Gin inglês London Dry 750ml.', 14),
  ('Beefeater London Dry 750ml', 'Beefeater', 'destilados', 135.00, 'Gin clássico de Londres 750ml.', 15),
  ('Bombay Sapphire 750ml', 'Bombay Sapphire', 'destilados', 155.00, 'Gin infundido com 10 botânicos 750ml.', 16),
  ('Gordon''s London Dry 750ml', 'Gordon''s', 'destilados', 95.00, 'Gin London Dry tradicional 750ml.', 17),
  ('José Cuervo Ouro 750ml', 'José Cuervo', 'destilados', 140.00, 'Tequila mexicana Reposado 750ml.', 18),
  ('Licor 43 Original 700ml', 'Licor 43', 'destilados', 165.00, 'Licor espanhol de 43 ingredientes 700ml.', 19);
