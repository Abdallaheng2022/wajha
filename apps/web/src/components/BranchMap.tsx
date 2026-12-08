"use client";

import { useEffect, useRef } from "react";
import * as maplibregl from "maplibre-gl";
type StyleSpecification = maplibregl.StyleSpecification;
import { Protocol } from "pmtiles";
import { layers, namedFlavor } from "@protomaps/basemaps";
import "maplibre-gl/dist/maplibre-gl.css";
import type { BranchHit } from "@/types/branch";
import { publicEnv } from "@/lib/public-env";

const ISTANBUL: [number, number] = [28.97, 41.02];
const ATTRIBUTION = "© OpenStreetMap contributors";
const PMTILES_URL = publicEnv.PMTILES_URL;

let protocolAdded = false;

function baseStyle(): StyleSpecification {
  if (PMTILES_URL) {
    return {
      version: 8,
      glyphs: "https://protomaps.github.io/basemaps-assets/fonts/{fontstack}/{range}.pbf",
      sprite: "https://protomaps.github.io/basemaps-assets/sprites/v4/light",
      sources: {
        protomaps: { type: "vector", url: `pmtiles://${PMTILES_URL}`, attribution: ATTRIBUTION },
      },
      layers: layers("protomaps", namedFlavor("light"), { lang: "ar" }),
    };
  }
  // Dev fallback only: the public OSM tile server forbids heavy/commercial use.
  return {
    version: 8,
    glyphs: "https://protomaps.github.io/basemaps-assets/fonts/{fontstack}/{range}.pbf",
    sources: {
      osm: {
        type: "raster", tileSize: 256, attribution: ATTRIBUTION,
        tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      },
    },
    layers: [{ id: "osm", type: "raster", source: "osm" }],
  };
}

function toGeoJSON(items: BranchHit[]): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: items.map((b) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [b.lng, b.lat] },
      properties: { id: b.id, open: b.open_now },
    })),
  };
}

export default function BranchMap({
  branches, selectedId, userPos, onSelect,
}: {
  branches: BranchHit[];
  selectedId: string | null;
  userPos: { lat: number; lng: number } | null;
  onSelect: (id: string) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const userMarker = useRef<maplibregl.Marker | null>(null);
  const onSelectRef = useRef(onSelect);
  useEffect(() => { onSelectRef.current = onSelect; }, [onSelect]);

  useEffect(() => {
    if (!protocolAdded) {
      maplibregl.addProtocol("pmtiles", new Protocol().tile);
      protocolAdded = true;
    }
    const m = new maplibregl.Map({
      container: el.current!, style: baseStyle(), center: ISTANBUL, zoom: 10,
      attributionControl: { compact: false },
    });
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-left");
    m.on("load", () => {
      m.addSource("branches", {
        type: "geojson", data: toGeoJSON([]), cluster: true, clusterRadius: 40, clusterMaxZoom: 14,
      });
      m.addLayer({
        id: "clusters", type: "circle", source: "branches", filter: ["has", "point_count"],
        paint: { "circle-color": "#0f4c5c", "circle-radius": ["step", ["get", "point_count"], 16, 10, 22, 50, 28],
                 "circle-stroke-width": 3, "circle-stroke-color": "#fff" },
      });
      m.addLayer({
        id: "cluster-count", type: "symbol", source: "branches", filter: ["has", "point_count"],
        layout: { "text-field": ["get", "point_count_abbreviated"], "text-font": ["Noto Sans Medium"], "text-size": 13 },
        paint: { "text-color": "#fff" },
      });
      m.addLayer({
        id: "branch", type: "circle", source: "branches", filter: ["!", ["has", "point_count"]],
        paint: {
          "circle-color": ["case", ["get", "open"], "#16a34a", "#9ca3af"],
          "circle-radius": 9, "circle-stroke-width": 3, "circle-stroke-color": "#fff",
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
      m.fitBounds(bounds, { padding: 60, maxZoom: 15, duration: 600 });
    };
    if (m.isStyleLoaded() && m.getSource("branches")) apply();
    else m.once("load", apply);
  }, [branches, userPos]);

  useEffect(() => {
    const b = branches.find((x) => x.id === selectedId);
    if (b) map.current?.easeTo({ center: [b.lng, b.lat], zoom: Math.max(map.current.getZoom(), 15) });
  }, [selectedId, branches]);

  useEffect(() => {
    if (!map.current || !userPos) return;
    userMarker.current?.remove();
    const dot = document.createElement("div");
    dot.className = "h-4 w-4 rounded-full bg-blue-600 ring-4 ring-blue-300";
    userMarker.current = new maplibregl.Marker({ element: dot })
      .setLngLat([userPos.lng, userPos.lat]).addTo(map.current);
  }, [userPos]);

  return <div ref={el} className="h-full w-full" />;
}
