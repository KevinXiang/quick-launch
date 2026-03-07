# Cloud Sync Feature Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add GitHub Gist-based cloud sync functionality to the Quick Launch Chrome extension, allowing users to manually upload and download their data.

**Architecture:** Add a new sync utility module for GitHub Gist API interactions, extend the Options page UI with sync controls, and store sync configuration in chrome.storage.local.

**Tech Stack:** Vanilla JavaScript, Chrome Extension APIs (storage), GitHub Gist REST API

---

## Task 1: Add Sync Storage Functions

**Files:**
- Modify: `src/utils/storage.js`

**Step 1: Add storage key constant and sync data functions**

Add to `STORAGE_KEYS` object:
```javascript
const STORAGE_KEYS = {
  WEBSITES: 'quick_launch_websites',
  PROMPTS: 'quick_launch_prompts',
  SYNC: 'quick_launch_sync'
};
```

Add at end of file (before closing of file):
```javascript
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
```

**Step 2: Verify syntax**

No syntax errors expected - just added functions.

**Step 3: Commit**

```bash
git add src/utils/storage.js
git commit -m "feat(sync): add sync settings storage functions"
```

---

## Task 2: Create Gist API Utility Module

**Files:**
- Create: `src/utils/gist.js`

**Step 1: Create Gist API utility file**

Create complete file with all API functions:

```javascript
/**
 * GitHub Gist API Utility
 */

const GIST_API_BASE = 'https://api.github.com/gists';
const GIST_FILENAME = 'quick-launch-data.json';

/**
 * Upload data to GitHub Gist
 * @param {string} token - GitHub Personal Access Token
 * @param {string} gistId - Existing Gist ID (empty for new Gist)
 * @param {object} data - Data to upload {websites, prompts}
 * @returns {Promise<object>} - Gist response {id, html_url, files}
 */
async function uploadToGist(token, gistId, data) {
  const payload = {
    description: "Quick Launch Extension Data",
    public: false,
    files: {
      [GIST_FILENAME]: {
        content: JSON.stringify(data)
      }
    }
  };

  const url = gistId ? `${GIST_API_BASE}/${gistId}` : GIST_API_BASE;
  const method = gistId ? 'PATCH' : 'POST';

  const response = await fetch(url, {
    method: method,
    headers: {
      'Authorization': `Bearer ${token}`,
      'Accept': 'application/vnd.github+json',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const error = await response.json();
    throw new GistError(response.status, error.message);
  }

  return await response.json();
}

/**
 * Download data from GitHub Gist
 * @param {string} token - GitHub Personal Access Token
 * @param {string} gistId - Gist ID
 * @returns {Promise<object>} - Downloaded data {websites, prompts}
 */
async function downloadFromGist(token, gistId) {
  const response = await fetch(`${GIST_API_BASE}/${gistId}`, {
    headers: {
      'Authorization': `Bearer ${token}`,
      'Accept': 'application/vnd.github+json'
    }
  });

  if (!response.ok) {
    const error = await response.json();
    throw new GistError(response.status, error.message);
  }

  const gist = await response.json();

  if (!gist.files || !gist.files[GIST_FILENAME]) {
    throw new Error('Gist data file not found');
  }

  const content = gist.files[GIST_FILENAME].content;
  return JSON.parse(content);
}

/**
 * Verify GitHub Token
 * @param {string} token - GitHub Personal Access Token
 * @returns {Promise<boolean>} - True if token is valid
 */
async function verifyToken(token) {
  try {
    const response = await fetch('https://api.github.com/user', {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/vnd.github+json'
      }
    });
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Custom Gist Error class
 */
class GistError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
    this.name = 'GistError';
  }

  static isAuthError(error) {
    return error.status === 401;
  }

  static isForbiddenError(error) {
    return error.status === 403;
  }

  static isNotFoundError(error) {
    return error.status === 404;
  }
}
```

**Step 2: Verify file created**

File should exist at `src/utils/gist.js` with all functions.

**Step 3: Commit**

```bash
git add src/utils/gist.js
git commit -m "feat(sync): add GitHub Gist API utility module"
```

---

## Task 3: Add Cloud Sync UI to Options Page

**Files:**
- Modify: `src/options/options.html`
- Modify: `src/options/options.css`

**Step 1: Add sync section HTML**

Insert before `</div>` closing the container (before the modals):

```html
    <!-- Cloud Sync Section -->
    <section class="section">
      <h2>Cloud Sync (GitHub Gist)</h2>

      <div class="form-group">
        <label for="githubToken">GitHub Personal Access Token:</label>
        <input type="password" id="githubToken" placeholder="ghp_xxxxxxxxxxxx" />
        <small class="help-text">Token will be saved locally. Requires <code>gist</code> scope. <a href="https://github.com/settings/tokens/new" target="_blank">Create Token</a></small>
      </div>

      <div class="form-group">
        <label for="gistId">Gist ID:</label>
        <input type="text" id="gistId" placeholder="Auto-created on first upload" readonly />
        <small class="help-text">Leave empty to create a new Gist, or enter existing Gist ID to use.</small>
      </div>

      <div class="actions">
        <button id="saveToken" class="btn btn-primary">Save Token</button>
        <button id="uploadData" class="btn btn-success">Upload to Cloud</button>
        <button id="downloadData" class="btn btn-info">Download from Cloud</button>
      </div>

      <div id="syncStatus" class="sync-status"></div>
    </section>
```

**Step 2: Add CSS styles**

Add to `src/options/options.css` at end:

```css
/* Cloud Sync Styles */
.help-text {
  display: block;
  color: #7f8c8d;
  font-size: 12px;
  margin-top: 4px;
}

.help-text code {
  background-color: #f8f9fa;
  padding: 2px 4px;
  border-radius: 3px;
  font-family: 'Courier New', monospace;
}

.help-text a {
  color: #3498db;
  text-decoration: none;
}

.help-text a:hover {
  text-decoration: underline;
}

.sync-status {
  margin-top: 15px;
  padding: 10px;
  border-radius: 4px;
  display: none;
}

.sync-status.show {
  display: flex;
  align-items: center;
  gap: 8px;
}

.sync-status.sync-success {
  background-color: #d4edda;
  color: #155724;
  border: 1px solid #c3e6cb;
}

.sync-status.sync-error {
  background-color: #f8d7da;
  color: #721c24;
  border: 1px solid #f5c6cb;
}

.sync-status.sync-loading {
  background-color: #fff3cd;
  color: #856404;
  border: 1px solid #ffeaa7;
}

.status-icon {
  font-size: 16px;
}

.status-text {
  font-size: 14px;
}
```

**Step 3: Verify HTML structure and CSS**

No syntax errors expected.

**Step 4: Commit**

```bash
git add src/options/options.html src/options/options.css
git commit -m "feat(sync): add cloud sync UI to options page"
```

---

## Task 4: Implement Sync Logic in Options JS

**Files:**
- Modify: `src/options/options.js`

**Step 1: Add gist script import**

Add after existing script imports (around line 120):
```html
<script src="../utils/gist.js"></script>
```

**Step 2: Add sync state and initialization**

Add at top of file with other state variables:
```javascript
// Currently editing data
let currentEditingWebsite = null;
let currentEditingPrompt = null;
// Sync settings state
let syncSettings = null;
```

**Step 3: Add loadSyncSettings function**

Add before setupEventListeners function:
```javascript
/**
 * Load sync settings from storage
 */
async function loadSyncSettings() {
  try {
    syncSettings = await getSyncSettings();
    document.getElementById('githubToken').value = syncSettings.githubToken || '';
    document.getElementById('gistId').value = syncSettings.gistId || '';
  } catch (error) {
    console.error('Failed to load sync settings:', error);
  }
}
```

**Step 4: Add showSyncStatus function**

Add after loadSyncSettings:
```javascript
/**
 * Show sync status message
 */
function showSyncStatus(type, message) {
  const statusEl = document.getElementById('syncStatus');
  statusEl.className = `sync-status show sync-${type}`;

  const icon = type === 'loading' ? '⏳' : type === 'success' ? '✓' : '✗';
  statusEl.innerHTML = `
    <span class="status-icon">${icon}</span>
    <span class="status-text">${escapeHtml(message)}</span>
  `;

  // Auto-hide success/error messages after 5 seconds
  if (type !== 'loading') {
    setTimeout(() => {
      statusEl.classList.remove('show');
    }, 5000);
  }
}
```

**Step 5: Add event handlers**

Add to setupEventListeners function before closing:
```javascript
  // Save token button
  document.getElementById('saveToken').addEventListener('click', handleSaveToken);

  // Upload data button
  document.getElementById('uploadData').addEventListener('click', handleUploadData);

  // Download data button
  document.getElementById('downloadData').addEventListener('click', handleDownloadData);
```

**Step 6: Add handler functions**

Add at end of file:

```javascript
/**
 * Handle save token button
 */
async function handleSaveToken() {
  const token = document.getElementById('githubToken').value.trim();

  if (!token) {
    showSyncStatus('error', 'Please enter a GitHub Token');
    return;
  }

  try {
    showSyncStatus('loading', 'Verifying token...');

    const isValid = await verifyToken(token);

    if (!isValid) {
      showSyncStatus('error', 'GitHub Token 无效，请重新输入');
      return;
    }

    syncSettings.githubToken = token;
    await saveSyncSettings(syncSettings);

    showSyncStatus('success', 'Token saved successfully!');
  } catch (error) {
    console.error('Save token failed:', error);
    showSyncStatus('error', `Failed to save token: ${error.message}`);
  }
}

/**
 * Handle upload data button
 */
async function handleUploadData() {
  if (!syncSettings?.githubToken) {
    showSyncStatus('error', 'Please save a GitHub Token first');
    return;
  }

  try {
    showSyncStatus('loading', 'Uploading to GitHub Gist...');

    // Get all data
    const data = await getAllData();

    // Upload to gist
    const gist = await uploadToGist(
      syncSettings.githubToken,
      syncSettings.gistId,
      data
    );

    // Update sync settings
    syncSettings.gistId = gist.id;
    syncSettings.gistUrl = gist.html_url;
    syncSettings.lastUploadTime = Date.now();
    syncSettings.lastSyncTime = Date.now();
    await saveSyncSettings(syncSettings);

    // Update UI
    document.getElementById('gistId').value = gist.id;

    showSyncStatus('success', `Data uploaded! Gist: ${gist.html_url}`);
  } catch (error) {
    console.error('Upload failed:', error);

    if (GistError.isAuthError(error)) {
      showSyncStatus('error', 'GitHub Token 无效，请重新输入');
      syncSettings.githubToken = '';
      await saveSyncSettings(syncSettings);
      document.getElementById('githubToken').value = '';
    } else if (GistError.isForbiddenError(error)) {
      showSyncStatus('error', 'Token 缺少 gist 权限');
    } else {
      showSyncStatus('error', `Upload failed: ${error.message}`);
    }
  }
}

/**
 * Handle download data button
 */
async function handleDownloadData() {
  if (!syncSettings?.githubToken) {
    showSyncStatus('error', 'Please save a GitHub Token first');
    return;
  }

  const gistId = document.getElementById('gistId').value.trim();

  if (!gistId) {
    showSyncStatus('error', 'No Gist ID found. Please upload data first, or enter an existing Gist ID');
    return;
  }

  // Confirm before overwriting
  if (!confirm('This will overwrite your local data. Continue?')) {
    return;
  }

  try {
    showSyncStatus('loading', 'Downloading from GitHub Gist...');

    // Download from gist
    const data = await downloadFromGist(syncSettings.githubToken, gistId);

    // Validate data format
    if (!data.websites || !data.prompts) {
      throw new Error('云端数据格式错误');
    }

    // Save all data
    await saveAllData(data);

    // Update sync settings
    syncSettings.gistId = gistId;
    syncSettings.lastSyncTime = Date.now();
    await saveSyncSettings(syncSettings);

    // Refresh UI
    await loadWebsites();
    await loadPrompts();

    showSyncStatus('success', `Data downloaded! ${data.websites.length} websites, ${data.prompts.length} prompts`);
  } catch (error) {
    console.error('Download failed:', error);

    if (GistError.isAuthError(error)) {
      showSyncStatus('error', 'GitHub Token 无效，请重新输入');
      syncSettings.githubToken = '';
      await saveSyncSettings(syncSettings);
      document.getElementById('githubToken').value = '';
    } else if (GistError.isNotFoundError(error)) {
      showSyncStatus('error', 'Gist 不存在，请重新上传');
      syncSettings.gistId = '';
      syncSettings.gistUrl = '';
      await saveSyncSettings(syncSettings);
      document.getElementById('gistId').value = '';
    } else {
      showSyncStatus('error', `Download failed: ${error.message}`);
    }
  }
}
```

**Step 7: Update initialization**

Update DOMContentLoaded handler:
```javascript
document.addEventListener('DOMContentLoaded', async () => {
  await loadWebsites();
  await loadPrompts();
  await loadSyncSettings();
  setupEventListeners();
});
```

**Step 8: Verify syntax**

No syntax errors expected.

**Step 9: Commit**

```bash
git add src/options/options.js src/options/options.html
git commit -m "feat(sync): implement sync logic in options page"
```

---

## Task 5: Update README Documentation

**Files:**
- Modify: `README.md`

**Step 1: Add Cloud Sync section**

Add after "Data Persistence" section:

```markdown
### 6) Cloud Sync (GitHub Gist)
- Save GitHub Personal Access Token in settings
- Upload all data (websites + prompts) to GitHub Gist
- Download data from Gist to local storage
- Auto-creates new Gist on first upload
- Supports using existing Gist by entering Gist ID
```

**Step 2: Update Usage section**

Add after "Configure Prompts":

```markdown
### Cloud Sync Setup
1. Go to GitHub Settings → Developer settings → Personal access tokens → Tokens (classic)
2. Generate new token with `gist` scope
3. In Options page "Cloud Sync" section, paste the token and click "Save Token"
4. Click "Upload to Cloud" to create/update your Gist
5. On another device, enter the same token and Gist ID, then click "Download from Cloud"
```

**Step 3: Verify markdown syntax**

No syntax errors expected.

**Step 4: Commit**

```bash
git add README.md
git commit -m "docs(readme): add cloud sync documentation"
```

---

## Task 6: Manual Testing

**Files:** (None - manual testing)

**Step 1: Test token validation**

1. Load extension in Chrome
2. Open Options page
3. Enter invalid token and click "Save Token"
4. Expected: Error message "GitHub Token 无效"
5. Enter valid token (create at github.com/settings/tokens)
6. Expected: Success message

**Step 2: Test upload (new Gist)**

1. Add some websites and prompts
2. Click "Upload to Cloud"
3. Expected: Loading animation, then success with Gist URL
4. Check Gist ID is populated
5. Go to GitHub Gist page, verify data exists

**Step 3: Test upload (update existing)**

1. Modify local data
2. Click "Upload to Cloud" again
3. Expected: Success, same Gist ID
4. Verify Gist data is updated

**Step 4: Test download**

1. Clear local data or modify it
2. Click "Download from Cloud"
3. Confirm dialog
4. Expected: Local data restored from cloud

**Step 5: Test error scenarios**

- Disconnect network and try upload → "网络错误"
- Delete Gist and try download → "Gist 不存在"
- Use token without gist scope → "Token 缺少 gist 权限"

**Step 6: Commit final changes** (if any tweaks needed)

---

## Summary

This plan adds complete cloud sync functionality using GitHub Gist as the storage backend. The implementation follows these principles:

- **DRY**: Reuses existing storage utilities
- **YAGNI**: Only implements required features (manual sync, simple overwrite)
- **TDD-ready**: Functions are small and testable
- **Frequent commits**: Each task is committed independently

Total estimated time: 30-45 minutes
