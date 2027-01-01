export interface Design {
  ink: string
  paper: string
  density: number
  radius: number
  bold: boolean
  shadow: boolean
}

export const standard: Design = {
  ink: '#ffffff',
  paper: '#091826',
  density: 72,
  radius: 8,
  bold: true,
  shadow: true,
}

export interface DesignPreset {
  design: Design
  highlightsEnabled: boolean
}

function preset(design: Design, highlightsEnabled = true): DesignPreset {
  return { design, highlightsEnabled }
}

export const presets = {
  standard: preset(standard),
  mint: preset({
    ...standard,
    ink: '#a4ffde',
    paper: '#043d39',
    density: 82,
    radius: 12,
    shadow: false,
    bold: false,
  }),
  sakura: preset(
    {
      ...standard,
      ink: '#722747',
      paper: '#ffe0ec',
      density: 92,
      radius: 20,
      shadow: false,
      bold: true,
    },
    false,
  ),
  milk: preset({
    ...standard,
    ink: '#273145',
    paper: '#fffaf0',
    density: 90,
    radius: 6,
    shadow: false,
    bold: false,
  }),
  cinema: preset({
    ...standard,
    ink: '#ffe59a',
    paper: '#100f13',
    density: 85,
    radius: 2,
    bold: true,
  }),
  textOnly: preset({ ...standard, density: 0 }, false),
}

export function decodeDesign(raw: unknown): Design {
  const design = { ...standard }
  if (!raw || typeof raw !== 'object') return design
  const values = raw as Record<string, unknown>
  for (const key of ['ink', 'paper'] as const) {
    const value = values[key]
    if (typeof value === 'string' && /^#[a-f0-9]{6}$/i.test(value))
      design[key] = value.toLowerCase()
  }
  for (const key of ['density', 'radius'] as const) {
    const value = values[key]
    if (
      typeof value === 'number' &&
      Number.isInteger(value) &&
      value >= 0 &&
      value <= (key === 'density' ? 100 : 30)
    )
      design[key] = value
  }
  for (const key of ['bold', 'shadow'] as const) {
    if (typeof values[key] === 'boolean') design[key] = values[key]
  }
  return design
}

export function designStyle(design: Design) {
  const opacity = Math.round(design.density * 2.55)
    .toString(16)
    .padStart(2, '0')
  return {
    '--ink': design.ink,
    '--paper': design.paper + opacity,
    '--radius': design.radius + 'px',
    '--weight': design.bold ? '700' : '400',
    '--shadow': design.shadow ? '0 0 2px #000, 0 1px 3px #000, 0 1px 5px #000b' : 'none',
  }
}
