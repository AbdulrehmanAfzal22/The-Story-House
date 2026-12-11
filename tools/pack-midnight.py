from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image, ImageFilter
import os
import subprocess
import time

work = Path(os.getenv("MIDNIGHT_RENDER_DIR", "/tmp/midnight-studio-light")).resolve()
raw = work / "final-frames"
clean_dir = work / "clean"
target = Path(__file__).resolve().parents[1] / "dist/assets/hero-3d"
clean_dir.mkdir(exist_ok=True)
width, height = 720, 900
columns, rows = 4, 2
frames_per_sheet = columns * rows
last_frame = 95
crop = (72, 24, 648, 882)
preview_frames = (*range(0, last_frame, 2), last_frame)
background = Image.new("RGB", (width, height), "#0e0d0b")


def smooth(value):
    t = max(0, min(1, value))
    return t * t * (3 - 2 * t)


edge = Image.new("L", (width, height))
edge.putdata([
    round(255 * smooth((min(x, width - 1 - x) - width * .11) / (width * .11))
          * smooth((y - height * .03) / (height * .06))
          * smooth((height - 1 - y - height * .035) / (height * .09)))
    for y in range(height) for x in range(width)
])
floor_mask = Image.new("L", (width, height))
floor_mask.putdata([
    round(255 * smooth((y - height * .77) / (height * .13)))
    for y in range(height) for _ in range(width)
])


def prepare(index):
    source = raw / f"{index:03}.png"
    deadline = time.monotonic() + 180
    while True:
        try:
            with Image.open(source) as frame:
                frame.verify()
            break
        except (OSError, SyntaxError):
            if time.monotonic() > deadline:
                raise TimeoutError(source)
            time.sleep(.5)
    result = clean_dir / f"{index:03}.png"
    if os.getenv("MIDNIGHT_RESUME_PACK") and result.exists():
        with Image.open(result) as clean:
            clean.verify()
        return result
    subprocess.run([
        "ffmpeg", "-threads", "1", "-filter_threads", "1", "-hide_banner",
        "-loglevel", "error", "-y", "-i", str(source),
        "-vf", "nlmeans=s=9:p=5:r=9:pc=5:rc=9",
        "-frames:v", "1", str(result),
    ], check=True)
    with Image.open(result) as frame:
        clean = frame.convert("RGB")
    clean = Image.composite(clean.filter(ImageFilter.MedianFilter(3)), clean, floor_mask)
    detail = clean.filter(ImageFilter.UnsharpMask(radius=.8, percent=42, threshold=5))
    Image.composite(detail, background, edge).save(result, compress_level=2)
    return result


highlight_curve = [min(255, round(value + 5 * smooth((value - 95) / 105) - 8 * max(0, (value - 189) / 66) ** 1.6))
                   for value in range(256)] * 3


midtone_mask = [round(165 * smooth((value - 18) / 40) * (1 - smooth((value - 78) / 112))) for value in range(256)]
midtone_lift = [min(255, round(value * 1.45)) for value in range(256)] * 3


def finish(shot):
    # Compress only bright highlights and subdue the floor outside the product.
    # Spatial filtering avoids smearing outlines between poses.
    clean = Image.blend(shot, shot.filter(ImageFilter.MedianFilter(3)), .23)
    # Lift the dark glass faces without raising the studio blacks or washing out the label.
    graded = Image.composite(clean.point(midtone_lift), clean,
                             clean.convert("L").point(midtone_mask)).point(highlight_curve)
    floor = Image.blend(graded.filter(ImageFilter.GaussianBlur(1.4)), background, .24)
    detail = graded.filter(ImageFilter.UnsharpMask(radius=.75, percent=37, threshold=7))
    return Image.composite(floor, detail, studio_floor_mask).crop(crop)


studio_floor_mask = Image.new("L", (width, height))
studio_floor_mask.putdata([
    round(255 * max(.65 * smooth((y - 725) / 135),
                    .84 * smooth((y - 555) / 95) * smooth((abs(x - 360) - 153) / 106)))
    for y in range(height) for x in range(width)
])


def save(atlas, name, quality):
    asset = target / name
    temporary = asset.with_suffix(".tmp")
    atlas.save(temporary, format="WEBP", quality=quality, method=4)
    os.replace(temporary, asset)
    print(asset.name, asset.stat().st_size, flush=True)


variants = ((576, 858, "", 94), (480, 715, "compact-", 92))
preview_slots = {frame: index for index, frame in enumerate(preview_frames)}
preview = Image.new("RGB", (312 * 7, 465 * 7))

with ThreadPoolExecutor(max_workers=2) as pool:
    for sheet in range((last_frame + 1) // frames_per_sheet):
        atlases = [Image.new("RGB", (w * columns, h * rows)) for w, h, _, _ in variants]
        indices = [min(sheet * frames_per_sheet + local, last_frame) for local in range(frames_per_sheet)]
        sources = list(pool.map(prepare, dict.fromkeys(indices)))
        shots = {}
        for index, source in zip(dict.fromkeys(indices), sources):
            with Image.open(source) as frame:
                shot = finish(frame.convert("RGB"))
            shots[index] = shot
            if index in preview_slots:
                slot = preview_slots[index]
                preview.paste(shot.resize((312, 465), Image.Resampling.LANCZOS),
                              (slot % 7 * 312, slot // 7 * 465))
        for local, index in enumerate(indices):
            shot = shots[index]
            for atlas, (w, h, _, _) in zip(atlases, variants):
                sized = shot if shot.size == (w, h) else shot.resize((w, h), Image.Resampling.LANCZOS)
                atlas.paste(sized, (local % columns * w, local // columns * h))
        for atlas, (_, _, prefix, quality) in zip(atlases, variants):
            save(atlas, f"studio-flow-{prefix}{sheet}.webp", quality)
save(preview, "studio-flow-preview.webp", 82)
