const assert = require('node:assert/strict')

module.exports = async function regressions(page, pauseVideo) {
  const overlay = page.locator('quiet-overlay')
  const rows = overlay.locator('#feed .msg')
  const button = overlay.locator('#hide')
  const actual = {}
  await overlay.waitFor()
  await pauseVideo()
  await page.evaluate(() =>
    document.body.insertAdjacentHTML(
      'beforeend',
      '<div class="chat-line__message"><img alt="badge"><span data-a-target="chat-message-text">before</span><img class="chat-line__message--emote" src="data:," alt="!"><span data-a-target="chat-message-text">after</span></div>',
    ),
  )
  await rows.first().waitFor()
  actual.split = await rows.first().textContent()
  await page.locator('video').evaluate(async (video) => {
    const ended = new Promise((resolve) => video.addEventListener('ended', resolve, { once: true }))
    await video.play()
    await ended
  })
  await page.evaluate(() =>
    document.body.insertAdjacentHTML(
      'beforeend',
      '<div class="chat-line__message"><span data-a-target="chat-message-text">After end</span></div>',
    ),
  )
  await rows.filter({ hasText: 'After end' }).waitFor()
  await page.waitForTimeout(10500)
  actual.expired = await rows.count()
  await page
    .locator('#movie_player')
    .evaluate((player) => Object.assign(player.style, { width: '220px', height: '124px' }))
  await page.waitForTimeout(100)
  actual.smallPlayer = await overlay.isVisible()
  await page.mouse.move(55, 100)
  await overlay.locator('#layout').click()
  await overlay.locator('#done').click()

  await page.goto('https://www.youtube.com/channel/live')
  await overlay.waitFor()
  const post = (id, text) =>
    page
      .frameLocator('iframe')
      .last()
      .locator('yt-live-chat-app')
      .evaluate(
        (app, [id, text]) => {
          const row = document.createElement('yt-live-chat-text-message-renderer')
          row.id = id
          row.innerHTML = '<span id="message">' + text + '</span>'
          app.append(row)
        },
        [id, text],
      )
  await post('1', 'first')
  await rows.first().waitFor()
  await page.mouse.move(300, 200)
  await button.click()
  await button.click()
  await post('1', 'replay')
  await post('2', 'fresh')
  await rows.filter({ hasText: 'fresh' }).waitFor()
  actual.resumed = await rows.allTextContents()
  await page.evaluate(() => {
    const watch = document.createElement('ytd-watch-flexy')
    document.body.append(watch)
    watch.setAttribute('video-id', 'other')
  })
  await post('3', 'old stream')
  await page.waitForTimeout(400)
  actual.stale = await rows.allTextContents()

  // The old frame can remain in the page while a replacement loads.
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        const next = document.createElement('iframe')
        next.src = '/live_chat?v=other'
        next.onload = () => resolve()
        document.body.append(next)
      }),
  )
  await post('1', 'new stream')
  await page.waitForTimeout(400)
  actual.replacement = await rows.allTextContents()
  await page.evaluate(() => {
    const watch = document.createElement('ytd-watch-flexy')
    watch.setAttribute('video-id', 'third')
    document.querySelector('ytd-watch-flexy').replaceWith(watch)
  })
  await post('4', 'previous frame')
  await page.waitForTimeout(400)
  actual.replacedWatch = await rows.allTextContents()

  await page.evaluate(() => {
    document.querySelector('iframe:last-of-type').src = '/live_chat?v=third'
  })
  await overlay.waitFor()
  const other = await page.context().newPage()
  await other.goto('https://www.twitch.tv/other')
  await other.waitForSelector('quiet-overlay')
  async function settings(tab) {
    await tab.bringToFront()
    await tab.mouse.move(310, 220)
    await tab.locator('quiet-overlay #toggle').evaluate((button) => button.click())
  }
  await settings(page)
  await overlay.locator('#fontLevel').press('End')
  await settings(other)
  await other.locator('quiet-overlay #alpha').press('Home')
  await other.reload()
  actual.font = await other.locator('quiet-overlay #fontLevel').inputValue()
  actual.alpha = await other.locator('quiet-overlay #alpha').inputValue()
  await other.close()
  await page.bringToFront()
  await overlay.locator('#more').click()
  await overlay.locator('#reset').click()
  assert.deepEqual(actual, {
    split: 'before!after',
    expired: 0,
    smallPlayer: true,
    resumed: ['fresh'],
    stale: [],
    replacement: ['new stream'],
    replacedWatch: [],
    font: '10',
    alpha: '25',
  })
}
