CREATE OR REPLACE FUNCTION public.is_admin(_user_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = 'admin') $$;

CREATE TABLE public.store_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  retirada_ativa BOOLEAN NOT NULL DEFAULT true,
  endereco_retirada TEXT NOT NULL DEFAULT 'RMS Smoke — Cuiabá/MT',
  prazo_retirada TEXT NOT NULL DEFAULT 'Pronto em até 30 min',
  frete_gratis_acima NUMERIC(10,2),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.store_settings TO anon, authenticated;
GRANT UPDATE ON public.store_settings TO authenticated;
GRANT ALL ON public.store_settings TO service_role;
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read settings" ON public.store_settings FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins update settings" ON public.store_settings FOR UPDATE TO authenticated
  USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));
INSERT INTO public.store_settings (id, frete_gratis_acima) VALUES (1, 300.00);

CREATE TABLE public.delivery_regions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome TEXT NOT NULL,
  bairros TEXT[] NOT NULL DEFAULT '{}',
  cep_inicio TEXT,
  cep_fim TEXT,
  taxa NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (taxa >= 0),
  prazo TEXT NOT NULL DEFAULT '30 a 60 min',
  frete_gratis_acima NUMERIC(10,2),
  ativo BOOLEAN NOT NULL DEFAULT true,
  ordem INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.delivery_regions TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.delivery_regions TO authenticated;
GRANT ALL ON public.delivery_regions TO service_role;
ALTER TABLE public.delivery_regions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read active regions" ON public.delivery_regions FOR SELECT TO anon, authenticated
  USING (ativo OR public.is_admin(auth.uid()));
CREATE POLICY "Admins insert regions" ON public.delivery_regions FOR INSERT TO authenticated WITH CHECK (public.is_admin(auth.uid()));
CREATE POLICY "Admins update regions" ON public.delivery_regions FOR UPDATE TO authenticated
  USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));
CREATE POLICY "Admins delete regions" ON public.delivery_regions FOR DELETE TO authenticated USING (public.is_admin(auth.uid()));

INSERT INTO public.delivery_regions (nome, bairros, cep_inicio, cep_fim, taxa, prazo, ordem) VALUES
  ('Centro', ARRAY['Centro Norte','Centro Sul','Centro','Porto','Goiabeiras','Duque de Caxias'], '78005000', '78025999', 8.00, '30 a 45 min', 1),
  ('Zona Leste', ARRAY['Boa Esperança','Jardim das Américas','Coxipó','Bosque da Saúde','Jardim Itália'], '78060000', '78069999', 12.00, '40 a 60 min', 2),
  ('Zona Norte', ARRAY['CPA I','CPA II','CPA III','CPA IV','Morada da Serra','Morada do Ouro'], '78055000', '78059999', 15.00, '50 a 75 min', 3),
  ('Zona Oeste', ARRAY['Jardim Cuiabá','Santa Rosa','Despraiado','Ribeirão do Lipa'], '78040000', '78049999', 12.00, '40 a 60 min', 4);

CREATE TABLE public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome TEXT NOT NULL,
  cpf TEXT NOT NULL UNIQUE,
  email TEXT,
  telefone TEXT,
  asaas_customer_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.customers TO authenticated;
GRANT ALL ON public.customers TO service_role;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read customers" ON public.customers FOR SELECT TO authenticated USING (public.is_admin(auth.uid()));
CREATE POLICY "Admins update customers" ON public.customers FOR UPDATE TO authenticated
  USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

CREATE TABLE public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  numero SERIAL,
  public_token UUID NOT NULL DEFAULT gen_random_uuid(),
  customer_id UUID REFERENCES public.customers(id),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','overdue','refunded','disputed','cancelled')),
  fulfillment_status TEXT NOT NULL DEFAULT 'novo' CHECK (fulfillment_status IN ('novo','preparando','saiu_entrega','pronto_retirada','entregue','cancelado')),
  tipo_entrega TEXT NOT NULL CHECK (tipo_entrega IN ('entrega','retirada')),
  region_id UUID REFERENCES public.delivery_regions(id) ON DELETE SET NULL,
  region_nome TEXT,
  endereco TEXT,
  bairro TEXT,
  cep TEXT,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  prazo TEXT,
  forma_pagamento TEXT NOT NULL CHECK (forma_pagamento IN ('PIX','CREDIT_CARD','UNDEFINED')),
  subtotal NUMERIC(10,2) NOT NULL,
  frete NUMERIC(10,2) NOT NULL DEFAULT 0,
  total NUMERIC(10,2) NOT NULL,
  observacoes TEXT,
  asaas_payment_id TEXT UNIQUE,
  asaas_status TEXT,
  invoice_url TEXT,
  paid_at TIMESTAMPTZ,
  last_checked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.orders TO authenticated;
GRANT ALL ON public.orders TO service_role;
GRANT USAGE ON SEQUENCE public.orders_numero_seq TO service_role;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read orders" ON public.orders FOR SELECT TO authenticated USING (public.is_admin(auth.uid()));
CREATE POLICY "Admins update orders" ON public.orders FOR UPDATE TO authenticated
  USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));
CREATE INDEX idx_orders_created ON public.orders(created_at DESC);

CREATE TABLE public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  produto_id UUID,
  sabor_id UUID,
  nome TEXT NOT NULL,
  sabor_nome TEXT,
  preco_unitario NUMERIC(10,2) NOT NULL,
  quantidade INTEGER NOT NULL CHECK (quantidade > 0)
);
GRANT SELECT ON public.order_items TO authenticated;
GRANT ALL ON public.order_items TO service_role;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read items" ON public.order_items FOR SELECT TO authenticated USING (public.is_admin(auth.uid()));

CREATE TABLE public.payment_events (
  id TEXT PRIMARY KEY,
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  event TEXT NOT NULL,
  payment_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.payment_events TO authenticated;
GRANT ALL ON public.payment_events TO service_role;
ALTER TABLE public.payment_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read events" ON public.payment_events FOR SELECT TO authenticated USING (public.is_admin(auth.uid()));

-- Atomic: record event id (if any) + guarded status change in one transaction
CREATE OR REPLACE FUNCTION public.apply_payment_status(
  _event_id TEXT, _event TEXT, _order_id UUID, _payment_id TEXT, _asaas_status TEXT, _new_status TEXT
) RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE changed INTEGER := 0;
BEGIN
  IF _event_id IS NOT NULL THEN
    INSERT INTO public.payment_events (id, order_id, event, payment_id)
    VALUES (_event_id, _order_id, _event, _payment_id) ON CONFLICT (id) DO NOTHING;
    IF NOT FOUND THEN RETURN false; END IF;
  END IF;

  UPDATE public.orders SET asaas_status = _asaas_status, last_checked_at = now(), updated_at = now()
  WHERE id = _order_id;

  IF _new_status = 'paid' THEN
    UPDATE public.orders SET status = 'paid', asaas_payment_id = _payment_id, paid_at = COALESCE(paid_at, now())
    WHERE id = _order_id AND status IN ('pending','overdue','disputed');
  ELSIF _new_status = 'refunded' THEN
    UPDATE public.orders SET status = 'refunded' WHERE id = _order_id AND status <> 'refunded';
  ELSIF _new_status = 'disputed' THEN
    UPDATE public.orders SET status = 'disputed' WHERE id = _order_id AND status = 'paid';
  ELSIF _new_status = 'overdue' THEN
    UPDATE public.orders SET status = 'overdue' WHERE id = _order_id AND status = 'pending';
  ELSIF _new_status = 'cancelled' THEN
    UPDATE public.orders SET status = 'cancelled' WHERE id = _order_id AND status IN ('pending','overdue');
  END IF;
  GET DIAGNOSTICS changed = ROW_COUNT;
  RETURN changed > 0;
END $$;
REVOKE ALL ON FUNCTION public.apply_payment_status(TEXT,TEXT,UUID,TEXT,TEXT,TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_payment_status(TEXT,TEXT,UUID,TEXT,TEXT,TEXT) TO service_role;