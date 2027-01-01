import { Field, type CommitFieldProps } from './Field'

interface SliderProps extends CommitFieldProps<number> {
  min?: number
  max: number
  unit?: '%' | 'px'
  hidden?: boolean
}

export function Slider(props: SliderProps) {
  const min = props.min ?? 0
  const progress = () => ((props.value - min) / (props.max - min)) * 100 + '%'
  return (
    <Field type="range" label={props.label} hidden={props.hidden}>
      <input
        id={props.id}
        type="range"
        min={min}
        max={props.max}
        value={props.value}
        style={{ '--progress': progress() }}
        onInput={(event) => props.onValue(event.currentTarget.valueAsNumber)}
        onChange={props.onCommit}
      />
      {props.unit && <output for={props.id}>{props.value + props.unit}</output>}
    </Field>
  )
}
