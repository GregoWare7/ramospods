import { DELIVERY_ORIGIN, deliveryDestinationKey, type DeliveryDestination } from "./route-delivery";

type RouteResult = { distanceMeters: number; durationSeconds: number };
const cache = new Map<string, { expiresAt: number; result: Promise<RouteResult> }>();
let activeRequests = 0;
const waiting: Array<() => void> = [];

async function boundedRouteRequest(input: DeliveryDestination): Promise<RouteResult> {
  if (activeRequests < 2) activeRequests += 1;
  else {
    if (waiting.length >= 100) throw new Error("Há muitas consultas de frete em andamento. Tente novamente em instantes.");
    await new Promise<void>((resolve) => waiting.push(resolve));
  }
  try { return await fetchDeliveryRoute(input); }
  finally {
    const next = waiting.shift();
    if (next) next();
    else activeRequests -= 1;
  }
}

// One origin/destination per request, in-flight deduplication and a bounded short-lived cache.
export async function getDeliveryRoute(input: DeliveryDestination, userId: string): Promise<RouteResult> {
  const cacheKey = `${userId}:${deliveryDestinationKey(input)}`;
  const existing = cache.get(cacheKey);
  if (existing && existing.expiresAt > Date.now()) return existing.result;
  for (const [entryKey, entry] of cache) if (entry.expiresAt <= Date.now()) cache.delete(entryKey);
  if (cache.size >= 100) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  const result = boundedRouteRequest(input).catch((error: unknown) => { cache.delete(cacheKey); throw error; });
  cache.set(cacheKey, { result, expiresAt: Date.now() + 15 * 60_000 });
  return result;
}

async function fetchDeliveryRoute(input: DeliveryDestination): Promise<RouteResult> {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const mapsKey = process.env["GOOGLE_MAPS_API_KEY"];
  if (!lovableKey || !mapsKey) throw new Error("Google Maps não está configurado para calcular o frete.");
  const destination = input.lat !== undefined && input.lng !== undefined
    ? { location: { latLng: { latitude: input.lat, longitude: input.lng } } }
    : { address: [input.endereco, input.bairro, input.cep, "Cuiabá, MT, Brasil"].filter(Boolean).join(", ") };
  const response = await fetch("https://connector-gateway.lovable.dev/google_maps/routes/directions/v2:computeRoutes", {
    method: "POST",
    signal: AbortSignal.timeout(20_000),
    headers: {
      Authorization: `Bearer ${lovableKey}`,
      "X-Connection-Api-Key": mapsKey,
      "Content-Type": "application/json",
      "X-Goog-FieldMask": "routes.distanceMeters,routes.duration",
    },
    body: JSON.stringify({
      origin: { location: { latLng: { latitude: DELIVERY_ORIGIN.lat, longitude: DELIVERY_ORIGIN.lng } } },
      destination, travelMode: "DRIVE", routingPreference: "TRAFFIC_UNAWARE", computeAlternativeRoutes: false,
    }),
  });
  if (!response.ok) {
    const body = await response.text();
    console.error(`Google Routes failed [${response.status}]: ${body}`);
    if (response.status === 403) {
      let reason = "";
      try {
        const parsed = JSON.parse(body) as { error?: { details?: Array<{ reason?: string }> } };
        reason = parsed.error?.details?.find((detail) => detail.reason)?.reason ?? "";
      } catch { /* Preserve the provider response below. */ }
      if (reason === "API_KEY_HTTP_REFERRER_BLOCKED") throw new Error("A chave de servidor Google está restrita por site. No Google Cloud, configure essa chave como 'Nenhuma' ou 'Endereços IP'; mantenha a chave do mapa restrita por site.");
      if (reason === "API_KEY_SERVICE_BLOCKED") throw new Error("A chave Google não permite o cálculo de rotas. Ative a Routes API e adicione-a às APIs permitidas dessa chave no Google Cloud.");
      throw new Error(`Google Maps negou a consulta (403). Confira as restrições da chave de servidor. ${body}`);
    }
    throw new Error(`Não foi possível calcular a rota [${response.status}]: ${body}`);
  }
  const json = await response.json() as { routes?: Array<{ distanceMeters?: number; duration?: string }> };
  const route = json.routes?.[0];
  if (!route || !route.duration || !/^\d+(\.\d+)?s$/.test(route.duration)) throw new Error("Não foi encontrada uma rota válida até o endereço. Confira o endereço ou o ponto no mapa.");
  const distanceMeters = route.distanceMeters ?? 0;
  const durationSeconds = Number(route.duration.slice(0, -1));
  if (!Number.isFinite(distanceMeters) || distanceMeters < 0 || !Number.isFinite(durationSeconds)) throw new Error("O Google retornou uma distância inválida. Confira o endereço.");
  return { distanceMeters, durationSeconds };
}