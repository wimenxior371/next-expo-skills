#!/usr/bin/env python3
"""Make a smooth, looping pan-and-zoom MP4 (plus a WebP poster) from a screen recording.

The camera visits a list of "stops" (regions of the video). It drifts slowly at each stop,
then glides to the next one on a curve that zooms out on the way and zooms in on arrival.
The path is monotonic in each move (no left-right shake) and never leaves the frame. The
last second cross-fades into the frames just before the clip start, so the loop has no
pause or jump.

Requires: python3, Pillow, ffmpeg (with libx264) on PATH.

Example:
  python3 make_video_thumbnail.py recording.mp4 public/project/07 \
      --start 73 --size 1200x760 \
      --stop 0.5,0.42,0.5 --stop 0.78,0.48,0.42 --stop 0.5,0.79,0.45

Writes public/project/07.mp4 and public/project/07.webp (first frame, as poster).
"""
import argparse
import json
import math
import os
import shutil
import subprocess
import sys
import tempfile

from PIL import Image, ImageFilter


def parse_args():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("input", help="source video")
    p.add_argument("output", help="output path without extension (.mp4 and .webp are written)")
    p.add_argument("--start", type=float, required=True, help="clip start in seconds")
    p.add_argument("--size", default="1200x760", help="output WxH; use 2x the displayed size (default 1200x760)")
    p.add_argument("--fps", type=float, default=None, help="output fps (default: source fps)")
    p.add_argument(
        "--stop",
        action="append",
        default=[],
        metavar="CX,CY,W",
        help="a stop: center x, center y and view width, all as fractions of the source width/height "
        "(W=1 is the full width). Repeat for each stop, in order. Default: one full-frame stop.",
    )
    p.add_argument("--hold", type=float, default=1.0, help="seconds spent drifting at each stop (default 1.0)")
    p.add_argument("--move", type=float, default=1.8, help="seconds per move between stops (default 1.8)")
    p.add_argument("--drift", type=float, default=0.05, help="slow zoom-in during a hold, fraction of width (default 0.05)")
    p.add_argument("--zoom-out", type=float, default=1.0, help="how far moves zoom out, 0..1 (1 = full frame at the middle)")
    p.add_argument("--fade", type=float, default=1.0, help="loop cross-fade in seconds, 0 to disable (default 1.0)")
    p.add_argument("--crf", type=int, default=30, help="x264 CRF, higher = smaller (default 30)")
    p.add_argument("--sharpen", type=float, default=60, help="unsharp mask percent, 0 to disable (default 60)")
    p.add_argument("--bg", default="auto", help="pad colour as hex (e.g. 070b14) or 'auto' from the frame corner")
    p.add_argument("--poster-quality", type=int, default=80)
    p.add_argument("--no-loop", action="store_true", help="do not return to the first stop at the end")
    return p.parse_args()


def probe(path):
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
         "stream=width,height,r_frame_rate:format=duration", "-of", "json", path],
        check=True, capture_output=True, text=True).stdout
    info = json.loads(out)
    s = info["streams"][0]
    num, den = s["r_frame_rate"].split("/")
    return int(s["width"]), int(s["height"]), float(num) / float(den), float(info["format"]["duration"])


def extract(path, start, dur, fps, dest):
    os.makedirs(dest, exist_ok=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{max(start, 0):.3f}", "-t", f"{dur:.3f}", "-i", path,
                    "-vf", f"fps={fps}", os.path.join(dest, "%05d.png")], check=True)
    return sorted(os.path.join(dest, f) for f in os.listdir(dest))


def smoothstep5(t):
    return t * t * t * (t * (6 * t - 15) + 10)


def bezier(a, f, b, t):
    return tuple((1 - t) ** 2 * p + 2 * t * (1 - t) * m + t ** 2 * q for p, m, q in zip(a, f, b))


def main():
    a = parse_args()
    OW, OH = (int(v) for v in a.size.lower().split("x"))
    AR = OW / OH
    sw, sh, sfps, sdur = probe(a.input)
    fps = a.fps or sfps

    # Pad the source to the output aspect ratio so the full view never shows a stretched frame.
    if sw / sh > AR:
        cw, ch = sw, sw / AR
    else:
        cw, ch = sh * AR, sh
    ox, oy = (cw - sw) / 2, (ch - sh) / 2

    def rect(cx, cy, w):
        """Fractions of the source -> (x, y, w) in padded canvas pixels, clamped inside."""
        w = min(w * sw, cw)
        h = w / AR
        if h > ch:
            h, w = ch, ch * AR
        x = min(max(ox + cx * sw - w / 2, 0), cw - w)
        y = min(max(oy + cy * sh - h / 2, 0), ch - h)
        return (x, y, w)

    stops = [rect(*map(float, s.split(","))) for s in a.stop] or [rect(0.5, 0.5, 1.0)]
    full = (0.0, 0.0, min(cw, ch * AR))

    def shrink(r, k):
        x, y, w = r
        nw = w * k
        return (x + (w - nw) / 2, y + (w - nw) / 2 / AR, nw)

    def towards_full(r, s):
        return tuple(p + (q - p) * s for p, q in zip(r, full))

    rects = []
    n_moves = len(stops) if not a.no_loop else len(stops) - 1
    for i in range(len(stops)):
        here = stops[i]
        n = round(a.hold * fps)
        for k in range(n):
            rects.append(shrink(here, 1 - a.drift * k / n))
        if i >= n_moves:
            break
        nxt = stops[(i + 1) % len(stops)]
        start = shrink(here, 1 - a.drift)
        mid = towards_full(tuple((p + q) / 2 for p, q in zip(start, nxt)), a.zoom_out)
        n = round(a.move * fps)
        if len(stops) == 1:
            n = 0
        for k in range(n):
            rects.append(bezier(start, mid, nxt, smoothstep5(k / n)))
    if not rects:
        sys.exit("nothing to render")

    total = len(rects) / fps
    fade_n = 0 if a.no_loop else round(a.fade * fps)
    if a.start + total > sdur:
        sys.exit(f"clip needs {total:.1f}s from {a.start}s but the video is only {sdur:.1f}s long")
    if fade_n and a.start - fade_n / fps < 0:
        sys.exit("--start must be at least --fade seconds into the video for a seamless loop")

    tmp = tempfile.mkdtemp(prefix="vthumb-")
    try:
        frames = extract(a.input, a.start, total + 0.2, fps, os.path.join(tmp, "main"))
        pre = extract(a.input, a.start - fade_n / fps, fade_n / fps + 0.05, fps, os.path.join(tmp, "pre")) if fade_n else []
        pre = pre[:fade_n]
        if a.bg == "auto":
            bg = Image.open(frames[0]).convert("RGB").getpixel((2, 2))
        else:
            h = a.bg.lstrip("#")
            bg = tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))

        canvas_size = (round(cw), round(ch))

        def load(path):
            src = Image.open(path).convert("RGB")
            if canvas_size == src.size:
                return src
            c = Image.new("RGB", canvas_size, bg)
            c.paste(src, (round(ox), round(oy)))
            return c

        out_mp4 = a.output + ".mp4"
        os.makedirs(os.path.dirname(os.path.abspath(out_mp4)), exist_ok=True)
        enc = subprocess.Popen(
            ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{OW}x{OH}",
             "-r", f"{fps}", "-i", "-", "-c:v", "libx264", "-preset", "veryslow", "-crf", str(a.crf),
             "-pix_fmt", "yuv420p", "-tune", "animation", "-movflags", "+faststart", "-an", out_mp4],
            stdin=subprocess.PIPE)
        N = len(rects)
        first = None
        for i, (x, y, w) in enumerate(rects):
            im = load(frames[min(i, len(frames) - 1)])
            k = i - (N - fade_n)
            if fade_n and k >= 0 and pre:
                im = Image.blend(im, load(pre[min(k, len(pre) - 1)]), (k + 1) / (fade_n + 1))
            x, y = max(x, 0), max(y, 0)
            h = min(w / AR, im.height - y)
            w = min(w, im.width - x)
            f = im.resize((OW, OH), Image.LANCZOS, box=(x, y, x + w, y + h))
            if a.sharpen > 0:
                f = f.filter(ImageFilter.UnsharpMask(radius=1.2, percent=int(a.sharpen), threshold=2))
            if first is None:
                first = f
            enc.stdin.write(f.tobytes())
        enc.stdin.close()
        if enc.wait() != 0:
            sys.exit("ffmpeg encode failed")
        out_webp = a.output + ".webp"
        first.save(out_webp, quality=a.poster_quality, method=6)
        print(f"{out_mp4}: {N} frames, {N / fps:.1f}s @ {fps:g} fps, {os.path.getsize(out_mp4) // 1024} KB")
        print(f"{out_webp}: poster, {os.path.getsize(out_webp) // 1024} KB")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
