#!/usr/bin/env python3
from __future__ import annotations
import concurrent.futures
import json
import os
import re
import sys
import tempfile
import urllib.error
import urllib.request
from pathlib import Path
import numpy as np
import rasterio

BASES = [
    "https://copernicus-dem-90m.s3.eu-central-1.amazonaws.com/",
    "https://copernicus-dem-90m.s3.amazonaws.com/",
]
BOUNDS = {"west": -11, "south": 41, "east": 27, "north": 57}
SAMPLE = "Copernicus_DSM_COG_30_N45_00_E006_00_DEM"
PATTERN = re.compile(r"Copernicus_DSM_COG_30_([NS])(\d{2})_00_([EW])(\d{3})_00_DEM")

def request(url: str, method: str = "GET", timeout: int = 60):
    req = urllib.request.Request(url, method=method, headers={"User-Agent": "ProjectFrontline-Copernicus-Audit/1.0"})
    with urllib.request.urlopen(req, timeout=timeout) as response:
        return (response.read() if method == "GET" else b""), dict(response.headers.items()), response.status

def make_name(lat: int, lon: int) -> str:
    ns = ("N" if lat >= 0 else "S") + f"{abs(lat):02d}_00"
    ew = ("E" if lon >= 0 else "W") + f"{abs(lon):03d}_00"
    return f"Copernicus_DSM_COG_30_{ns}_{ew}_DEM"

def head_size(name: str):
    key = f"{name}/{name}.tif"
    try:
        _, headers, status = request(BASES[0] + key, method="HEAD", timeout=30)
        return {"tile": name, "status": status, "bytes": int(headers.get("Content-Length", "0"))}
    except urllib.error.HTTPError as exc:
        return {"tile": name, "status": exc.code, "bytes": 0, "error": str(exc)}
    except Exception as exc:
        return {"tile": name, "status": "error", "bytes": 0, "error": str(exc)}

def main() -> int:
    checks = []
    tile_bytes = tile_status = selected_base = None
    for base in BASES:
        try:
            body, headers, status = request(base + "tileList.txt")
            checks.append({"url": base + "tileList.txt", "status": status, "bytes": len(body), "content_type": headers.get("Content-Type", "")})
            if tile_bytes is None:
                tile_bytes, tile_status, selected_base = body, status, base
        except Exception as exc:
            checks.append({"url": base + "tileList.txt", "error": str(exc)})
    if tile_bytes is None or tile_status != 200:
        print(json.dumps(checks, indent=2))
        print("ERROR: neither tile-list endpoint returned HTTP 200.", file=sys.stderr)
        return 1

    listing = tile_bytes.decode("utf-8-sig", errors="replace")
    listed = {m.group(0) for m in PATTERN.finditer(listing)}
    candidate = {
        make_name(lat, lon)
        for lat in range(BOUNDS["south"], BOUNDS["north"])
        for lon in range(BOUNDS["west"], BOUNDS["east"])
    }
    available = sorted(listed & candidate)
    missing = sorted(candidate - listed)
    print(f"Tile-list bytes: {len(tile_bytes):,}")
    print(f"Unique GLO-90 tile names parsed: {len(listed):,}")
    print(f"Candidate 1-degree cells: {len(candidate):,}")
    print(f"Available tiles in map bounds: {len(available):,}")
    print(f"Cells absent from the tile list: {len(missing):,}")

    with concurrent.futures.ThreadPoolExecutor(max_workers=16) as pool:
        sizes = list(pool.map(head_size, available))
    successful = [x for x in sizes if x.get("status") == 200]
    failed = [x for x in sizes if x.get("status") != 200]
    total_bytes = sum(int(x.get("bytes", 0)) for x in successful)

    sample = {"tile": SAMPLE}
    if SAMPLE not in listed:
        sample["error"] = "N45 E006 is absent from the official tile list."
    else:
        key = f"{SAMPLE}/{SAMPLE}.tif"
        try:
            body, headers, status = request(BASES[0] + key, timeout=180)
            with tempfile.NamedTemporaryFile(suffix=".tif") as tmp:
                tmp.write(body)
                tmp.flush()
                with rasterio.open(tmp.name) as ds:
                    arr = ds.read(1, masked=True)
                    values = arr.compressed()
                    tags = ds.tags()
                    image_tags = ds.tags(ns="IMAGE_STRUCTURE")
                    datum_tags = {
                        k: v for k, v in {**tags, **image_tags}.items()
                        if any(term in k.lower() for term in ("datum", "geoid", "vertical"))
                    }
                    try:
                        summit = float(next(ds.sample([(6.865, 45.8326)]))[0])
                    except Exception as exc:
                        summit = f"unavailable: {exc}"
                    sample.update({
                        "status": status,
                        "download_bytes": len(body),
                        "content_length_header": headers.get("Content-Length"),
                        "width": ds.width,
                        "height": ds.height,
                        "dtypes": list(ds.dtypes),
                        "crs": str(ds.crs),
                        "bounds": list(ds.bounds),
                        "transform": list(ds.transform),
                        "nodata": ds.nodata,
                        "valid_pixel_count": int(values.size),
                        "minimum_valid_elevation_m": float(np.min(values)) if values.size else None,
                        "maximum_valid_elevation_m": float(np.max(values)) if values.size else None,
                        "sample_near_mont_blanc_45_8326N_6_865E": summit,
                        "dataset_tags": tags,
                        "image_structure_tags": image_tags,
                        "vertical_datum_tags": datum_tags,
                        "vertical_datum_verified_from_tags": bool(datum_tags),
                    })
        except Exception as exc:
            sample["error"] = str(exc)

    report = {
        "source": "Copernicus DEM GLO-90 public AWS S3",
        "map_bounds_degrees": BOUNDS,
        "candidate_cells": len(candidate),
        "tile_list_status": tile_status,
        "tile_list_bytes": len(tile_bytes),
        "tile_list_endpoint_used": selected_base + "tileList.txt",
        "endpoint_checks": checks,
        "global_tile_count": len(listed),
        "available_candidate_tiles": len(available),
        "missing_candidate_tiles": len(missing),
        "available_tile_names": available,
        "missing_tile_names": missing,
        "head_checks": sizes,
        "successful_head_checks": len(successful),
        "head_failures": failed,
        "combined_cog_bytes": total_bytes,
        "sample_tile": sample,
        "notes": [
            "GLO-90 tiles cover a 1-degree by 1-degree grid; 3 arc-seconds is pixel spacing.",
            "Copernicus describes this product as a Digital Surface Model, not bare-earth terrain.",
            "Missing tile-list entries are reported as absent and are not automatically labelled ocean.",
            "The vertical datum is only marked verified if the downloaded GeoTIFF tags identify it.",
        ],
    }
    Path("dem-audit-report.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")

    summary = [
        "# Copernicus GLO-90 source audit", "",
        f"- Tile-list status: **{tile_status}**",
        f"- Tile-list size: **{len(tile_bytes):,} bytes**",
        f"- Global tile names parsed: **{len(listed):,}**",
        f"- Candidate 1-degree cells: **{len(candidate):,}**",
        f"- Available candidate tiles: **{len(available):,}**",
        f"- Cells absent from listing: **{len(missing):,}**",
        f"- Successful COG size checks: **{len(successful):,} / {len(available):,}**",
        f"- Combined COG size: **{total_bytes:,} bytes**", "",
        "## N45 E006 Alps sample metadata", "",
        json.dumps(sample, indent=2), "",
        "Full report: dem-audit-report.json",
    ]
    summary_path = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary_path:
        with open(summary_path, "a", encoding="utf-8") as stream:
            stream.write("\n".join(summary) + "\n")

    print(json.dumps({
        "global_tile_count": len(listed),
        "candidate_cells": len(candidate),
        "available_candidate_tiles": len(available),
        "missing_candidate_tiles": len(missing),
        "successful_head_checks": len(successful),
        "head_failures": len(failed),
        "combined_cog_bytes": total_bytes,
        "sample_tile": sample,
    }, indent=2))
    if SAMPLE in listed and "error" in sample:
        print("ERROR: sample tile could not be downloaded or inspected.", file=sys.stderr)
        return 1
    if len(successful) != len(available):
        print("ERROR: one or more candidate COG objects failed their HEAD checks.", file=sys.stderr)
        return 1
    print("Copernicus GLO-90 source audit completed successfully.")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
