export function DataHelpPane() {

    // _rs: Rotate stabilizers independently of the key (useful for bottom row stabs)
    // _rc: Rotate switch cutouts independently of the key
    // _ss: Shift stabilizers (Mainly for 6U off-center). false = Unshifted (default), true = Shifted
    // _so: Skip automatic orientation fix
    //      By default, the plategen will auto-rotate vertically tall switches so that they are treated as wide keys rotated 90deg
    //      Setting _so: true will skip this fix

    return (
        <div>
            <h2>Customizing data</h2>
            <p>The plate generator offers a few additional options for tuning the plate output.<br />
                These can be added to the input KLE data as KLE flags similar to <code>{`{w:Width}`}</code>.</p>
            <p>For example, to add the <code>_rs: 180</code> flag to rotate a bottom row spacebar stabilizer, first spot the existing <code>w:6.25</code> or similar spacebar modifier, then add the flag in typical JSON fashion.<br />
                The result should look something like <code>{`{w:6.25,_rs:180}`}</code> when complete.</p>
            <br />
            <h3>Available plategen flags</h3>
            <br />
            <h4 style={{ textTransform: "lowercase" }}>_rs</h4>
            <p>Value type: Numerical</p>
            <p>Rotates the stabilizers by degrees specified independently of the key.</p>
            <br />
            <h4 style={{ textTransform: "lowercase" }}>_rc</h4>
            <p>Value type: Numerical</p>
            <p>Rotates the switch cutout by degrees specified independently of the rotation cluster it is in.</p>
            <br />
            <h4 style={{ textTransform: "lowercase" }}>_ss</h4>
            <p>Value type: Boolean</p>
            <p>Toggle shifted stabilizers to enable off-center 6U stabilizers.</p>
            <br />
            <h4 style={{ textTransform: "lowercase" }}>_so</h4>
            <p>Value type: Boolean</p>
            <p>Toggle automatic orientation fix.
                By default, plategen will automatically rotate switch cutouts and add stabilizers when keys are taller than wide.
            </p>
            <br />
            <h3>Outline corners (from KLE-CAD)</h3>
            <p>In KLE-CAD, use <strong>Add Corner</strong> and set each marker&apos;s zone. Corners are not switch holes. Official keyboard-layout-editor.com will not accept these CAD fields. Paste KLE-CAD Raw data here as-is (including <code>_zones</code>).</p>
            <h4 style={{ textTransform: "lowercase" }}>_z</h4>
            <p>Value type: Numerical (zone number, 1+)</p>
            <p>Outline island / segment. All corners with the same zone are connected in order.</p>
            <h4 style={{ textTransform: "lowercase" }}>_zi</h4>
            <p>Value type: Numerical (order in that zone, 0+)</p>
            <p>Walk order around the outline. Example: <code>{`{d:true,w:0.5,h:0.5,_z:1,_zi:0},"Z1.0"`}</code></p>
            <p>If a zone has at least two corners, that polygon replaces the old single bounding box.</p>
            <br />
            <h4 style={{ textTransform: "lowercase" }}>_layerNotes</h4>
            <p>Value type: Object (layer id → text)</p>
            <p>
                Note for that drawing&apos;s title block. Edited under Other plate parts.
                Cut / Extrude is a separate field on the same row (<code>op</code> / <code>opMm</code>).
                The overall title block uses <code>_titleBlock.notes</code> instead.
            </p>
            <h4 style={{ textTransform: "lowercase" }}>_layerOutlines</h4>
            <p>Value type: Object (layer id → offset / rounding / <code>op</code> / <code>opMm</code>)</p>
            <p>
                Part-outline fields grow the silhouette from zone corners
                (<code>Top-SWITCH_PLATE</code>, <code>Link-HOLE_CUTS</code>:
                {' '}<code>offset</code> / <code>fillet</code>). Shell uses
                {' '}<code>fromPlate</code> then <code>fromSelf</code>.
                Back-cut <code>offset</code> grows the pocket from switch + stabs, not the plate.
                {' '}<code>op</code> / <code>opMm</code> and the note are title-block only.
            </p>
        </div>
    )
}

export function SwitchCutoutPane() {

    return (
        <div>
            <h2>Switch Cutout Types</h2>
            <br />
            <h4>Cherry MX Basic</h4>
            <p>14 x 14 mm</p>
            <p>The standard switch cutout for modern MX-style switches.</p>
            <br />
            <h4>Alps SKCM/L</h4>
            <p>15.5 x 12.8 mm</p>
            <p>For Alps SKCM and SKCL series switches.</p>
            <br />
            <h4>Choc CPG1350</h4>
            <p>14 x 14mm</p>
            <p>For Kailh Choc V1 CPG1350 switches with a travel distance of 3.0mm.<br />
            Identical cutout to basic Cherry MX switches.</p>
            <br />
            <h4>Mini Choc CPG1232</h4>
            <p>13.7 x 12.7 mm</p>
            <p>For Choc CPG1232 switches, marketed by Kailh as &quot;Mini Choc&quot;.<br />
                Has a travel distance of 2.4mm.</p>
            <br />
            <h4>Omron B3G/B3G-S</h4>
            <p>13.5 x 13.5 mm</p>
            <p>For Omron B3G and B3G-S series switches.</p>
            <br />
            <h4>Alps SKCP</h4>
            <p>16 x 16 mm</p>
            <p>For Alps SKCP series switches.</p>
            <br />
            <h4>Hi-Tek 725</h4>
            <p>15.621 x 15.621 mm (0.615 in)</p>
            <p>For NMB Hi-Tek 725 switches.</p>
            <br />
            <h4>i-Rocks</h4>
            <p>15.8 x 13.4 mm</p>
            <p>For i-Rocks mechanical switches.</p>
            <br />
            <h4>Futaba MA</h4>
            <p>14 x 15 mm</p>
            <p>For Futaba MA mechanical switches.</p>
        </div>
    )
}

export function OtherCutoutPane() {

    return (
        <div>
            <h2>Stabilizer Cutout Types</h2>
            <br />
            <h4>Cherry MX Basic</h4>
            <p>A typical cutout suited for most occasions.</p>
            <br />
            <h4>Cherry MX Tight Fit</h4>
            <p>A smaller cutout that fits tightly around Cherry MX spec stabilizers.<br />
                May not fit with oversized third party stabilizers.</p>
            <br />
            <h4>Cherry MX Spec</h4>
            <p>The exact stabilizer cutout specified by Cherry MX datasheets.<br />
                Fillet radius should be either very small or 0 due to its intricate shape and tight fit.</p>
            <br />
            <h4>Alps AEK</h4>
            <p>Alps-specific stabilizers for AEK stabilizer sizes.</p>
            <br />
            <h4>Alps AT101</h4>
            <p>Alps-specific stabilizers for AT101 stabilizer sizes.</p>
            <br />
            <h2>Acoustic Cutout Types</h2>
            <br />
            <h4>Cherry MX Basic</h4>
            <p>A modest amount of acoustic cuts.</p>
            <br />
            <h4>Cherry MX Extreme</h4>
            <p>A larger amount of acoustic cuts.</p>
        </div>
    )
}

export function AdvancedPane() {

    return (
        <div>
            <h2>Advanced Tuning</h2>
            <br />
            <h4>Unit Size</h4>
            <p>What 1U equates to in millimeters.<br />
                Standard MX is 19.05 mm; Kailh Choc PG1350 commonly uses 18 × 17 mm.</p>
            <br />
            <h4>Kerf</h4>
            <p>Offset to account for manufacturing margins. Useful for laser cutting and similar.<br />
                Positive values yield smaller cutouts.</p>
        </div>
    )
}

export function CompanionPane() {

    return (
        <div>
            <h2>Layout editor</h2>
            <p>
                Draw the keyboard and plate-outline corners in
                {' '}<strong>KLE-CAD</strong>, then paste the raw data into this page.
                YACB turns that into switch plates and hotswap stamp layers for 3D-printed builds.
            </p>
            <p>
                Official keyboard-layout-editor.com will not accept the CAD zone fields
                {' '}(<code>_z</code>, <code>_zi</code>, <code>_zones</code>).
                Without those fields a layout still loads there, while KLE-CAD and YACB are designed to work together.
            </p>
            <div className="cad-companion">
                <a href="https://avaviel.com/kle-cad" target="_blank" rel="noopener noreferrer">KLE-CAD</a>
                <span className="arrow" aria-hidden="true">→</span>
                <a className="here" href="https://avaviel.com/yacb" target="_blank" rel="noopener noreferrer">YACB</a>
                <span className="arrow" aria-hidden="true">→</span>
                <a href="https://github.com/Avaviel/yacb" target="_blank" rel="noopener noreferrer">Source</a>
            </div>
            <p className="mt-2 mb-0 small text-muted">
                GitHub Pages:{' '}
                <a href="https://avaviel.github.io/yacb" target="_blank" rel="noopener noreferrer">avaviel.github.io/yacb</a>
            </p>
        </div>
    )
}

export function AboutPane() {

    return (
        <div>
            <h2>YACB</h2>
            <p>
                YACB (Yet Another CAD Builder) is a fork of ai03&apos;s open-source
                {' '}<a href="https://github.com/ai03-2725/yet-another-keyboard-builder" target="_blank" rel="noopener noreferrer">plate generator (YAKB)</a>,
                extending its client-side KLE-to-DXF/SVG plate generator for 3D-printed hotswap keyboards.
            </p>
            <p>
                <strong>What YACB adds:</strong> single-file multi-layer DXF/SVG exports containing switch plates,
                back-cut pockets, 3.0 mm support bosses, optional LED slots, hole cuts, hotswap socket stamps
                (<strong>MX</strong> and <strong>Kailh Choc PG1350</strong>), shell outlines, key outlines, and optional CAD title blocks.
            </p>
            <br />
            <h4>License &amp; upstream</h4>
            <p>
                YACB is licensed under the{' '}
                <strong>GNU Affero General Public License v3.0 (AGPL-3.0)</strong>, derived from ai03&apos;s{' '}
                <a href="https://github.com/ai03-2725/yet-another-keyboard-builder" target="_blank" rel="noopener noreferrer">yet-another-keyboard-builder</a>.
                Corresponding source code is available at{' '}
                <a href="https://github.com/Avaviel/yacb" target="_blank" rel="noopener noreferrer">github.com/Avaviel/yacb</a>.
            </p>
            <br />
            <h4>Upstream contributors</h4>
            <p>The following people contributed help and information to the original YAKB project:</p>
            <p>
                huygn<br />
                jrhe<br />
                fcoury<br />
                Amtra5<br />
                Mxblue<br />
                Bakingpy<br />
                Senter<br />
                Pwner<br />
                Kevinplus
            </p>
            <br />
            <h4>Links</h4>
            <p>
                Source code:{' '}
                <a href="https://github.com/Avaviel/yacb" target="_blank" rel="noopener noreferrer">Avaviel/yacb</a>
                <br />
                Companion layout editor:{' '}
                <a href="https://avaviel.com/kle-cad" target="_blank" rel="noopener noreferrer">avaviel.com/kle-cad</a>
                <br />
                Upstream plate generator:{' '}
                <a href="https://github.com/ai03-2725/yet-another-keyboard-builder" target="_blank" rel="noopener noreferrer">ai03-2725/yet-another-keyboard-builder</a>
                <br />
                Kailh Choc hotswap socket reference:{' '}
                <a href="https://github.com/koktoh/keyswitch_model/blob/master/socket/step/choc.step" target="_blank" rel="noopener noreferrer">koktoh/keyswitch_model (socket/step/choc.step)</a>
            </p>
        </div>
    )
}
