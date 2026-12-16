"""Reproject Natural Earth relief and add selected modern inland linework.

Usage: python scripts/build-relief.py relief.tif rivers.geojson admin1.geojson
Requires Pillow and NumPy. See docs/data_sources.md for input downloads.
"""
import json
import math
from pathlib import Path
import sys

import numpy as np
from PIL import Image, ImageDraw

REGION = (65, 8, 151, 60)
MERCATOR_LIMIT = 85.05112878
WORLD = (-180, -MERCATOR_LIMIT, 180, MERCATOR_LIMIT)
ASSETS = Path(__file__).resolve().parents[1] / "assets/map"


def mercator(latitude):
    return math.asinh(math.tan(math.radians(latitude)))


def recolor(rgb):
    red, green, blue = rgb.astype(float).transpose(2, 0, 1)
    water = np.clip((blue - green - 9) / 14, 0, 1)
    height_tone = np.clip((red - 112) / 129, 0, 1)
    shade = (green - 145) * 0.25
    land = np.stack([24 + shade + height_tone * 50, 50 + shade + height_tone * 32,
                     47 + shade + height_tone * 24], axis=-1)
    sea = np.stack([12 + blue * 0.042, 27 + blue * 0.073, 30 + blue * 0.09], axis=-1)
    return Image.fromarray(np.clip(land * (1 - water[..., None]) + sea * water[..., None], 0, 255).astype("uint8"))


def project_relief(source, bounds, width):
    west, south, east, north = bounds
    top, bottom = mercator(north), mercator(south)
    height = round(width * math.degrees(top - bottom) / (east - west))
    rows = np.arange(height) + 0.5
    columns = np.arange(width) + 0.5
    latitudes = np.rad2deg(np.arctan(np.sinh(top - rows / height * (top - bottom))))
    y = np.floor((90 - latitudes) / 180 * source.shape[0]).astype(int)
    x = np.floor((west + 180 + columns / width * (east - west)) / 360 * source.shape[1]).astype(int)
    return recolor(source[y[:, None], x])


def paint(draw, size, path, accepts, color, width):
    west, south, east, north = REGION
    top, bottom = mercator(north), mercator(south)
    image_width, image_height = size
    with open(path, encoding="utf-8") as file:
        features = json.load(file)["features"]
    for feature in features:
        if not accepts(feature["properties"]):
            continue
        geometry = feature["geometry"]
        lines = geometry["coordinates"]
        if geometry["type"] == "LineString":
            lines = [lines]
        elif geometry["type"] != "MultiLineString":
            continue
        for line in lines:
            if len(line) < 2 or not any(west < lon < east and south < lat < north for lon, lat in line):
                continue
            points = [((lon - west) / (east - west) * image_width, (top - mercator(lat)) / (top - bottom) * image_height)
                      for lon, lat in line]
            draw.line(points, fill=color, width=width)


if __name__ == "__main__":
    with Image.open(sys.argv[1]) as image:
        source = np.asarray(image)
    world = project_relief(source, WORLD, 1800)
    world.save(ASSETS / "world.webp", quality=81, method=6)
    regional = project_relief(source, REGION, 2580)
    drawing = ImageDraw.Draw(regional, "RGBA")
    paint(drawing, regional.size, sys.argv[3],
          lambda p: p["ADM0_A3"] == "CHN" and p["FEATURECLA"] == "Admin-1 boundary", (140, 161, 143, 75), 1)
    paint(drawing, regional.size, sys.argv[2], lambda p: p.get("min_zoom", 10) <= 5, (103, 159, 158, 140), 2)
    regional.save(ASSETS / "relief.webp", quality=87, method=6)
