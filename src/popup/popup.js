// 初始化页面
document.addEventListener('DOMContentLoaded', async () => {
  await loadWebsites();
  await loadPrompts();
  setupEventListeners();
});

/**
 * 加载网站列表
 */
async function loadWebsites() {
  const websites = await getWebsites();
  const container = document.getElementById('websiteList');
  const countEl = document.getElementById('websiteCount');

  countEl.textContent = websites.length;

  if (websites.length === 0) {
    container.innerHTML = '<p class="empty-hint">暂无网站</p>';
    return;
  }

  container.innerHTML = '';

  websites.forEach((website) => {
    if (website.enabled !== false) {
      const item = document.createElement('div');
      item.className = 'item';
      item.innerHTML = `
        <span class="item-name">${escapeHtml(website.name)}</span>
        <button class="btn-launch" data-url="${escapeHtml(website.url)}" title="打开网站">🔗</button>
      `;
      container.appendChild(item);
    }
  });

  if (container.children.length === 0) {
    container.innerHTML = '<p class="empty-hint">暂无启用的网站</p>';
  }
}

/**
 * 加载 Prompt 列表
 */
async function loadPrompts() {
  const prompts = await getPrompts();
  const container = document.getElementById('promptList');
  const countEl = document.getElementById('promptCount');

  countEl.textContent = prompts.length;

  if (prompts.length === 0) {
    container.innerHTML = '<p class="empty-hint">暂无 Prompts</p>';
    return;
  }

  container.innerHTML = '';

  prompts.forEach((prompt) => {
    const item = document.createElement('div');
    item.className = 'item';
    item.innerHTML = `
      <span class="item-name">${escapeHtml(prompt.title)}</span>
      <button class="btn-copy" data-content="${escapeHtml(prompt.content)}" title="复制内容">📋</button>
    `;
    container.appendChild(item);
  });
}

/**
 * 设置事件监听
 */
function setupEventListeners() {
  // 打开所有网站
  document.getElementById('launchAll').addEventListener('click', async () => {
    const result = await chrome.storage.local.get(['quick_launch_websites']);
    const websites = result.quick_launch_websites || [];

    if (websites.length === 0) {
      showMessage('请先在设置中添加网站！');
      return;
    }

    const enabledWebsites = websites.filter(site => site.enabled !== false);
    if (enabledWebsites.length === 0) {
      showMessage('没有启用的网站！');
      return;
    }

    let opened = 0;
    for (const website of enabledWebsites) {
      if (website.url) {
        try {
          const tab = await chrome.tabs.create({
            url: website.url,
            active: false
          });
          await chrome.tabs.update(tab.id, { pinned: true });
          opened++;
        } catch (error) {
          console.error(`无法打开网站 ${website.url}:`, error);
        }
      }
    }

    if (opened > 0) {
      showMessage(`已打开 ${opened} 个网站`);
      window.close();
    }
  });

  // 单独打开网站
  document.getElementById('websiteList').addEventListener('click', async (e) => {
    if (e.target.classList.contains('btn-launch')) {
      const url = e.target.dataset.url;
      try {
        await chrome.tabs.create({ url: url });
        window.close();
      } catch (error) {
        showMessage('无法打开网站');
      }
    }
  });

  // 复制 Prompt
  document.getElementById('promptList').addEventListener('click', async (e) => {
    if (e.target.classList.contains('btn-copy')) {
      const content = e.target.dataset.content;
      try {
        await navigator.clipboard.writeText(content);
        showMessage('已复制到剪贴板');
      } catch (error) {
        showMessage('复制失败');
      }
    }
  });
}

/**
 * 显示提示消息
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
 * HTML 转义
 */
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
