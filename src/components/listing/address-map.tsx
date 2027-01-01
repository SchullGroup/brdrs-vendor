"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { Map as LeafletMap, Marker } from "leaflet";

type Leaflet = typeof import("leaflet");
export type LatLng = { lat: number; lng: number };

// Where the map opens when there's no pin yet (spec: no geocoding).
const cityCentres: Record<string, LatLng> = {
  lagos: { lat: 6.455, lng: 3.3841 },
  abuja: { lat: 9.0765, lng: 7.3986 },
  accra: { lat: 5.6037, lng: -0.187 },
  nairobi: { lat: -1.2864, lng: 36.8172 },
  kigali: { lat: -1.9441, lng: 30.0619 },
  johannesburg: { lat: -26.2041, lng: 28.0473 },
  "cape town": { lat: -33.9249, lng: 18.4241 },
  "port of spain": { lat: 10.6549, lng: -61.5019 },
  kingston: { lat: 17.9712, lng: -76.7936 },
  bridgetown: { lat: 13.0975, lng: -59.6167 },
  castries: { lat: 14.0101, lng: -60.9875 },
  "the valley": { lat: 18.2148, lng: -63.0574 },
};

// Lucide's map-pin, inline because the marker is plain DOM, not React.
const pinSvg =
  '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg>';

// A blue pill with the business name. The name is set as text, never as HTML.
function pinIcon(L: Leaflet, label: string) {
  const el = document.createElement("div");
  el.className =
    "absolute -translate-x-1/2 -translate-y-full flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#0b63ff] px-3.5 py-2 text-sm font-semibold text-white shadow-md";
  el.innerHTML = pinSvg;
  el.append(label);
  return L.divIcon({ html: el, className: "", iconSize: [0, 0], iconAnchor: [0, 0] });
}

export function AddressMap({
  position,
  city,
  label,
  moving,
  onMove,
}: {
  position: LatLng | null;
  city: string;
  label: string;
  moving: boolean; // the pin can be dragged, and a click on the map moves it
  onMove: (position: LatLng) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  // The live map. Cleared when it's removed, which also happens when Next hides the page in
  // <Activity> (docs: guides/preserving-ui-state), so no effect can reach a removed map.
  const leaflet = useRef<{ L: Leaflet; map: LeafletMap } | null>(null);
  const [mapVersion, setMapVersion] = useState(0); // bumped when a map is created, to re-run the effects below
  const marker = useRef<Marker | null>(null);
  const move = useEffectEvent((latlng: LatLng) => onMove({ lat: latlng.lat, lng: latlng.lng }));
  const centre = useEffectEvent(() => cityCentres[city.trim().toLowerCase()] ?? cityCentres.lagos);

  // Leaflet needs `window`, so it's loaded on the client only.
  useEffect(() => {
    let map: LeafletMap | undefined;
    let cancelled = false;
    import("leaflet").then((L) => {
      if (cancelled || !container.current) return;
      map = L.map(container.current, { scrollWheelZoom: false }).setView(centre(), 12);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);
      leaflet.current = { L, map };
      setMapVersion((v) => v + 1);
    });
    return () => {
      cancelled = true;
      map?.remove();
      leaflet.current = null;
      marker.current = null;
    };
  }, []);

  // Keep the pin where the coordinates say.
  const lat = position?.lat;
  const lng = position?.lng;
  useEffect(() => {
    if (!leaflet.current) return;
    const { L, map } = leaflet.current;
    if (lat === undefined || lng === undefined) {
      marker.current?.remove();
      marker.current = null;
      return;
    }
    if (!marker.current) {
      const m = L.marker([lat, lng], { icon: pinIcon(L, label), keyboard: false }).addTo(map);
      m.on("dragend", () => move(m.getLatLng()));
      marker.current = m;
      map.setView([lat, lng], 15);
    } else {
      marker.current.setLatLng([lat, lng]);
      if (!map.getBounds().contains([lat, lng])) map.panTo([lat, lng]);
    }
  }, [mapVersion, lat, lng, label]);

  useEffect(() => {
    if (leaflet.current) marker.current?.setIcon(pinIcon(leaflet.current.L, label));
  }, [mapVersion, label]);

  // Re-run when the pin first appears, so a pin dropped while moving is draggable.
  const hasPin = position !== null;
  useEffect(() => {
    if (!leaflet.current || !moving) return;
    const { map } = leaflet.current;
    if (!marker.current) move(map.getCenter());
    marker.current?.dragging?.enable();
    const onClick = (e: { latlng: LatLng }) => move(e.latlng);
    map.on("click", onClick);
    map.getContainer().style.cursor = "crosshair";
    return () => {
      map.off("click", onClick);
      map.getContainer().style.cursor = "";
      marker.current?.dragging?.disable();
    };
  }, [mapVersion, moving, hasPin]);

  return (
    <div
      ref={container}
      role="region"
      aria-label={`Map showing ${label}`}
      // Static: Leaflet adds its own classes to this element, and a re-render must not wipe them.
      // isolate keeps Leaflet's z-indexed panes from covering the rest of the page.
      // The map tiles only come in light, so the dark theme turns them round.
      className="isolate h-64 w-full overflow-hidden rounded-(--r) bg-(--raise)! [&_.leaflet-tile-pane]:[filter:invert(1)_hue-rotate(180deg)_brightness(.85)_contrast(.9)] in-data-[theme=light]:[&_.leaflet-tile-pane]:[filter:none]"
    />
  );
}
