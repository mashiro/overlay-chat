import { Field, type CommitFieldProps } from './Field'

export function ColorPicker(props: CommitFieldProps<string>) {
  return (
    <Field type="color" label={props.label}>
      <input
        id={props.id}
        type="color"
        value={props.value}
        onInput={(event) => props.onValue(event.currentTarget.value)}
        onChange={props.onCommit}
      />
    </Field>
  )
}
