import { start } from '../start'
import { twitch } from '../sites/twitch'

export default defineContentScript({
  matches: ['https://www.twitch.tv/*'],
  main: (ctx) => start(ctx, twitch),
})
