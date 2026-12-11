"use client";

import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import { Protocol } from "pmtiles";
import { layers, namedFlavor } from "@protomaps/basemaps";
import "maplibre-gl/dist/maplibre-gl.css";
import { openState } from "@/components/OpenBadge";
import { publicEnv } from "@/lib/public-env";
import { setSatellite } from "@/lib/satellite";
import type { BranchHit } from "@/types/branch";

type StyleSpecification = maplibregl.StyleSpecification;

const ISTANBUL: [number, number] = [28.97, 41.02];
const OSM = "© OpenStreetMap contributors";
const PMTILES_URL = publicEnv.PMTILES_URL;
const COLORS = { open: "#16a34a", soon: "#d97706", closed: "#9ca3af", unknown: "#0f4c5c" };

let initialised = false;
function initOnce() {
  if (initialised) return;
  // Worker is copied to public/ by scripts/copy-maplibre-worker.mjs (Turbopack can't bundle it).
  maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
  maplibregl.addProtocol("pmtiles", new Protocol().tile);
  initialised = true;
}

function baseStyle(): StyleSpecification {
  const glyphs = "https://protomaps.github.io/basemaps-assets/fonts/{fontstack}/{range}.pbf";
  if (PMTILES_URL) {
    return {
      version: 8, glyphs,
      sprite: "https://protomaps.github.io/basemaps-assets/sprites/v4/light",
      sources: { protomaps: { type: "vector", url: `pmtiles://${PMTILES_URL}`, attribution: OSM } },
      layers: layers("protomaps", namedFlavor("light"), { lang: "ar" }),
    };
  }
  // Dev fallback only (until our own PMTiles are served): OSM raster, desaturated so pins stand out.
  // The public OSM tile server forbids heavy/commercial use: production must use PMTILES_URL.
  return {
    version: 8, glyphs,
    sources: {
      base: { type: "raster", tileSize: 256, attribution: OSM, tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"] },
    },
    layers: [{
      id: "base", type: "raster", source: "base",
      paint: { "raster-saturation": -0.75, "raster-brightness-min": 0.12, "raster-contrast": -0.1 },
    }],
  };
}

function toGeoJSON(items: BranchHit[]): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: items.map((b) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [b.lng, b.lat] },
      properties: { id: b.id, state: openState(b) },
    })),
  };
}

/** Keep fitted results clear of the floating panel (side on desktop, bottom sheet on mobile). */
const panelPadding = (): maplibregl.PaddingOptions =>
  window.matchMedia("(min-width: 768px)").matches
    ? { top: 60, bottom: 60, left: 60, right: 450 }
    : { top: 50, bottom: Math.round(window.innerHeight * 0.55), left: 40, right: 40 };

type Props = {
  branches: BranchHit[];
  selectedId: string | null;
  userPos: { lat: number; lng: number } | null;
  onSelect: (id: string) => void;
  /** Centre of the visible map after the user moves it (not after our own fitBounds/easeTo). */
  onViewChange?: (c: { lat: number; lng: number }) => void;
  /** The user dragged their location dot to correct an inaccurate browser position. */
  onUserMove?: (c: { lat: number; lng: number }) => void;
};

export default function BranchMap({ branches, selectedId, userPos, onSelect, onViewChange, onUserMove }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const userMarker = useRef<maplibregl.Marker | null>(null);
  const [sat, setSat] = useState(false);
  const branchesRef = useRef(branches);
  useEffect(() => { branchesRef.current = branches; }, [branches]);
  const onSelectRef = useRef(onSelect);
  useEffect(() => { onSelectRef.current = onSelect; }, [onSelect]);
  const onViewRef = useRef(onViewChange);
  useEffect(() => { onViewRef.current = onViewChange; }, [onViewChange]);
  const onUserMoveRef = useRef(onUserMove);
  useEffect(() => { onUserMoveRef.current = onUserMove; }, [onUserMove]);

  useEffect(() => {
    initOnce();
    const m = new maplibregl.Map({
      container: el.current!, style: baseStyle(), center: ISTANBUL, zoom: 10.5,
      attributionControl: { compact: true },
    });
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-left");
    m.on("moveend", (e) => {
      if (!("originalEvent" in e) || !e.originalEvent) return; // ignore programmatic moves (no loop)
      const c = m.getCenter();
      onViewRef.current?.({ lat: c.lat, lng: c.lng });
    });
    m.on("load", () => {
      m.addSource("branches", {
        type: "geojson", data: toGeoJSON([]), cluster: true, clusterRadius: 44, clusterMaxZoom: 14,
      });
      m.addLayer({
        id: "clusters", type: "circle", source: "branches", filter: ["has", "point_count"],
        paint: {
          "circle-color": "#0f4c5c",
          "circle-radius": ["step", ["get", "point_count"], 18, 10, 24, 50, 30],
          "circle-stroke-width": 4, "circle-stroke-color": "rgba(255,255,255,0.85)",
        },
      });
      m.addLayer({
        id: "cluster-count", type: "symbol", source: "branches", filter: ["has", "point_count"],
        layout: { "text-field": ["get", "point_count_abbreviated"], "text-font": ["Noto Sans Medium"], "text-size": 13 },
        paint: { "text-color": "#fff" },
      });
      // Selected halo under the pin.
      m.addLayer({
        id: "branch-halo", type: "circle", source: "branches",
        filter: ["all", ["!", ["has", "point_count"]], ["==", ["get", "id"], ""]],
        paint: { "circle-radius": 22, "circle-color": "#e8651a", "circle-opacity": 0.25 },
      });
      m.addLayer({
        id: "branch", type: "circle", source: "branches", filter: ["!", ["has", "point_count"]],
        paint: {
          "circle-color": ["match", ["get", "state"], "open", COLORS.open, "soon", COLORS.soon, "unknown", COLORS.unknown, COLORS.closed],
          "circle-radius": 10, "circle-stroke-width": 3.5, "circle-stroke-color": "#fff",
        },
      });
      m.on("click", "branch", (e) => {
        const id = e.features?.[0]?.properties?.id;
        if (id) onSelectRef.current(id);
      });
      m.on("click", "clusters", async (e) => {
        const f = e.features![0];
        const src = m.getSource("branches") as maplibregl.GeoJSONSource;
        const z = await src.getClusterExpansionZoom(f.properties!.cluster_id);
        m.easeTo({ center: (f.geometry as GeoJSON.Point).coordinates as [number, number], zoom: z });
      });
      for (const l of ["branch", "clusters"]) {
        m.on("mouseenter", l, () => (m.getCanvas().style.cursor = "pointer"));
        m.on("mouseleave", l, () => (m.getCanvas().style.cursor = ""));
      }
    });
    map.current = m;
    return () => m.remove();
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const apply = () => {
      (m.getSource("branches") as maplibregl.GeoJSONSource | undefined)?.setData(toGeoJSON(branches));
      if (!branches.length) return;
      const bounds = new maplibregl.LngLatBounds();
      branches.forEach((b) => bounds.extend([b.lng, b.lat]));
      if (userPos) bounds.extend([userPos.lng, userPos.lat]);
      m.fitBounds(bounds, { padding: panelPadding(), maxZoom: 15, duration: 700 });
    };
    // Not isStyleLoaded(): it is false while tiles load, and "load" never fires again → lost update.
    if (m.getSource("branches")) apply();
    else m.once("load", apply);
  }, [branches, userPos]);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const setHalo = () => m.getLayer("branch-halo") &&
      m.setFilter("branch-halo", ["all", ["!", ["has", "point_count"]], ["==", ["get", "id"], selectedId ?? ""]]);
    if (m.getLayer("branch-halo")) setHalo(); else m.once("load", setHalo);
    const b = branches.find((x) => x.id === selectedId);
    if (b) m.easeTo({ center: [b.lng, b.lat], zoom: Math.max(m.getZoom(), 15), padding: panelPadding(), duration: 600 });
  }, [selectedId, branches]);

  useEffect(() => {
    userMarker.current?.remove();
    userMarker.current = null;
    if (!map.current || !userPos) return;
    const dot = document.createElement("div");
    dot.className = "size-4 rounded-full border-[3px] border-white bg-blue-600 shadow-[0_0_0_6px_rgba(37,99,235,0.25)]";
    dot.setAttribute("aria-label", "موقعك (اسحبه لتصحيحه)");
    dot.style.cursor = "grab";
    const mk = new maplibregl.Marker({ element: dot, draggable: true }).setLngLat([userPos.lng, userPos.lat]).addTo(map.current);
    mk.on("dragend", () => { const p = mk.getLngLat(); onUserMoveRef.current?.({ lat: p.lat, lng: p.lng }); });
    userMarker.current = mk;
    // With results, the results effect fits both; alone, zoom to street level so the neighbourhood shows.
    if (!branchesRef.current.length) map.current.easeTo({ center: [userPos.lng, userPos.lat], zoom: 15, duration: 700 });
  }, [userPos]);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    if (m.getSource("branches")) setSatellite(m, sat); else m.once("load", () => setSatellite(m, sat));
  }, [sat]);

  return (
    <div className="relative size-full">
      <div ref={el} className="size-full" />
      <button
        type="button" onClick={() => setSat((v) => !v)} aria-pressed={sat}
        className="absolute left-2.5 top-[76px] rounded-md bg-white px-2.5 py-1.5 text-xs font-medium text-brand shadow ring-1 ring-black/10"
      >
        {sat ? "خريطة" : "قمر صناعي"}
      </button>
    </div>
  );
}
