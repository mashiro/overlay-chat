const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const path = require('node:path')
const dirs = path.resolve(__dirname, '../.output/chrome-mv3')
async function run() {
  const context = await chromium.launchPersistentContext('', {
    executablePath: process.env.CHROME,
    headless: false,
    args: ['--mute-audio', '--load-extension=' + dirs, '--disable-extensions-except=' + dirs],
  })
  try {
    const page = await context.newPage()
    page.setDefaultTimeout(5000)
    await context.route('**/*', (route) => {
      const url = new URL(route.request().url())
      const player =
        '<div style="position:relative;width:960px;height:540px;background:#345" id="movie_player" class="video-player"><video></video></div>'
      let body = player
      if (url.pathname === '/live_chat')
        body =
          '<yt-live-chat-app><yt-live-chat-button id="live-chat-header-context-menu"></yt-live-chat-button><yt-live-chat-text-message-renderer id="a"><span id="message">Live</span></yt-live-chat-text-message-renderer></yt-live-chat-app>'
      else if (url.hostname.includes('twitch'))
        body +=
          '<div class="chat-line__message"><span data-a-target="chat-message-text">Twitch<img alt="!"></span></div>'
      else if (url.pathname.endsWith('/live'))
        body += '<iframe id="chatframe" src="/live_chat?v=test"></iframe>'
      else
        body +=
          '<ytd-comments>' +
          Array.from(
            { length: 10 },
            (_, i) =>
              '<ytd-comment-view-model><span id="content-text">Comment ' +
              i +
              '</span></ytd-comment-view-model>',
          ).join('') +
          '</ytd-comments>'
      return route.fulfill({ contentType: 'text/html', body })
    })
    const animatedUrl = 'https://static-cdn.jtvnw.net/emoticons/v2/123/default/light/1.0'
    let downloads = 0
    await page.route(animatedUrl, (route) => {
      downloads++
      // A looping two-frame red/blue GIF.
      return route.fulfill({
        contentType: 'image/gif',
        headers: { 'cache-control': 'public, max-age=86400' },
        body: Buffer.from(
          'R0lGODlhBAAEAPAAAP8AAAAAACH/C05FVFNDQVBFMi4wAwEAAAAh+QQAEgAAACwAAAAABAAEAAACBISPCQUAIfkEABIAAAAsAAAAAAQABACAAAD/AAAAAgSEjwkFADs=',
          'base64',
        ),
      })
    })
    await require('./youtube-layout.cjs')(page)
    await require('./chat.cjs')(page)
    await page.goto('https://www.twitch.tv/test')
    const messages = page.locator('quiet-overlay .msg')
    async function expectQuiet() {
      await page.waitForSelector('quiet-overlay')
      await page.waitForTimeout(1200)
      assert.equal(await messages.count(), 0, 'Existing rows must not be replayed')
    }
    async function pauseVideo() {
      const paused = await page.locator('#movie_player video').evaluate(async (video) => {
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = 32
        const ctx = canvas.getContext('2d')
        const stream = canvas.captureStream(30)
        const recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8' })
        const recording = new Promise((resolve) => {
          recorder.ondataavailable = (e) => resolve(e.data)
        })
        recorder.start()
        for (const color of ['red', 'blue', 'green', 'yellow']) {
          ctx.fillStyle = color
          ctx.fillRect(0, 0, 32, 32)
          await new Promise((resolve) => setTimeout(resolve, 55))
        }
        recorder.stop()
        const blob = await recording
        stream.getTracks().forEach((track) => track.stop())
        video.muted = true
        video.src = URL.createObjectURL(blob)
        await video.play()
        video.pause()
        return !!video.currentSrc && video.paused && !video.ended
      })
      assert.ok(paused, 'a loaded video must be paused before inserting comments')
    }
    await require('./regressions.cjs')(page, pauseVideo)
    await page.goto('https://www.twitch.tv/test')
    const enableButton = page.locator('quiet-overlay #hide')
    const addTwitch = (text) =>
      page.evaluate((value) => {
        const row = document.querySelector('.chat-line__message').cloneNode(true)
        row.firstElementChild.textContent = value
        document.body.append(row)
      }, text)
    await page.waitForSelector('quiet-overlay')
    const language = await page.locator('quiet-overlay').getAttribute('lang')
    assert.ok(['en', 'ja'].includes(language))
    if (process.env.EXPECT_LOCALE) assert.equal(language, process.env.EXPECT_LOCALE)
    const labels = require(`../src/locales/${language}.json`)
    assert.equal(await enableButton.getAttribute('aria-label'), labels.comments)
    assert.equal(await page.locator('quiet-overlay #toggle span').textContent(), labels.settings)
    await page.mouse.move(400, 250)
    const slash = enableButton.locator('.slash')
    assert.equal((await enableButton.textContent()).trim(), '')
    assert.ok(await enableButton.locator('svg').isVisible())
    assert.ok(await slash.isHidden())
    await enableButton.click()
    assert.ok(await slash.isVisible())
    assert.equal(await enableButton.getAttribute('aria-pressed'), 'false')
    assert.ok(await page.locator('quiet-overlay section').isHidden())
    await addTwitch('Disabled')
    await enableButton.click()
    await addTwitch('Resumed')
    await messages.filter({ hasText: 'Resumed' }).waitFor()
    assert.deepEqual(await messages.allTextContents(), ['Resumed'])
    await enableButton.click()
    assert.equal(await messages.count(), 0)
    await page.evaluate(() => history.pushState({}, '', '/another'))
    await page.waitForSelector('quiet-overlay #hide[aria-pressed=true]', { state: 'attached' })
    await addTwitch('Reset')
    await messages.filter({ hasText: 'Reset' }).waitFor()
    await page.mouse.move(410, 250)
    await enableButton.click()
    await page.reload()

    await page.waitForSelector('quiet-overlay')
    await addTwitch('Reloaded')
    await messages.filter({ hasText: 'Reloaded' }).waitFor()
    await page.reload()
    const emoji = await page.evaluate(() => {
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#ff0088'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      return '<img class="emoji" alt=":wave:" src="' + canvas.toDataURL() + '">'
    })
    const emojiGap = (message) =>
      message
        .locator('canvas')
        .evaluateAll(
          ([left, right]) =>
            (right.getBoundingClientRect().left - left.getBoundingClientRect().right) /
            parseFloat(getComputedStyle(left).fontSize),
        )
    async function checkEmoji(message) {
      const image = message.locator('canvas[role=img]')
      await image.first().waitFor({ timeout: 2000 })
      assert.equal(await image.first().getAttribute('aria-label'), ':wave:')
      assert.deepEqual(
        await image
          .first()
          .evaluate((el) =>
            Array.from(el.getContext('2d').getImageData(el.width / 2, el.height / 2, 1, 1).data),
          ),
        [255, 0, 136, 255],
      )
    }
    await page.waitForSelector('quiet-overlay')
    await page.evaluate((emoji) => {
      const emote = emoji.replace('class="emoji"', 'class="chat-image chat-line__message--emote"')
      const append = (body) =>
        document.body.insertAdjacentHTML(
          'beforeend',
          '<div class="chat-line__message"><img alt="badge"><span data-a-target="chat-line-message-body">' +
            body +
            '</span></div>',
        )
      append(
        '<span data-a-target="chat-message-text">Hi👍</span><button>' +
          emote +
          '</button>' +
          emote +
          '!',
      )
      append('<span data-a-target="emote-name"><button>' + emoji + '</button></span>')
      append('<img class="chat-line__message--emote" src="data:," alt="unavailable">')
    }, emoji)
    await messages.nth(2).waitFor()
    await checkEmoji(messages.first())
    await checkEmoji(messages.nth(1))
    assert.equal(await messages.first().locator('canvas').count(), 2)
    assert.equal(await emojiGap(messages.first()), 0)
    assert.deepEqual(await messages.allTextContents(), ['Hi👍!', '', 'unavailable'])
    await page.evaluate((url) => {
      document.body.insertAdjacentHTML(
        'beforeend',
        '<div class="chat-line__message"><span data-a-target="chat-line-message-body"><img class="chat-line__message--emote" alt="TwoFrames" src="' +
          url +
          '"></span></div>',
      )
    }, animatedUrl)
    const animated = page.locator('quiet-overlay #feed [aria-label="TwoFrames"]')
    await animated.waitFor({ timeout: 2000 })
    const frame = await animated.screenshot()
    let changes = false
    for (let i = 0; i < 8 && !changes; i++) {
      await page.waitForTimeout(55)
      changes = !frame.equals(await animated.screenshot())
    }
    assert.ok(changes, 'the displayed emote must change frames')
    // Routing disables cache. Both elements must reference the same CDN resource.
    assert.equal(await animated.getAttribute('src'), animatedUrl)
    assert.equal(await animated.getAttribute('referrerpolicy'), 'no-referrer')
    assert.ok(downloads >= 1 && downloads <= 2)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.evaluate(() => {
      const emote = document.querySelector('img[alt="TwoFrames"]')
      const row = emote.closest('.chat-line__message').cloneNode(true)
      row.querySelector('img').alt = 'Still'
      document.body.append(row)
    })
    await page.locator('quiet-overlay #feed canvas[aria-label="Still"]').waitFor()
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('https://www.youtube.com/watch?v=video')
    const addLive = async (id, value) =>
      page
        .frameLocator('iframe')
        .locator('yt-live-chat-app')
        .evaluate(
          (app, [id, value]) => {
            const row = document.createElement('yt-live-chat-text-message-renderer')
            row.id = id
            app.append(row)
            setTimeout(() => {
              row.innerHTML = '<span id="message">' + value + '</span>'
            }, 30)
          },
          [id, value],
        )
    await pauseVideo()
    const addRegular = () =>
      page.evaluate(() => {
        document
          .querySelector('ytd-comments')
          .insertAdjacentHTML(
            'beforeend',
            '<ytd-comment-view-model><span id="content-text">Regular comment</span></ytd-comment-view-model>',
          )
      })
    await addRegular()
    await page.waitForTimeout(500)
    assert.equal(await page.locator('quiet-overlay').count(), 0)
    await page.evaluate(() =>
      document.body.insertAdjacentHTML(
        'beforeend',
        '<iframe id="chatframe" src="/live_chat?v=video"></iframe>',
      ),
    )
    await expectQuiet()
    await addRegular()
    await expectQuiet()
    await addLive('first', 'Fresh ' + emoji + '0👍')
    await messages.first().waitFor()
    await checkEmoji(messages.first())
    assert.equal(await messages.first().innerText(), 'Fresh 0👍')
    assert.equal(await messages.first().evaluate((el) => el.getAnimations().length), 0)
    const first = await messages.first().boundingBox()
    await addLive('second', 'Second')
    await messages.nth(1).waitFor()
    assert.deepEqual(await messages.first().boundingBox(), first)
    assert.equal(
      await messages.first().evaluate((el) => getComputedStyle(el).pointerEvents),
      'none',
    )
    await page.mouse.move(400, 250)
    const toggle = page.locator('quiet-overlay #toggle')
    const layout = page.locator('quiet-overlay #layout')
    const finish = page.locator('quiet-overlay #done')
    const opacity = () => toggle.evaluate((el) => getComputedStyle(el).opacity)
    await page.waitForTimeout(850)
    assert.equal(await opacity(), '0', 'hide promptly when the pointer is still')
    await page.mouse.move(430, 250)
    await toggle.hover()
    await page.waitForTimeout(850)
    assert.equal(await opacity(), '1', 'remain available under the pointer')
    await toggle.click()
    await page.mouse.move(400, 250)
    await page.waitForTimeout(850)
    assert.equal(await finish.evaluate((el) => getComputedStyle(el).opacity), '1')
    assert.equal(await page.locator('quiet-overlay .grip:visible').count(), 0)
    assert.ok(await page.locator('quiet-overlay #settings').isVisible())
    for (const selector of ['#toggle', '#layout', 'section', '#reset', '#hide']) {
      const color = await page
        .locator('quiet-overlay ' + selector)
        .evaluate((el) => getComputedStyle(el).backgroundColor)
      assert.match(color, /^rgba\(.*, 0\.\d+\)$/)
    }
    const density = page.locator('quiet-overlay #densityLevel')
    assert.ok(await density.isHidden())
    const design = page.locator('quiet-overlay #design-toggle')
    const basic = page.locator('quiet-overlay #basic-toggle')
    assert.ok(await page.locator('quiet-overlay #basic #modes').isVisible())
    assert.ok(await page.locator('quiet-overlay #basic #wrap').isVisible())
    assert.ok(await page.locator('quiet-overlay #highlights').isHidden())
    assert.ok(await basic.isHidden())
    assert.equal(await basic.getAttribute('aria-label'), labels.back)
    const checkFields = async () => {
      const groups = page.locator('quiet-overlay .group:visible')
      const distances = await groups.evaluateAll((items) =>
        items.map((group) => {
          const box = group.getBoundingClientRect()
          const border = parseFloat(getComputedStyle(group).borderTopWidth)
          const first = group.querySelector('.icon-button, .preview, input, .navigation')
          const last = [...group.querySelectorAll('.choices, input, .navigation')].at(-1)
          let top = first.getBoundingClientRect().top
          if (first.type === 'range') {
            // Measure the line box, since glyph bounds vary with font rendering.
            const row = first.parentElement
            const range = document.createRange()
            range.selectNodeContents(row.firstChild)
            const text = range.getBoundingClientRect()
            top = text.top + (text.height - parseFloat(getComputedStyle(row).lineHeight)) / 2
          }
          const end = last.getBoundingClientRect()
          const bottom =
            last.type === 'range'
              ? end.y +
                end.height / 2 +
                parseFloat(getComputedStyle(last).getPropertyValue('--thumb')) / 2
              : end.bottom
          return [top - box.top - border, box.bottom - bottom]
        }),
      )
      for (const [index, [start, end]] of distances.entries()) {
        if (index > 0) assert.ok(Math.abs(start - 14) < 1, 'Gap above controls: ' + start)
        if (index < distances.length - 1)
          assert.ok(Math.abs(end - 14) < 1, 'Gap below controls: ' + end)
      }
      const controls = page.locator(
        'quiet-overlay #settings :is(input[type=checkbox], input[type=color]):visible',
      )
      assert.ok((await controls.count()) > 0)
      for (const dimensions of await controls.evaluateAll((inputs) =>
        inputs.map((input) => [input.parentElement.offsetHeight, input.offsetHeight]),
      )) {
        assert.deepEqual(dimensions, [28, 18])
      }
      const sliders = page.locator('quiet-overlay input[type=range]:visible')
      assert.ok((await sliders.count()) > 0)
      assert.ok(
        await sliders.evaluateAll((inputs) =>
          inputs.every(
            (input) =>
              input.clientWidth === input.parentElement.clientWidth &&
              input.clientHeight >= 24 &&
              input.parentElement.offsetHeight === 44 &&
              input.parentElement.parentElement.classList.contains('field-stack'),
          ),
        ),
      )
    }
    await checkFields()
    assert.equal(await page.locator('quiet-overlay #count').count(), 0)
    for (const id of ['fontLevel', 'densityLevel']) {
      const input = page.locator('quiet-overlay #' + id)
      assert.equal(await input.inputValue(), '5')
      assert.equal(await input.evaluate((el) => el.parentElement.childElementCount), 1)
    }
    assert.equal(await page.locator('quiet-overlay #alpha + output').textContent(), '80%')
    await design.click()
    assert.ok(await basic.isVisible())
    assert.ok(await page.locator('quiet-overlay #design #highlights').isVisible())
    assert.ok(await page.locator('quiet-overlay #wrap').isHidden())
    assert.ok(await design.isHidden())
    assert.ok(await page.locator('quiet-overlay #modes').isHidden())
    await checkFields()
    assert.equal(await page.locator('quiet-overlay #design h3:visible').count(), 0)
    const designRows = page.locator('quiet-overlay #design label')
    assert.deepEqual(
      await designRows.evaluateAll((rows) =>
        rows
          .filter((row) => getComputedStyle(row).borderTopWidth !== '0px')
          .map((row) => row.textContent),
      ),
      [],
    )
    const presets = page.locator('quiet-overlay #presets button')
    assert.equal(await presets.count(), 6)
    const bold = page.locator('quiet-overlay #bold')
    assert.ok(await bold.isChecked())
    assert.equal(await messages.first().evaluate((el) => getComputedStyle(el).fontWeight), '700')
    const memberBorder = page.locator('quiet-overlay #memberBorder')
    const superChatColor = page.locator('quiet-overlay #superChatColor')
    assert.ok(await memberBorder.isChecked())
    for (const name of ['sakura', 'standard', 'textOnly', 'milk', 'sakura', 'cinema']) {
      const choice = presets.getByText(labels[name], { exact: true })
      await choice.click()
      const enabled = name !== 'sakura' && name !== 'textOnly'
      assert.equal(await memberBorder.isChecked(), enabled, name)
      assert.equal(await superChatColor.isChecked(), enabled, name)
      assert.equal(await choice.getAttribute('aria-pressed'), 'true')
    }
    const textOnly = presets.getByText(labels.textOnly)
    await textOnly.click()
    assert.equal(await textOnly.getAttribute('aria-pressed'), 'true')
    assert.equal(await memberBorder.isChecked(), false)
    assert.equal(await superChatColor.isChecked(), false)
    await superChatColor.check()
    assert.equal(await textOnly.getAttribute('aria-pressed'), 'false')
    await superChatColor.uncheck()
    assert.equal(await textOnly.getAttribute('aria-pressed'), 'true')
    await memberBorder.check()
    assert.equal(await textOnly.getAttribute('aria-pressed'), 'false')
    await memberBorder.uncheck()
    assert.equal(await textOnly.getAttribute('aria-pressed'), 'true')
    const mint = presets.getByText(labels.mint)
    await mint.click()
    assert.equal(await mint.getAttribute('aria-pressed'), 'true')
    assert.ok(await memberBorder.isChecked())
    assert.ok(await superChatColor.isChecked())
    assert.equal(await bold.isChecked(), false)
    const ink = page.locator('quiet-overlay #ink')
    assert.equal(
      await messages.first().evaluate((el) => getComputedStyle(el).color),
      'rgb(164, 255, 222)',
    )
    await ink.fill('#ff3388')
    await page.locator('quiet-overlay #paper').fill('#224466')
    await bold.check()
    await page.locator('quiet-overlay #shadow').check()
    assert.equal(await messages.first().evaluate((el) => getComputedStyle(el).fontWeight), '700')
    assert.notEqual(
      await messages.first().evaluate((el) => getComputedStyle(el).textShadow),
      'none',
    )
    await page.locator('quiet-overlay #density').press('Home')
    await page.locator('quiet-overlay #radius').press('Home')
    assert.equal(await page.locator('quiet-overlay #presets [aria-pressed=true]').count(), 0)
    assert.deepEqual(
      await messages.first().evaluate((el) => {
        const css = getComputedStyle(el)
        return [css.color, css.backgroundColor, css.borderRadius]
      }),
      ['rgb(255, 51, 136)', 'rgba(34, 68, 102, 0)', '0px'],
    )
    assert.equal(
      await presets.evaluateAll(
        (items) => new Set(items.map((el) => getComputedStyle(el).borderRadius)).size,
      ),
      1,
    )
    await basic.click()
    const player = page.locator('#movie_player')
    for (const width of [960, 640, 400]) {
      await player.evaluate((el, w) => {
        el.style.width = w + 'px'
      }, width)
      const frame = await player.boundingBox()
      const panel = await page.locator('quiet-overlay section').boundingBox()
      const done = await finish.boundingBox()
      const gap = panel.y - done.y - done.height
      assert.ok(gap >= 0 && gap <= 12, 'Open directly below the settings button')
      assert.ok(Math.abs(panel.x + panel.width - done.x - done.width) < 1)
      assert.ok(Math.abs(frame.x + frame.width - done.x - done.width - 12) < 1)
      assert.ok(panel.width <= 280 && panel.x >= frame.x)
      assert.ok(panel.y + panel.height <= frame.y + frame.height - 52)
    }
    const moreButton = page.locator('quiet-overlay #more')
    const resetMenu = page.locator('quiet-overlay #reset-menu')
    const resetButton = page.locator('quiet-overlay #reset')
    for (const [width, height] of [
      [960, 540],
      [220, 180],
      [255, 140],
      [254, 140],
      [250, 140],
      [249, 140],
      [220, 124],
    ]) {
      await player.evaluate((el, size) => Object.assign(el.style, size), {
        width: width + 'px',
        height: height + 'px',
      })
      await moreButton.click()
      const trigger = await moreButton.boundingBox()
      const menuBox = await resetMenu.boundingBox()
      const action = await resetButton.boundingBox()
      const panelBox = await page.locator('quiet-overlay #settings').boundingBox()
      assert.ok(menuBox.y + menuBox.height <= panelBox.y + panelBox.height)
      assert.ok(
        menuBox.x + menuBox.width <= trigger.x || menuBox.y >= trigger.y + trigger.height,
        'Menu overlaps trigger at ' + width,
      )
      assert.ok(
        await resetMenu.evaluate((el) => el.scrollWidth === el.clientWidth),
        'Menu overflow at ' + width,
      )
      assert.ok(action.y >= menuBox.y && action.y + action.height <= menuBox.y + menuBox.height)
      await moreButton.click()
      assert.ok(await resetMenu.isHidden())
    }
    await moreButton.click()
    await resetButton.focus()
    await page.keyboard.press('Tab')
    assert.ok(await resetMenu.isHidden())
    await design.click()
    assert.ok(
      (await page.locator('quiet-overlay #design').boundingBox()).height >=
        (await basic.boundingBox()).height,
    )
    await basic.click()
    await player.evaluate((el) => {
      el.style.width = '400px'
      el.style.height = '225px'
    })
    const panel = page.locator('quiet-overlay #basic')
    assert.ok(
      await panel.evaluate(
        (el) => el.scrollWidth === el.clientWidth && el.scrollHeight > el.clientHeight,
      ),
    )
    await design.click()
    assert.ok(
      await page
        .locator('quiet-overlay #design')
        .evaluate((el) => el.scrollWidth === el.clientWidth),
    )
    await page.locator('quiet-overlay #radius').scrollIntoViewIfNeeded()
    await basic.click()
    await player.evaluate((el) => {
      el.style.height = '540px'
    })
    const scroll = page.locator('quiet-overlay #scroll')
    const popup = page.locator('quiet-overlay #popup')
    assert.equal(await popup.getAttribute('aria-pressed'), 'true')
    await scroll.click()
    await checkFields()
    assert.ok(await density.isVisible())
    assert.ok(await panel.evaluate((el) => el.scrollHeight === el.clientHeight))
    const settingsDone = await finish.boundingBox()
    await finish.click()
    await layout.click()
    assert.deepEqual(await finish.boundingBox(), settingsDone)
    assert.equal(await page.locator('quiet-overlay section').isHidden(), true)
    await page.locator('#top-left').click({ trial: true })
    await player.evaluate((el) => {
      el.style.width = '960px'
    })
    const box = page.locator('#box')
    const beginDrag = async (locator, x, y) => {
      const r = await locator.boundingBox()
      await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2)
      await page.mouse.down()
      await page.mouse.move(x, y, { steps: 8 })
    }
    const settleBox = () =>
      box.evaluate(async (el) => {
        await Promise.all(el.getAnimations().map((a) => a.finished))
        await new Promise(requestAnimationFrame)
      })
    const checkMotion = async () => {
      const widths = await box.evaluate((el) => {
        const [a] = el.getAnimations()
        if (!a) return []
        a.pause()
        const samples = [0, 0.5, 1].map((fraction) => {
          a.currentTime = a.effect.getTiming().duration * fraction
          return el.getBoundingClientRect().width
        })
        a.finish()
        return samples
      })
      assert.equal(widths.length, 3)
      const [start, middle, end] = widths
      assert.ok(middle > Math.min(start, end) && middle < Math.max(start, end))
      await settleBox()
    }
    const drag = async (locator, x, y) => {
      await beginDrag(locator, x, y)
      await page.mouse.up()
      await settleBox()
    }
    const presetsById = new Map()
    for (const id of [0, 1, 2, 3, 5, 6, 7, 8]) {
      await beginDrag(
        box,
        8 + 960 * (0.13 + 0.37 * (id % 3)),
        8 + 540 * (0.14 + 0.34 * Math.floor(id / 3)),
      )
      await settleBox()
      const preview = await box.boundingBox()
      await page.mouse.up()
      assert.deepEqual(await box.boundingBox(), preview)
      presetsById.set(id, preview)
      const playerRect = await player.boundingBox()
      assert.ok(
        Math.abs(preview.x - playerRect.x - 12 - ((936 - preview.width) * (id % 3)) / 2) < 1,
      )
      assert.ok(
        Math.abs(
          preview.y - playerRect.y - 12 - ((516 - preview.height) * Math.floor(id / 3)) / 2,
        ) < 1,
      )
      const popupDefault = id === 1 || id === 7
      assert.equal(await (popupDefault ? popup : scroll).getAttribute('aria-pressed'), 'true')
      assert.equal(await density.evaluate((el) => el.closest('label').hidden), popupDefault)
      const grips = page.locator('quiet-overlay .grip:visible')
      assert.equal(await grips.count(), 8)
      const frameRect = await box.boundingBox()
      const upper = await page.locator('#top-right').boundingBox()
      assert.ok(Math.abs(upper.y + 13 - frameRect.y - 3) < 1)
      assert.ok(Math.abs(upper.x + 13 - frameRect.x - frameRect.width + 3) < 1)
      const other = page.locator(
        { 1: '#bottom-left', 3: '#top-right', 5: '#top-left', 7: '#top-left' }[id] ?? '#top-left',
      )
      const middle = [1, 3, 5, 7].includes(id)

      if (middle) {
        const full = await box.boundingBox()
        const grip = await other.boundingBox()
        const horizontal = id === 1 || id === 7
        if (horizontal) assert.equal(full.width, 768)
        else {
          assert.equal(full.height, 405)
          assert.ok(Math.abs(full.width - 960 * 0.3) < 1)
        }
        await drag(other, grip.x + 13 + (id === 3 ? -32 : 32), grip.y + 13 + (horizontal ? 0 : 20))
        const smaller = await box.boundingBox()
        assert.ok(Math.abs(smaller.width - full.width + 32) < 1)
        assert.ok(Math.abs(smaller.height - full.height + (horizontal ? 0 : 20)) < 1)
        assert.ok(Math.abs(smaller.x - full.x - (id === 3 ? 0 : 32)) < 1)
        assert.ok(Math.abs(smaller.y - full.y - (horizontal ? 0 : 20)) < 1)
        await drag(
          box,
          8 + 960 * (0.13 + 0.37 * (id % 3)),
          8 + 540 * (0.14 + 0.34 * Math.floor(id / 3)),
        )
        assert.deepEqual(await box.boundingBox(), full)
      }
      if (id >= 6) {
        const frame = await player.boundingBox()
        const area = await box.boundingBox()
        assert.ok(Math.abs(frame.y + frame.height - area.y - area.height - 12) < 1)
      }
    }
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await beginDrag(box, 488, 84)
    assert.equal(await box.evaluate((el) => el.getAnimations().length), 0)
    assert.deepEqual(await box.boundingBox(), presetsById.get(1))
    await page.mouse.move(840, 450)
    await page.mouse.up()
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.keyboard.down('Alt')
    await drag(box, 488, 451)
    await page.keyboard.up('Alt')
    assert.ok(await density.evaluate((el) => !el.closest('label').hidden))
    const startFree = await box.boundingBox()
    await beginDrag(box, 488, 84)
    await checkMotion()
    assert.deepEqual(await box.boundingBox(), presetsById.get(1))
    await page.mouse.move(430, 250)
    await checkMotion()
    assert.equal((await box.boundingBox()).width, startFree.width)
    await page.mouse.up()
    const moved = await box.boundingBox()
    assert.ok(Math.abs(moved.x + moved.width / 2 - 430) < 1)
    assert.ok(Math.abs(moved.y + moved.height / 2 - 250) < 1)
    await drag(
      page.locator('#bottom-right'),
      moved.x + moved.width + 20,
      moved.y + moved.height + 20,
    )
    const resized = await box.boundingBox()
    const edge = await page.locator('#right').boundingBox()
    await drag(page.locator('#right'), edge.x + 33, edge.y + 28)
    const custom = await box.boundingBox()
    assert.equal(custom.height, resized.height)
    assert.equal(custom.width, resized.width + 20)
    assert.ok(custom.width > moved.width && custom.height > moved.height)
    const restoredPage = await context.newPage()
    await restoredPage.goto('https://www.youtube.com/channel/live')
    await restoredPage.waitForSelector('#box', { timeout: 5000 })
    assert.deepEqual(await restoredPage.locator('#box').boundingBox(), custom)
    await restoredPage.close()
    await page.bringToFront()
    await drag(box, 840, 450)
    assert.deepEqual(await box.boundingBox(), presetsById.get(8))
    await burst('youtube', 5, 5)
    const before = await box.boundingBox()
    await messages.nth(4).waitFor()
    const oldest = await messages.first().innerText()
    await addLive('last', 'Last')
    await page.waitForFunction(
      (value) =>
        document.querySelector('quiet-overlay').shadowRoot.querySelector('.msg').innerText !==
        value,
      oldest,
    )
    assert.equal(await messages.count(), 5)
    assert.deepEqual(
      await messages.evaluateAll((items) => items.map((el) => getComputedStyle(el).opacity)),
      ['1', '1', '1', '1', '1'],
      'corner rows should use only the configured feed opacity',
    )
    const cdp = await context.newCDPSession(page)
    await cdp.send('Performance.enable')
    const layouts = async () =>
      (await cdp.send('Performance.getMetrics')).metrics.find((m) => m.name === 'LayoutCount').value
    const startLayouts = await layouts()
    await page.waitForTimeout(550)
    const during = (await layouts()) - startLayouts
    assert.ok(during <= 2, 'scroll triggered ' + during + ' layouts')
    await cdp.detach()
    const tops = await messages.evaluateAll((items) =>
      items.map((el) => el.getBoundingClientRect().top),
    )
    assert.ok(tops[0] < tops[1] && tops[1] < tops[2])
    await drag(page.locator('#top-left'), before.x - 60, before.y - 30)
    const after = await box.boundingBox()
    assert.ok(
      after.width > before.width && Math.abs(before.x + before.width - after.x - after.width) < 1,
    )
    await finish.click()
    await toggle.click()
    assert.ok(await density.isVisible())
    await density.press('End')
    await finish.click()
    await layout.click()
    await drag(box, 130, 270)
    assert.deepEqual(await box.boundingBox(), presetsById.get(3))
    assert.equal(await density.inputValue(), '10')
    assert.equal(await messages.first().evaluate((el) => getComputedStyle(el).paddingTop), '1px')
    await drag(box, 840, 450)
    assert.deepEqual(await box.boundingBox(), presetsById.get(8))
    await finish.click()
    await toggle.click()
    assert.equal(await messages.first().evaluate((el) => getComputedStyle(el).paddingTop), '1px')
    for (const id of ['fontLevel', 'alpha']) await page.locator('quiet-overlay #' + id).press('End')
    await page.goto('https://www.youtube.com/channel/live')
    await page.waitForSelector('#box')
    assert.deepEqual(await box.boundingBox(), presetsById.get(8))
    assert.equal(
      await page.locator('#feed').evaluate((el) => getComputedStyle(el).fontSize),
      '20.25px',
    )
    assert.equal(await page.locator('#feed').evaluate((el) => getComputedStyle(el).opacity), '1')
    await page.mouse.move(400, 250)
    await page.locator('#toggle').click()
    assert.equal(await ink.inputValue(), '#ff3388')
    assert.equal(await density.inputValue(), '10')
    const reset = page.locator('quiet-overlay #reset')
    const resetPanel = page.locator('quiet-overlay #settings')
    const beforeReset = await resetPanel.boundingBox()
    const more = page.locator('quiet-overlay #more')
    assert.ok(await reset.isHidden())
    await more.click()
    const menu = page.locator('quiet-overlay #reset-menu')
    assert.deepEqual(await resetPanel.boundingBox(), beforeReset)
    await page.keyboard.press('Escape')
    assert.ok(await menu.isHidden())
    assert.equal(await ink.inputValue(), '#ff3388')
    await more.click()
    await finish.click()
    await toggle.click()
    assert.ok(await menu.isHidden())
    assert.equal(await density.inputValue(), '10')
    await more.click()
    await reset.click()
    assert.ok(await menu.isHidden())
    assert.equal(await ink.inputValue(), '#ffffff')
    assert.deepEqual(await box.boundingBox(), presetsById.get(8))
    await page.reload()
    await page.waitForSelector('#box')
    assert.deepEqual(await box.boundingBox(), presetsById.get(8))
    await player.hover()
    await page.mouse.move(850, 60, { steps: 5 })
    await layout.click()
    await drag(box, 488, 451)
    assert.deepEqual(await box.boundingBox(), presetsById.get(7))
    assert.equal(await popup.getAttribute('aria-pressed'), 'true')
    await page.goto('https://www.youtube.com/channel/live')
    await expectQuiet()
    await pauseVideo()
    await page.mouse.move(410, 240)
    await enableButton.click()
    await addLive('off', 'Disabled live')
    await page.evaluate(() =>
      document.body.insertAdjacentHTML(
        'beforeend',
        '<ytd-comments><ytd-comment-view-model><span id="content-text">Disabled comment</span></ytd-comment-view-model></ytd-comments>',
      ),
    )
    await page.waitForTimeout(100)
    await enableButton.click()
    await page.waitForTimeout(400)
    assert.equal(await messages.count(), 0)
    await addLive('b', 'Fresh live' + emoji)
    await messages.first().waitFor()
    await checkEmoji(messages.first())
    assert.equal(await messages.first().innerText(), 'Fresh live')
    const shadow = await messages.first().evaluate((el) => getComputedStyle(el).textShadow)
    assert.ok(shadow.includes('0px 0px 2px') && shadow.includes('0px 1px 3px'))
    const loaded = page.waitForEvent('framenavigated', (frame) =>
      frame.url().includes('/live_chat'),
    )
    await page.locator('iframe').evaluate((frame) => frame.contentWindow.location.reload())
    await loaded
    await page.frameLocator('iframe').locator('yt-live-chat-app').waitFor({ state: 'attached' })
    await page.waitForTimeout(150)
    await addLive('b', 'Duplicate')
    await addLive('c', 'After reload')
    await messages.filter({ hasText: 'After reload' }).waitFor()
    assert.deepEqual(await messages.allTextContents(), ['Fresh live', 'After reload'])
    async function burst(site, count, limit) {
      const result = await page.evaluate(
        async ({ site, count }) => {
          const doc = document.querySelector('iframe')?.contentDocument ?? document
          const feed = document.querySelector('quiet-overlay').shadowRoot.querySelector('#feed')
          const wrapper = doc.createElement('div')
          wrapper.innerHTML = Array.from({ length: count }, (_, i) =>
            site === 'youtube'
              ? `<yt-live-chat-text-message-renderer id="burst${i}"><span id="message">B${i}</span></yt-live-chat-text-message-renderer>`
              : `<div class="chat-line__message"><span data-a-target="chat-message-text">B${i}</span></div>`,
          ).join('')
          const displayed = []
          const start = performance.now()
          const seen = new WeakSet(feed.children)
          doc.body.append(wrapper)
          while (displayed.length < count && performance.now() - start < 4500) {
            await new Promise(requestAnimationFrame)
            for (const el of feed.children) {
              if (seen.has(el) || !/^B\d+$/.test(el.textContent)) continue
              seen.add(el)
              displayed.push(el.textContent)
            }
          }
          return {
            displayed,
            rows: Array.from(feed.children, (el) => el.textContent),
            clipped:
              feed.lastElementChild.getBoundingClientRect().bottom >
              feed.parentElement.getBoundingClientRect().bottom,
          }
        },
        { site, count },
      )
      assert.deepEqual(
        result.displayed,
        Array.from({ length: count }, (_, i) => 'B' + i),
      )
      if (limit === undefined) {
        assert.ok(result.rows.length > 20)
        assert.ok(result.rows.length < count)
        limit = result.rows.length
      }
      assert.deepEqual(
        result.rows,
        Array.from({ length: limit }, (_, i) => 'B' + (count - limit + i)),
      )
      assert.equal(result.clipped, false)
    }
    await burst('youtube', 100)
    await page.evaluate(() => history.pushState({}, '', '/watch?v=other'))
    await page.locator('quiet-overlay').waitFor({ state: 'detached' })
    await addLive('d', 'Old video')
    await page.locator('iframe').evaluate((frame) => {
      const replacement = document.createElement('iframe')
      replacement.src = '/live_chat?v=other'
      frame.replaceWith(replacement)
    })
    await expectQuiet()
    assert.equal(await layout.getAttribute('title'), labels.hint.replace('$1', labels.youtubeChat))
    await addLive('b', emoji + emoji)
    await messages.first().waitFor()
    await checkEmoji(messages.first())
    assert.equal(await messages.first().locator('canvas').count(), 2)
    const gap = await emojiGap(messages.first())
    assert.ok(Math.abs(gap - 0.2) < 0.01, `YouTube emoji gap: ${gap}em`)
    await page.evaluate(() => {
      const player = document.querySelector('#movie_player')
      const replacement = player.cloneNode(false)
      replacement.append(document.createElement('video'))
      player.remove()
      setTimeout(() => document.body.append(replacement), 100)
    })
    await page.waitForTimeout(200)
    await expectQuiet()
    await pauseVideo()
    await page.locator('quiet-overlay #feed').evaluate((feed) => {
      const observer = new MutationObserver(() => {
        observer.disconnect()
        const el = feed.lastElementChild
        window.popupEntry = [el.getAnimations().length, getComputedStyle(el).opacity]
      })
      observer.observe(feed, { childList: true })
    })
    await addLive('e', 'Replaced player')
    await messages.first().waitFor()
    assert.equal(await messages.first().innerText(), 'Replaced player')
    assert.deepEqual(await page.evaluate(() => window.popupEntry), [0, '1'])
    const exit = await messages.first().evaluate(
      (el) =>
        new Promise((resolve) => {
          const observer = new MutationObserver(() => {
            if (el.parentElement?.id === 'feed') return
            observer.disconnect()
            const effect = el.getAnimations()[0]?.effect
            resolve([effect?.getTiming().duration, effect?.getKeyframes().map((k) => k.opacity)])
          })
          observer.observe(el.parentElement, { childList: true })
        }),
    )
    assert.ok(await page.locator('video').evaluate((video) => video.paused && !video.ended))
    assert.deepEqual(exit, [80, ['1', '0']])
    await page.locator('quiet-overlay #exits .msg').waitFor({ state: 'detached' })
    assert.equal(await messages.count(), 0)
    await page.goto('https://www.twitch.tv/test')
    await expectQuiet()
    await pauseVideo()
    await page.evaluate(() => {
      const list = document.createElement('section')
      document.querySelector('.chat-line__message').replaceWith(list)
      list.innerHTML =
        '<div class="chat-line__message"><span data-a-target="chat-message-text">New Twitch<img alt="!"></span></div>'
    })
    await messages.first().waitFor()
    assert.equal(await messages.first().innerText(), 'New Twitch!')
    await page.mouse.move(400, 250)
    await layout.click()
    assert.equal(await popup.getAttribute('aria-pressed'), 'true')
    await drag(box, 130, 270)
    assert.equal(await scroll.getAttribute('aria-pressed'), 'true')
    assert.deepEqual(await box.boundingBox(), presetsById.get(3))
    const side = await player.boundingBox()
    await drag(page.locator('#top'), side.x + 165, side.y + 1)
    await drag(page.locator('#bottom-right'), 320, side.y + side.height - 1)
    const expanded = await box.boundingBox()
    assert.ok(Math.abs(side.y + side.height - expanded.y - expanded.height - 12) < 1)
    await finish.click()
    await toggle.click()
    await burst('twitch', 100, 14)
    await density.press('Home')
    assert.equal(await messages.count(), 10)
    const rowStyle = () =>
      messages.evaluateAll(([a, b]) => [
        getComputedStyle(a).fontSize,
        getComputedStyle(a).paddingTop,
        b.getBoundingClientRect().top - a.getBoundingClientRect().bottom,
      ])
    const previewFont = () =>
      page.locator('quiet-overlay #sample').evaluate((el) => getComputedStyle(el).fontSize)
    assert.equal(await previewFont(), '16px')
    assert.deepEqual(await rowStyle(), ['13.5px', '9px', 11])
    await density.press('End')
    await burst('twitch', 100, 20)
    assert.deepEqual(await rowStyle(), ['13.5px', '1px', 3])
    await density.fill('5')
    assert.deepEqual(await rowStyle(), ['13.5px', '5px', 7])
    assert.equal(await messages.count(), 14)
    assert.ok(
      await messages.evaluateAll((items) =>
        items.every((el) => getComputedStyle(el).opacity === '1'),
      ),
    )
    assert.equal(await page.locator('#feed').evaluate((el) => getComputedStyle(el).opacity), '0.8')
    await player.evaluate((el) => {
      el.style.height = '1080px'
    })
    await page.waitForFunction(
      () =>
        document.querySelector('quiet-overlay').shadowRoot.querySelector('#feed').clientHeight >
        1000,
    )
    assert.deepEqual(await rowStyle(), ['27px', '5px', 7])
    assert.equal(await previewFont(), '16px')
    await burst('twitch', 100, 18)
    await page.waitForTimeout(15500)
    assert.equal(await messages.count(), 18)
    await page.evaluate(() =>
      document.body.insertAdjacentHTML(
        'beforeend',
        '<div class="chat-line__message"><span data-a-target="chat-message-text">Newest</span></div>',
      ),
    )
    await messages.filter({ hasText: 'Newest' }).waitFor()
    assert.equal(await messages.count(), 18)
    assert.deepEqual(await messages.allTextContents(), [
      ...Array.from({ length: 17 }, (_, i) => 'B' + (83 + i)),
      'Newest',
    ])
    await density.press('End')
    await page.reload()
    await page.waitForSelector('#box')
    assert.deepEqual(await box.boundingBox(), expanded)
    assert.equal(await density.inputValue(), '10')
    await page.mouse.move(430, 200, { steps: 5 })
    await page.mouse.move(850, 60, { steps: 5 })
    await toggle.click()
    await page.locator('quiet-overlay #more').click()
    await page.locator('quiet-overlay #reset').click()
    assert.equal(await density.inputValue(), '5')
    assert.deepEqual(await box.boundingBox(), expanded)
    assert.ok(await density.isVisible())
    console.log('Chrome passed', context.browser()?.version(), dirs)
  } finally {
    await context.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
