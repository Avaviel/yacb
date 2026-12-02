import makerjs from 'makerjs'
import { buildOutlineModel, offsetPolygon, orderRing } from './PlateBuilder'

const Z4_CLICKED = [
    { x: 35, y: 7.75, zi: 0 },
    { x: 35, y: 3.25, zi: 1 },
    { x: 38.5, y: 3.25, zi: 2 },
    { x: 38.5, y: 7.75, zi: 3 },
    { x: 35.5, y: 5.5, zi: 4 },
]

function outlineOrigins(zone, vertices, options) {
    const model = buildOutlineModel(
        [{ zone, fillet: 0, offset: 0, shape: 'convex', vertices }],
        { unitWidth: 1, unitHeight: 1 },
        options,
    )
    const paths = model.models['OutlineZone' + zone].paths
    return Object.keys(paths)
        .filter((name) => name.startsWith('edge'))
        .sort()
        .map((name) => paths[name].origin)
}

describe('zone outline ring order', () => {
    test('orderRing sorts click order into a perimeter ring', () => {
        expect(orderRing(Z4_CLICKED).map((p) => p.zi)).toEqual([1, 2, 3, 0, 4])
    })

    test('buildOutlineModel follows the larger-area ring, not click order', () => {
        const origins = outlineOrigins(
            4,
            Z4_CLICKED.map((p) => ({ centerX: p.x, centerY: p.y })),
        )
        expect(origins).toHaveLength(5)
        // CAD space negates y; map each edge origin back to its input corner.
        const seq = origins.map(([x, y]) =>
            Z4_CLICKED.findIndex((p) => p.x === x && p.y === -y),
        )
        expect(seq.every((i) => i >= 0)).toBe(true)
        // Indent corner 4 sits between the two left corners, not slashed
        // across the bottom between BR and BL.
        const mid = seq.indexOf(4)
        const neighbours = new Set([seq[(mid + 4) % 5], seq[(mid + 1) % 5]])
        expect(neighbours).toEqual(new Set([0, 1]))
    })

    test('buildOutlineModel keeps every corner of a self-crossing click order', () => {
        const corners = [
            [0, 0],
            [10, 10],
            [10, 0],
            [0, 10],
        ]
        const origins = outlineOrigins(
            1,
            corners.map(([x, y]) => ({ centerX: x, centerY: y })),
        )
        expect(origins).toHaveLength(4)
        const coords = new Set(origins.map(([x, y]) => `${x},${-y}`))
        expect(coords).toEqual(new Set(['0,0', '10,10', '10,0', '0,10']))
    })

    test('buildOutlineModel keeps a tight notch instead of sliding it sideways', () => {
        // 2U-mouth notch in click order: hull insertion parks the notch
        // corners on the far side edges, the ring keeps them in place.
        const corners = [
            [0, 0],
            [1, 0],
            [1, 1],
            [3, 1],
            [3, 0],
            [4, 0],
            [4, 4],
            [0, 4],
        ]
        const origins = outlineOrigins(
            1,
            corners.map(([x, y]) => ({ centerX: x, centerY: y })),
        )
        expect(origins).toHaveLength(8)
        const seq = origins.map(([x, y]) => `${x},${-y}`).join(' ')
        expect(seq).toMatch(/(1,0 1,1 3,1 3,0|3,0 3,1 1,1 1,0)/)
    })

    test('buildOutlineModel caps needle miters at 2x the offset', () => {
        const origins = outlineOrigins(
            1,
            [
                { centerX: 0, centerY: 0 },
                { centerX: 1, centerY: 0 },
                { centerX: 0.5, centerY: 3 },
            ],
            { offset: 1, fillet: 0 },
        )
        expect(origins).toHaveLength(3)
        // CAD space negates y: apex miter lands exactly 2 units out.
        expect(origins).toContainEqual([0.5, -5])
    })

    test('buildOutlineModel survives degenerate collinear corners via the hull', () => {
        const corners = [
            [0, 0],
            [10, 0],
            [5, 0],
            [7, 0],
        ]
        const origins = outlineOrigins(
            1,
            corners.map(([x, y]) => ({ centerX: x, centerY: y })),
        )
        expect(origins.length).toBeGreaterThanOrEqual(2)
        const known = new Set(corners.map(([x, y]) => `${x},${y}`))
        for (const [x, y] of origins) {
            expect(known.has(`${x},${-y}`)).toBe(true)
        }
    })

    test('offsetPolygon pushes concave C-shape edges outward using winding order', () => {
        // CCW C-shape in y-up mm: inner bay walls face toward the centroid
        const cShape = [
            { x: 0, y: 0 },
            { x: 40, y: 0 },
            { x: 40, y: 10 },
            { x: 10, y: 10 },
            { x: 10, y: 30 },
            { x: 40, y: 30 },
            { x: 40, y: 40 },
            { x: 0, y: 40 },
        ]
        const grown = offsetPolygon(cShape, 2)
        // Outer walls expand outward by 2 mm
        expect(Math.min(...grown.map(p => p.x))).toBeCloseTo(-2, 5)
        expect(Math.max(...grown.map(p => p.x))).toBeCloseTo(42, 5)
        expect(Math.min(...grown.map(p => p.y))).toBeCloseTo(-2, 5)
        expect(Math.max(...grown.map(p => p.y))).toBeCloseTo(42, 5)
        // Inner bay walls expand INTO the bay (y=10 -> 12, y=30 -> 28, x=10 -> 12)
        expect(grown[3].x).toBeCloseTo(12, 5)
        expect(grown[3].y).toBeCloseTo(12, 5)
        expect(grown[4].x).toBeCloseTo(12, 5)
        expect(grown[4].y).toBeCloseTo(28, 5)
    })

    test('offsetPolygon deduplicates consecutive duplicate vertices and guards <3 pts', () => {
        const dupSquare = [
            { x: 0, y: 0 },
            { x: 10, y: 0 },
            { x: 10, y: 0 },
            { x: 10, y: 10 },
            { x: 0, y: 10 },
            { x: 0, y: 0 },
        ]
        const grown = offsetPolygon(dupSquare, 1)
        expect(grown).toHaveLength(4)
        expect(Math.min(...grown.map(p => p.x))).toBeCloseTo(-1, 5)
        expect(Math.max(...grown.map(p => p.x))).toBeCloseTo(11, 5)
        expect(offsetPolygon([{ x: 0, y: 0 }, { x: 10, y: 0 }], 1)).toHaveLength(2)
    })

    test('Choc 18x17 mm grid gets exact mm offset on both X and Y edges', () => {
        const verts = [
            { centerX: 0, centerY: 0 },
            { centerX: 2, centerY: 0 },
            { centerX: 2, centerY: 2 },
            { centerX: 0, centerY: 2 },
        ]
        const model = buildOutlineModel(
            [{ zone: 1, offset: 10, fillet: 0, shape: 'convex', vertices: verts }],
            { unitWidth: 18, unitHeight: 17 },
        )
        const ext = makerjs.measure.modelExtents(model)
        // Base is 36 x 34 mm; +10 mm on each side = 56 x 54 mm exact!
        expect(ext.width).toBeCloseTo(56, 5)
        expect(ext.height).toBeCloseTo(54, 5)
    })

    test('per-zone _zones offset/fillet are preserved and missing values default to 16 / 6', () => {
        const square = (ox) => [
            { centerX: ox, centerY: 0 },
            { centerX: ox + 2, centerY: 0 },
            { centerX: ox + 2, centerY: 2 },
            { centerX: ox, centerY: 2 },
        ]
        const model = buildOutlineModel(
            [
                { zone: 1, offset: undefined, fillet: undefined, shape: 'convex', vertices: square(0) },
                { zone: 2, offset: 4, fillet: 0, shape: 'convex', vertices: square(10) },
            ],
            { unitWidth: 10, unitHeight: 10 },
        )
        const z1Ext = makerjs.measure.modelExtents(model.models.OutlineZone1)
        const z2Ext = makerjs.measure.modelExtents(model.models.OutlineZone2)
        // Base 20x20: Zone 1 defaults to +16/side => 52x52; Zone 2 uses +4/side => 28x28
        expect(z1Ext.width).toBeCloseTo(52, 4)
        expect(z2Ext.width).toBeCloseTo(28, 4)
    })
})
