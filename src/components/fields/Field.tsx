import type { JSX } from '@solidjs/web'

export interface FieldProps<T> {
  id: string
  label: string
  value: T
  onValue: (value: T) => void
}

export interface CommitFieldProps<T> extends FieldProps<T> {
  onCommit: () => void
}

export function Field(props: {
  type: 'checkbox' | 'color' | 'range'
  label: string
  hidden?: boolean
  children: JSX.Element
}) {
  return (
    <label class={`field field-${props.type}`} hidden={props.hidden}>
      {props.label}
      {props.children}
    </label>
  )
}
