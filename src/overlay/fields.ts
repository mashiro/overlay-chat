function field(
  parent: HTMLElement,
  id: string,
  title: string,
  type: 'checkbox' | 'color' | 'range',
) {
  const row = document.createElement('label')
  row.className = 'field field-' + type
  const input = document.createElement('input')
  input.type = type
  input.id = id
  row.append(title, input)
  parent.append(row)
  return { row, input }
}

export function toggle(parent: HTMLElement, id: string, title: string) {
  return field(parent, id, title, 'checkbox').input
}

export function colorPicker(parent: HTMLElement, id: string, title: string) {
  return field(parent, id, title, 'color').input
}

export function slider(
  parent: HTMLElement,
  id: string,
  title: string,
  { min = 0, max, unit }: { min?: number; max: number; unit?: '%' | 'px' },
) {
  const { row, input } = field(parent, id, title, 'range')
  input.min = String(min)
  input.max = String(max)
  const output = unit && document.createElement('output')
  if (output) {
    output.htmlFor.add(id)
    row.append(output)
  }
  function setValue(value: number) {
    input.value = String(value)
    const progress = (value - min) / (max - min)
    input.style.setProperty('--progress', progress * 100 + '%')
    if (output) output.value = value + unit
  }
  return { row, input, setValue }
}
