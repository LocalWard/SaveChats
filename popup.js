const container = document.getElementById('main-content');

function detectPlatform(url) {
  if (!url) return null;
  if (url.startsWith('https://chatgpt.com/') || url.startsWith('https://chat.openai.com/')) return 'chatgpt';
  if (url.startsWith('https://claude.ai/')) return 'claude';
  if (url.startsWith('https://gemini.google.com/')) return 'gemini';
  return null;
}

function renderDownloadUI(platform) {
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
      <div id="status" class="status"></div>
    </div>
  `;

  const downloadBtn = document.getElementById('download-btn');
  const copyBtn = document.getElementById('copy-btn');
  const status = document.getElementById('status');

  function setLoading(loading) {
    downloadBtn.disabled = loading;
    copyBtn.disabled = loading;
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
      // Write to clipboard from the popup context where user gesture is active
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
}

function renderNotSupported() {
  container.innerHTML = `
    <div class="not-on-chatgpt">
      <strong>Not on a supported site</strong>
      Navigate to chatgpt.com, claude.ai, or gemini.google.com and open a conversation to download it.
    </div>
  `;
}

chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
  const platform = detectPlatform(tab?.url);
  if (platform) {
    renderDownloadUI(platform);
  } else {
    renderNotSupported();
  }
});
