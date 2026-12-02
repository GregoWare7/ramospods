CREATE OR REPLACE FUNCTION public.is_admin(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT auth.uid() IS NOT NULL
    AND _user_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.user_roles
      WHERE user_id = auth.uid()
        AND role = 'admin'
    )
$function$;

REVOKE EXECUTE ON FUNCTION public.is_admin(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin(uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "Public read active regions" ON public.delivery_regions;
CREATE POLICY "Anon read active regions"
  ON public.delivery_regions
  FOR SELECT
  TO anon
  USING (ativo = true);

CREATE POLICY "Authenticated read active or admin regions"
  ON public.delivery_regions
  FOR SELECT
  TO authenticated
  USING (ativo = true OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Public can view produtos" ON public.produtos;
CREATE POLICY "Public can view produtos"
  ON public.produtos
  FOR SELECT
  TO anon, authenticated
  USING (preco >= 0);

DROP POLICY IF EXISTS "Public can view sabores" ON public.sabores;
CREATE POLICY "Public can view sabores"
  ON public.sabores
  FOR SELECT
  TO anon, authenticated
  USING (produto_id IS NOT NULL);

DROP POLICY IF EXISTS "Public read settings" ON public.store_settings;
CREATE POLICY "Public read settings"
  ON public.store_settings
  FOR SELECT
  TO anon, authenticated
  USING (id = 1);