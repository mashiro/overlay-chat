# Overlay Chat

Overlay Chat displays live chat over the video on YouTube and Twitch.

## Install from source

Build the extension from the repository root using Node.js 24 and pnpm 12.31.0.

```sh
pnpm install --frozen-lockfile
pnpm run build
```

1. Open `chrome://extensions` in Chrome and turn on **Developer mode**.
2. Click **Load unpacked** and select the `extension/` folder at the repository root.
3. Reload any open YouTube or Twitch tabs.

## Using the overlay

Open chat in the same tab as the video. The overlay starts empty and shows messages as they appear in chat, including during replays. On YouTube, it also works with [HyperChat](https://github.com/LiveTL/HyperChat).

Move the pointer over the video to reveal the controls in the upper right.

- Click the **speech bubble** to stop the overlay. This clears messages from the overlay and its queue while leaving the site’s chat open. Click it again to resume. The overlay turns back on when you switch videos, change streams, or reload the page.
- Click the four-way arrow to move or resize the overlay. Drag the frame to move it and use the green handles to resize it. Click **Done** to finish.
- Open **Chat settings** to choose **Pop-up** or **Scroll**, adjust font size and overall opacity, and toggle **Wrap long messages** (on by default). **Scroll** also lets you adjust row density.
- Choose **Design** to preview presets, customize text and background styles, and manage highlights for the current site.
- Click **Reset appearance** to restore the default appearance and highlights for the current site. This keeps the display mode, frame position, and size.

Drag near a target to preview the frame. Release to apply its default size and mode, even if you resized it last time. The top and bottom targets give you a wide pop-up area. The sides give you a tall scrolling column, and corners give you a smaller scrolling window.

Move away from the target or hold **Alt** (**Option** on Mac) to place the frame freely. Moving and resizing keep your selected mode. The extension saves the current frame and mode.

Font size and scroll density each range from 0 to 10 and default to 5. At level 5, the font size is 2.5% of the video player’s height. Resizing the player scales the text, while resizing the chat frame changes how many messages fit.

- **Pop-up** shows as many messages as fit without overlapping. Each message lasts about 10 seconds. When space runs out, the oldest messages disappear first.
- **Scroll** adds new messages at the bottom and pushes older messages up. Adjust **Spacing** to change the gap between rows.

### Limitations

The overlay follows the chat panel even when playback pauses or ends. Reloading or scrolling through chat can bring back older messages. In busy chats or after switching tabs, messages may appear late or only briefly. If more than 100 messages are waiting to appear, the overlay keeps only the newest 100.

Pop-out chat, YouTube Shorts, picture-in-picture, and players embedded on other sites are unsupported.

## Privacy policy

Overlay Chat uses the current YouTube or Twitch page URL to detect video changes. It processes live chat in your browser, including messages, emotes, stickers, membership notices, gifts, and amounts shown in paid messages.

Overlay Chat clears temporary chat data when you switch videos or streams, reload the page, or close the tab. It does not save transcripts or access your browsing history.

The `storage` permission lets Chrome save display preferences locally. Uninstalling the extension removes these preferences.

Chrome may request animated emote images from `static-cdn.jtvnw.net`. Twitch's image server receives your IP address, the image URL, and standard request information. The extension omits the referrer and chat text from these requests.

The developer receives no chat messages, viewing activity, or preferences. Overlay Chat does not sell user data or use analytics or advertising services.

Overlay Chat complies with the Chrome Web Store User Data Policy, including its Limited Use requirements.

For privacy questions, [open a GitHub issue](https://github.com/mashiro/overlay-chat/issues). Issues are public. Please omit personal information and chat transcripts.

## Development

Run `pnpm run dev` to start WXT. To use your regular Chrome profile, disable the installed copy, run `WXT_NO_BROWSER=1 pnpm run dev`, and load `.output/chrome-mv3-dev/` as an unpacked extension.

After rebuilding the production version, click **Reload** on the Overlay Chat card in `chrome://extensions` and reload your video tabs.

### Checks and tests

```sh
pnpm run check
pnpm test
CHROME="/path/to/Google Chrome for Testing" pnpm run test:chrome
```

The Chrome tests use a temporary profile and simulated pages. Set `CHROME` to the browser executable. To test with HyperChat installed, set `HYPERCHAT` to its unpacked directory.

### Chrome Web Store updates

Configure Chrome Web Store API v2 with `pnpm exec wxt submit init`. Keep the extension ID, publisher ID and credentials in the local, ignored `.env.submit` file.

- `pnpm zip` builds the ZIP for the version in `package.json`.
- `pnpm submit:dryrun` checks authentication without uploading or submitting.
- `pnpm submit:status` checks the published version's status and any pending review.
- `pnpm submit` uploads the existing ZIP and submits it for review. It does not rebuild the extension.

## License

[MIT](LICENSE). The bundled [WXT documentation skill](licenses/wxt-docs.LICENSE) has its own MIT license.
The bundled [Chrome Extensions and Modern Web Guidance skills](https://github.com/GoogleChrome/modern-web-guidance) are distributed under the [Apache License 2.0](licenses/modern-web-guidance.LICENSE).
