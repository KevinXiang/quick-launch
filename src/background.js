importScripts('utils/storage.js');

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
  if (isPromptStorageChange(changes, areaName)) {
    recreateContextMenus();
  }
});

/**
 * Create context menu (serialized to avoid concurrent removeAll/create races)
 */
let menuRebuildQueue = Promise.resolve();

function createContextMenus() {
  menuRebuildQueue = menuRebuildQueue
    .catch(() => {})
    .then(async () => {
      const prompts = await getPrompts();

      return new Promise((resolve) => {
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

  return menuRebuildQueue;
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
    const prompts = await getPrompts();
    const prompt = prompts[index];

    if (prompt) {
      try {
        // Copy to clipboard
        await copyToClipboard(prompt.content, tab?.id);

        // Show notification
        chrome.notifications.create({
          type: 'basic',
          iconUrl: chrome.runtime.getURL('icons/icon48.png'),
          title: 'Quick Launch',
          message: `Copied: ${prompt.title || 'Prompt'}`
        });
      } catch (error) {
        console.error('Failed to copy prompt:', error);
        chrome.notifications.create({
          type: 'basic',
          iconUrl: chrome.runtime.getURL('icons/icon48.png'),
          title: 'Quick Launch',
          message: 'Copy failed. Please reload extension and try again.'
        });
      }
    }
  }
});

/**
 * Copy to clipboard
 */
async function copyToClipboard(text, tabId) {
  // Preferred: copy in current page context (more reliable across Chrome versions)
  const copiedInTab = await copyToClipboardInTab(text, tabId);
  if (copiedInTab) {
    return;
  }

  // Fallback: offscreen document
  await ensureOffscreenDocument();
  const response = await chrome.runtime.sendMessage({ action: 'copy', text: text });
  if (!response || response.success !== true) {
    throw new Error(response?.error || 'Unknown copy error');
  }
}

async function copyToClipboardInTab(text, tabId) {
  if (!tabId) {
    return false;
  }

  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId },
      args: [text],
      func: async (content) => {
        try {
          await navigator.clipboard.writeText(content);
          return true;
        } catch (err) {
          const textArea = document.createElement('textarea');
          textArea.value = content;
          document.body.appendChild(textArea);
          textArea.select();
          const copied = document.execCommand('copy');
          document.body.removeChild(textArea);
          return copied;
        }
      }
    });

    return Boolean(results && results[0] && results[0].result);
  } catch (error) {
    console.warn('Tab clipboard copy failed, fallback to offscreen:', error);
    return false;
  }
}

async function ensureOffscreenDocument() {
  if (!chrome.offscreen || !chrome.offscreen.createDocument) {
    throw new Error('Offscreen API is unavailable. Check manifest permissions.');
  }

  if (chrome.offscreen.hasDocument) {
    const hasDocument = await chrome.offscreen.hasDocument();
    if (hasDocument) {
      return;
    }
  }

  await chrome.offscreen.createDocument({
    url: chrome.runtime.getURL('src/offscreen.html'),
    reasons: [chrome.offscreen.Reason.CLIPBOARD],
    justification: 'Need to access clipboard API to copy prompt content'
  });
}

/**
 * Launch all websites and pin them
 */
async function launchAllWebsites() {
  const websites = await getWebsites();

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
