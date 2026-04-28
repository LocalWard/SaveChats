# SaveChats

Chrome extension that downloads ChatGPT, Claude, and Gemini conversations as Markdown files.

## Architecture

No build system — raw JS/HTML files loaded directly by Chrome. What you edit is what ships.

```
SaveChats/
├── manifest.json     # MV3 manifest (no background service worker)
├── popup.html        # Extension popup — CSS + HTML shell
├── popup.js          # Popup logic: platform detection, triggers content script
├── content.js        # Content script: DOM extraction, Markdown conversion, download
└── icons/            # PNG icons (16, 32, 48, 128)
```

## How it works

1. User clicks the extension icon → `popup.html` + `popup.js` open
2. `popup.js` calls `chrome.tabs.query` to get the active tab URL, detects the platform
3. If supported, shows the download button; otherwise shows "not supported" message
4. On button click, `popup.js` sends `{ action: 'download' }` or `{ action: 'copy' }` via `chrome.tabs.sendMessage`
5. `content.js` receives the message:
   - Detects platform from `window.location.hostname`
   - Calls `extractConversation()`, which calls the platform-specific extractor and title getter
   - Assembles Markdown via `buildMarkdown()`
   - **Download**: triggers download via `URL.createObjectURL` + `<a>.click()`, returns `{ success, filename, count }`
   - **Copy**: returns `{ success, markdown, count }` to the popup, which writes to clipboard using `navigator.clipboard.writeText` (must happen in popup context where user gesture is active)
   - On failure, returns `{ success: false, error }`
6. `popup.js` displays the result status

## Supported platforms

| Platform | Hostname |
|---|---|
| ChatGPT | `chatgpt.com`, `chat.openai.com` |
| Claude | `claude.ai` |
| Gemini | `gemini.google.com` |

## Permissions

- `activeTab` — access the active tab URL and send messages to its content script
- `scripting` — required for content script injection (though content scripts are declared statically in manifest)

Note: No `downloads` permission needed — the download uses the Blob URL approach (`URL.createObjectURL`), not the `chrome.downloads` API.

## Key implementation notes

**Platform detection is duplicated by design**: `popup.js` detects from `tab.url` (URL prefix) to gate the UI; `content.js` detects from `window.location.hostname` to select the right extractor. They operate in different contexts and can't share code without a build system.

**Content script is statically injected** via `manifest.json` `content_scripts`, not programmatically. It runs on all four supported URLs at `document_idle`.

**No background service worker** — the extension is fully on-demand; there's nothing to persist between user actions.

**Logging**: All log lines are prefixed with `[SaveChats]` for easy filtering in DevTools console.

## Debugging

- Popup: right-click the extension icon → Inspect Popup
- Content script: open DevTools on the supported page, filter console by `[SaveChats]`
- If extraction returns 0 messages, the DOM selectors in `content.js` likely need updating for that platform's current HTML structure
