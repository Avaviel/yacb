# Contributing to YACB

Thanks for helping improve YACB (Yet Another CAD Builder). Please review the notes below before opening a pull request.

## Pull request guidelines

- Keep code clean, readable, and free of ESLint warnings.
- Preserve geometric accuracy (use `decimal.js` where precision matters) and coordinate parity with [KLE-CAD](https://avaviel.com/kle-cad) for zone outlines.
- Run the test suite, linter, and production build before submitting:
  ```bash
  CI=true npm test -- --watchAll=false
  npx eslint src/
  CI=true npm run build
  ```
- Keep changes focused; discuss structural refactors in an issue before opening a large PR.

## Adding a cutout type

1. Duplicate the closest cutout class in `src/cutouts/` (or start from `src/cutouts/CutoutGenerator.js`).
2. Name the class and file in `TypePart[Style]` format (e.g., `SwitchMXBasic`, `StabilizerMXSmall`).
3. Register the new cutout in `src/PlateBuilder.js` and `src/BackCutBuilder.js`.
4. Add an option to the dropdown in `src/App.js` and document it in `src/HelpPanes.js`.
5. Add unit tests covering the new cutout and verify `npm test` passes.

## Adding or updating stamp JSONs

1. Convert your DXF stamp locally using `scripts/convert-stamp.js` (requires `dxf-parser` installed locally, e.g., `npm install --no-save dxf-parser`).
2. Place the resulting JSON in `src/stamps/` and import it explicitly in `src/otherPartsConfig.js`.
3. Do not commit raw `.dxf` files under `src/stamps/`.

## License

All contributions are licensed under the project's AGPL-3.0 license (see [LICENSE](LICENSE)).
