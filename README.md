# YACB (Yet Another CAD Builder)

Browser CAD generator for 3D-printed hotswap keyboards. Paste a layout from [KLE-CAD](https://avaviel.com/kle-cad) or KLE and export a single multi-layer DXF or SVG with aligned switch plates, hotswap socket cutouts, back-cut pockets, support bosses, case shell outlines, and key outlines.

- Live site: [avaviel.com/yacb](https://avaviel.com/yacb) ([GitHub Pages](https://avaviel.github.io/yacb/))
- Companion layout editor: [avaviel.com/kle-cad](https://avaviel.com/kle-cad)

## Exported layers

Everything shares one origin in a single DXF or SVG file:

- `Top-SWITCH_PLATE`: switch, stabilizer, and acoustic cutouts plus plate outlines from zone corners
- `Top-BACK_CUT`: merged switch and stabilizer back-cut pockets
- `Top-Dots`: 3.0 mm support bosses (1.8 mm tall) for printed MX plates
- `Top-LED`: optional 7 x 1.5 mm through-plate LED slots
- `Link-HOLE_CUTS`: hotswap plate hole cutouts and outline
- `Link-MX_HOTSWAP_*` / `Link-CHOC_HOTSWAP`: hotswap socket stamps (MX tight / better fit, Kailh Choc PG1350)
- `Shell`: inner and outer case outlines grown from the plate outline
- `Keys` / `Keys-MASS`: individual key outlines and merged key mass for case clearances
- `TITLE_BLOCK`: optional stroked CAD title blocks

## Supported switches

- Cherry MX (19.05 x 19.05 mm default): tight and better-fit hotswap stamps, back-cut pockets, and support bosses
- Kailh Choc PG1350 (18 x 17 mm default, plus 18 x 18, 17 x 17, 19.05 x 19.05, and custom): Choc hotswap and hole-cut stamps
- Alps, Mini Choc, Omron, Hi-Tek, i-Rocks, and Futaba: switch plate, shell, and key layers (no hotswap stamps)

## Local development

```bash
npm ci
npm start
```

Tests, lint, and build:

```bash
CI=true npm test -- --watchAll=false
npx eslint src/
CI=true npm run build
```

To convert new DXF stamp files into `src/stamps/*.json`, install `dxf-parser` temporarily and run `scripts/convert-stamp.js`.

## License and credits

Licensed under AGPL-3.0 (see [LICENSE](LICENSE)).

- Forked from [ai03-2725/yet-another-keyboard-builder](https://github.com/ai03-2725/yet-another-keyboard-builder) (YAKB)
- Kailh Choc hotswap socket dimensions from [koktoh/keyswitch_model](https://github.com/koktoh/keyswitch_model) ([socket/step/choc.step](https://github.com/koktoh/keyswitch_model/blob/master/socket/step/choc.step))
