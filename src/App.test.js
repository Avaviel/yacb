import { render, screen, fireEvent, within } from '@testing-library/react'
import App from './App'

test('renders YACB heading, sample layout flow, and AGPL-3.0 footer', () => {
  render(<App />)
  expect(screen.getByRole('heading', { level: 1, name: 'YACB' })).toBeInTheDocument()
  const footer = screen.getByRole('contentinfo')
  expect(within(footer).getByRole('link', { name: /Source \(AGPL-3\.0\)/i })).toHaveAttribute('href', 'https://github.com/Avaviel/yacb')
  expect(within(footer).getByRole('link', { name: /KLE-CAD/i })).toHaveAttribute('href', 'https://avaviel.com/kle-cad')
  expect(within(footer).getByRole('link', { name: /ai03's YAKB/i })).toHaveAttribute('href', 'https://github.com/ai03-2725/yet-another-keyboard-builder')

  // Downloads are disabled before layout data is provided
  expect(screen.getByRole('button', { name: /Download DXF/i })).toBeDisabled()
  expect(screen.getByRole('button', { name: /Download SVG/i })).toBeDisabled()

  // Loading the 1-click sample enables downloads and populates title
  fireEvent.click(screen.getByRole('button', { name: /Sample layout/i }))
  expect(screen.getByLabelText('keyboard-title')).toHaveValue('Sample 4x4 Macropad')
  expect(screen.getByRole('button', { name: /Download DXF/i })).not.toBeDisabled()
  expect(screen.getByRole('button', { name: /Download SVG/i })).not.toBeDisabled()
})

test('shows inline error alert on invalid KLE syntax', () => {
  render(<App />)
  const textarea = screen.getByLabelText('kle-data')
  fireEvent.change(textarea, { target: { value: '[{unclosed: ' } })
  expect(screen.getByText(/Could not parse KLE data/i)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /Download DXF/i })).toBeDisabled()
})

test('pasting a fresh layout resets prior metadata and preserves saved date', () => {
  render(<App />)
  const textarea = screen.getByLabelText('kle-data')
  const layoutA = JSON.stringify([
    {
      name: 'Board A',
      _titleBlock: { date: '2026-01-15', designer: 'Alice', jobNo: 'JOB-1', notes: 'Note A' },
      _layerNotes: { 'Top-SWITCH_PLATE': 'Plate A' },
    },
    ['A'],
  ])
  fireEvent.change(textarea, { target: { value: layoutA } })
  expect(screen.getByLabelText('keyboard-title')).toHaveValue('Board A')
  expect(screen.getByLabelText('title-block-date')).toHaveValue('2026-01-15')
  expect(screen.getByLabelText('title-block-designer')).toHaveValue('Alice')
  expect(screen.getByLabelText('title-block-notes')).toHaveValue('Note A')

  // Paste Board B without metadata -> Board A fields must NOT bleed over
  const layoutB = JSON.stringify([{ name: 'Board B' }, ['B']])
  fireEvent.change(textarea, { target: { value: layoutB } })
  expect(screen.getByLabelText('keyboard-title')).toHaveValue('Board B')
  expect(screen.getByLabelText('title-block-designer')).toHaveValue('')
  expect(screen.getByLabelText('title-block-job')).toHaveValue('')
  expect(screen.getByLabelText('title-block-notes')).toHaveValue('')
})

test('switching to an unsupported switch cutout omits hotswap stamp layers', () => {
  render(<App />)
  fireEvent.click(screen.getByRole('button', { name: /Sample layout/i }))
  fireEvent.change(screen.getByLabelText('switch-cutout-type'), { target: { value: 'alps-skcm' } })
  expect(screen.getByText(/Hotswap stamps are only included for MX and Kailh Choc PG1350/i)).toBeInTheDocument()
  expect(screen.queryByText('Link-MX_HOTSWAP_BF')).not.toBeInTheDocument()
  expect(screen.queryByText('Top-BACK_CUT')).not.toBeInTheDocument()
})
