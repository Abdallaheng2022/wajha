"""Fetch Istanbul neighbourhood/district names from Overture Maps divisions -> istanbul-areas.json.
Usage: python3 infra/areas/fetch_overture.py [release]   (needs: pip install duckdb)"""
import json, re, sys, duckdb
REL = sys.argv[1] if len(sys.argv) > 1 else "2026-11-18.0"
c = duckdb.connect()
c.sql("install httpfs; load httpfs; install spatial; load spatial; set s3_region='us-west-2'")
rows = c.sql(f"""
  select names."primary" "name", names.common['ar'] ar, subtype,
         list_filter(hierarchies[1], x -> x.subtype = 'county')[1].name county,
         st_y(st_centroid(geometry)) lat, st_x(st_centroid(geometry)) lng
  from read_parquet('s3://overturemaps-us-west-2/release/{REL}/theme=divisions/type=division/*', hive_partitioning=1)
  where country = 'TR' and region = 'TR-34'
    and subtype in ('county','locality','macrohood','neighborhood','microhood')
""").fetchall()
RANK = {"county": 0, "locality": 1, "macrohood": 2, "neighborhood": 3, "microhood": 4}
best = {}
for name, ar, kind, county, lat, lng in rows:
    base = re.sub(r"\s+(Mahallesi|Mah\.?)$", "", name).strip()
    if kind == "county": county = base
    key = (base.lower(), county)
    ar = ar.split(";")[0].strip() if ar else None
    cur = best.get(key)
    if cur is None or (ar and not cur["ar"]) or (bool(ar) == bool(cur["ar"]) and RANK[kind] < RANK[cur["kind"]]):
        best[key] = {"name": base, "ar": ar or (cur and cur["ar"]), "kind": kind, "district": county,
                     "lat": round(lat, 6), "lng": round(lng, 6)}
out = sorted(best.values(), key=lambda a: (a["district"] or "", a["name"]))
json.dump(out, open(__file__.replace("fetch_overture.py", "istanbul-areas.json"), "w"), ensure_ascii=False, indent=0)
print(len(rows), "rows ->", len(out), "areas")
