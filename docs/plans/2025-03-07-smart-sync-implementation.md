# Smart Sync Conflict Resolution Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add intelligent conflict resolution to cloud sync - automatic merge for non-conflicting data, dialog for true conflicts, and upload preview before overwriting.

**Architecture:** Create a merge utility module that compares local and cloud data by unique keys (URL for websites, title for prompts). Modify download flow to use merge logic with conflict dialog. Modify upload flow to show preview of changes before overwriting.

**Tech Stack:** Vanilla JavaScript, Chrome Extension APIs

---

## Task 1: Create Merge Utility Module

**Files:**
- Create: `src/utils/merge.js`

**Step 1: Create merge utility file**

```javascript
/**
 * Data Merge Utility for Smart Sync
 */

/**
 * Create a key-value map from array
 * @param {Array} array - Array of objects
 * @param {string} key - Property to use as key
 * @returns {Object} - Map of key to object
 */
function keyBy(array, key) {
  const map = {};
  for (const item of array) {
    if (item && item[key]) {
      map[item[key]] = item;
    }
  }
  return map;
}

/**
 * Check if two objects are deeply equal (for comparing items)
 * @param {Object} a - First object
 * @param {Object} b - Second object
 * @returns {boolean} - True if equal
 */
function isEqual(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Get union of two object's keys
 * @param {Object} a - First object
 * @param {Object} b - Second object
 * @returns {Array} - Array of unique keys
 */
function unionKeys(a, b) {
  return [...new Set([...Object.keys(a), ...Object.keys(b)])];
}

/**
 * Merge local and cloud data
 * @param {Object} localData - Local data {websites, prompts}
 * @param {Object} cloudData - Cloud data {websites, prompts}
 * @returns {Object} - {merged, conflicts} where merged is the result and conflicts are unresolved
 */
function mergeData(localData, cloudData) {
  const merged = { websites: [], prompts: [] };
  const conflicts = { websites: [], prompts: [] };

  // Merge websites by URL
  const localWebsitesByUrl = keyBy(localData.websites || [], 'url');
  const cloudWebsitesByUrl = keyBy(cloudData.websites || [], 'url');

  for (const url of unionKeys(localWebsitesByUrl, cloudWebsitesByUrl)) {
    const local = localWebsitesByUrl[url];
    const cloud = cloudWebsitesByUrl[url];

    if (!local) {
      // Cloud only - add from cloud
      merged.websites.push(cloud);
    } else if (!cloud) {
      // Local only - keep local
      merged.websites.push(local);
    } else if (isEqual(local, cloud)) {
      // Same - keep local (doesn't matter which)
      merged.websites.push(local);
    } else {
      // Conflict - both exist but different
      conflicts.websites.push({
        key: url,
        local: local,
        cloud: cloud
      });
    }
  }

  // Merge prompts by title
  const localPromptsByTitle = keyBy(localData.prompts || [], 'title');
  const cloudPromptsByTitle = keyBy(cloudData.prompts || [], 'title');

  for (const title of unionKeys(localPromptsByTitle, cloudPromptsByTitle)) {
    const local = localPromptsByTitle[title];
    const cloud = cloudPromptsByTitle[title];

    if (!local) {
      merged.prompts.push(cloud);
    } else if (!cloud) {
      merged.prompts.push(local);
    } else if (isEqual(local, cloud)) {
      merged.prompts.push(local);
    } else {
      conflicts.prompts.push({
        key: title,
        local: local,
        cloud: cloud
      });
    }
  }

  return { merged, conflicts };
}

/**
 * Check if conflicts object has any conflicts
 * @param {Object} conflicts - Conflicts object
 * @returns {boolean} - True if there are conflicts
 */
function hasConflicts(conflicts) {
  return (conflicts.websites && conflicts.websites.length > 0) ||
         (conflicts.prompts && conflicts.prompts.length > 0);
}

/**
 * Compare local data with cloud data for upload preview
 * @param {Object} localData - Local data
 * @param {Object} cloudData - Cloud data (or null for first upload)
 * @returns {Object} - Preview data with changes
 */
function compareForUpload(localData, cloudData) {
  const result = {
    websites: { add: [], modify: [], remove: [], unchanged: [] },
    prompts: { add: [], modify: [], remove: [], unchanged: [] },
    summary: { add: 0, modify: 0, remove: 0 }
  };

  if (!cloudData) {
    // First upload - everything is added
    result.websites.add = localData.websites || [];
    result.prompts.add = localData.prompts || [];
    result.summary.add = (localData.websites?.length || 0) + (localData.prompts?.length || 0);
    return result;
  }

  // Compare websites
  const localWebsitesByUrl = keyBy(localData.websites || [], 'url');
  const cloudWebsitesByUrl = keyBy(cloudData.websites || [], 'url');

  for (const url of unionKeys(localWebsitesByUrl, cloudWebsitesByUrl)) {
    const local = localWebsitesByUrl[url];
    const cloud = cloudWebsitesByUrl[url];

    if (!local) {
      result.websites.remove.push(cloud);
      result.summary.remove++;
    } else if (!cloud) {
      result.websites.add.push(local);
      result.summary.add++;
    } else if (isEqual(local, cloud)) {
      result.websites.unchanged.push(local);
    } else {
      result.websites.modify.push({ local, cloud });
      result.summary.modify++;
    }
  }

  // Compare prompts
  const localPromptsByTitle = keyBy(localData.prompts || [], 'title');
  const cloudPromptsByTitle = keyBy(cloudData.prompts || [], 'title');

  for (const title of unionKeys(localPromptsByTitle, cloudPromptsByTitle)) {
    const local = localPromptsByTitle[title];
    const cloud = cloudPromptsByTitle[title];

    if (!local) {
      result.prompts.remove.push(cloud);
      result.summary.remove++;
    } else if (!cloud) {
      result.prompts.add.push(local);
      result.summary.add++;
    } else if (isEqual(local, cloud)) {
      result.prompts.unchanged.push(local);
    } else {
      result.prompts.modify.push({ local, cloud });
      result.summary.modify++;
    }
  }

  return result;
}
```

**Step 2: Verify syntax**

No syntax errors expected.

**Step 3: Commit**

```bash
git add src/utils/merge.js
git commit -m "feat(sync): add merge utility module"
```

---

## Task 2: Add Conflict Dialog HTML

**Files:**
- Modify: `src/options/options.html`

**Step 1: Add conflict modal HTML**

Insert before the closing `</div>` of the container (before existing modals):

```html
    <!-- Conflict Resolution Modal -->
    <div id="conflictModal" class="modal">
      <div class="modal-content conflict-dialog">
        <span class="close" data-target="conflictModal">&times;</span>
        <h2>Resolve Sync Conflicts</h2>
        <p id="conflictSummary">Found N conflicts. Please choose how to resolve each:</p>

        <div class="conflict-list" id="conflictList">
          <!-- Dynamically populated -->
        </div>

        <div class="conflict-actions">
          <button class="btn btn-secondary cancel-btn">Cancel Sync</button>
          <button class="btn btn-primary apply-btn" disabled>Apply Resolutions</button>
        </div>
      </div>
    </div>
```

**Step 2: Verify HTML structure**

No syntax errors expected.

**Step 3: Commit**

```bash
git add src/options/options.html
git commit -m "feat(sync): add conflict resolution modal HTML"
```

---

## Task 3: Add Upload Preview Dialog HTML

**Files:**
- Modify: `src/options/options.html`

**Step 1: Add upload preview modal HTML**

Insert after the conflict modal (before existing modals):

```html
    <!-- Upload Preview Modal -->
    <div id="uploadPreviewModal" class="modal">
      <div class="modal-content upload-preview-dialog">
        <span class="close" data-target="uploadPreviewModal">&times;</span>
        <h2>Upload Preview</h2>
        <p>The following changes will be made to your cloud data:</p>

        <div class="preview-changes" id="previewChanges">
          <!-- Dynamically populated -->
        </div>

        <div class="preview-summary" id="previewSummary">
          <!-- Dynamically populated -->
        </div>

        <div class="preview-actions">
          <button class="btn btn-secondary cancel-btn">Cancel</button>
          <button class="btn btn-success confirm-btn">Upload to Cloud</button>
        </div>
      </div>
    </div>
```

**Step 2: Verify HTML structure**

No syntax errors expected.

**Step 3: Commit**

```bash
git add src/options/options.html
git commit -m "feat(sync): add upload preview modal HTML"
```

---

## Task 4: Add Dialog CSS Styles

**Files:**
- Modify: `src/options/options.css`

**Step 1: Add conflict dialog styles**

Add at end of file:

```css
/* Conflict Dialog Styles */
.conflict-dialog {
  max-width: 800px;
  max-height: 80vh;
  overflow-y: auto;
}

.conflict-list {
  max-height: 400px;
  overflow-y: auto;
  margin: 20px 0;
}

.conflict-item {
  margin-bottom: 20px;
  padding: 15px;
  border: 1px solid #ddd;
  border-radius: 4px;
  background-color: #f8f9fa;
}

.conflict-item h3 {
  margin: 0 0 10px 0;
  font-size: 16px;
  color: #333;
}

.conflict-versions {
  display: flex;
  gap: 20px;
}

.version {
  flex: 1;
  padding: 10px;
  border-radius: 4px;
  border: 2px solid transparent;
  cursor: pointer;
  transition: all 0.2s;
}

.version:hover {
  border-color: #999;
}

.version.local {
  background-color: #e3f2fd;
}

.version.cloud {
  background-color: #f3e5f5;
}

.version.selected {
  border-color: #2196f3;
  box-shadow: 0 0 0 2px rgba(33, 150, 243, 0.3);
}

.version h4 {
  margin: 0 0 8px 0;
  font-size: 14px;
}

.version pre {
  background-color: rgba(255, 255, 255, 0.7);
  padding: 8px;
  border-radius: 3px;
  font-size: 12px;
  white-space: pre-wrap;
  word-break: break-all;
}

.version button {
  margin-top: 10px;
  width: 100%;
}

.conflict-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 20px;
}

/* Upload Preview Dialog Styles */
.upload-preview-dialog {
  max-width: 600px;
  max-height: 80vh;
  overflow-y: auto;
}

.preview-changes {
  margin: 20px 0;
}

.preview-changes h3 {
  font-size: 16px;
  margin: 15px 0 10px 0;
}

.preview-changes ul {
  list-style: none;
  padding-left: 0;
}

.preview-changes li {
  padding: 8px 12px;
  margin: 4px 0;
  border-radius: 4px;
  font-size: 14px;
}

.preview-changes li.add {
  background-color: #d4edda;
  color: #155724;
}

.preview-changes li.modify {
  background-color: #fff3cd;
  color: #856404;
}

.preview-changes li.delete {
  background-color: #f8d7da;
  color: #721c24;
}

.preview-summary {
  padding: 10px;
  background-color: #e9ecef;
  border-radius: 4px;
  text-align: center;
  font-weight: bold;
}

.preview-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 20px;
}
```

**Step 2: Verify CSS syntax**

No syntax errors expected.

**Step 3: Commit**

```bash
git add src/options/options.css
git commit -m "feat(sync): add dialog styles for conflict resolution and upload preview"
```

---

## Task 5: Add Merge Script Import

**Files:**
- Modify: `src/options/options.html`

**Step 1: Add merge.js script import**

Add after gist.js import (around line 121):

```html
<script src="../utils/merge.js"></script>
```

**Step 2: Verify HTML structure**

No syntax errors expected.

**Step 3: Commit**

```bash
git add src/options/options.html
git commit -m "feat(sync): add merge utility script import"
```

---

## Task 6: Add Conflict Resolution Functions

**Files:**
- Modify: `src/options/options.js`

**Step 1: Add conflict resolution state variable**

Add at top of file with other state variables (after line 5):

```javascript
// Conflict resolution state
let conflictResolutions = null;
```

**Step 2: Add showConflictDialog function**

Add after showSyncStatus function:

```javascript
/**
 * Show conflict resolution dialog
 * @param {Object} conflicts - Conflicts object
 * @returns {Promise<Object>} - Resolutions or {cancelled: true}
 */
function showConflictDialog(conflicts) {
  return new Promise((resolve) => {
    conflictResolutions = {
      websites: {},
      prompts: {},
      cancelled: false
    };

    const modal = document.getElementById('conflictModal');
    const listEl = document.getElementById('conflictList');
    const summaryEl = document.getElementById('conflictSummary');
    const applyBtn = modal.querySelector('.apply-btn');
    const cancelBtn = modal.querySelector('.cancel-btn');

    // Count total conflicts
    const totalConflicts = (conflicts.websites?.length || 0) + (conflicts.prompts?.length || 0);
    summaryEl.textContent = `Found ${totalConflicts} conflict${totalConflicts > 1 ? 's' : ''}. Please choose how to resolve each:`;

    // Clear and populate conflict list
    listEl.innerHTML = '';

    // Add website conflicts
    conflicts.websites.forEach((conflict, index) => {
      const item = createConflictItem(conflict, 'website', `website-${index}`);
      listEl.appendChild(item);
    });

    // Add prompt conflicts
    conflicts.prompts.forEach((conflict, index) => {
      const item = createConflictItem(conflict, 'prompt', `prompt-${index}`);
      listEl.appendChild(item);
    });

    // Apply button handler
    applyBtn.onclick = () => {
      modal.style.display = 'none';
      resolve(conflictResolutions);
    };

    // Cancel button handler
    cancelBtn.onclick = () => {
      modal.style.display = 'none';
      resolve({ cancelled: true });
    };

    // Show modal
    modal.style.display = 'block';
  });
}

/**
 * Create a conflict item element
 * @param {Object} conflict - Conflict object
 * @param {string} type - 'website' or 'prompt'
 * @param {string} id - Unique ID for this conflict
 * @returns {HTMLElement} - Conflict item element
 */
function createConflictItem(conflict, type, id) {
  const item = document.createElement('div');
  item.className = 'conflict-item';
  item.dataset.conflictId = id;

  const title = type === 'website' ? `Website: ${conflict.key}` : `Prompt: ${conflict.key}`;
  item.innerHTML = `
    <h3>${escapeHtml(title)}</h3>
    <div class="conflict-versions">
      <div class="version local" data-conflict="${id}" data-choice="local">
        <h4>Local Version</h4>
        <pre>${escapeHtml(JSON.stringify(conflict.local, null, 2))}</pre>
        <button class="btn btn-primary choose-local">Use Local</button>
      </div>
      <div class="version cloud" data-conflict="${id}" data-choice="cloud">
        <h4>Cloud Version</h4>
        <pre>${escapeHtml(JSON.stringify(conflict.cloud, null, 2))}</pre>
        <button class="btn btn-success choose-cloud">Use Cloud</button>
      </div>
    </div>
  `;

  // Add click handlers
  const localBtn = item.querySelector('.choose-local');
  const cloudBtn = item.querySelector('.choose-cloud');

  localBtn.addEventListener('click', () => selectConflictResolution(id, type, 'local', item));
  cloudBtn.addEventListener('click', () => selectConflictResolution(id, type, 'cloud', item));

  return item;
}

/**
 * Handle conflict resolution selection
 * @param {string} id - Conflict ID
 * @param {string} type - 'website' or 'prompt'
 * @param {string} choice - 'local' or 'cloud'
 * @param {HTMLElement} item - Conflict item element
 */
function selectConflictResolution(id, type, choice, item) {
  // Store resolution
  if (type === 'website') {
    conflictResolutions.websites[id] = choice;
  } else {
    conflictResolutions.prompts[id] = choice;
  }

  // Update UI
  const versions = item.querySelectorAll('.version');
  versions.forEach(v => v.classList.remove('selected'));
  item.querySelector(`.version.${choice}`).classList.add('selected');

  // Check if all conflicts resolved
  checkAllConflictsResolved();
}

/**
 * Check if all conflicts have resolutions and enable apply button
 */
function checkAllConflictsResolved() {
  const totalConflicts = document.querySelectorAll('.conflict-item').length;
  const resolvedCount = document.querySelectorAll('.version.selected').length;
  const applyBtn = document.querySelector('.conflict-actions .apply-btn');

  applyBtn.disabled = totalConflicts !== resolvedCount;
}
```

**Step 3: Verify syntax**

No syntax errors expected.

**Step 4: Commit**

```bash
git add src/options/options.js
git commit -m "feat(sync): add conflict resolution dialog functions"
```

---

## Task 7: Add Upload Preview Functions

**Files:**
- Modify: `src/options/options.js`

**Step 1: Add showUploadPreview function**

Add after the conflict resolution functions:

```javascript
/**
 * Show upload preview dialog
 * @param {Object} previewData - Preview data from compareForUpload
 * @returns {Promise<boolean>} - True if user confirms upload
 */
function showUploadPreview(previewData) {
  return new Promise((resolve) => {
    const modal = document.getElementById('uploadPreviewModal');
    const changesEl = document.getElementById('previewChanges');
    const summaryEl = document.getElementById('previewSummary');
    const confirmBtn = modal.querySelector('.confirm-btn');
    const cancelBtn = modal.querySelector('.cancel-btn');

    // Build changes HTML
    let html = '';

    // Websites
    if (previewData.websites.add.length > 0 ||
        previewData.websites.modify.length > 0 ||
        previewData.websites.remove.length > 0) {

      html += '<h3>Websites</h3><ul>';

      previewData.websites.add.forEach(item => {
        html += `<li class="add">+ Add: ${escapeHtml(item.name || item.url)}</li>`;
      });

      previewData.websites.modify.forEach(({local, cloud}) => {
        html += `<li class="modify">~ Modify: ${escapeHtml(local.url)} (name changed from "${escapeHtml(cloud.name)}" to "${escapeHtml(local.name)}")</li>`;
      });

      previewData.websites.remove.forEach(item => {
        html += `<li class="delete">- Remove: ${escapeHtml(item.name || item.url)}</li>`;
      });

      html += '</ul>';
    }

    // Prompts
    if (previewData.prompts.add.length > 0 ||
        previewData.prompts.modify.length > 0 ||
        previewData.prompts.remove.length > 0) {

      html += '<h3>Prompts</h3><ul>';

      previewData.prompts.add.forEach(item => {
        html += `<li class="add">+ Add: ${escapeHtml(item.title)}</li>`;
      });

      previewData.prompts.modify.forEach(({local, cloud}) => {
        html += `<li class="modify">~ Modify: ${escapeHtml(local.title)}</li>`;
      });

      previewData.prompts.remove.forEach(item => {
        html += `<li class="delete">- Remove: ${escapeHtml(item.title)}</li>`;
      });

      html += '</ul>';
    }

    // Summary
    const { add, modify, remove } = previewData.summary;
    summaryEl.textContent = `Total: ${add} addition${add !== 1 ? 's' : ''}, ${modify} modification${modify !== 1 ? 's' : ''}, ${remove} removal${remove !== 1 ? 's' : ''}`;

    changesEl.innerHTML = html || '<p>No changes to preview</p>';

    // Button handlers
    confirmBtn.onclick = () => {
      modal.style.display = 'none';
      resolve(true);
    };

    cancelBtn.onclick = () => {
      modal.style.display = 'none';
      resolve(false);
    };

    // Show modal
    modal.style.display = 'block';
  });
}
```

**Step 2: Verify syntax**

No syntax errors expected.

**Step 3: Commit**

```bash
git add src/options/options.js
git commit -m "feat(sync): add upload preview dialog function"
```

---

## Task 8: Update handleDownloadData to Use Merge

**Files:**
- Modify: `src/options/options.js`

**Step 1: Replace handleDownloadData function**

Replace the existing handleDownloadData function (lines 490-550) with:

```javascript
/**
 * Handle download data button with smart merge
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

  try {
    showSyncStatus('loading', 'Downloading from GitHub Gist...');

    // Download from gist
    const cloudData = await downloadFromGist(syncSettings.githubToken, gistId);

    // Validate data format
    if (!cloudData.websites || !cloudData.prompts) {
      throw new Error('云端数据格式错误');
    }

    // Get local data
    const localData = await getAllData();

    // Perform merge
    const { merged, conflicts } = mergeData(localData, cloudData);

    // Show conflict dialog if needed
    if (hasConflicts(conflicts)) {
      const resolutions = await showConflictDialog(conflicts);

      if (resolutions.cancelled) {
        showSyncStatus('error', 'Sync cancelled');
        return;
      }

      // Apply resolutions
      applyResolutions(merged, conflicts, resolutions);
    }

    // Save merged data
    await saveAllData(merged);

    // Update sync settings
    syncSettings.gistId = gistId;
    syncSettings.lastSyncTime = Date.now();
    await saveSyncSettings(syncSettings);

    // Refresh UI
    await loadWebsites();
    await loadPrompts();

    const conflictCount = (conflicts.websites?.length || 0) + (conflicts.prompts?.length || 0);
    const message = conflictCount > 0
      ? `Sync complete! Resolved ${conflictCount} conflict${conflictCount > 1 ? 's' : ''}`
      : `Sync complete! ${merged.websites.length} websites, ${merged.prompts.length} prompts`;

    showSyncStatus('success', message);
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

/**
 * Apply conflict resolutions to merged data
 * @param {Object} merged - Merged data
 * @param {Object} conflicts - Conflicts object
 * @param {Object} resolutions - User's resolutions
 */
function applyResolutions(merged, conflicts, resolutions) {
  // Apply website resolutions
  conflicts.websites.forEach((conflict, index) => {
    const id = `website-${index}`;
    const choice = resolutions.websites[id];

    if (choice === 'local') {
      // Find and replace with local version
      const idx = merged.websites.findIndex(w => w.url === conflict.key);
      if (idx !== -1) {
        merged.websites[idx] = conflict.local;
      }
    } else if (choice === 'cloud') {
      // Already using cloud version (from merge), do nothing
      const idx = merged.websites.findIndex(w => w.url === conflict.key);
      if (idx !== -1) {
        merged.websites[idx] = conflict.cloud;
      }
    }
  });

  // Apply prompt resolutions
  conflicts.prompts.forEach((conflict, index) => {
    const id = `prompt-${index}`;
    const choice = resolutions.prompts[id];

    if (choice === 'local') {
      const idx = merged.prompts.findIndex(p => p.title === conflict.key);
      if (idx !== -1) {
        merged.prompts[idx] = conflict.local;
      }
    } else if (choice === 'cloud') {
      const idx = merged.prompts.findIndex(p => p.title === conflict.key);
      if (idx !== -1) {
        merged.prompts[idx] = conflict.cloud;
      }
    }
  });
}
```

**Step 2: Verify syntax**

No syntax errors expected.

**Step 3: Commit**

```bash
git add src/options/options.js
git commit -m "feat(sync): update download to use smart merge with conflict resolution"
```

---

## Task 9: Update handleUploadData to Show Preview

**Files:**
- Modify: `src/options/options.js`

**Step 1: Replace handleUploadData function**

Replace the existing handleUploadData function (lines 441-485) with:

```javascript
/**
 * Handle upload data button with preview
 */
async function handleUploadData() {
  if (!syncSettings?.githubToken) {
    showSyncStatus('error', 'Please save a GitHub Token first');
    return;
  }

  try {
    // Get all local data
    const localData = await getAllData();

    // Fetch cloud data for comparison if Gist exists
    let previewData = null;

    if (syncSettings.gistId) {
      showSyncStatus('loading', 'Comparing with cloud data...');

      try {
        const cloudData = await downloadFromGist(syncSettings.githubToken, syncSettings.gistId);

        if (cloudData.websites && cloudData.prompts) {
          previewData = compareForUpload(localData, cloudData);
        }
      } catch (error) {
        // If fetch fails, show as first upload
        console.warn('Could not fetch cloud data for preview:', error);
        previewData = null;
      }
    }

    // Create preview for first upload
    if (!previewData) {
      previewData = {
        websites: { add: localData.websites || [], modify: [], remove: [] },
        prompts: { add: localData.prompts || [], modify: [], remove: [] },
        summary: {
          add: (localData.websites?.length || 0) + (localData.prompts?.length || 0),
          modify: 0,
          remove: 0
        }
      };
    }

    // Show preview dialog
    const confirmed = await showUploadPreview(previewData);

    if (!confirmed) {
      showSyncStatus('error', 'Upload cancelled');
      return;
    }

    // Perform upload
    showSyncStatus('loading', 'Uploading to GitHub Gist...');

    const gist = await uploadToGist(
      syncSettings.githubToken,
      syncSettings.gistId,
      localData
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
```

**Step 2: Verify syntax**

No syntax errors expected.

**Step 3: Commit**

```bash
git add src/options/options.js
git commit -m "feat(sync): update upload to show preview before overwriting cloud"
```

---

## Task 10: Manual Testing

**Files:** (None - manual testing)

**Step 1: Test download without conflicts**

1. Add websites/prompts locally only
2. Add different websites/prompts in Gist (via GitHub web UI)
3. Click "Download from Cloud"
4. Expected: Auto-merges without showing dialog
5. Verify: Local + cloud items both present

**Step 2: Test download with conflicts**

1. Add same website locally and in Gist with different names
2. Click "Download from Cloud"
3. Expected: Shows conflict dialog
4. Select "Use Local" for one, "Use Cloud" for another
5. Click "Apply Resolutions"
6. Verify: Choices applied correctly

**Step 3: Test upload preview (first upload)**

1. Clear Gist ID
2. Add some websites/prompts
3. Click "Upload to Cloud"
4. Expected: Shows preview with all items as additions
5. Confirm upload
6. Verify: Gist created with data

**Step 4: Test upload preview (update existing)**

1. Modify local data (add, modify, remove items)
2. Click "Upload to Cloud"
3. Expected: Shows preview with add/modify/remove items
4. Verify preview shows correct changes
5. Confirm upload
6. Check Gist has updated data

**Step 5: Test cancel operations**

1. Start download with conflicts
2. Click "Cancel Sync"
3. Expected: Dialog closes, local data unchanged

2. Start upload
3. Click "Cancel" in preview
4. Expected: Dialog closes, cloud data unchanged

**Step 6: Commit final tweaks** (if needed)

---

## Summary

This plan adds intelligent conflict resolution to the cloud sync feature:

- **Automatic merge** for non-conflicting data
- **Conflict dialog** for true conflicts (same item modified on both sides)
- **Upload preview** showing changes before overwriting cloud data
- **User choice** in resolving conflicts

Total estimated time: 1.5-2 hours
