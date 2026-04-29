const container = document.getElementById('main-content');
let currentPlatform = null;

// ── Storage ───────────────────────────────────────────────────────────────────

const STORAGE_KEY = 'savechats_webhook';

async function getWebhook() {
  const r = await chrome.storage.local.get(STORAGE_KEY);
  return {
    enabled: false, url: '', bearerToken: '',
    lastSyncTs: 0, lastSyncStatus: 'never', lastSyncError: '',
    ...(r[STORAGE_KEY] ?? {}),
  };
}

async function saveWebhook(patch) {
  const current = await getWebhook();
  await chrome.storage.local.set({ [STORAGE_KEY]: { ...current, ...patch } });
}

// ── Validation ────────────────────────────────────────────────────────────────

function validateUrl(raw) {
  const s = raw.trim();
  if (!s) return 'URL is required';
  let p;
  try { p = new URL(s); } catch { return 'Invalid URL'; }
  const local = ['localhost', '127.0.0.1', '::1'].includes(p.hostname);
  if (p.protocol !== 'https:' && !local) return 'URL must use https://';
  return null;
}

// ── Webhook POST ──────────────────────────────────────────────────────────────

async function postWebhook(settings, payload) {
  const headers = { 'Content-Type': 'application/json' };
  if (settings.bearerToken) headers['Authorization'] = `Bearer ${settings.bearerToken}`;
  const res = await fetch(settings.url, { method: 'POST', headers, body: JSON.stringify(payload) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.status;
}

function syncStatusLabel(wh) {
  if (wh.lastSyncStatus === 'ok') {
    return `Last synced ${new Date(wh.lastSyncTs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  }
  if (wh.lastSyncStatus === 'error') return `Error: ${wh.lastSyncError}`;
  return 'Never synced';
}

// ── Platform detection ────────────────────────────────────────────────────────

function detectPlatform(url) {
  if (!url) return null;
  if (/^https:\/\/(chatgpt\.com|chat\.openai\.com)\/c\//.test(url)) return 'chatgpt';
  if (/^https:\/\/claude\.ai\/chat\//.test(url)) return 'claude';
  if (/^https:\/\/gemini\.google\.com\/app\//.test(url)) return 'gemini';
  return null;
}

// ── Settings view ─────────────────────────────────────────────────────────────

function renderSettings() {
  document.getElementById('settings-btn').style.display = 'none';

  container.innerHTML = `
    <div class="settings-header">
      <button id="back-btn" class="back-btn" title="Back">
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" width="16" height="16">
          <path d="M10 3L6 8l4 5"/>
        </svg>
      </button>
      <span class="settings-title">Settings</span>
    </div>

    <div class="settings-row">
      <div>
        <div class="row-label">Webhook</div>
        <div class="row-sub">POST conversation to a custom URL</div>
      </div>
      <button id="wh-toggle" class="toggle" role="switch" aria-checked="false">
        <span class="toggle-knob"></span>
      </button>
    </div>

    <div class="settings-row field-row">
      <label class="field-label" for="wh-url">Endpoint URL</label>
      <input id="wh-url" type="url" class="field-input" placeholder="https://example.com/ingest" />
      <div id="url-error" class="field-error" hidden></div>
    </div>

    <div class="settings-row field-row">
      <label class="field-label" for="wh-token">Bearer token (optional)</label>
      <input id="wh-token" type="password" class="field-input" placeholder="secret" />
    </div>

    <div class="settings-row test-row">
      <button id="wh-test" class="test-btn">Test connection</button>
      <span id="wh-sync-status" class="test-status"></span>
    </div>
  `;

  document.getElementById('back-btn').addEventListener('click', () => {
    document.getElementById('settings-btn').style.display = '';
    renderMain(currentPlatform);
  });

  const toggle = document.getElementById('wh-toggle');
  const urlInput = document.getElementById('wh-url');
  const tokenInput = document.getElementById('wh-token');
  const urlError = document.getElementById('url-error');
  const testBtn = document.getElementById('wh-test');
  const syncStatus = document.getElementById('wh-sync-status');

  getWebhook().then(wh => {
    toggle.setAttribute('aria-checked', String(wh.enabled));
    toggle.classList.toggle('toggle--on', wh.enabled);
    urlInput.value = wh.url;
    tokenInput.value = wh.bearerToken;
    syncStatus.textContent = syncStatusLabel(wh);
    syncStatus.style.color = wh.lastSyncStatus === 'error' ? '#DC2626'
      : wh.lastSyncStatus === 'ok' ? '#059669' : '#6B7280';
  });

  toggle.addEventListener('click', async () => {
    const wh = await getWebhook();
    const next = !wh.enabled;
    await saveWebhook({ enabled: next });
    toggle.setAttribute('aria-checked', String(next));
    toggle.classList.toggle('toggle--on', next);
  });

  urlInput.addEventListener('blur', async () => {
    const trimmed = urlInput.value.trim();
    const err = trimmed ? validateUrl(trimmed) : null;
    if (err) {
      urlError.textContent = err;
      urlError.hidden = false;
    } else {
      urlError.hidden = true;
      await saveWebhook({ url: trimmed });
    }
  });

  tokenInput.addEventListener('blur', async () => {
    await saveWebhook({ bearerToken: tokenInput.value });
  });

  testBtn.addEventListener('click', async () => {
    const wh = await getWebhook();
    if (!wh.url) return;
    testBtn.disabled = true;
    testBtn.textContent = 'Testing…';
    syncStatus.textContent = '';
    syncStatus.style.color = '#6B7280';
    try {
      await postWebhook(wh, { markdown: 'test', filename: '_connection_test.md' });
      await saveWebhook({ lastSyncTs: Date.now(), lastSyncStatus: 'ok', lastSyncError: '' });
      syncStatus.textContent = '200 OK';
      syncStatus.style.color = '#059669';
    } catch (err) {
      const msg = err.message || 'Connection failed';
      await saveWebhook({ lastSyncStatus: 'error', lastSyncError: msg });
      syncStatus.textContent = msg;
      syncStatus.style.color = '#DC2626';
    }
    testBtn.disabled = false;
    testBtn.textContent = 'Test connection';
  });
}

// ── Main view ─────────────────────────────────────────────────────────────────

async function renderMain(platform) {
  currentPlatform = platform;

  if (!platform) {
    container.innerHTML = `
      <div class="not-on-chatgpt">
        <strong>Not on a supported site</strong>
        Navigate to chatgpt.com, claude.ai, or gemini.google.com and open a conversation to download it.
      </div>
    `;
    return;
  }

  const wh = await getWebhook();
  const webhookReady = wh.enabled && !!wh.url;
  const labelMap = { claude: 'Claude', chatgpt: 'ChatGPT', gemini: 'Gemini' };
  const label = labelMap[platform] || platform;

  container.innerHTML = `
    <div class="content">
      <p class="description">Save the current ${label} conversation as Markdown.</p>
      <button id="download-btn">
        <svg viewBox="0 0 24 24"><path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/></svg>
        Download as Markdown
      </button>
      <button id="copy-btn">
        <svg viewBox="0 0 24 24"><path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/></svg>
        Copy to Clipboard
      </button>
      ${webhookReady ? `
      <button id="webhook-btn">
        <svg viewBox="0 0 24 24"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg>
        Send to Webhook
      </button>
      ` : ''}
      <div id="status" class="status"></div>
    </div>
  `;

  const downloadBtn = document.getElementById('download-btn');
  const copyBtn = document.getElementById('copy-btn');
  const webhookBtn = document.getElementById('webhook-btn');
  const status = document.getElementById('status');

  const allBtns = [downloadBtn, copyBtn, webhookBtn].filter(Boolean);

  function setLoading(loading) {
    allBtns.forEach(b => { b.disabled = loading; });
  }

  function sendMessage(action, callback) {
    setLoading(true);
    status.textContent = 'Extracting conversation…';
    status.className = 'status info';

    chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
      console.log(`[SaveChats] Sending ${action} message to tab ${tab.id}`);
      chrome.tabs.sendMessage(tab.id, { action }, response => {
        if (chrome.runtime.lastError) {
          console.error('[SaveChats] Message error:', chrome.runtime.lastError.message);
          status.textContent = 'Could not connect. Try refreshing the page.';
          status.className = 'status error';
          setLoading(false);
          return;
        }
        if (!response) {
          console.warn('[SaveChats] No response from content script');
          status.textContent = 'No response from page. Try refreshing.';
          status.className = 'status error';
          setLoading(false);
          return;
        }
        callback(response);
        setLoading(false);
      });
    });
  }

  downloadBtn.addEventListener('click', () => {
    sendMessage('download', response => {
      if (response.success) {
        console.log(`[SaveChats] Downloaded: ${response.filename} (${response.count} messages)`);
        status.textContent = `Saved "${response.filename}" (${response.count} messages)`;
        status.className = 'status success';
      } else {
        status.textContent = response.error || 'Download failed.';
        status.className = 'status error';
      }
    });
  });

  copyBtn.addEventListener('click', () => {
    sendMessage('copy', async response => {
      if (!response.success) {
        status.textContent = response.error || 'Copy failed.';
        status.className = 'status error';
        return;
      }
      try {
        await navigator.clipboard.writeText(response.markdown);
        console.log(`[SaveChats] Copied to clipboard (${response.count} messages)`);
        status.textContent = `Copied to clipboard (${response.count} messages)`;
        status.className = 'status success';
      } catch (err) {
        console.error('[SaveChats] Clipboard write failed:', err);
        status.textContent = 'Clipboard access denied.';
        status.className = 'status error';
      }
    });
  });

  if (webhookBtn) {
    webhookBtn.addEventListener('click', () => {
      setLoading(true);
      status.textContent = 'Extracting conversation…';
      status.className = 'status info';

      chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
        chrome.tabs.sendMessage(tab.id, { action: 'copy' }, async response => {
          if (chrome.runtime.lastError) {
            status.textContent = 'Could not connect. Try refreshing the page.';
            status.className = 'status error';
            setLoading(false);
            return;
          }
          if (!response || !response.success) {
            status.textContent = response?.error || 'Extraction failed.';
            status.className = 'status error';
            setLoading(false);
            return;
          }

          status.textContent = 'Sending to webhook…';
          status.className = 'status info';

          const settings = await getWebhook();
          try {
            await postWebhook(settings, {
              title: response.filename?.replace(/\.md$/, '') || 'Conversation',
              markdown: response.markdown,
              filename: response.filename,
              platform,
              count: response.count,
              timestamp: new Date().toISOString(),
            });
            await saveWebhook({ lastSyncTs: Date.now(), lastSyncStatus: 'ok', lastSyncError: '' });
            console.log(`[SaveChats] Webhook sent (${response.count} messages)`);
            status.textContent = `Sent to webhook (${response.count} messages)`;
            status.className = 'status success';
          } catch (err) {
            const msg = err.message || 'Request failed';
            await saveWebhook({ lastSyncStatus: 'error', lastSyncError: msg });
            console.error('[SaveChats] Webhook error:', err);
            status.textContent = `Webhook failed: ${msg}`;
            status.className = 'status error';
          }

          setLoading(false);
        });
      });
    });
  }
}

// ── Init ──────────────────────────────────────────────────────────────────────

document.getElementById('settings-btn').addEventListener('click', renderSettings);

chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
  renderMain(detectPlatform(tab?.url));
});
