# Portfolio visual sources

## Night scene

The four terrain meshes and camera animation come from `tools/build_orbit.py` in Blender 4.5. Run `blender --background --factory-startup --python-exit-code 1 --python tools/build_orbit.py` from the repository root to regenerate `assets/orbit/fjord.js`. Append `-- path/to/Fjord.blend` to save an editable copy. The browser decodes 63,536 vertices and interpolates the 224 samples of the flight path. It renders a second mirrored view for the reflections.

The current homepage is drawn in code. `assets/orbit/scene.js` shades a sphere, inclined rings, a moon, stars and ocean waves, and projects four terrain meshes with depth testing. Four aspect ratios of the homepage are saved as WebP stills for initial loading and browsers without WebGL 2. The AH monogram and navigation icons share assets/orbit/icons.svg. The site pairs the locally licensed Manrope font from the daytime study with the Latin variable font from [Newsreader](https://www.npmjs.com/package/@fontsource-variable/newsreader/v/6.0.2). Its SIL Open Font License is in assets/orbit/newsreader-OFL.txt.

The MuJoCo and draft review previews are original schematic illustrations, separate from the simulation results. The Qdrant preview uses the pathname example from the project details.

Projects, Experience, Gallery and Résumé each use a separate camera view of the same Blender terrain. Run `node tools/render-vistas.mjs` after changing the scene to refresh the eight desktop and mobile stills. The script uses Playwright and honors `CHROMIUM_PATH`. The homepage gallery link uses three existing travel photos from Iceland, Africa and California. The OrgOrg logo in `assets/orgorg.png` is a local copy of the [existing company logo](https://bookface-images.s3.amazonaws.com/small_logos/3fb29e15efef66c7b44bb861d2b14c2d4cc13ca4.png).

## Earlier coastal homepage

The earlier coastal prototype stays local. The night theme uses its Manrope font from Google Fonts, with the SIL Open Font License in `assets/coast/manrope-OFL.txt`.

## Travel gallery

The local map in `assets/gallery/atlas.svg` uses simplified public-domain [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) country boundaries from [world-atlas 2.0.2](https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-50m.json). It uses an equirectangular projection with the equator at mid-height. The [Leaflet](https://leafletjs.com/) 1.9.4 distribution and BSD license are in `assets/vendor/leaflet/`. The map uses no remote tiles or geolocation service.

Added December 1, 2026.

- Elodin altitude comparison: elodin-drone-sweep/results/rpm-age/comparison.png. Original simulation figure.
- Yelp sentiment: yelp-qsr-business-analysis/analysis/interpretation_and_commentary/interpretation_and_commentary/image-11.png. Original project chart.
- Options: embedded PNG from cell 8 of options-backtesting/notebooks/csp_backtest_aapl.ipynb. Original plot uses notional exposure, not verified account equity; caption retains this limitation.
- Retrieval: matplotlib chart drawn from indexing-workflow README original LSI benchmark table (MultiHop-RAG and SciFact document coverage at top ten passages). Not the newer neural benchmark.
- Qwen: matplotlib chart drawn from quant-qwen README v0.4 paired evaluation (219 valid paired grades, 6.361 vs 6.251). No established improvement; judge/audit limits are in the caption.
- Boundless: project landing-page brand artwork, not a screenshot.
- MealStretch: project public/logo.svg branding asset.
- OrgOrg: company logo from its public YC profile: https://www.ycombinator.com/companies/orgorg . Hosted image: https://bookface-images.s3.amazonaws.com/small_logos/3fb29e15efef66c7b44bb861d2b14c2d4cc13ca4.png .
- MuJoCo, automation, and Qdrant: HTML workflow/example illustrations; labeled as illustrations, not screenshots.

Existing Brighter Finance and NourishMe screenshots and the Elodin video are retained. Figures open at full size, use lazy loading and descriptive alternate text. Decorative card outlines remain removed.


## Copart forecasting preview
- Source: https://github.com/avahsueh1/citadel-comp/blob/main/docs/figures/06-predictive-weather.svg
- The chart uses the night theme colors. The original SVG is source blob 4e75acfcc6e7f1f5cb75cee010cdcf0db10ba798.
- Forecast dated September 30, 2026; seasonal NOAA event-count outlook, not a revenue forecast. Method: docs/predictive-weather-methodology.md in source repo.

## Brighter Robots
- Logo from https://brighterrobots.com/icon.svg.
- Screenshot of the 3D route simulation at https://brighterrobots.com/try-sitefit after moving Rack 04. The workshop and robots are illustrative.

## Portfolio artwork and résumé

- `assets/rose.svg` and `assets/favicon.svg` are original geometric curves. The earlier homepage comparison uses the rose.
- `assets/resume-preview.png` is a 216 dpi rendering of the single-page résumé. The download and “Open PDF” links use the original PDF. After replacing the PDF, refresh the preview from the repository root with Poppler.

```sh
pdftoppm -png -singlefile -r 216 assets/ava-hsueh-resume.pdf assets/resume-preview
```
