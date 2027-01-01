import type { JSX } from '@solidjs/web'

export function Group(props: { children: JSX.Element }) {
  return <div class="group">{props.children}</div>
}
