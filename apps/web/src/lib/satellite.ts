import type * as maplibregl from "maplibre-gl";

const SRC = "satellite";
// Esri World Imagery: free for light/non-commercial use; production needs an Esri (or other) plan.
const TILES = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
const ATTRIBUTION = "صور: Esri, Maxar, Earthstar Geographics";

/** Show/hide aerial imagery under the labels and our pins (inserted before the first symbol layer). */
export function setSatellite(m: maplibregl.Map, on: boolean) {
  if (!on) {
    if (m.getLayer(SRC)) m.removeLayer(SRC);
    if (m.getSource(SRC)) m.removeSource(SRC);
    return;
  }
  if (m.getLayer(SRC)) return;
  m.addSource(SRC, { type: "raster", tiles: [TILES], tileSize: 256, maxzoom: 19, attribution: ATTRIBUTION });
  const firstSymbol = m.getStyle().layers.find((l) => l.type === "symbol" || l.id === "clusters")?.id;
  m.addLayer({ id: SRC, type: "raster", source: SRC }, firstSymbol);
}
