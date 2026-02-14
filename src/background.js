// 插件安装时初始化
chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === 'install') {
    // 创建右键菜单
    await createContextMenus();
  }
});

// 监听存储变化，动态更新右键菜单
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && changes.quick_launch_prompts) {
    recreateContextMenus();
  }
});

/**
 * 创建右键菜单
 */
async function createContextMenus() {
  return new Promise((resolve) => {
    chrome.storage.local.get(['quick_launch_prompts'], (result) => {
      const prompts = result.quick_launch_prompts || [];

      // 创建父菜单
      chrome.contextMenus.create({
        id: 'quick_launch_parent',
        title: 'Quick Launch Prompts',
        contexts: ['selection', 'link', 'image', 'video', 'audio', 'page']
      }, () => {
        // 为每个 prompt 创建子菜单
        prompts.forEach((prompt, index) => {
          chrome.contextMenus.create({
            id: `prompt_${index}`,
            parentId: 'quick_launch_parent',
            title: prompt.title || `Prompt ${index + 1}`,
            contexts: ['selection', 'link', 'image', 'video', 'audio', 'page']
          });
        });
        resolve();
      });
    });
  });
}

/**
 * 重新创建右键菜单
 */
async function recreateContextMenus() {
  // 先移除所有菜单
  await new Promise((resolve) => {
    chrome.contextMenus.removeAll(() => {
      createContextMenus().then(resolve);
    });
  });
}

/**
 * 右键菜单点击事件
 */
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const menuId = info.menuItemId;

  if (typeof menuId === 'string' && menuId.startsWith('prompt_')) {
    const index = parseInt(menuId.replace('prompt_', ''));

    // 获取对应的 prompt 内容
    const result = await chrome.storage.local.get(['quick_launch_prompts']);
    const prompts = result.quick_launch_prompts || [];
    const prompt = prompts[index];

    if (prompt) {
      // 复制到剪贴板
      await copyToClipboard(prompt.content);

      // 显示通知
      chrome.notifications.create({
        type: 'basic',
        iconUrl: chrome.runtime.getURL('icons/icon48.png'),
        title: 'Quick Launch',
        message: `已复制: ${prompt.title || 'Prompt'}`
      });
    }
  }
});

/**
 * 复制到剪贴板
 */
async function copyToClipboard(text) {
  // 在 Service Worker 中，需要使用 chrome.scripting API
  // 或者发送消息到 content script
  // 这里使用更简单的方法：通过 chrome.offscreen API
  try {
    // 创建 offscreen 文档（如果不存在）
    await chrome.offscreen.createDocument({
      url: chrome.runtime.getURL('src/offscreen.html'),
      reasons: [chrome.offscreen.Reason.CLIPBOARD],
      justification: '需要访问剪贴板 API 来复制 Prompt 内容'
    });
  } catch (err) {
    // 如果已存在，忽略错误
  }

  // 发送消息到 offscreen 文档
  await chrome.runtime.sendMessage({ action: 'copy', text: text });
}

/**
 * 打开所有网站并固定
 */
async function launchAllWebsites() {
  const result = await chrome.storage.local.get(['quick_launch_websites']);
  const websites = result.quick_launch_websites || [];

  for (const website of websites) {
    if (website.url && website.enabled !== false) {
      try {
        const tab = await chrome.tabs.create({
          url: website.url,
          active: false // 不激活新标签页
        });

        // 固定标签页
        await chrome.tabs.update(tab.id, { pinned: true });
      } catch (error) {
        console.error(`无法打开网站 ${website.url}:`, error);
      }
    }
  }
}
