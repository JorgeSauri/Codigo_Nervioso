#!/usr/bin/env python3
"""Captura determinista por escena (Playwright + ffmpeg). CC0."""
from __future__ import annotations

import argparse
import base64
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
ART = Path("/opt/cursor/artifacts")
ART.mkdir(parents=True, exist_ok=True)
HANDLE = 1.5

CHROMIUM_ARGS = [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
]


def discover_sims() -> list[tuple[Path, dict]]:
    out = []
    for d in sorted(ROOT.iterdir()):
        if not d.is_dir() or d.name in ("common", "assets", "salida", ".venv"):
            continue
        sj = d / "scenes.json"
        if sj.is_file():
            out.append((d, json.loads(sj.read_text(encoding="utf-8"))))
    return out


def scene_url(base: str, sim: str, scene_id: str, formato: str, w: int, h: int) -> str:
    q = f"scene={scene_id}&formato={formato}&capture=1&fps=60&w={w}&h={h}&seed=8008"
    return f"{base}/{sim}/web/index.html?{q}"


def variance_png(path: Path) -> float:
    from struct import unpack

    data = path.read_bytes()
    if len(data) < 100:
        return 0.0
    # sample decode via PIL if available
    try:
        from PIL import Image
        import numpy as np

        im = Image.open(path).convert("RGB")
        arr = np.asarray(im, dtype=np.float32)
        return float(arr.var())
    except Exception:
        return 50.0


def capture_scene(
    sim_dir: Path,
    scene: dict,
    base_url: str,
    out_dir: Path,
    formato: str,
    tag: str = "",
) -> Path | None:
    from playwright.sync_api import sync_playwright

    w, h = (1920, 1080) if formato == "16x9" else (1080, 1920)
    sid = scene["id"]
    dur = float(scene["dur"]) + 2 * HANDLE
    frames = max(1, int(round(dur * 60)))
    sim_name = sim_dir.name
    frames_dir = out_dir / "frames" / f"{sid}_{formato}"
    frames_dir.mkdir(parents=True, exist_ok=True)
    for old in frames_dir.glob("*.png"):
        old.unlink()

    url = scene_url(base_url, sim_name, sid, formato, w, h)
    with sync_playwright() as p:
        browser = p.chromium.launch(args=CHROMIUM_ARGS)
        page = browser.new_page(viewport={"width": w, "height": h})
        page.on("pageerror", lambda e: print("pageerror:", e, file=sys.stderr))
        page.goto(url, wait_until="networkidle", timeout=300_000)
        page.wait_for_function(
            "() => (window.__cnCapture && window.__cnCapture.ready) || window.__listo",
            timeout=300_000,
        )
        for i in range(frames):
            if page.evaluate("() => !!window.__cnCapture"):
                data = page.evaluate("async () => await window.__cnCapture.pullFrame()")
            else:
                page.evaluate("() => window.__step && window.__step()")
                data = page.evaluate(
                    """() => {
                    const c = document.getElementById('cn-canvas');
                    return c.toDataURL('image/png');
                }"""
                )
            raw = base64.b64decode(data.split(",", 1)[1])
            (frames_dir / f"frame_{i:06d}.png").write_bytes(raw)
        browser.close()

    stem = f"{sid}_{tag}_{formato}" if tag else f"{sid}_{formato}"
    mp4 = out_dir / f"{stem}.mp4"
    cmd = [
        "ffmpeg",
        "-y",
        "-loglevel",
        "error",
        "-framerate",
        "60",
        "-i",
        str(frames_dir / "frame_%06d.png"),
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-preset",
        "slow",
        "-crf",
        "18",
        "-movflags",
        "+faststart",
        str(mp4),
    ]
    subprocess.run(cmd, check=True)
    mb = mp4.stat().st_size / (1024 * 1024)
    if mb > 40:
        tmp = mp4.with_suffix(".tmp.mp4")
        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-loglevel",
                "error",
                "-i",
                str(mp4),
                "-c:v",
                "libx264",
                "-crf",
                "22",
                "-pix_fmt",
                "yuv420p",
                "-movflags",
                "+faststart",
                str(tmp),
            ],
            check=True,
        )
        tmp.replace(mp4)

    first = frames_dir / "frame_000000.png"
    last = frames_dir / f"frame_{frames - 1:06d}.png"
    v0 = variance_png(first)
    v1 = variance_png(last)
    if v0 < 8 or v1 < 8:
        raise RuntimeError(f"{sid}: cuadro vacío (var {v0:.1f} / {v1:.1f})")
    if abs(v0 - v1) < 0.01 and frames > 30:
        print(f"warn {sid}: primer y último cuadro muy parecidos", file=sys.stderr)

    art_name = f"ep08_{sid}_{tag}_{formato}.mp4" if tag else f"ep08_{sid}_{formato}.mp4"
    art = ART / art_name
    subprocess.run(["cp", str(mp4), str(art)], check=True)
    return mp4


def contact_sheet(mp4s: list[Path], dest: Path) -> None:
    from PIL import Image, ImageDraw

    rows = []
    tmp = dest.parent / "_contact_tmp"
    tmp.mkdir(exist_ok=True)
    for mp4 in mp4s:
        dur = float(
            subprocess.check_output(
                ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(mp4)],
                text=True,
            ).strip()
        )
        frames = []
        for i, frac in enumerate((0.0, 0.33, 0.66, 0.995)):
            png = tmp / f"{mp4.stem}_{i}.png"
            ss = max(0.0, dur * frac - 0.02)
            subprocess.run(
                ["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{ss:.3f}", "-i", str(mp4), "-frames:v", "1", str(png)],
                check=True,
            )
            im = Image.open(png).convert("RGB")
            im.thumbnail((640, 640))
            frames.append(im)
            png.unlink(missing_ok=True)
        rows.append(frames)
    gap = 8
    width = max(sum(im.width for im in row) + gap * (len(row) + 1) for row in rows)
    height = sum(max(im.height for im in row) for row in rows) + gap * (len(rows) + 1)
    sheet = Image.new("RGB", (width, height), (11, 16, 32))
    draw = ImageDraw.Draw(sheet)
    y = gap
    labels = ("0 %", "33 %", "66 %", "100 %")
    for row in rows:
        x = gap
        rh = max(im.height for im in row)
        for im, lab in zip(row, labels):
            sheet.paste(im, (x, y))
            draw.text((x + 8, y + 8), lab, fill=(0, 229, 199))
            x += im.width + gap
        y += rh + gap
    sheet.save(dest)
    print(f"contacto {dest}", file=sys.stderr)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--base-url", default="http://127.0.0.1:8877")
    ap.add_argument("--sim", default="", help="solo esta carpeta")
    ap.add_argument("--scene", default="", help="solo este id")
    ap.add_argument("--formato", default="all", choices=["all", "16x9", "9x16"])
    ap.add_argument("--out", default=str(ROOT / "out"))
    ap.add_argument("--tag", default="", help="sufijo de archivo, p.ej. v4")
    ap.add_argument("--force-both", action="store_true", help="16x9 y 9x16 aunque vertical sea false")
    ap.add_argument("--contact", action="store_true", help="hoja de contacto 0/33/66/100")
    args = ap.parse_args()
    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)

    try:
        from playwright.sync_api import sync_playwright  # noqa: F401
    except ImportError:
        print("pip install playwright && playwright install chromium", file=sys.stderr)
        sys.exit(1)

    manifest = []
    for sim_dir, cfg in discover_sims():
        if args.sim and sim_dir.name != args.sim:
            continue
        for sc in cfg.get("scenes", []):
            if args.scene and sc["id"] != args.scene:
                continue
            formats = ["16x9"]
            if sc.get("vertical") or args.force_both:
                if "9x16" not in formats:
                    formats.append("9x16")
            scene_arts: list[Path] = []
            for fmt in formats:
                if args.formato != "all" and fmt != args.formato:
                    continue
                w, h = (1920, 1080) if fmt == "16x9" else (1080, 1920)
                print(f"Capturando {sc['id']} {fmt}...", file=sys.stderr)
                mp4 = capture_scene(sim_dir, sc, args.base_url, out_dir, fmt, args.tag)
                if mp4:
                    dur = subprocess.check_output(
                        [
                            "ffprobe",
                            "-v",
                            "error",
                            "-show_entries",
                            "format=duration",
                            "-of",
                            "csv=p=0",
                            str(mp4),
                        ],
                        text=True,
                    ).strip()
                    mb = mp4.stat().st_size / (1024 * 1024)
                    art_name = (
                        f"ep08_{sc['id']}_{args.tag}_{fmt}.mp4" if args.tag else f"ep08_{sc['id']}_{fmt}.mp4"
                    )
                    art_path = ART / art_name
                    manifest.append(
                        {
                            "id": sc["id"],
                            "formato": fmt,
                            "res": f"{w}x{h}",
                            "dur_s": dur,
                            "mb": round(art_path.stat().st_size / (1024 * 1024), 2),
                            "local": str(mp4),
                            "artifact": str(art_path),
                        }
                    )
                    scene_arts.append(art_path)
            if args.contact and scene_arts:
                tag = f"_{args.tag}" if args.tag else ""
                contact_sheet(scene_arts, ART / f"ep08_{sc['id']}{tag}_contact.png")

    (out_dir / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(json.dumps(manifest, indent=2))


if __name__ == "__main__":
    main()