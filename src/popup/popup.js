// Initialize page
document.addEventListener('DOMContentLoaded', async () => {
  await loadWebsites();
  await loadPrompts();
  setupEventListeners();
});

/**
 * Load website list
 */
async function loadWebsites() {
  const websites = await getWebsites();
  const container = document.getElementById('websiteList');
  const countEl = document.getElementById('websiteCount');

  countEl.textContent = websites.length;

  if (websites.length === 0) {
    container.innerHTML = '<p class="empty-hint">No websites</p>';
    return;
  }

  container.innerHTML = '';

  websites.forEach((website) => {
    if (website.enabled !== false) {
      const item = document.createElement('div');
      item.className = 'item';
      item.innerHTML = `
        <span class="item-name">${escapeHtml(website.name)}</span>
        <button class="btn-launch" data-url="${escapeHtml(website.url)}" title="Open website">🔗</button>
      `;
      container.appendChild(item);
    }
  });

  if (container.children.length === 0) {
    container.innerHTML = '<p class="empty-hint">No enabled websites</p>';
  }
}

/**
 * Load Prompt list
 */
async function loadPrompts() {
  const prompts = await getPrompts();
  const container = document.getElementById('promptList');
  const countEl = document.getElementById('promptCount');

  countEl.textContent = prompts.length;

  if (prompts.length === 0) {
    container.innerHTML = '<p class="empty-hint">No Prompts</p>';
    return;
  }

  container.innerHTML = '';

  prompts.forEach((prompt) => {
    const item = document.createElement('div');
    item.className = 'item';
    item.innerHTML = `
      <span class="item-name">${escapeHtml(prompt.title)}</span>
      <button class="btn-copy" data-content="${escapeHtml(prompt.content)}" title="Copy content">📋</button>
    `;
    container.appendChild(item);
  });
}

/**
 * Setup event listeners
 */
function setupEventListeners() {
  // Launch all websites
  document.getElementById('launchAll').addEventListener('click', async () => {
    const result = await chrome.storage.local.get(['quick_launch_websites']);
    const websites = result.quick_launch_websites || [];

    if (websites.length === 0) {
      showMessage('Please add websites in settings first!');
      return;
    }

    const enabledWebsites = websites.filter(site => site.enabled !== false);
    if (enabledWebsites.length === 0) {
      showMessage('No enabled websites!');
      return;
    }

    // Open in reverse order (last one first)
    let opened = 0;
    for (let i = enabledWebsites.length - 1; i >= 0; i--) {
      const website = enabledWebsites[i];
      if (website.url) {
        try {
          const tab = await chrome.tabs.create({
            url: website.url,
            active: false
          });
          await chrome.tabs.update(tab.id, { pinned: true });
          opened++;
        } catch (error) {
          console.error(`Cannot open website ${website.url}:`, error);
        }
      }
    }

    if (opened > 0) {
      showMessage(`${opened} websites opened`);
      window.close();
    }
  });

  // Open individual website
  document.getElementById('websiteList').addEventListener('click', async (e) => {
    if (e.target.classList.contains('btn-launch')) {
      const url = e.target.dataset.url;
      try {
        await chrome.tabs.create({ url: url });
        window.close();
      } catch (error) {
        showMessage('Cannot open website');
      }
    }
  });

  // Copy Prompt
  document.getElementById('promptList').addEventListener('click', async (e) => {
    if (e.target.classList.contains('btn-copy')) {
      const content = e.target.dataset.content;
      try {
        await navigator.clipboard.writeText(content);
        showMessage('Copied to clipboard');
      } catch (error) {
        showMessage('Copy failed');
      }
    }
  });
}

/**
 * Show toast message
 */
function showMessage(message) {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  document.body.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('show');
  }, 10);

  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => {
      document.body.removeChild(toast);
    }, 300);
  }, 2000);
}

/**
 * HTML escape
 */
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
