#!/usr/bin/env bash
# Builds maps-data/istanbul.pmtiles: an Istanbul extract of the Protomaps OSM basemap
# (same schema as @protomaps/basemaps used by BranchMap). Needs the pmtiles CLI:
#   https://github.com/protomaps/go-pmtiles/releases
set -euo pipefail
cd "$(dirname "$0")/../.."
mkdir -p maps-data
DAY=$(date -u -d "yesterday" +%Y%m%d)
pmtiles extract "https://build.protomaps.com/${DAY}.pmtiles" maps-data/istanbul.pmtiles \
  --bbox=27.95,40.75,29.95,41.60 --maxzoom=15
echo "Done. Set in apps/web/.env.local: NEXT_PUBLIC_PMTILES_URL=http://localhost:8080/istanbul.pmtiles"
