import '../sites/youtube-layout.css'
import { start } from '../start'
import { youtube } from '../sites/youtube'

export default defineContentScript({
  matches: ['https://www.youtube.com/*'],
  main: (ctx) => start(ctx, youtube),
})
