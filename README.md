# Karri Amrutha — Portfolio

Static site. Plain HTML, CSS and JavaScript — no framework, no bundler, no
build step. What is in this folder is exactly what gets served.

## Run it locally

Any static file server works. From the project root:

```bash
python -m http.server 5173
```

Then open <http://localhost:5173>.

> Open `index.html` by double-clicking it and the Lumora case study still works,
> but some browsers restrict `file://` pages. Use the command above for an
> accurate preview.

## Structure

```
index.html                     home page
styles.css                     the whole design system (colours live in :root)
script.js                      nav, reveals, chibi reveal, artwork viewer
favicon.svg
professional picture.png       hero portrait
casestudy.pdf                  original Lumora PDF, offered as a download

art/                           original artwork files (source of truth)
assets/
  playground/                  cut-out chibi illustrations
  gallery/full/                web-sized artwork for the viewer
  gallery/gallery-data.js      generated manifest the viewer reads
  case-study/lumora/           the case study rendered as page images
  amrutha-karri-resume.pdf
case-study/lumora/index.html   the in-site case study page
tools/build-gallery.py         regenerates the gallery assets from art/
```

## Adding artwork

Drop image files into `art/` (nested folders are fine), then:

```bash
python tools/build-gallery.py
```

It rescans the folder, skips non-artwork and duplicates, regenerates
`assets/gallery/`, and rewrites the manifest. No markup changes needed.
Optional titles and alt text live in `art/descriptions.json`.

## Deploying

Vercel serves this with no configuration — framework preset **Other**, no build
command, output directory the repo root.

- `.vercelignore` keeps dev tooling and private files out of the deployment.
- `vercel.json` sets caching and basic security headers.
- `cleanUrls` is deliberately **not** enabled: internal links point at
  `case-study/lumora/index.html`, and enabling it would turn every one of those
  into a redirect.
