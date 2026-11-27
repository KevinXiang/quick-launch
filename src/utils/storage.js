// Data storage key constants
const STORAGE_KEYS = {
  WEBSITES: 'quick_launch_websites',
  PROMPTS: 'quick_launch_prompts'
};

// Chrome chrome.storage.sync limits each key+JSON(value) to 8192 UTF-8 bytes
const MAX_SYNC_ITEM_BYTES = 7800;
const CHUNK_META_SUFFIX = '__meta';
const CHUNK_DATA_PREFIX = '__chunk_';

const textEncoder = new TextEncoder();

function utf8ByteLength(str) {
  return textEncoder.encode(str).length;
}

function getChunkMetaKey(baseKey) {
  return `${baseKey}${CHUNK_META_SUFFIX}`;
}

function getChunkDataKey(baseKey, index) {
  return `${baseKey}${CHUNK_DATA_PREFIX}${index}`;
}

function jsonCharUtf8Bytes(ch) {
  const code = ch.codePointAt(0);
  if (ch === '"' || ch === '\\') return 2;
  if (code < 0x20) return JSON.stringify(ch).length - 2;
  if (code <= 0x7f) return 1;
  if (code <= 0x7ff) return 2;
  if (code <= 0xffff) return 3;
  return 4;
}

/**
 * Split a serialized JSON string into chunks that each fit within MAX_SYNC_ITEM_BYTES
 * when stored under `${baseKey}__chunk_${index}` in chrome.storage.sync.
 */
function splitIntoSyncChunks(baseKey, serialized) {
  const chunks = [];
  let index = 0;
  let current = '';
  // Account for surrounding JSON quotes "" (2 bytes) + key byte length
  let maxPayloadBytes = MAX_SYNC_ITEM_BYTES - utf8ByteLength(getChunkDataKey(baseKey, index)) - 2;
  let currentBytes = 0;

  for (const ch of serialized) {
    const chBytes = jsonCharUtf8Bytes(ch);
    if (currentBytes + chBytes > maxPayloadBytes && current.length > 0) {
      chunks.push(current);
      index++;
      maxPayloadBytes = MAX_SYNC_ITEM_BYTES - utf8ByteLength(getChunkDataKey(baseKey, index)) - 2;
      current = ch;
      currentBytes = chBytes;
    } else {
      current += ch;
      currentBytes += chBytes;
    }
  }

  if (current.length > 0 || chunks.length === 0) {
    chunks.push(current);
  }

  return chunks;
}

function callStorage(area, method, ...args) {
  return new Promise((resolve, reject) => {
    chrome.storage[area][method](...args, (result) => {
      if (chrome.runtime.lastError) {
        reject(chrome.runtime.lastError);
      } else {
        resolve(result);
      }
    });
  });
}

async function writeChunkedSync(baseKey, value) {
  const metaKey = getChunkMetaKey(baseKey);
  const existing = await callStorage('sync', 'get', [metaKey]);
  const prevChunks = existing[metaKey]?.chunks || 0;

  const chunks = splitIntoSyncChunks(baseKey, JSON.stringify(value));
  const payload = {
    [metaKey]: { chunks: chunks.length }
  };
  for (let i = 0; i < chunks.length; i++) {
    payload[getChunkDataKey(baseKey, i)] = chunks[i];
  }

  await callStorage('sync', 'set', payload);

  const staleKeys = [];
  for (let i = chunks.length; i < prevChunks; i++) {
    staleKeys.push(getChunkDataKey(baseKey, i));
  }
  if (staleKeys.length > 0) {
    await callStorage('sync', 'remove', staleKeys);
  }
}

async function readChunkedSync(baseKey) {
  const metaKey = getChunkMetaKey(baseKey);
  const header = await callStorage('sync', 'get', [metaKey]);
  const meta = header[metaKey];

  if (!meta) {
    return { status: 'empty' };
  }

  if (typeof meta.chunks !== 'number' || meta.chunks <= 0) {
    return { status: 'incomplete' };
  }

  const chunkKeys = [];
  for (let i = 0; i < meta.chunks; i++) {
    chunkKeys.push(getChunkDataKey(baseKey, i));
  }
  const chunkData = await callStorage('sync', 'get', chunkKeys);
  let serialized = '';
  for (const key of chunkKeys) {
    if (typeof chunkData[key] !== 'string') {
      return { status: 'incomplete' };
    }
    serialized += chunkData[key];
  }

  try {
    return { status: 'ready', value: JSON.parse(serialized) };
  } catch {
    return { status: 'incomplete' };
  }
}

async function readOrMigrateCollection(baseKey) {
  const syncState = await readChunkedSync(baseKey);
  if (syncState.status === 'ready') {
    return syncState.value;
  }
  if (syncState.status === 'incomplete') {
    // Cloud metadata exists but chunks are still syncing; never overwrite cloud with legacy local data
    return [];
  }

  const localResult = await callStorage('local', 'get', [baseKey]);
  const legacy = localResult[baseKey];
  if (Array.isArray(legacy) && legacy.length > 0) {
    await writeChunkedSync(baseKey, legacy);
    await callStorage('local', 'remove', baseKey);
    return legacy;
  }

  return [];
}

/**
 * Save website list
 */
async function saveWebsites(websites) {
  await writeChunkedSync(STORAGE_KEYS.WEBSITES, websites);
}

/**
 * Get website list
 */
async function getWebsites() {
  return readOrMigrateCollection(STORAGE_KEYS.WEBSITES);
}

/**
 * Save Prompt list
 */
async function savePrompts(prompts) {
  await writeChunkedSync(STORAGE_KEYS.PROMPTS, prompts);
}

/**
 * Get Prompt list
 */
async function getPrompts() {
  return readOrMigrateCollection(STORAGE_KEYS.PROMPTS);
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
 * Clear all data (both sync and any unmigrated legacy local keys)
 */
async function clearAllData() {
  await Promise.all([
    callStorage('sync', 'clear'),
    callStorage('local', 'remove', [STORAGE_KEYS.WEBSITES, STORAGE_KEYS.PROMPTS])
  ]);
}

function isCollectionStorageChange(baseKey, changes, areaName) {
  if (areaName !== 'sync' || !changes) {
    return false;
  }
  const metaKey = getChunkMetaKey(baseKey);
  const chunkPrefix = `${baseKey}${CHUNK_DATA_PREFIX}`;
  return Object.keys(changes).some(
    (key) => key === metaKey || key.startsWith(chunkPrefix)
  );
}

/**
 * Check whether a chrome.storage.onChanged event affects prompts
 */
function isPromptStorageChange(changes, areaName) {
  return isCollectionStorageChange(STORAGE_KEYS.PROMPTS, changes, areaName);
}

/**
 * Check whether a chrome.storage.onChanged event affects websites
 */
function isWebsiteStorageChange(changes, areaName) {
  return isCollectionStorageChange(STORAGE_KEYS.WEBSITES, changes, areaName);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    STORAGE_KEYS,
    saveWebsites,
    getWebsites,
    savePrompts,
    getPrompts,
    getAllData,
    saveAllData,
    clearAllData,
    isPromptStorageChange,
    isWebsiteStorageChange
  };
}
