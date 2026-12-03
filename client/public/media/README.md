# Home Hero Backdrop Media (`client/public/media/`)

Drop the compressed Home hero video and poster files into this folder (or host them on S3/CloudFront and update `HERO_VIDEO` in `client/features/public/config.js`).

Do **not** commit multi-megabyte raw footage to Git. By default, `HERO_VIDEO` uses the existing Solomon Islands shoreline photo (`/assets/about/islands.webp`) as the immediate still-image backdrop when video files are absent or restricted, with a navy gradient catching any image error. When you drop custom `hero-poster.webp` / `hero-poster.jpg` frames into this folder, point `HERO_VIDEO.posterWebp` and `HERO_VIDEO.posterJpg` in `client/features/public/config.js` to `/media/hero-poster.webp` and `/media/hero-poster.jpg`.

## Expected files & size targets

| File | Target size | Notes |
| --- | --- | --- |
| `hero.mp4` | 5–12 MB | 1280×720, 24 fps, H.264, no audio, `+faststart` |
| `hero.webm` | 4–9 MB | 1280×720, 24 fps, VP9, no audio (preferred when supported) |
| `hero-sm.mp4` | 1.5–4 MB | 854×480, 24 fps, H.264, no audio, `+faststart` (used on screens <= 640px) |
| `hero-poster.webp` | ~60 KB | Representative 1280px frame (first-paint LCP image) |
| `hero-poster.jpg` | ~90 KB | JPEG fallback for `hero-poster.webp` |

## Regenerating compressed files with `ffmpeg`

Run these commands on the original source clip (for example, to compress a 50 MB source down to web targets and strip audio):

```bash
# H.264, universal, no audio
ffmpeg -i original.mp4 -an -vf "scale=1280:-2,fps=24" -c:v libx264 -preset slow -crf 28 -maxrate 1.6M -bufsize 3M -pix_fmt yuv420p -movflags +faststart hero.mp4

# VP9 WebM, usually smaller
ffmpeg -i original.mp4 -an -vf "scale=1280:-2,fps=24" -c:v libvpx-vp9 -crf 36 -b:v 0 -row-mt 1 hero.webm

# 480p for phones
ffmpeg -i original.mp4 -an -vf "scale=854:-2,fps=24" -c:v libx264 -preset slow -crf 30 -pix_fmt yuv420p -movflags +faststart hero-sm.mp4

# Poster frame (JPEG, then convert to ~60 KB WebP with cwebp or ffmpeg)
ffmpeg -i original.mp4 -ss 00:00:04 -frames:v 1 -vf scale=1280:-2 -q:v 4 hero-poster.jpg
ffmpeg -i hero-poster.jpg -c:v libwebp -quality 78 hero-poster.webp
```

*(GUI alternative: HandBrake's **Fast 720p30** preset with the Audio track removed produces comparable H.264 output.)*

## Seamless looping tip

The front end crossfades the video to an optional opening-frame `loopPoster` over the final 1.2 seconds, then fades back to the video over the same interval after restart. This loop-only layer does not replace the default still-image fallback (`/assets/about/islands.webp`) or its navy-gradient error fallback. For an even cleaner loop, edit the source clip so its last 1.2 seconds cross-dissolve directly into its first 1.2 seconds before exporting.

## Disabling or moving to CDN / S3

Update `HERO_VIDEO` in `client/features/public/config.js`:
- Set `webm`, `mp4`, and `mp4Small` to `''` to disable video playback completely.
- Replace `/media/...` paths with full `https://` CloudFront/S3 URLs without modifying any React components.
