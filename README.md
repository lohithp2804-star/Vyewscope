# Vyewscope

Compare how any YouTube or Vimeo video frames across six cinema aspect ratios in real time.

![Vyewscope](assets/screenshot.png)

## Live site

https://vyewscope.pages.dev

## What it does

- Paste any public YouTube or Vimeo link to load it onto the comparison stage.
- Switch between six cinema formats: IMAX 70mm (1.43:1), IMAX (1.90:1), 70mm (2.20:1), 35mm (2.39:1), Dolby (1.85:1), and PLF (2.39:1).
- Share and read framing notes on the community wall.

## How the framing works

IMAX 70mm shows the complete source frame without enlarging or cropping picture. All other formats keep the exact same width and trim only the height to match each theatrical aspect ratio. Vyewscope never zooms, stretches, or invents picture beyond what exists in the uploaded video.

## Stack

- HTML, CSS, vanilla JS
- Supabase
- Cloudflare Pages

## Run locally

```bash
python -m http.server 8000
```

Open `http://localhost:8000` in your browser.

## License

All rights reserved.
