"""Prepare static assets and the Heart model for Vercel."""
from pathlib import Path
import runpy
import shutil

ROOT = Path(__file__).resolve().parent


def build():
    assets = ROOT / "public" / "assets"
    assets.mkdir(parents=True, exist_ok=True)
    for filename in ("style.css", "script.js", "heart-overrides.css"):
        shutil.copy2(ROOT / "frontend" / filename, assets / filename)
    runpy.run_path(str(ROOT / "modules" / "heart_disease" / "app.py"))


if __name__ == "__main__":
    build()
