# SaveChats

A Chrome extension that saves ChatGPT, Claude, and Gemini conversations as Markdown files.

## Features

- Download conversations as `.md` files or copy them to your clipboard
- Preserves formatting: headings, bold/italic, code blocks, lists, tables, links
- Works on ChatGPT, Claude.ai, and Google Gemini

## Installation

1. Clone or download this repo
2. Open Chrome and go to `chrome://extensions`
3. Enable **Developer mode** (toggle in the top right)
4. Click **Load unpacked** and select the `SaveChats` folder

## Usage

1. Open a conversation on ChatGPT, Claude.ai, or Gemini
2. Click the SaveChats extension icon in the toolbar
3. Click **Download as Markdown** to save a `.md` file, or **Copy to Clipboard** to copy the Markdown text

## Supported sites

| Platform | URL |
|---|---|
| ChatGPT | `chatgpt.com`, `chat.openai.com` |
| Claude | `claude.ai` |
| Gemini | `gemini.google.com` |

## Output format

Each conversation is exported as:

```markdown
# Conversation Title

*Exported from Claude on 4/28/2026*

## You

Your message here

---

## Claude

Assistant response here
```

## Troubleshooting

- **0 messages extracted** — the platform's HTML structure may have changed. Open DevTools on the page, filter the console by `[SaveChats]`, and check the output. The DOM selectors in `content.js` likely need updating.
- **"Could not connect"** — try refreshing the page, then click the extension again.
- **Popup not responding** — right-click the extension icon → Inspect Popup to see errors.

## LocalWard

SaveChats is part of [LocalWard](https://localward.com) — a collection of focused, privacy-first browser tools built to stay trustworthy over the long term. Local-first by default, open source always.

[localward.com](https://localward.com) · [GitHub](https://github.com/LocalWard)
