import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  calculateDeliveryQuote,
  digitsOnly,
  isValidCpfCnpj,
} from "@/lib/delivery";
import { deliveryDestinationSchema } from "@/lib/route-delivery";

const checkoutInputSchema = z.object({
  items: z
    .array(
      z.object({
        produtoId: z.string().uuid(),
        saborId: z.string().uuid().optional(),
        quantidade: z.number().int().min(1).max(99),
      }),
    )
    .min(1),
  nome: z.string().trim().min(2).max(120),
  cpf: z.string().trim().refine(isValidCpfCnpj, "Informe um CPF (11 dígitos) ou CNPJ (14 dígitos) válido."),
  email: z.string().trim().email("Informe um e-mail válido.").optional().or(z.literal("")),
  telefone: z.string().trim().max(30).optional(),
  tipoEntrega: z.enum(["entrega", "retirada"]),
  regionId: z.string().uuid().optional(),
  cep: z.string().trim().max(15).optional(),
  bairro: z.string().trim().max(100).optional(),
  endereco: z.string().trim().max(250).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  deliveryQuoteToken: z.string().max(4000).optional(),
  observacoes: z.string().trim().max(400).optional(),
  formaPagamento: z.enum(["UNDEFINED", "PIX", "CREDIT_CARD"]).default("UNDEFINED"),
});

export const createOrderCheckout = createServerFn({ method: "POST" })
  .inputValidator((raw) => checkoutInputSchema.parse(raw))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { createOrReuseAsaasCharge, findOrCreateAsaasCustomer } = await import(
      "@/lib/asaas.server"
    );

    const produtoIds = Array.from(new Set(data.items.map((i) => i.produtoId)));
    const [{ data: produtos, error: prodErr }, { data: sabores, error: sabErr }] = await Promise.all([
      supabaseAdmin
        .from("produtos")
        .select("id, nome, preco, disponivel")
        .in("id", produtoIds),
      supabaseAdmin.from("sabores").select("id, produto_id, nome, disponivel").in("produto_id", produtoIds),
    ]);
    if (prodErr) throw prodErr;
    if (sabErr) throw sabErr;

    const prodMap = new Map((produtos ?? []).map((p) => [p.id, p]));
    const sabMap = new Map((sabores ?? []).map((s) => [s.id, s]));

    let subtotalCents = 0;
    const orderItems: Array<{
      produto_id: string;
      sabor_id: string | null;
      nome: string;
      sabor_nome: string | null;
      preco_unitario: number;
      quantidade: number;
    }> = [];

    for (const item of data.items) {
      const prod = prodMap.get(item.produtoId);
      if (!prod || !prod.disponivel) {
        throw new Error("Um ou mais produtos do carrinho não estão mais disponíveis.");
      }
      let saborNome: string | null = null;
      if (item.saborId) {
        const sab = sabMap.get(item.saborId);
        if (!sab || sab.produto_id !== prod.id || !sab.disponivel) {
          throw new Error(`O sabor selecionado para ${prod.nome} não está disponível.`);
        }
        saborNome = sab.nome;
      }
      const unitPrice = Number(prod.preco);
      subtotalCents += Math.round(unitPrice * 100) * item.quantidade;
      orderItems.push({
        produto_id: prod.id,
        sabor_id: item.saborId ?? null,
        nome: prod.nome,
        sabor_nome: saborNome,
        preco_unitario: unitPrice,
        quantidade: item.quantidade,
      });
    }

    const subtotal = subtotalCents / 100;

    const { data: settingsData, error: settingsError } = await supabaseAdmin
        .from("store_settings")
        .select("retirada_ativa, endereco_retirada, prazo_retirada, frete_gratis_acima")
        .eq("id", 1)
        .maybeSingle();
    if (settingsError) throw settingsError;
    const settings = settingsData
      ? {
          ...settingsData,
          frete_gratis_acima:
            settingsData.frete_gratis_acima !== null ? Number(settingsData.frete_gratis_acima) : null,
        }
      : {
          retirada_ativa: true,
          endereco_retirada: "RMS Smoke — Cuiabá/MT",
          prazo_retirada: "Pronto em até 30 min",
          frete_gratis_acima: null,
        };

    let distanceKm: number | null = null;
    let quote = calculateDeliveryQuote({ tipoEntrega: "retirada", subtotal, region: null, settings });
    if (data.tipoEntrega === "entrega") {
      const secret = process.env["DELIVERY_QUOTE_SIGNING_SECRET"];
      if (!secret || !data.deliveryQuoteToken) throw new Error("Entre na loja e calcule o frete antes de pagar.");
      const destination = deliveryDestinationSchema.parse({
        endereco: data.endereco, bairro: data.bairro ?? "", cep: data.cep ?? "",
        ...(data.lat !== undefined ? { lat: data.lat } : {}),
        ...(data.lng !== undefined ? { lng: data.lng } : {}),
      });
      const { verifyDeliveryQuote } = await import("@/lib/delivery-quote-signature");
      const validated = await verifyDeliveryQuote(data.deliveryQuoteToken, destination, secret);
      distanceKm = validated.distanceKm;
      quote = { taxa: validated.taxa, prazo: "", freteGratis: false, regionId: null, regionNome: "Entrega por distância da rota" };
    }
    if (!quote) {
      throw new Error(
        data.tipoEntrega === "retirada"
          ? "A retirada na loja não está disponível no momento."
          : "Calcule o frete para o endereço de entrega.",
      );
    }
    if (data.tipoEntrega === "entrega" && !data.endereco?.trim()) {
      throw new Error("Informe o endereço completo para entrega.");
    }

    const total = Number(((subtotalCents + Math.round(quote.taxa * 100)) / 100).toFixed(2));
    if (total < 5) {
      throw new Error("O valor mínimo para pagamento online é R$ 5,00.");
    }

    const cpfDigits = digitsOnly(data.cpf);
    const asaasCustomerId = await findOrCreateAsaasCustomer({
      nome: data.nome,
      cpf: cpfDigits,
      ...(data.email ? { email: data.email } : {}),
      ...(data.telefone ? { telefone: data.telefone } : {}),
    });

    const { data: existingCustomer, error: existingCustErr } = await supabaseAdmin
      .from("customers")
      .select("id, asaas_customer_id")
      .eq("cpf", cpfDigits)
      .maybeSingle();
    if (existingCustErr) throw existingCustErr;

    let customerId = existingCustomer?.id;
    if (!customerId) {
      const { data: insertedCustomer, error: insertCustErr } = await supabaseAdmin
        .from("customers")
        .insert({
          nome: data.nome,
          cpf: cpfDigits,
          email: data.email || null,
          telefone: data.telefone || null,
          asaas_customer_id: asaasCustomerId,
          updated_at: new Date().toISOString(),
        })
        .select("id")
        .single();
      if (insertCustErr) {
        if (insertCustErr.code === "23505") {
          const { data: raceCustomer, error: raceErr } = await supabaseAdmin
            .from("customers")
            .select("id")
            .eq("cpf", cpfDigits)
            .single();
          if (raceErr) throw raceErr;
          customerId = raceCustomer.id;
        } else {
          throw insertCustErr;
        }
      } else {
        customerId = insertedCustomer.id;
      }
    } else if (existingCustomer && !existingCustomer.asaas_customer_id && asaasCustomerId) {
      await supabaseAdmin
        .from("customers")
        .update({ asaas_customer_id: asaasCustomerId, updated_at: new Date().toISOString() })
        .eq("id", customerId)
        .is("asaas_customer_id", null);
    }

    const { data: order, error: orderErr } = await supabaseAdmin
      .from("orders")
      .insert({
        customer_id: customerId,
        status: "pending",
        fulfillment_status: "novo",
        tipo_entrega: data.tipoEntrega,
        region_id: quote.regionId,
        region_nome: quote.regionNome,
        endereco: data.tipoEntrega === "entrega" ? data.endereco?.trim() ?? null : settings.endereco_retirada,
        bairro: data.bairro?.trim() || null,
        cep: data.cep ? digitsOnly(data.cep) : null,
        lat: data.lat ?? null,
        lng: data.lng ?? null,
        prazo: quote.prazo,
        forma_pagamento: data.formaPagamento,
        subtotal,
        frete: quote.taxa,
        distancia_km: distanceKm,
        total,
        observacoes: data.observacoes?.trim() || null,
      })
      .select("id, numero, public_token")
      .single();
    if (orderErr) throw orderErr;

    const { error: itemsErr } = await supabaseAdmin
      .from("order_items")
      .insert(orderItems.map((it) => ({ ...it, order_id: order.id })));
    if (itemsErr) throw itemsErr;

    const charge = await createOrReuseAsaasCharge({
      orderId: order.id,
      customerId: asaasCustomerId,
      billingType: data.formaPagamento,
      value: total,
      description: `Pedido #${order.numero} — RMS Smoke`,
    });

    await supabaseAdmin
      .from("orders")
      .update({
        asaas_payment_id: charge.id,
        asaas_status: charge.status,
        invoice_url: charge.invoiceUrl ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", order.id);

    return {
      orderId: order.id,
      numero: order.numero,
      publicToken: order.public_token,
      invoiceUrl: charge.invoiceUrl ?? null,
      total,
    };
  });

export const getPublicOrderStatus = createServerFn({ method: "POST" })
  .inputValidator((raw) =>
    z
      .object({
        orderId: z.string().uuid(),
        token: z.string().uuid(),
        forceCheck: z.boolean().optional(),
      })
      .parse(raw),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: order, error } = await supabaseAdmin
      .from("orders")
      .select(
        "id, numero, status, fulfillment_status, tipo_entrega, region_nome, endereco, prazo, forma_pagamento, subtotal, frete, distancia_km, total, invoice_url, asaas_payment_id, asaas_status, paid_at, last_checked_at, created_at",
      )
      .eq("id", data.orderId)
      .eq("public_token", data.token)
      .maybeSingle();
    if (error) throw error;
    if (!order) throw new Error("Pedido não encontrado.");

    const shouldCheckAsaas =
      order.status === "pending" &&
      Boolean(order.asaas_payment_id) &&
      (data.forceCheck === true ||
        !order.last_checked_at ||
        Date.now() - new Date(order.last_checked_at).getTime() >= 15_000);

    if (shouldCheckAsaas && order.asaas_payment_id) {
      try {
        const { confirmAsaasPayment } = await import("@/lib/asaas.server");
        await confirmAsaasPayment(order.asaas_payment_id);
      } catch (err) {
        console.error("Erro ao consultar pagamento no Asaas:", err);
      }
    }

    const [{ data: fresh }, { data: items }] = await Promise.all([
      supabaseAdmin
        .from("orders")
        .select(
          "id, numero, status, fulfillment_status, tipo_entrega, region_nome, endereco, prazo, forma_pagamento, subtotal, frete, distancia_km, total, invoice_url, asaas_status, paid_at, created_at",
        )
        .eq("id", data.orderId)
        .single(),
      supabaseAdmin
        .from("order_items")
        .select("id, nome, sabor_nome, preco_unitario, quantidade")
        .eq("order_id", data.orderId),
    ]);

    return {
      order: fresh ?? order,
      items: items ?? [],
    };
  });

export const adminSyncOrderPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => z.object({ orderId: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("is_admin", { _user_id: context.userId });
    if (!isAdmin) throw new Error("Acesso negado.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { confirmAsaasPayment } = await import("@/lib/asaas.server");

    const { data: order } = await supabaseAdmin
      .from("orders")
      .select("asaas_payment_id")
      .eq("id", data.orderId)
      .maybeSingle();
    if (!order?.asaas_payment_id) throw new Error("Pedido sem cobrança Asaas vinculada.");
    return confirmAsaasPayment(order.asaas_payment_id);
  });

export const adminRefundOrCancelOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) =>
    z.object({ orderId: z.string().uuid(), action: z.enum(["refund", "cancel"]) }).parse(raw),
  )
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("is_admin", { _user_id: context.userId });
    if (!isAdmin) throw new Error("Acesso negado.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { asaasRequest } = await import("@/lib/asaas.server");

    const { data: order } = await supabaseAdmin
      .from("orders")
      .select("id, status, asaas_payment_id")
      .eq("id", data.orderId)
      .maybeSingle();
    if (!order?.asaas_payment_id) throw new Error("Pedido sem cobrança Asaas vinculada.");

    if (data.action === "refund") {
      await asaasRequest(`payments/${order.asaas_payment_id}/refund`, { method: "POST", body: {} });
      await supabaseAdmin
        .from("orders")
        .update({ status: "refunded", fulfillment_status: "cancelado", updated_at: new Date().toISOString() })
        .eq("id", order.id);
      return { status: "refunded" };
    }
    await asaasRequest(`payments/${order.asaas_payment_id}`, { method: "DELETE" });
    await supabaseAdmin
      .from("orders")
      .update({ status: "cancelled", fulfillment_status: "cancelado", updated_at: new Date().toISOString() })
      .eq("id", order.id);
    return { status: "cancelled" };
  });

export const adminRegisterAsaasWebhook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw) => z.object({ email: z.string().trim().email() }).parse(raw))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("is_admin", { _user_id: context.userId });
    if (!isAdmin) throw new Error("Acesso negado.");
    const { registerAsaasWebhook } = await import("@/lib/asaas.server");
    return registerAsaasWebhook(data.email);
  });