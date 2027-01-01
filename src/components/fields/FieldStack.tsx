import type { JSX } from '@solidjs/web'

export function FieldStack(props: {
  id: string
  columns?: boolean
  label?: string
  children: JSX.Element
}) {
  return (
    <div
      id={props.id}
      class={props.columns ? 'field-stack columns' : 'field-stack'}
      role={props.label ? 'group' : undefined}
      aria-label={props.label}
    >
      {props.children}
    </div>
  )
}
