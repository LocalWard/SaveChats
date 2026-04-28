// HTML to Markdown converter
function htmlToMarkdown(element) {
  if (!element) return '';

  function processNode(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      return node.textContent;
    }

    if (node.nodeType !== Node.ELEMENT_NODE) return '';

    const tag = node.tagName.toLowerCase();
    const children = () => Array.from(node.childNodes).map(processNode).join('');

    switch (tag) {
      case 'p':
        return `\n\n${children()}\n\n`;
      case 'br':
        return '\n';
      case 'h1': return `\n\n# ${children()}\n\n`;
      case 'h2': return `\n\n## ${children()}\n\n`;
      case 'h3': return `\n\n### ${children()}\n\n`;
      case 'h4': return `\n\n#### ${children()}\n\n`;
      case 'h5': return `\n\n##### ${children()}\n\n`;
      case 'h6': return `\n\n###### ${children()}\n\n`;
      case 'strong':
      case 'b':
        return `**${children()}**`;
      case 'em':
      case 'i':
        return `*${children()}*`;
      case 's':
      case 'del':
        return `~~${children()}~~`;
      case 'code': {
        if (node.parentElement && node.parentElement.tagName.toLowerCase() === 'pre') {
          return node.textContent;
        }
        return `\`${node.textContent}\``;
      }
      case 'pre': {
        const codeEl = node.querySelector('code');
        const langClass = codeEl ? (codeEl.className.match(/language-(\S+)/) || [])[1] || '' : '';
        const codeText = codeEl ? codeEl.textContent : node.textContent;
        return `\n\n\`\`\`${langClass}\n${codeText}\n\`\`\`\n\n`;
      }
      case 'ul': {
        const items = Array.from(node.children)
          .filter(c => c.tagName.toLowerCase() === 'li')
          .map(li => `- ${processNode(li).trim()}`)
          .join('\n');
        return `\n\n${items}\n\n`;
      }
      case 'ol': {
        const items = Array.from(node.children)
          .filter(c => c.tagName.toLowerCase() === 'li')
          .map((li, i) => `${i + 1}. ${processNode(li).trim()}`)
          .join('\n');
        return `\n\n${items}\n\n`;
      }
      case 'li':
        return children();
      case 'a': {
        const href = node.getAttribute('href') || '';
        const text = children();
        return href ? `[${text}](${href})` : text;
      }
      case 'blockquote':
        return `\n\n${children().split('\n').map(l => `> ${l}`).join('\n')}\n\n`;
      case 'hr':
        return '\n\n---\n\n';
      case 'table': {
        const rows = Array.from(node.querySelectorAll('tr'));
        if (rows.length === 0) return children();
        const toMdRow = row =>
          '| ' + Array.from(row.cells).map(c => c.textContent.trim()).join(' | ') + ' |';
        const headerRow = toMdRow(rows[0]);
        const divider = '| ' + Array.from(rows[0].cells).map(() => '---').join(' | ') + ' |';
        const bodyRows = rows.slice(1).map(toMdRow);
        return `\n\n${[headerRow, divider, ...bodyRows].join('\n')}\n\n`;
      }
      default:
        return children();
    }
  }

  return processNode(element)
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function getPlatform() {
  const host = window.location.hostname;
  if (host === 'claude.ai') return 'claude';
  if (host === 'chatgpt.com' || host === 'chat.openai.com') return 'chatgpt';
  if (host === 'gemini.google.com') return 'gemini';
  return null;
}

// ── ChatGPT ──────────────────────────────────────────────────────────────────

function getChatGPTTitle() {
  const selectors = [
    'title',
    'h1',
    '[data-testid="conversation-title"]',
    'nav [class*="truncate"]',
    '.truncate',
  ];
  for (const sel of selectors) {
    const el = document.querySelector(sel);
    if (el) {
      const text = el.textContent.trim();
      if (text && text !== 'ChatGPT') return text;
    }
  }
  return 'ChatGPT Conversation';
}

function extractChatGPTMessages() {
  const messages = [];
  const turns = document.querySelectorAll('[data-message-author-role]');

  for (const turn of turns) {
    const role = turn.getAttribute('data-message-author-role');
    const contentEl =
      turn.querySelector('.markdown') ||
      turn.querySelector('[class*="prose"]') ||
      turn.querySelector('.whitespace-pre-wrap') ||
      turn;

    const text = role === 'assistant'
      ? htmlToMarkdown(contentEl)
      : contentEl.textContent.trim();

    if (text) messages.push({ role, text });
  }

  return messages;
}

// ── Claude.ai ────────────────────────────────────────────────────────────────

function getClaudeTitle() {
  // Page title is typically "Conversation name - Claude"
  const title = document.title;
  if (title) {
    const cleaned = title.replace(/\s*[-|]\s*Claude\s*$/i, '').trim();
    if (cleaned && cleaned !== 'Claude') return cleaned;
  }

  const selectors = ['h1', '[class*="title"]', '[class*="conversation"]'];
  for (const sel of selectors) {
    const el = document.querySelector(sel);
    if (el) {
      const text = el.textContent.trim();
      if (text && text !== 'Claude') return text;
    }
  }

  return 'Claude Conversation';
}

function extractClaudeMessages() {
  const messages = [];

  const humanEls = Array.from(document.querySelectorAll('[data-user-message-bubble="true"]'))
    .map(el => ({ el, role: 'user' }));
  const aiEls = Array.from(document.querySelectorAll('[data-is-streaming]'))
    .map(el => ({ el, role: 'assistant' }));

  if (humanEls.length === 0 && aiEls.length === 0) return messages;

  const allTurns = [...humanEls, ...aiEls].sort((a, b) =>
    a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
  );

  for (const { el, role } of allTurns) {
    let text;
    if (role === 'user') {
      const p = el.querySelector('[data-testid="user-message"] p') ||
                el.querySelector('p.whitespace-pre-wrap') ||
                el.querySelector('[data-testid="user-message"]') ||
                el;
      text = p.textContent.trim();
    } else {
      const contentEl = el.querySelector('.standard-markdown') ||
                        el.querySelector('[class*="markdown"]') ||
                        el;
      text = htmlToMarkdown(contentEl);
    }
    if (text) messages.push({ role, text });
  }

  return messages;
}

// ── Gemini ───────────────────────────────────────────────────────────────────

function getGeminiTitle() {
  const title = document.title;
  if (title) {
    const cleaned = title.replace(/\s*[-|]\s*Gemini\s*$/i, '').trim();
    if (cleaned && cleaned !== 'Gemini') return cleaned;
  }
  // Fall back to the first user message text
  const firstQuery = document.querySelector(
    'user-query .query-text, .user-query-text, .conversation-turn .query-text'
  );
  if (firstQuery) {
    const text = firstQuery.textContent.trim().slice(0, 60);
    if (text) return text;
  }
  return 'Gemini Conversation';
}

function extractGeminiMessages() {
  const messages = [];

  const turns = document.querySelectorAll('conversation-turn, .conversation-turn');
  for (const turn of turns) {
    // User message
    const userEl = turn.querySelector(
      'user-query .query-text, .user-query-text, .query-text'
    );
    if (userEl) {
      const text = userEl.textContent.trim();
      if (text) messages.push({ role: 'user', text });
      continue;
    }

    // Model message
    const modelEl = turn.querySelector(
      'model-response .response-content, model-response .markdown, .response-container .markdown, .model-response-text'
    );
    if (modelEl) {
      const text = htmlToMarkdown(modelEl);
      if (text) messages.push({ role: 'assistant', text });
    }
  }

  // Fallback: query for user/model elements outside turn wrappers
  if (messages.length === 0) {
    const userEls = document.querySelectorAll('user-query .query-text, .user-query-text');
    const modelEls = document.querySelectorAll('model-response .response-content, model-response .markdown');

    const allEls = [
      ...Array.from(userEls).map(el => ({ el, role: 'user' })),
      ...Array.from(modelEls).map(el => ({ el, role: 'assistant' })),
    ].sort((a, b) =>
      a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
    );

    for (const { el, role } of allEls) {
      const text = role === 'user' ? el.textContent.trim() : htmlToMarkdown(el);
      if (text) messages.push({ role, text });
    }
  }

  return messages;
}

// ── Shared ───────────────────────────────────────────────────────────────────

function buildMarkdown(title, messages, platform) {
  const sourceMap = { claude: 'Claude', chatgpt: 'ChatGPT', gemini: 'Gemini' };
  const source = sourceMap[platform] || 'Chat';
  const lines = [`# ${title}`, '', `*Exported from ${source} on ${new Date().toLocaleDateString()}*`, ''];

  for (const msg of messages) {
    const label = msg.role === 'user' ? '## You' : `## ${source}`;
    lines.push(label, '', msg.text, '', '---', '');
  }

  if (lines[lines.length - 1] === '') lines.pop();
  if (lines[lines.length - 1] === '---') lines.pop();

  return lines.join('\n');
}

function slugify(str, platform) {
  const fallbackMap = { claude: 'claude-conversation', chatgpt: 'chatgpt-conversation', gemini: 'gemini-conversation' };
  const fallback = fallbackMap[platform] || 'conversation';
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || fallback;
}

function extractConversation() {
  const platform = getPlatform();
  const extractors = {
    claude: extractClaudeMessages,
    chatgpt: extractChatGPTMessages,
    gemini: extractGeminiMessages,
  };
  const titleGetters = {
    claude: getClaudeTitle,
    chatgpt: getChatGPTTitle,
    gemini: getGeminiTitle,
  };

  let messages;
  try {
    messages = (extractors[platform] || extractChatGPTMessages)();
  } catch (err) {
    console.error('[SaveChats] Extraction failed:', err);
    return { success: false, error: 'Failed to extract conversation. Try refreshing the page.' };
  }

  if (messages.length === 0) {
    console.warn('[SaveChats] No messages found');
    return { success: false, error: 'No messages found. Make sure you have a conversation open.' };
  }

  const title = (titleGetters[platform] || getChatGPTTitle)();
  const markdown = buildMarkdown(title, messages, platform);
  const filename = `${slugify(title, platform)}.md`;
  return { success: true, markdown, filename, count: messages.length };
}

function downloadMarkdown() {
  console.log(`[SaveChats] Download triggered on platform: ${getPlatform()}`);
  const result = extractConversation();
  if (!result.success) return result;

  const { markdown, filename, count } = result;
  const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);

  console.log(`[SaveChats] Downloaded "${filename}" (${count} messages)`);
  return { success: true, filename, count };
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.action === 'download') {
    sendResponse(downloadMarkdown());
  } else if (message.action === 'copy') {
    // Return markdown to popup so it can write to clipboard with user gesture context
    console.log(`[SaveChats] Copy triggered on platform: ${getPlatform()}`);
    sendResponse(extractConversation());
  }
  return true;
});
