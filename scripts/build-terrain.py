#!/usr/bin/env python3
"""Build compact browser-ready Alps assets from the public Copernicus GLO-90 COG."""
from __future__ import annotations
import argparse
import json
import math
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path
import numpy as np
import rasterio
from PIL import Image
from rasterio.transform import from_bounds
from rasterio.warp import Resampling, reproject, transform_bounds

TILE = "Copernicus_DSM_COG_30_N45_00_E006_00_DEM"
BASE_URL = "https://copernicus-dem-90m.s3.eu-central-1.amazonaws.com/"
SOURCE_URL = BASE_URL + TILE + "/" + TILE + ".tif"
ATTRIBUTION = (
    "produced using Copernicus WorldDEM-90 © DLR e.V. 2010-2014 and © Airbus Defence "
    "and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; "
    "all rights reserved"
)
LICENCE_URL = (
    "https://dataspace.copernicus.eu/explore-data/data-collections/"
    "copernicus-contributing-missions/collections-description/COP-DEM"
)
NODATA = -32768

def download(url: str, destination: Path, attempts: int = 4) -> int:
    request = urllib.request.Request(url, headers={"User-Agent": "ProjectFrontline-TerrainBuilder/1.0"})
    last_error: Exception | None = None
    for attempt in range(attempts):
        try:
            with urllib.request.urlopen(request, timeout=180) as response:
                if response.status != 200:
                    raise RuntimeError("Unexpected HTTP status " + str(response.status))
                with destination.open("wb") as output:
                    while chunk := response.read(1024 * 1024):
                        output.write(chunk)
                if destination.stat().st_size < 1024:
                    raise RuntimeError("Downloaded COG is unexpectedly small.")
                return destination.stat().st_size
        except (urllib.error.URLError, TimeoutError, OSError, RuntimeError) as exc:
            last_error = exc
            if attempt + 1 < attempts:
                time.sleep(2 ** attempt)
    raise RuntimeError("Could not download Copernicus tile after retries: " + str(last_error))

def make_hillshade(elevation: np.ndarray, valid: np.ndarray, transform) -> np.ndarray:
    """Return RGBA multiply-shading, using row-wise east-west ground distances."""
    if not np.any(valid):
        raise RuntimeError("The source raster contains no valid elevation samples.")
    fallback = float(np.median(elevation[valid]))
    surface = np.where(valid, elevation, fallback).astype(np.float64)
    height, width = surface.shape
    pixel_height_degrees = abs(float(transform.e))
    pixel_width_degrees = abs(float(transform.a))
    if pixel_height_degrees <= 0 or pixel_width_degrees <= 0:
        raise RuntimeError("The source affine transform has invalid pixel spacing.")
    rows = np.arange(height, dtype=np.float64)
    latitude = float(transform.f) + (rows + 0.5) * float(transform.e)
    metres_per_degree_lon = 111320.0 * np.cos(np.deg2rad(latitude))
    dx = np.maximum(1.0, pixel_width_degrees * metres_per_degree_lon)
    dy = pixel_height_degrees * 111132.0
    dz_east = np.gradient(surface, axis=1) / dx[:, None]
    dz_south = np.gradient(surface, axis=0) / dy
    dz_north = -dz_south
    nx, ny, nz = -dz_east, -dz_north, np.ones_like(surface)
    norm = np.sqrt(nx * nx + ny * ny + nz * nz)
    nx, ny, nz = nx / norm, ny / norm, nz / norm
    azimuth, altitude = math.radians(315.0), math.radians(45.0)
    sun_east = math.cos(altitude) * math.sin(azimuth)
    sun_north = math.cos(altitude) * math.cos(azimuth)
    sun_up = math.sin(altitude)
    illumination = np.clip(nx * sun_east + ny * sun_north + nz * sun_up, 0.0, 1.0)
    # White is neutral under multiply blending; darker values describe shaded slopes.
    grey = np.clip(92.0 + illumination * 163.0, 0, 255).astype(np.uint8)
    yy, xx = np.indices((height, width))
    edge_distance = np.minimum.reduce((xx, yy, width - 1 - xx, height - 1 - yy)).astype(np.float32)
    feather = np.clip(edge_distance / 24.0, 0.0, 1.0)
    feather = feather * feather * (3.0 - 2.0 * feather)
    alpha = np.where(valid, feather * 220.0, 0).astype(np.uint8)
    rgba = np.empty((height, width, 4), dtype=np.uint8)
    rgba[:, :, 0] = grey
    rgba[:, :, 1] = grey
    rgba[:, :, 2] = grey
    rgba[:, :, 3] = alpha
    return rgba

def warp_hillshade_to_web_mercator(hillshade: np.ndarray, source_transform, bounds) -> tuple[np.ndarray, tuple[float, float, float, float]]:
    """Warp RGBA shade to the same projected bounds used by the Canvas map."""
    west, south, east, north = transform_bounds(
        "EPSG:4326", "EPSG:3857", bounds.left, bounds.bottom, bounds.right, bounds.top, densify_pts=21
    )
    width = int(hillshade.shape[1])
    height = max(2, round(width * (north - south) / (east - west)))
    destination_transform = from_bounds(west, south, east, north, width, height)
    source_bands = np.moveaxis(hillshade, 2, 0)
    destination = np.zeros((4, height, width), dtype=np.uint8)
    for band in range(4):
        reproject(
            source=source_bands[band],
            destination=destination[band],
            src_transform=source_transform,
            src_crs="EPSG:4326",
            dst_transform=destination_transform,
            dst_crs="EPSG:3857",
            resampling=Resampling.bilinear,
            init_dest_nodata=False,
        )
    return np.moveaxis(destination, 0, 2), (float(west), float(south), float(east), float(north))


def build(source_path: Path, output: Path, downloaded_bytes: int, report_path: Path) -> dict:
    output.mkdir(parents=True, exist_ok=True)
    with rasterio.open(source_path) as dataset:
        if dataset.width != 1200 or dataset.height != 1200:
            raise RuntimeError("Unexpected raster dimensions: " + str(dataset.width) + " × " + str(dataset.height))
        if dataset.crs is None or dataset.crs.to_epsg() != 4326:
            raise RuntimeError("Expected geographic raster CRS EPSG:4326.")
        transform = dataset.transform
        if abs(transform.b) > 1e-12 or abs(transform.d) > 1e-12 or transform.a <= 0 or transform.e >= 0:
            raise RuntimeError("Expected an unrotated north-up geographic raster.")
        if dataset.count != 1:
            raise RuntimeError("Expected a single-band elevation raster.")
        source = dataset.read(1)
        valid = dataset.dataset_mask() > 0
        if dataset.nodata is not None:
            valid &= source != dataset.nodata
        if np.issubdtype(source.dtype, np.floating):
            valid &= np.isfinite(source)
        if not np.any(valid):
            raise RuntimeError("No valid elevation pixels were found.")
        values = source[valid].astype(np.float64)
        rounded = np.rint(values)
        if np.any(rounded < -32767) or np.any(rounded > 32767):
            raise RuntimeError("Source elevations do not fit signed Int16 metres.")
        height_grid = np.full(source.shape, NODATA, dtype="<i2")
        height_grid[valid] = rounded.astype("<i2")
        height_path = output / "height.int16le"
        height_grid.tofile(height_path)
        geographic_hillshade = make_hillshade(source.astype(np.float64), valid, transform)
        hillshade, hillshade_bounds = warp_hillshade_to_web_mercator(geographic_hillshade, transform, dataset.bounds)
        hillshade_path = output / "hillshade.png"
        Image.fromarray(hillshade).save(hillshade_path, optimize=True)
        bounds = dataset.bounds
        tags, image_tags = dataset.tags(), dataset.tags(ns="IMAGE_STRUCTURE")
        pixel_interpretation = tags.get("AREA_OR_POINT", "Point")
        source_sample = float(next(dataset.sample([(6.865, 45.8326)]))[0])
        row, col = dataset.index(6.865, 45.8326)
        sample_int16 = int(height_grid[row, col])
        metadata = {
            "schemaVersion": 1,
            "source": "Copernicus DEM GLO-90",
            "product": TILE,
            "sourceUrl": SOURCE_URL,
            "licenceUrl": LICENCE_URL,
            "attribution": ATTRIBUTION,
            "modelType": "Digital Surface Model",
            "verticalDatum": "EGM2008 (EPSG:3855), specified by the Copernicus DEM product documentation; not encoded in the inspected sample GeoTIFF tags.",
            "crs": "EPSG:4326",
            "width": dataset.width,
            "height": dataset.height,
            "bounds": {"west": float(bounds.left), "south": float(bounds.bottom), "east": float(bounds.right), "north": float(bounds.top)},
            "pixelCenterWest": float(transform.c + transform.a * 0.5),
            "pixelCenterNorth": float(transform.f + transform.e * 0.5),
            "pixelSizeLongitude": float(transform.a),
            "pixelSizeLatitude": float(abs(transform.e)),
            "heightFile": "height.int16le",
            "hillshadeFile": "hillshade.png",
            "hillshadeProjection": "EPSG:3857",
            "hillshadeWidth": int(hillshade.shape[1]),
            "hillshadeHeight": int(hillshade.shape[0]),
            "hillshadeBounds": list(hillshade_bounds),
            "noDataValue": NODATA,
            "units": "m",
            "storage": "signed Int16 little-endian",
            "sourceNoData": float(dataset.nodata) if dataset.nodata is not None else None,
            "sourcePixelInterpretation": pixel_interpretation,
            "sourceTags": tags,
            "imageStructureTags": image_tags,
            "processing": {
                "heightConversion": "Float32 source metres rounded to nearest metre using numpy.rint (round-to-even); invalid cells stored as -32768.",
                "rowOrder": "north-to-south, row-major",
                "hillshade": "Central differences; east-west spacing varies by row with cos(latitude); 315° azimuth, 45° altitude; 24-pixel transparent edge feather, then bilinear warp to EPSG:3857 for exact map projection alignment.",
            },
        }
        metadata_path = output / "metadata.json"
        metadata_path.write_text(json.dumps(metadata, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        read_back = np.fromfile(height_path, dtype="<i2").reshape(source.shape)
        if not np.array_equal(read_back[valid], height_grid[valid]):
            raise RuntimeError("Generated Int16 asset did not survive read-back verification.")
        if abs(float(read_back[row, col]) - source_sample) > 1.0:
            raise RuntimeError("Mont Blanc reference sample differs by more than 1 m after rounding.")
        report = {
            "tile": TILE,
            "sourceUrl": SOURCE_URL,
            "sourceDownloadBytes": downloaded_bytes,
            "sourceRaster": {
                "width": dataset.width, "height": dataset.height, "dtype": str(source.dtype),
                "crs": str(dataset.crs), "bounds": [float(bounds.left), float(bounds.bottom), float(bounds.right), float(bounds.top)],
                "nodata": dataset.nodata, "validPixels": int(np.count_nonzero(valid)),
                "minimumElevationMetres": float(np.min(values)), "maximumElevationMetres": float(np.max(values)),
                "pixelInterpretation": pixel_interpretation,
            },
            "montBlancReference": {
                "coordinate": [6.865, 45.8326], "sourceSampleMetres": source_sample,
                "nearestInt16SampleMetres": sample_int16,
                "absoluteRoundingDifferenceMetres": abs(sample_int16 - source_sample),
            },
            "outputs": {
                "heightBytes": height_path.stat().st_size,
                "hillshadeBytes": hillshade_path.stat().st_size,
                "hillshadeDimensions": [int(hillshade.shape[1]), int(hillshade.shape[0])],
                "metadataBytes": metadata_path.stat().st_size,
            },
            "notes": [
                "The source is a Digital Surface Model, not a bare-earth DTM.",
                "The sample's own GeoTIFF tags do not establish the vertical datum; EGM2008 is from the product specification.",
                "The source COG is processed in the runner's temporary directory and is not committed.",
                "Only the N45 E006 Alps tile is covered by these assets.",
            ],
        }
    report_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps(report, indent=2, ensure_ascii=False))
    return report

def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, default=Path("public/terrain/alps"))
    parser.add_argument("--report", type=Path, default=Path("terrain-build-report.json"))
    parser.add_argument("--source-url", default=SOURCE_URL)
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix="frontline-dem-") as temporary:
        source_path = Path(temporary) / (TILE + ".tif")
        byte_count = download(args.source_url, source_path)
        build(source_path, args.output, byte_count, args.report)
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
