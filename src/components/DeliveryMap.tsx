/// <reference types="google.maps" />
import { useEffect, useRef, useState } from "react";
import { MapPin, LocateFixed, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { deliveryMapUrl, type DeliveryLocation } from "@/lib/rms-order";

declare global {
  interface Window { rmsInitDeliveryMap?: () => void }
}

let mapsPromise: Promise<void> | undefined;
function loadMaps(): Promise<void> {
  if (typeof google !== "undefined" && google.maps?.Map) return Promise.resolve();
  if (mapsPromise) return mapsPromise;
  const pending = new Promise<void>((resolve, reject) => {
    const key = import.meta.env['VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY'];
    const channel = import.meta.env['VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_TRACKING_ID'];
    if (!key) { reject(new Error("Mapa indisponível. Use a localização do celular ou preencha o endereço.")); return; }
    const script = document.createElement("script");
    const timer = window.setTimeout(() => reject(new Error("O mapa demorou a carregar. Use a localização do celular ou preencha o endereço.")), 20000);
    window.rmsInitDeliveryMap = () => { window.clearTimeout(timer); resolve(); };
    script.src = `https://maps.googleapis.com/maps/api/js?key=${key}&loading=async&callback=rmsInitDeliveryMap&channel=${channel ?? ''}&language=pt-BR&region=BR`;
    script.async = true;
    script.onerror = () => { window.clearTimeout(timer); reject(new Error("Não foi possível carregar o mapa. Use a localização do celular ou preencha o endereço.")); };
    document.head.appendChild(script);
  }).catch((error: unknown) => { mapsPromise = undefined; throw error; });
  mapsPromise = pending;
  return pending;
}

export function DeliveryMap({ value, onChange }: { value: DeliveryLocation | null; onChange: (location: DeliveryLocation | null) => void }) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<google.maps.Map | null>(null);
  const marker = useRef<google.maps.Marker | null>(null);
  const changeRef = useRef(onChange);
  const valueRef = useRef(value);
  changeRef.current = onChange;
  valueRef.current = value;
  const [mapOpen, setMapOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!mapOpen) return;
    let cancelled = false;
    const listeners: google.maps.MapsEventListener[] = [];
    setLoading(true);
    setError("");
    loadMaps().then(() => {
      if (cancelled || !container.current) return;
      const initial = valueRef.current;
      const instance = new google.maps.Map(container.current, {
        zoom: initial ? 17 : 12,
        ...(initial ? { center: initial } : {}),
        clickableIcons: false, gestureHandling: "greedy", mapTypeControl: false,
        streetViewControl: false, fullscreenControl: false,
      });
      // Cuiabá viewport only; this is not a selected customer delivery location.
      if (!initial) instance.fitBounds({ south: -15.68, west: -56.16, north: -15.52, east: -55.99 });
      map.current = instance;
      const pin = new google.maps.Marker({ map: instance, draggable: true, visible: Boolean(initial), ...(initial ? { position: initial } : {}), title: "Local de entrega" });
      marker.current = pin;
      listeners.push(instance.addListener("click", (event: google.maps.MapMouseEvent) => {
        if (!event.latLng) return;
        const point = { lat: event.latLng.lat(), lng: event.latLng.lng() };
        pin.setPosition(point); pin.setVisible(true); changeRef.current(point);
      }));
      listeners.push(pin.addListener("dragend", () => {
        const point = pin.getPosition();
        if (point) changeRef.current({ lat: point.lat(), lng: point.lng() });
      }));
      setLoading(false);
    }).catch((e: unknown) => {
      if (!cancelled) { setError(e instanceof Error ? e.message : "Mapa indisponível."); setLoading(false); }
    });
    return () => { cancelled = true; listeners.forEach((listener) => listener.remove()); marker.current?.setMap(null); marker.current = null; map.current = null; };
  }, [mapOpen]);

  useEffect(() => {
    marker.current?.setVisible(Boolean(value));
    if (!value) return;
    marker.current?.setPosition(value);
    map.current?.panTo(value);
  }, [value]);

  function locate() {
    if (!navigator.geolocation) { setError("Este navegador não oferece localização. Preencha o endereço ou escolha no mapa."); return; }
    setLocating(true); setError("");
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      onChange({ lat: coords.latitude, lng: coords.longitude });
      map.current?.setZoom(17); setLocating(false);
    }, (e) => {
      setError(e.code === 1 ? "Permissão negada. Escolha no mapa ou preencha seu endereço." : "Não foi possível obter sua localização. Escolha no mapa ou preencha seu endereço.");
      setLocating(false);
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
  }

  return <div className="space-y-3">
    <span className="block text-xs font-semibold text-muted-foreground">Local de entrega</span>
    <div className="grid grid-cols-2 gap-2">
      <Button type="button" variant="outline" className="h-auto min-h-11 whitespace-normal px-2 text-xs" onClick={locate} disabled={locating}>
        {locating ? <LoaderCircle className="animate-spin" /> : <LocateFixed />} {locating ? "Localizando…" : "Minha localização"}
      </Button>
      <Button type="button" variant="outline" className="h-auto min-h-11 whitespace-normal px-2 text-xs" onClick={() => setMapOpen(!mapOpen)}><MapPin />{mapOpen ? "Fechar mapa" : "Escolher no mapa"}</Button>
    </div>
    {mapOpen && <div className="relative overflow-hidden rounded-lg border border-border">
      <div ref={container} className="h-64 w-full bg-muted" aria-label="Mapa do local de entrega" />
      {loading && <div className="absolute inset-0 flex items-center justify-center gap-2 bg-muted text-sm text-muted-foreground"><LoaderCircle className="h-4 w-4 animate-spin" />Carregando mapa…</div>}
    </div>}
    {value && <div className="flex items-center justify-between gap-2 text-xs">
      <a href={deliveryMapUrl(value)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary underline"><MapPin className="h-3.5 w-3.5" />Localização selecionada</a>
      <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)}>Remover</Button>
    </div>}
    {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
  </div>;
}