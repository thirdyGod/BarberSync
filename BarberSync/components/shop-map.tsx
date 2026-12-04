'use client';

import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, ExternalLink, MapPin } from 'lucide-react';

const TALISAY_CENTER: [number, number] = [10.737, 122.967];

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  title: string;
  subtitle?: string;
  href?: string;
}

interface ShopMapProps {
  latitude: number | null;
  longitude: number | null;
  label?: string;
  interactive?: boolean;
  onChange?: (lat: number, lng: number) => void;
  heightClassName?: string;
  markers?: MapMarker[];
}

function createPinIcon(): L.DivIcon {
  return L.divIcon({
    className: 'barbersync-map-pin',
    html: `<div style="width:28px;height:28px;border-radius:9999px;background:#c75b3d;border:3px solid #ffffff;box-shadow:0 6px 16px rgba(32,37,37,0.35);display:grid;place-items:center;"><div style="width:8px;height:8px;border-radius:9999px;background:#ffffff;"></div></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

/**
 * OpenStreetMap view powered by Leaflet. Supports read-only display on public shop
 * profiles and interactive click/drag pinning on the owner shop profile.
 */
export default function ShopMap({
  latitude,
  longitude,
  label,
  interactive = false,
  onChange,
  heightClassName = 'h-60',
  markers,
}: ShopMapProps): JSX.Element {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState('');

  const lat = latitude ?? TALISAY_CENTER[0];
  const lng = longitude ?? TALISAY_CENTER[1];
  const isMultiMarker = Boolean(markers);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [lat, lng],
      zoom: isMultiMarker ? 14 : 16,
      scrollWheelZoom: interactive || isMultiMarker,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    if (isMultiMarker) {
      markersLayerRef.current = L.layerGroup().addTo(map);
    } else {
      const marker = L.marker([lat, lng], {
        icon: createPinIcon(),
        draggable: interactive,
      }).addTo(map);

      if (label && !interactive) {
        marker.bindTooltip(label, { direction: 'top', offset: [0, -14] });
      }

      if (interactive) {
        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          onChangeRef.current?.(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
        });

        map.on('click', (event: L.LeafletMouseEvent) => {
          const nextLat = Number(event.latlng.lat.toFixed(6));
          const nextLng = Number(event.latlng.lng.toFixed(6));
          marker.setLatLng([nextLat, nextLng]);
          onChangeRef.current?.(nextLat, nextLng);
        });
      }

      markerRef.current = marker;
    }

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      markersLayerRef.current = null;
    };
    // Initialize map once; coordinate/marker updates are synced in the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interactive, isMultiMarker]);

  useEffect(() => {
    if (isMultiMarker || !mapRef.current || !markerRef.current) return;
    markerRef.current.setLatLng([lat, lng]);
    mapRef.current.setView([lat, lng], mapRef.current.getZoom(), { animate: true });
  }, [lat, lng, isMultiMarker]);

  useEffect(() => {
    if (!isMultiMarker || !mapRef.current || !markersLayerRef.current) return;
    const layer = markersLayerRef.current;
    layer.clearLayers();
    const list = markers ?? [];
    if (!list.length) return;
    const bounds = L.latLngBounds([]);
    list.forEach((item) => {
      const m = L.marker([item.lat, item.lng], { icon: createPinIcon() }).addTo(layer);
      const safeTitle = item.title.replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const safeSub = (item.subtitle ?? '').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const linkHtml = item.href
        ? `<div style="margin-top:6px;"><a href="${item.href}" style="color:#c75b3d;font-weight:700;text-decoration:underline;">View shop &rarr;</a></div>`
        : '';
      m.bindPopup(`<div style="font-family:Inter,sans-serif;min-width:150px;"><strong style="font-size:13px;">${safeTitle}</strong>${safeSub ? `<div style="font-size:11px;color:#66706e;margin-top:2px;">${safeSub}</div>` : ''}${linkHtml}</div>`);
      bounds.extend([item.lat, item.lng]);
    });
    if (bounds.isValid()) {
      mapRef.current.fitBounds(bounds, { padding: [36, 36], maxZoom: 15 });
    }
  }, [isMultiMarker, markers]);

  function useCurrentLocation(): void {
    if (!navigator.geolocation) {
      setGeoError('Geolocation is not supported in this browser.');
      return;
    }
    setLocating(true);
    setGeoError('');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const nextLat = Number(position.coords.latitude.toFixed(6));
        const nextLng = Number(position.coords.longitude.toFixed(6));
        onChangeRef.current?.(nextLat, nextLng);
        setLocating(false);
      },
      () => {
        setGeoError('Unable to access your current location. You can click or drag the pin instead.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }

  const osmUrl = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`;

  return (
    <div className="space-y-2.5">
      <div className="relative overflow-hidden rounded-2xl border border-line bg-canvas">
        <div ref={containerRef} className={`z-0 w-full ${heightClassName}`} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5 font-mono font-semibold">
          <MapPin size={13} className="text-accent" />
          {isMultiMarker ? `${markers?.length ?? 0} verified pins · Talisay City 6115` : `${lat.toFixed(5)}, ${lng.toFixed(5)} · Talisay City 6115`}
        </span>

        {interactive ? (
          <button
            type="button"
            onClick={useCurrentLocation}
            disabled={locating}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 py-1.5 font-bold text-ink transition hover:border-accent hover:text-accent disabled:opacity-60"
          >
            <Crosshair size={13} className="text-accent" />
            {locating ? 'Locating…' : 'Use my location'}
          </button>
        ) : !isMultiMarker ? (
          <a
            href={osmUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-bold text-accent hover:underline"
          >
            Open in OpenStreetMap <ExternalLink size={12} />
          </a>
        ) : null}
      </div>

      {interactive ? (
        <p className="text-xs text-muted">
          Click anywhere on the map or drag the pin to set your exact barbershop location.
        </p>
      ) : null}

      {geoError ? (
        <p className="text-xs font-semibold text-[#8e4437]" role="alert">
          {geoError}
        </p>
      ) : null}
    </div>
  );
}
