const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const QUOTA_BYTES_PER_ITEM = 8192;
const QUOTA_BYTES = 102400;

function createMemoryArea({ enforceSyncQuota = false } = {}) {
  const store = new Map();
  let writeCount = 0;

  function itemByteSize(key, value) {
    return Buffer.byteLength(key, 'utf8') + Buffer.byteLength(JSON.stringify(value), 'utf8');
  }

  function totalByteSize(map) {
    let total = 0;
    for (const [k, v] of map.entries()) {
      total += itemByteSize(k, v);
    }
    return total;
  }

  return {
    get writeCount() {
      return writeCount;
    },
    get size() {
      return store.size;
    },
    keys() {
      return [...store.keys()];
    },
    has(key) {
      return store.has(key);
    },
    peek(key) {
      return store.get(key);
    },
    seed(entries) {
      for (const [k, v] of Object.entries(entries)) {
        store.set(k, structuredClone(v));
      }
    },
    deleteKey(key) {
      store.delete(key);
    },
    get(keys, cb) {
      global.chrome.runtime.lastError = null;
      const result = {};
      if (keys === null || keys === undefined) {
        for (const [k, v] of store.entries()) {
          result[k] = structuredClone(v);
        }
      } else if (typeof keys === 'string') {
        if (store.has(keys)) result[keys] = structuredClone(store.get(keys));
      } else if (Array.isArray(keys)) {
        for (const k of keys) {
          if (store.has(k)) result[k] = structuredClone(store.get(k));
        }
      } else if (typeof keys === 'object') {
        for (const [k, defaultVal] of Object.entries(keys)) {
          result[k] = store.has(k) ? structuredClone(store.get(k)) : structuredClone(defaultVal);
        }
      }
      queueMicrotask(() => cb(result));
    },
    set(items, cb) {
      global.chrome.runtime.lastError = null;
      if (enforceSyncQuota) {
        const candidate = new Map(store);
        for (const [k, v] of Object.entries(items)) {
          const bytes = itemByteSize(k, v);
          if (bytes > QUOTA_BYTES_PER_ITEM) {
            global.chrome.runtime.lastError = new Error(
              `QUOTA_BYTES_PER_ITEM quota exceeded for key "${k}" (${bytes} > ${QUOTA_BYTES_PER_ITEM})`
            );
            queueMicrotask(() => cb());
            return;
          }
          candidate.set(k, structuredClone(v));
        }
        const total = totalByteSize(candidate);
        if (total > QUOTA_BYTES) {
          global.chrome.runtime.lastError = new Error(
            `QUOTA_BYTES quota exceeded (${total} > ${QUOTA_BYTES})`
          );
          queueMicrotask(() => cb());
          return;
        }
      }
      writeCount++;
      for (const [k, v] of Object.entries(items)) {
        store.set(k, structuredClone(v));
      }
      queueMicrotask(() => cb());
    },
    remove(keys, cb) {
      global.chrome.runtime.lastError = null;
      const list = Array.isArray(keys) ? keys : [keys];
      for (const k of list) {
        store.delete(k);
      }
      queueMicrotask(() => cb());
    },
    clear(cb) {
      global.chrome.runtime.lastError = null;
      store.clear();
      queueMicrotask(() => cb());
    }
  };
}

function setupChrome({ syncInitial = {}, localInitial = {} } = {}) {
  const sync = createMemoryArea({ enforceSyncQuota: true });
  const local = createMemoryArea({ enforceSyncQuota: false });

  sync.seed(syncInitial);
  local.seed(localInitial);

  global.chrome = {
    runtime: { lastError: null },
    storage: { sync, local }
  };

  const storagePath = path.join(__dirname, '..', 'src', 'utils', 'storage.js');
  delete require.cache[require.resolve(storagePath)];
  const storage = require(storagePath);
  return { storage, sync, local };
}

test('saves and loads websites and prompts via chrome.storage.sync without writing on empty read', async () => {
  const { storage, sync } = setupChrome();

  assert.deepEqual(await storage.getWebsites(), []);
  assert.deepEqual(await storage.getPrompts(), []);
  assert.equal(sync.writeCount, 0, 'reading empty sync storage must not write back to sync');

  const websites = [{ name: 'GitHub', url: 'https://github.com', enabled: true }];
  const prompts = [{ title: 'Review', content: 'Please review this code.' }];

  await storage.saveWebsites(websites);
  await storage.savePrompts(prompts);

  assert.ok(sync.writeCount >= 2, 'saves must write to chrome.storage.sync');
  assert.deepEqual(await storage.getWebsites(), websites);
  assert.deepEqual(await storage.getPrompts(), prompts);
});

test('chunks large multi-byte UTF-8 datasets under 8KB per item and cleans up stale chunks when shrinking', async () => {
  const { storage, sync } = setupChrome();

  // ~20KB of Chinese, emoji, quotes, and newlines (expands further when JSON-escaped)
  const largePrompts = Array.from({ length: 20 }, (_, i) => ({
    title: `提示词-${i + 1}`,
    content: `第${i + 1}条：「请帮我审查代码」\n"quote" 🚀 `.repeat(40)
  }));

  await storage.savePrompts(largePrompts);
  const loadedLarge = await storage.getPrompts();
  assert.deepEqual(loadedLarge, largePrompts);

  const keyCountWhenLarge = sync.size;
  assert.ok(keyCountWhenLarge > 2, 'large dataset should span multiple sync keys');

  // Shrink to a single small prompt and verify stale chunks are removed
  const smallPrompts = [{ title: '短提示', content: 'hi' }];
  await storage.savePrompts(smallPrompts);

  assert.deepEqual(await storage.getPrompts(), smallPrompts);
  assert.ok(
    sync.size < keyCountWhenLarge,
    `expected stale chunks to be cleaned up (${sync.size} should be < ${keyCountWhenLarge})`
  );
});

test('migrates legacy chrome.storage.local data into sync once when sync is empty', async () => {
  const legacyWebsites = [{ name: 'Docs', url: 'https://developer.chrome.com', enabled: true }];
  const legacyPrompts = [{ title: 'Translate', content: 'Translate to Chinese.' }];

  const { storage, sync, local } = setupChrome({
    localInitial: {
      quick_launch_websites: legacyWebsites,
      quick_launch_prompts: legacyPrompts
    }
  });

  assert.deepEqual(await storage.getWebsites(), legacyWebsites);
  assert.deepEqual(await storage.getPrompts(), legacyPrompts);
  assert.ok(sync.writeCount >= 2, 'legacy local data should be persisted into sync');
  assert.equal(local.has('quick_launch_websites'), false, 'migrated legacy websites key should be cleared from local');
  assert.equal(local.has('quick_launch_prompts'), false, 'migrated legacy prompts key should be cleared from local');
});

test('never overwrites existing chrome.storage.sync data with legacy local data', async () => {
  const cloudWebsites = [{ name: 'CloudSite', url: 'https://cloud.example.com', enabled: true }];
  const localWebsites = [{ name: 'OldLocalSite', url: 'https://local.example.com', enabled: true }];

  const { storage, sync } = setupChrome({
    localInitial: {
      quick_launch_websites: localWebsites
    }
  });

  await storage.saveWebsites(cloudWebsites);
  const writesBeforeRead = sync.writeCount;

  assert.deepEqual(await storage.getWebsites(), cloudWebsites);
  assert.equal(sync.writeCount, writesBeforeRead, 'must not write to sync when cloud data already exists');
});

test('does not overwrite partially synced cloud chunks with legacy local data', async () => {
  const cloudPrompts = Array.from({ length: 15 }, (_, i) => ({
    title: `Cloud-${i}`,
    content: `云端内容 ${i} `.repeat(60)
  }));
  const localPrompts = [{ title: 'StaleLocal', content: 'Should never overwrite cloud' }];

  const { storage, sync } = setupChrome({
    localInitial: {
      quick_launch_prompts: localPrompts
    }
  });

  await storage.savePrompts(cloudPrompts);
  // Simulate partial sync arrival: remove one data chunk while metadata is already synced
  const chunkKey = sync.keys().find((k) => k.includes('__chunk_'));
  assert.ok(chunkKey, 'expected chunk key in sync');
  sync.deleteKey(chunkKey);

  const writesBeforePartialRead = sync.writeCount;
  assert.deepEqual(await storage.getPrompts(), []);
  assert.equal(
    sync.writeCount,
    writesBeforePartialRead,
    'must not overwrite partially synced cloud data with legacy local data'
  );
});

test('getAllData, saveAllData, and clearAllData operate on sync storage and clear unmigrated legacy local data', async () => {
  const { storage } = setupChrome({
    localInitial: {
      quick_launch_websites: [{ name: 'Legacy', url: 'https://legacy.example.com', enabled: true }]
    }
  });
  const data = {
    websites: [{ name: 'MDN', url: 'https://developer.mozilla.org', enabled: true }],
    prompts: [{ title: 'Summary', content: 'Summarize this.' }]
  };

  await storage.saveAllData(data);
  assert.deepEqual(await storage.getAllData(), data);

  await storage.clearAllData();
  assert.deepEqual(await storage.getAllData(), { websites: [], prompts: [] });
});

test('identifies sync storage changes for prompts and websites without exposing chunk keys', async () => {
  const { storage, sync } = setupChrome();

  await storage.savePrompts([{ title: 'P1', content: 'hello' }]);
  const promptKeys = sync.keys();
  const promptChanges = Object.fromEntries(promptKeys.map((k) => [k, { newValue: sync.peek(k) }]));

  assert.equal(storage.isPromptStorageChange(promptChanges, 'sync'), true);
  assert.equal(storage.isPromptStorageChange(promptChanges, 'local'), false);
  assert.equal(storage.isWebsiteStorageChange(promptChanges, 'sync'), false);

  await storage.saveWebsites([{ name: 'W1', url: 'https://example.com', enabled: true }]);
  const websiteKeys = sync.keys().filter((k) => !promptKeys.includes(k));
  const websiteChanges = Object.fromEntries(websiteKeys.map((k) => [k, { newValue: sync.peek(k) }]));

  assert.equal(storage.isWebsiteStorageChange(websiteChanges, 'sync'), true);
  assert.equal(storage.isWebsiteStorageChange(websiteChanges, 'local'), false);
  assert.equal(storage.isPromptStorageChange(websiteChanges, 'sync'), false);
});
