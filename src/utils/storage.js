// 数据存储键名常量
const STORAGE_KEYS = {
  WEBSITES: 'quick_launch_websites',
  PROMPTS: 'quick_launch_prompts'
};

/**
 * 保存网站列表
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
 * 获取网站列表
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
 * 保存 Prompt 列表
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
 * 获取 Prompt 列表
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
 * 获取所有数据
 */
async function getAllData() {
  const [websites, prompts] = await Promise.all([
    getWebsites(),
    getPrompts()
  ]);
  return { websites, prompts };
}

/**
 * 保存所有数据
 */
async function saveAllData(data) {
  await Promise.all([
    saveWebsites(data.websites),
    savePrompts(data.prompts)
  ]);
}

/**
 * 清空所有数据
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
