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
      <p class="description">Downloads the current ${label} conversation as a <code>.md</code> file.</p>
      <button id="download-btn">
        <svg viewBox="0 0 24 24"><path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/></svg>
        Download as Markdown
      </button>
      <div id="status" class="status"></div>
    </div>
  `;

  const btn = document.getElementById('download-btn');
  const status = document.getElementById('status');

  btn.addEventListener('click', async () => {
    btn.disabled = true;
    status.textContent = 'Extracting conversation…';
    status.className = 'status info';

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

      chrome.tabs.sendMessage(tab.id, { action: 'download' }, response => {
        if (chrome.runtime.lastError) {
          status.textContent = 'Could not connect. Try refreshing the page.';
          status.className = 'status error';
          btn.disabled = false;
          return;
        }

        if (!response) {
          status.textContent = 'No response from page. Try refreshing.';
          status.className = 'status error';
          btn.disabled = false;
          return;
        }

        if (response.success) {
          status.textContent = `Saved "${response.filename}" (${response.count} messages)`;
          status.className = 'status success';
        } else {
          status.textContent = response.error || 'Download failed.';
          status.className = 'status error';
        }

        btn.disabled = false;
      });
    } catch (err) {
      status.textContent = `Error: ${err.message}`;
      status.className = 'status error';
      btn.disabled = false;
    }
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
