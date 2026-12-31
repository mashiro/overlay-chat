const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const path = require('node:path')
const hyperchat = process.env.HYPERCHAT
const dirs = [path.resolve(__dirname, '../.output/chrome-mv3'), hyperchat].filter(Boolean).join(',')

async function run() {
  const context = await chromium.launchPersistentContext('', {
    executablePath: process.env.CHROME,
    headless: false,
    args: ['--mute-audio', '--load-extension=' + dirs, '--disable-extensions-except=' + dirs],
  })
  try {
    const page = await context.newPage()
    page.setDefaultTimeout(7000)
    await context.route('**/*', (route) => {
      const url = new URL(route.request().url())
      if (url.protocol === 'chrome-extension:') return route.continue()
      let body = '<body></body>'
      if (url.pathname === '/watch')
        body =
          '<div style="position:relative;width:960px;height:540px" id="movie_player"><video></video></div><iframe id="chatframe" src="/live_chat?v=test"></iframe>'
      if (url.pathname === '/live_chat')
        body =
          '<script>window.ytcfg={data_:{},get(){},set(){}}</script><yt-live-chat-app><div id="primary-content"><div id="chat"><div id="item-list"></div></div></div></yt-live-chat-app>'
      if (!hyperchat && url.pathname === '/embed/hyperchat_embed')
        body = '<div class="hyperchat-root"><div class="content"></div></div>'
      return route.fulfill({ contentType: 'text/html', body })
    })
    await page.goto('https://www.youtube.com/watch?v=test')
    const outer = page.frameLocator('#chatframe')
    const inner = outer.frameLocator('#hyperchat')
    const root = inner.locator('.hyperchat-root .content')
    const rows = page.locator('quiet-overlay #feed .msg')
    await page.waitForSelector('quiet-overlay')
    if (!hyperchat)
      await outer.locator('#item-list').evaluate((list) => {
        list.outerHTML =
          '<iframe id="hyperchat" src="/embed/hyperchat_embed?tabid=1&frameid=2"></iframe>'
      })
    await root.waitFor({ state: 'attached' })
    const kinds = ['TextMessage', 'PaidMessage', 'MembershipItem']
    const extra = [
      'PaidSticker',
      'MembershipItem',
      'SponsorshipsGiftPurchaseAnnouncement',
      'SponsorshipsGiftRedemptionAnnouncement',
      'PaidMessage',
    ]
    if (hyperchat) {
      // Supply a synthetic chat chunk to the installed injector. HyperChat renders the actual DOM.
      await inner.getByText('HyperChat by LiveTL').waitFor({ state: 'attached' })
      await outer.locator('body').evaluate(
        (body, kinds) => {
          const actions = kinds.map((kind, i) => {
            const item = {
              id: 'message' + i,
              authorName: { simpleText: 'Author' },
              authorExternalChannelId: 'channel',
              timestampUsec: String(Date.now() * 1000),
              message: {
                runs: [
                  { text: kind },
                  {
                    emoji: {
                      emojiId: ':wave:',
                      shortcuts: [':wave:'],
                      isCustomEmoji: true,
                      image: {
                        thumbnails: [
                          {
                            url: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==',
                          },
                        ],
                        accessibility: { accessibilityData: { label: 'wave' } },
                      },
                    },
                  },
                ],
              },
            }
            if (i === 0)
              item.authorBadges = [
                {
                  liveChatAuthorBadgeRenderer: {
                    customThumbnail: {
                      thumbnails: [
                        {
                          url: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==',
                        },
                      ],
                    },
                    tooltip: 'Member',
                    accessibility: { accessibilityData: { label: 'Member' } },
                  },
                },
              ]
            if (i === 1 || i === 7)
              Object.assign(item, {
                purchaseAmountText: { simpleText: '$5' },
                bodyBackgroundColor: 12345678,
                bodyTextColor: 12345678,
                authorNameTextColor: 12345678,
                headerBackgroundColor: 12345678,
                headerTextColor: 12345678,
              })
            if (i === 2 || i === 4)
              Object.assign(item, {
                headerPrimaryText: { runs: [{ text: 'Member' }] },
                headerSubtext: { runs: [{ text: 'Monthly' }] },
              })
            const image = {
              thumbnails: [
                { url: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==' },
              ],
              accessibility: { accessibilityData: { label: 'Happy' } },
            }
            if ([3, 4, 5, 7].includes(i)) delete item.message
            if (i === 3)
              Object.assign(item, {
                sticker: image,
                purchaseAmountText: { simpleText: '$3' },
                moneyChipBackgroundColor: 0xffffca28,
                moneyChipTextColor: 123,
                authorNameTextColor: 123,
              })
            if (i === 5)
              item.header = {
                liveChatSponsorshipsHeaderRenderer: {
                  primaryText: { runs: [{ text: 'Gifted 5' }] },
                  image,
                  authorName: item.authorName,
                  authorExternalChannelId: 'channel',
                },
              }
            return { addChatItemAction: { item: { ['liveChat' + kind + 'Renderer']: item } } }
          })
          const liveChatContinuation = {
            continuations: [{ timedContinuationData: { timeoutMs: 1000 } }],
            actions,
          }
          window.dispatchEvent(
            new CustomEvent('messageReceive', {
              detail: JSON.stringify({ continuationContents: { liveChatContinuation } }),
            }),
          )
        },
        [...kinds, ...extra],
      )
    } else {
      await root.evaluate((list, kinds) => {
        for (const text of kinds.reverse())
          list.insertAdjacentHTML(
            'afterbegin',
            '<div class="hover-highlight"><a>Author</a><span class="cursor-auto align-middle float-right">Member</span><span class="cursor-auto align-middle"><span>' +
              text +
              '</span></span></div>',
          )
      }, kinds)
    }
    await root.getByText('MembershipItem', { exact: true }).waitFor({ state: 'attached' })
    await rows.nth(2).waitFor()
    if (hyperchat) {
      await rows.filter({ hasText: '$5' }).waitFor()
      assert.deepEqual(await rows.allTextContents(), [
        ...kinds,
        '',
        'Member',
        'Gifted 5',
        extra[3],
        '$5',
      ])
      assert.equal(await rows.locator('canvas[aria-label=wave]').count(), 4)
      assert.equal(await rows.locator('canvas[aria-label=Happy]').count(), 1)
      assert.deepEqual(
        await rows.evaluateAll((items) =>
          items.map((el) => getComputedStyle(el).boxShadow.includes('rgb(52, 211, 153)')),
        ),
        [true, false, true, false, true, true, false, false],
      )
      for (const [index, color] of [
        [1, 'rgb(188, 97, 78)'],
        [3, 'rgb(255, 202, 40)'],
      ]) {
        assert.deepEqual(
          await rows.nth(index).evaluate((el) => {
            const style = getComputedStyle(el)
            return [style.boxShadow, style.backgroundColor]
          }),
          ['none', color],
        )
      }
    } else assert.deepEqual(await rows.allTextContents(), kinds)
    const native = (text) =>
      outer.locator('yt-live-chat-app').evaluate((app, text) => {
        app.insertAdjacentHTML(
          'beforeend',
          '<yt-live-chat-text-message-renderer><span id="message">' +
            text +
            '</span></yt-live-chat-text-message-renderer>',
        )
      }, text)
    await native('hidden duplicate')
    if (!hyperchat) {
      const reloaded = page.waitForEvent('framenavigated', (frame) =>
        frame.url().includes('/embed/hyperchat_embed'),
      )
      await outer.locator('#hyperchat').evaluate((frame) => frame.contentWindow.location.reload())
      await reloaded
      await root.waitFor({ state: 'attached' })
      await root.evaluate((list) =>
        list.insertAdjacentHTML(
          'beforeend',
          '<div class="hover-highlight"><span class="cursor-auto align-middle">Reloaded</span></div>',
        ),
      )
      await rows.filter({ hasText: 'Reloaded' }).waitFor()
    }
    await page.waitForTimeout(250)
    assert.equal(await rows.filter({ hasText: 'hidden duplicate' }).count(), 0)
    const toggle = page.locator('quiet-overlay #hide')
    const toggleChat = async () => {
      await page.locator('#movie_player').dispatchEvent('pointermove')
      await toggle.click()
    }
    await toggleChat()
    const insert = (text) =>
      root.evaluate((list, text) => {
        const row = document.createElement('div')
        row.className = 'hover-highlight'
        list.append(row)
        const body = document.createElement('span')
        body.className = 'cursor-auto align-middle'
        body.textContent = text
        row.append(body)
      }, text)
    await insert('While disabled')
    await toggleChat()
    await insert('Resumed')
    await rows.filter({ hasText: 'Resumed' }).waitFor()
    assert.deepEqual(await rows.allTextContents(), ['Resumed'])
    await outer.locator('#hyperchat').evaluate((frame) => frame.remove())
    await native('Back to native')
    await rows.filter({ hasText: 'Back to native' }).waitFor()
    assert.deepEqual(await rows.allTextContents(), ['Resumed', 'Back to native'])
    console.log('HyperChat passed', hyperchat ? 'installed extension' : 'DOM fixture')
  } finally {
    await context.close()
  }
}
run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
