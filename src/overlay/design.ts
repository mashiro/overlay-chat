export interface Design {
  ink: string
  paper: string
  // null follows the original mode-specific appearance.
  density: number | null
  radius: number | null
  bold: boolean
  shadow: boolean
}

export const standard: Design = {
  ink: '#ffffff',
  paper: '#091826',
  density: null,
  radius: null,
  bold: true,
  shadow: true,
}

export const presets = {
  standard: standard,
  mint: {
    ...standard,
    ink: '#a4ffde',
    paper: '#043d39',
    density: 82,
    radius: 12,
    shadow: false,
    bold: false,
  },
  sakura: {
    ...standard,
    ink: '#722747',
    paper: '#ffe0ec',
    density: 92,
    radius: 20,
    shadow: false,
    bold: true,
  },
  milk: {
    ...standard,
    ink: '#273145',
    paper: '#fffaf0',
    density: 90,
    radius: 6,
    shadow: false,
    bold: false,
  },
  cinema: { ...standard, ink: '#ffe59a', paper: '#100f13', density: 85, radius: 2, bold: true },
  textOnly: { ...standard, density: 0, bold: true },
} satisfies Record<string, Design>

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

export function resolveDesign(design: Design, popup: boolean) {
  return {
    ...design,
    density: design.density ?? (popup ? 72 : 60),
    radius: design.radius ?? (popup ? 30 : 9),
  }
}
