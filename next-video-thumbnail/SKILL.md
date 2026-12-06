---
name: next-video-thumbnail
description: Turn a screen recording into a short, sharp, seamlessly looping pan-and-zoom MP4 with a WebP poster, and embed it in a Next.js page. Use for project-card thumbnails, hero or feature previews, landing-page demos, or any autoplaying muted clip cut from a longer video.
---

# Next.js Video Thumbnail

Make a muted, autoplaying loop that tours an app: it holds on one region, glides to the next while zooming out, and zooms back in on arrival. `scripts/make_video_thumbnail.py` does the cutting, camera path, loop blend, sharpening and encoding. It needs `python3`, Pillow and `ffmpeg` with libx264.

## Use video, not animated images

An H.264 MP4 is several times smaller than an animated WebP or GIF at the same quality. One example: an 8-second, 30 fps clip was 1.2 MB and blurry as WebP, and 770 KB and sharp as MP4.

- Keep the source frame rate, usually 30 fps. Lower rates look choppy during camera moves.
- Render at 2x the displayed size so it stays sharp on high-DPI screens. For example, use 1200x760 for a 600x380 slot. Keep exactly the aspect ratio of the box it fills.
- Start at CRF 30. Lower it, say to 26, if text looks smeared, and raise it if the file is too big. Aim for under 1 MB for a clip of up to 10 seconds.
- Next.js `<Image>` does not optimize video and passes animated images through unchanged, so the file you ship is the file users download.

## Workflow

1. **Look at the recording.** Make a contact sheet and find a stretch of at least `stops × (hold + move)` seconds that stays on one screen. It also needs `--fade` seconds of the same screen before it, for the loop blend.
   ```sh
   ffmpeg -i rec.mp4 -vf "fps=1/2,scale=320:-1,tile=6x6" -frames:v 1 sheet.png
   ```
2. **Choose 2 to 4 stops.** Pick regions worth a close look, such as the main visual, a list or a key number. Give each as `cx,cy,w`, where these are fractions of the source width and height. `w=1` is the full width. Values of 0.4 to 0.5 give a clear zoom without upscaling too much. Stops near an edge are clamped inside the frame before the path is built, so the camera never jumps back.
3. **Render.**
   ```sh
   python3 scripts/make_video_thumbnail.py rec.mp4 public/project/07 \
     --start 73 --size 1200x760 \
     --stop 0.5,0.42,0.5 --stop 0.79,0.48,0.42 --stop 0.5,0.81,0.45
   ```
   This writes `07.mp4` and `07.webp`, a poster made from the first frame. Useful flags: `--hold 1.0` (seconds of slow drift at each stop), `--move 1.8` (seconds per glide), `--zoom-out 1.0` (how wide the glide gets, where 0 means no zoom-out), `--fade 1.0` (loop blend), `--crf 30`, `--sharpen 60`, `--fps`, `--bg 070b14`, and `--no-loop`.
4. **Check it.** Make a contact sheet of the output and look at it before you ship. Check that each move goes one way, that the stops frame what you meant, and that the last frames blend back into the first. A screen change inside the clip, or in the pre-roll used for the fade, means `--start` needs to move.
   ```sh
   ffmpeg -i public/project/07.mp4 -vf "select='not(mod(n\,25))',scale=240:-1,tile=5x2" -frames:v 1 check.png
   ```

## Embed in Next.js

Show the poster until the video plays, so the layout and first paint match a still image:

```tsx
<video
  className="w-full h-full object-cover"
  src={`/project/${id}.mp4`}
  poster={`/project/${id}.webp`}
  width={600}
  height={380}
  autoPlay
  muted
  loop
  playsInline
  preload="auto"
/>
```

- `muted` and `playsInline` are required for autoplay on iOS and in most browsers.
- Use `preload="metadata"` for clips below the fold. Pause them off-screen with an `IntersectionObserver` if a page has many.
- In a data-driven grid, add an opt-in flag such as `video: true` on the item and fall back to `<Image>` for the others. Don't make every card a video.
- Files go in `public/`. Vercel serves them with range requests, so playback can start before the whole file is downloaded.

## Camera rules the script follows

- Each move is a quadratic Bézier from stop A to stop B. Its control point is the full frame, or partway there with `--zoom-out`. The centre moves in one direction only, and the view zooms out mid-move and in on arrival.
- Easing is a quintic smoothstep, so moves start and end without a jolt. During holds the view keeps zooming in slowly, so the picture never freezes.
- Every rect is a convex mix of in-frame rects, so nothing is clamped mid-move. Clamping is what causes left-right shake.
- With looping on, the path returns to the first stop. The last `--fade` seconds cross-fade into the frames just before `--start`, so the restart has no gap.
- Sources whose aspect ratio differs from the output are padded with the background colour. A full-frame view then shows the whole app instead of a crop.
