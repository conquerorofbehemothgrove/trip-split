"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import { Stop, JourneyLeg, TravelMode } from "@/types";

export const TRAVEL_MODE_STYLES: Record<
  TravelMode,
  { label: string; color: string; dashArray?: string }
> = {
  flight: { label: "Flight", color: "#4F46E5", dashArray: "10, 8" },
  train: { label: "Train", color: "#C24130", dashArray: "14, 4, 2, 4" },
  car: { label: "Car / Cab", color: "#0F766E" },
  bus: { label: "Bus", color: "#A85D00", dashArray: "6, 6" },
  bike: { label: "Bike / 2W", color: "#059669", dashArray: "2, 6" },
  walking: { label: "Walking", color: "#64748B", dashArray: "1, 4" },
};

interface TripMapProps {
  stops: Stop[];
  legs: JourneyLeg[];
}

export default function TripMap({ stops, legs }: TripMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    if (!mapRef.current) {
      mapRef.current = L.map(containerRef.current, {
        scrollWheelZoom: false,
      }).setView([26.9124, 75.7873], 6);

      L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
        {
          attribution: "Tiles &copy; Esri",
          maxZoom: 19,
        },
      ).addTo(mapRef.current);
    }

    const map = mapRef.current;

    map.eachLayer((layer) => {
      if (layer instanceof L.Marker || layer instanceof L.Polyline) {
        map.removeLayer(layer);
      }
    });

    const sortedStops = [...stops].sort((a, b) => a.position - b.position);
    const geoStops = sortedStops.filter((s) => s.lat != null && s.lng != null);
    const stopById = Object.fromEntries(sortedStops.map((s) => [s.id, s]));

    for (let i = 0; i < sortedStops.length - 1; i++) {
      const from = sortedStops[i];
      const to = sortedStops[i + 1];
      if (
        from.lat == null ||
        from.lng == null ||
        to.lat == null ||
        to.lng == null
      )
        continue;

      const leg = legs.find(
        (l) => l.from_stop_id === from.id && l.to_stop_id === to.id,
      );
      const mode: TravelMode = leg?.travel_mode || "car";
      const style = TRAVEL_MODE_STYLES[mode];

      L.polyline(
        [
          [from.lat, from.lng],
          [to.lat, to.lng],
        ],
        {
          color: style.color,
          weight: 4,
          dashArray: style.dashArray,
          opacity: 0.9,
        },
      )
        .bindTooltip(`${from.name} → ${to.name} (${style.label})`, {
          sticky: true,
        })
        .addTo(map);
    }

    geoStops.forEach((stop) => {
      const idx = sortedStops.findIndex((s) => s.id === stop.id) + 1;
      const icon = L.divIcon({
        className: "custom-stop-pin",
        html: `<div style="width:28px;height:28px;border-radius:9999px;background:#C24130;color:#fff;font-weight:700;font-size:12px;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3);">${idx}</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });

      const popupText = `<strong>${idx}. ${stopById[stop.id].name}</strong>${
        stop.notes
          ? `<br/><span style="font-size:12px;color:#555;">${stop.notes}</span>`
          : ""
      }`;

      L.marker([stop.lat!, stop.lng!], { icon })
        .bindPopup(popupText)
        .addTo(map);
    });

    if (geoStops.length > 0) {
      const bounds = L.latLngBounds(
        geoStops.map((s) => [s.lat!, s.lng!] as [number, number]),
      );
      map.fitBounds(bounds, { padding: [45, 45], maxZoom: 11 });
    }
  }, [stops, legs]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  return (
    <div className="space-y-3">
      <div
        ref={containerRef}
        className="z-0 h-[340px] w-full overflow-hidden rounded-2xl border border-[var(--border-color)] sm:h-[380px]"
      />

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-4 py-2.5 text-xs">
        <span className="font-semibold text-[var(--text-secondary)]">
          Route Legend:
        </span>
        {(Object.keys(TRAVEL_MODE_STYLES) as TravelMode[]).map((mode) => {
          const s = TRAVEL_MODE_STYLES[mode];
          return (
            <div key={mode} className="flex items-center gap-1.5">
              <svg width="26" height="8" className="shrink-0">
                <line
                  x1="0"
                  y1="4"
                  x2="26"
                  y2="4"
                  stroke={s.color}
                  strokeWidth="3"
                  strokeDasharray={s.dashArray || undefined}
                />
              </svg>
              <span>{s.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
