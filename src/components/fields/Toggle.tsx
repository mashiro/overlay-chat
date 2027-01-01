import { Field, type FieldProps } from './Field'

export function Toggle(props: FieldProps<boolean>) {
  return (
    <Field type="checkbox" label={props.label}>
      <input
        id={props.id}
        type="checkbox"
        checked={props.value}
        onChange={(event) => props.onValue(event.currentTarget.checked)}
      />
    </Field>
  )
}
