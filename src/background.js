// Initialize on extension install or startup
chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === 'install') {
    // Create context menu on install
    await createContextMenus();
  }
});

// Also create menu when service worker starts up
createContextMenus();

// Listen for storage changes, dynamically update context menu
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && changes.quick_launch_prompts) {
    recreateContextMenus();
  }
});

/**
 * Create context menu
 */
async function createContextMenus() {
  return new Promise((resolve) => {
    chrome.storage.local.get(['quick_launch_prompts'], (result) => {
      const prompts = result.quick_launch_prompts || [];

      // Remove all existing menus first
      chrome.contextMenus.removeAll(() => {
        // Create parent menu
        chrome.contextMenus.create({
          id: 'quick_launch_parent',
          title: 'Quick Launch Prompts',
          contexts: ['selection', 'link', 'image', 'video', 'audio', 'page']
        }, () => {
          if (prompts.length === 0) {
            // No prompts, add disabled placeholder item
            chrome.contextMenus.create({
              id: 'no_prompts_placeholder',
              parentId: 'quick_launch_parent',
              title: 'No prompts configured',
              enabled: false
            });
          } else {
            // Create submenu for each prompt
            prompts.forEach((prompt, index) => {
              chrome.contextMenus.create({
                id: `prompt_${index}`,
                parentId: 'quick_launch_parent',
                title: prompt.title || `Prompt ${index + 1}`,
                contexts: ['selection', 'link', 'image', 'video', 'audio', 'page']
              });
            });
          }
          resolve();
        });
      });
    });
  });
}

/**
 * Recreate context menu
 */
async function recreateContextMenus() {
  await createContextMenus();
}

/**
 * Context menu click event
 */
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const menuId = info.menuItemId;

  if (typeof menuId === 'string' && menuId.startsWith('prompt_')) {
    const index = parseInt(menuId.replace('prompt_', ''));

    // Get corresponding prompt content
    const result = await chrome.storage.local.get(['quick_launch_prompts']);
    const prompts = result.quick_launch_prompts || [];
    const prompt = prompts[index];

    if (prompt) {
      // Copy to clipboard
      await copyToClipboard(prompt.content);

      // Show notification
      chrome.notifications.create({
        type: 'basic',
        iconUrl: chrome.runtime.getURL('icons/icon48.png'),
        title: 'Quick Launch',
        message: `Copied: ${prompt.title || 'Prompt'}`
      });
    }
  }
});

/**
 * Copy to clipboard
 */
async function copyToClipboard(text) {
  // In Service Worker, need to use chrome.scripting API
  // Or send message to content script
  // Here use simpler method: use chrome.offscreen API
  try {
    // Create offscreen document (if not exists)
    await chrome.offscreen.createDocument({
      url: chrome.runtime.getURL('src/offscreen.html'),
      reasons: [chrome.offscreen.Reason.CLIPBOARD],
      justification: 'Need to access clipboard API to copy prompt content'
    });
  } catch (err) {
    // Ignore error if already exists
  }

  // Send message to offscreen document
  await chrome.runtime.sendMessage({ action: 'copy', text: text });
}

/**
 * Launch all websites and pin them
 */
async function launchAllWebsites() {
  const result = await chrome.storage.local.get(['quick_launch_websites']);
  const websites = result.quick_launch_websites || [];

  for (const website of websites) {
    if (website.url && website.enabled !== false) {
      try {
        const tab = await chrome.tabs.create({
          url: website.url,
          active: false // Don't activate new tab
        });

        // Pin tab
        await chrome.tabs.update(tab.id, { pinned: true });
      } catch (error) {
        console.error(`Cannot open website ${website.url}:`, error);
      }
    }
  }
}
