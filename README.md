# YACB — Yet Another CAD Builder

Client-side CAD generator for **3D-printed mechanical keyboards** with **hotswap sockets**. Paste a KLE or [KLE-CAD](https://avaviel.com/kle-cad) layout and export a single multi-layer **DXF** or **SVG** with aligned switch plates, hotswap stamps, back-cut pockets, support bosses, shell outlines, and keycap outlines.

**Live site:** [avaviel.com/yacb](https://avaviel.com/yacb) · **Companion editor:** [avaviel.com/kle-cad](https://avaviel.com/kle-cad)

## What it generates

All layers share a single coordinate origin and export in one DXF or SVG file:

- **Top-SWITCH_PLATE** — switch, stabilizer, and acoustic cutouts plus zone-corner plate outlines
- **Top-BACK_CUT** — merged switch and stabilizer back-cut pockets (with MX relief tabs)
- **Top-Dots** — 3.0 mm support bosses (1.8 mm tall) for printed MX sandwich plates
- **Top-LED** — optional 7 × 1.5 mm through-plate LED slots
- **Link-HOLE_CUTS** — hotswap plate hole cuts and outline
- **Link-MX_HOTSWAP_\*** / **Link-CHOC_HOTSWAP** — hotswap socket stamps (MX tight / better fit, Kailh Choc PG1350 standard)
- **Shell** — inner and outer case outlines derived from the plate outline
- **Keys** / **Keys-MASS** — per-key outlines and combined key mass for case design
- **TITLE_BLOCK** — optional CAD title blocks (can be toggled off for direct CAM/slicer/SolidCraft import)

## Supported switch workflows

- **Cherry MX** (`19.05 × 19.05 mm` default) — tight and better-fit hotswap stamps, back-cut pockets, and support bosses
- **Kailh Choc PG1350** (`18 × 17 mm` default, plus `18 × 18`, `17 × 17`, `19.05 × 19.05`, and custom spacing) — Choc hotswap and hole-cut stamps
- Other cutout types (Alps, Mini Choc, Omron, Hi-Tek, i-Rocks, Futaba) generate plate, shell, and key layers without hotswap stamps.

## Local development

```bash
npm ci
npm start
```

Run tests, lint, and production build:

```bash
CI=true npm test -- --watchAll=false
npx eslint src/
CI=true npm run build
```

To convert new DXF stamp files into `src/stamps/*.json`, install `dxf-parser` temporarily and run `scripts/convert-stamp.js`.

## License & credits

Licensed under **AGPL-3.0** (see [LICENSE](LICENSE)).

- Forked from [ai03-2725/yet-another-keyboard-builder](https://github.com/ai03-2725/yet-another-keyboard-builder) (YAKB)
- Kailh Choc hotswap socket dimensions from [koktoh/keyswitch_model](https://github.com/koktoh/keyswitch_model) ([socket/step/choc.step](https://github.com/koktoh/keyswitch_model/blob/master/socket/step/choc.step))
