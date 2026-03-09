// Data storage key constants
const STORAGE_KEYS = {
  WEBSITES: 'quick_launch_websites',
  PROMPTS: 'quick_launch_prompts',
  SYNC: 'quick_launch_sync'
};

/**
 * Save website list
 */
async function saveWebsites(websites) {
  return new Promise((resolve, reject) => {
    chrome.storage.local.set({ [STORAGE_KEYS.WEBSITES]: websites }, () => {
      if (chrome.runtime.lastError) {
        reject(chrome.runtime.lastError);
      } else {
        resolve();
      }
    });
  });
}

/**
 * Get website list
 */
async function getWebsites() {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get([STORAGE_KEYS.WEBSITES], (result) => {
      if (chrome.runtime.lastError) {
        reject(chrome.runtime.lastError);
      } else {
        resolve(result[STORAGE_KEYS.WEBSITES] || []);
      }
    });
  });
}

/**
 * Save Prompt list
 */
async function savePrompts(prompts) {
  return new Promise((resolve, reject) => {
    chrome.storage.local.set({ [STORAGE_KEYS.PROMPTS]: prompts }, () => {
      if (chrome.runtime.lastError) {
        reject(chrome.runtime.lastError);
      } else {
        resolve();
      }
    });
  });
}

/**
 * Get Prompt list
 */
async function getPrompts() {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get([STORAGE_KEYS.PROMPTS], (result) => {
      if (chrome.runtime.lastError) {
        reject(chrome.runtime.lastError);
      } else {
        resolve(result[STORAGE_KEYS.PROMPTS] || []);
      }
    });
  });
}

/**
 * Get all data
 */
async function getAllData() {
  const [websites, prompts] = await Promise.all([
    getWebsites(),
    getPrompts()
  ]);
  return { websites, prompts };
}

/**
 * Save all data
 */
async function saveAllData(data) {
  await Promise.all([
    saveWebsites(data.websites),
    savePrompts(data.prompts)
  ]);
}

/**
 * Clear all data
 */
async function clearAllData() {
  return new Promise((resolve, reject) => {
    chrome.storage.local.clear(() => {
      if (chrome.runtime.lastError) {
        reject(chrome.runtime.lastError);
      } else {
        resolve();
      }
    });
  });
}

/**
 * Get sync settings
 */
async function getSyncSettings() {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get([STORAGE_KEYS.SYNC], (result) => {
      if (chrome.runtime.lastError) {
        reject(chrome.runtime.lastError);
      } else {
        resolve(result[STORAGE_KEYS.SYNC] || {
          githubToken: '',
          gistId: '',
          gistName: '',
          gistUrl: '',
          lastSyncTime: null,
          lastUploadTime: null
        });
      }
    });
  });
}

/**
 * Save sync settings
 */
async function saveSyncSettings(settings) {
  return new Promise((resolve, reject) => {
    chrome.storage.local.set({ [STORAGE_KEYS.SYNC]: settings }, () => {
      if (chrome.runtime.lastError) {
        reject(chrome.runtime.lastError);
      } else {
        resolve();
      }
    });
  });
}
