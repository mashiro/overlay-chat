export interface Emoji {
  image: WeakRef<HTMLImageElement>
  label: string
  animationSource?: (image: HTMLImageElement) => string | undefined
}

export interface Message {
  parts: readonly (string | Emoji)[]
  paidColor?: string
  member?: boolean
}

export interface MessageOptions {
  emojiSelector?: string
  animationSource?: Emoji['animationSource']
  ignore?: string
}

// Use tag names because iframe elements belong to a different realm.
export function readMessage(
  body: Element | Element[],
  { emojiSelector, animationSource, ignore }: MessageOptions,
): Message['parts'] {
  const parts: (string | Emoji)[] = []
  let remaining = 500
  let text = ''
  function flush() {
    if (text) parts.push(text.replace(/\s+/g, ' '))
    text = ''
  }
  function visit(node: Node) {
    if (remaining <= 0) return
    if (node.nodeType === Node.TEXT_NODE) {
      const value = (node.textContent ?? '').slice(0, remaining)
      remaining -= value.length
      text += value
      return
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return
    const element = node as Element
    if (ignore && element.matches(ignore)) return
    if (element.localName === 'img') {
      const label = element.getAttribute('alt') || element.getAttribute('shared-tooltip-text') || ''
      if (emojiSelector && element.matches(emojiSelector)) {
        flush()
        parts.push({ image: new WeakRef(element as HTMLImageElement), label, animationSource })
        remaining--
      } else {
        text += label.slice(0, remaining)
        remaining -= label.length
      }
      return
    }
    if (element.localName === 'br') text += ' '
    for (const child of element.childNodes) visit(child)
  }
  if (Array.isArray(body)) {
    for (const fragment of body) visit(fragment)
  } else visit(body)
  flush()
  const first = parts[0],
    last = parts.at(-1)
  if (typeof first === 'string') parts[0] = first.trimStart()
  if (typeof last === 'string')
    parts[parts.length - 1] = parts.length === 1 ? last.trim() : last.trimEnd()
  return parts.filter(Boolean)
}
