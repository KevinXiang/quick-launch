# Smart Sync Conflict Resolution Design

**Date:** 2025-03-07
**Status:** Approved

## Overview

Add intelligent conflict resolution to the cloud sync feature. When downloading, automatically merge non-conflicting data and show a dialog for true conflicts. When uploading, show a preview of changes before overwriting cloud data.

## Requirements Summary

| Requirement | Choice |
|-------------|--------|
| Feature Type | Enhance Cloud Sync |
| Enhancement | Smart Conflict Handling |
| Merge Strategy | Automatic bidirectional merge |
| Conflict Definition | Same item modified on both sides |
| Resolution Method | Selection dialog |
| Upload Behavior | Show preview before overwriting |

## Design

### 1. Merge Logic

Download performs automatic intelligent merge with these rules:

| Scenario | Action |
|----------|--------|
| Local only | Keep local |
| Cloud only | Add from cloud |
| Both identical | Skip |
| Both different | **Show conflict dialog** |

**Matching Rules:**
- Websites: matched by `url`
- Prompts: matched by `title`

**Core Function:**
```javascript
async function mergeData(localData, cloudData) {
  const merged = { websites: [], prompts: [] };
  const conflicts = { websites: [], prompts: [] };

  // Merge websites by URL
  const localByUrl = keyBy(localData.websites, 'url');
  const cloudByUrl = keyBy(cloudData.websites, 'url');

  for (const url of union(localByUrl, cloudByUrl)) {
    const local = localByUrl[url];
    const cloud = cloudByUrl[url];

    if (!local) {
      merged.websites.push(cloud);
    } else if (!cloud) {
      merged.websites.push(local);
    } else if (isEqual(local, cloud)) {
      merged.websites.push(local);
    } else {
      conflicts.websites.push({ local, cloud });
    }
  }

  // Same logic for prompts by title...

  return { merged, conflicts };
}
```

### 2. Conflict Dialog UI

When conflicts are detected, show a modal dialog for resolution:

```html
<div id="conflictModal" class="modal">
  <div class="modal-content conflict-dialog">
    <h2>Resolve Sync Conflicts</h2>
    <p>Found {N} conflicts. Please choose how to resolve each:</p>

    <div class="conflict-list">
      <div class="conflict-item">
        <h3>Website: github.com</h3>
        <div class="conflict-versions">
          <div class="version local">
            <h4>Local Version</h4>
            <pre>Name: GitHub, URL: https://github.com</pre>
            <button class="choose-local">Use Local</button>
          </div>
          <div class="version cloud">
            <h4>Cloud Version</h4>
            <pre>Name: GitHub Home, URL: https://github.com</pre>
            <button class="choose-cloud">Use Cloud</button>
          </div>
        </div>
      </div>
    </div>

    <div class="conflict-actions">
      <button class="btn btn-secondary cancel-btn">Cancel Sync</button>
      <button class="btn btn-primary apply-btn">Apply Resolutions</button>
    </div>
  </div>
</div>
```

**User Actions:**
1. View both versions of each conflict
2. Click "Use Local" or "Use Cloud" for each
3. Click "Apply Resolutions" to apply all choices
4. Click "Cancel Sync" to abort

**State Tracking:**
- Unselected = gray
- Selected = highlighted
- Apply button only enabled when all conflicts resolved

### 3. Upload Preview Dialog

Before uploading, fetch cloud data and show what will change:

```html
<div id="uploadPreviewModal" class="modal">
  <div class="modal-content">
    <h2>Upload Preview</h2>
    <p>The following changes will be made to your cloud data:</p>

    <div class="preview-changes">
      <h3>Websites</h3>
      <ul>
        <li class="add">+ Add: github.com</li>
        <li class="modify">~ Modify: google.com (name changed)</li>
        <li class="delete">- Remove: example.com</li>
      </ul>

      <h3>Prompts</h3>
      <ul>
        <li class="add">+ Add: Code Review</li>
        <li class="modify">~ Modify: Bug Fix</li>
      </ul>
    </div>

    <div class="preview-summary">
      <p>Total: 3 additions, 2 modifications, 1 deletion</p>
    </div>

    <div class="preview-actions">
      <button class="btn btn-secondary cancel-btn">Cancel</button>
      <button class="btn btn-success confirm-btn">Upload to Cloud</button>
    </div>
  </div>
</div>
```

**Upload Flow:**
1. Get local data
2. If Gist exists, fetch cloud data and compare
3. Show preview dialog with changes
4. User confirms or cancels
5. Upload if confirmed

### 4. Integration with Existing Code

**Download Flow Changes:**
```javascript
async function handleDownloadData() {
  // Get cloud data
  const cloudData = await downloadFromGist(...);

  // Get local data
  const localData = await getAllData();

  // Perform merge
  const { merged, conflicts } = mergeData(localData, cloudData);

  // Show conflict dialog if needed
  if (hasConflicts(conflicts)) {
    const resolutions = await showConflictDialog(conflicts);
    if (resolutions.cancelled) return;
    applyResolutions(merged, resolutions);
  }

  // Save merged data
  await saveAllData(merged);

  // Refresh UI
  await loadWebsites();
  await loadPrompts();
}
```

**Upload Flow Changes:**
```javascript
async function handleUploadData() {
  const localData = await getAllData();

  // Compare with cloud if Gist exists
  let previewData = null;
  if (syncSettings.gistId) {
    const cloudData = await downloadFromGist(...);
    previewData = compareForUpload(localData, cloudData);
  } else {
    // First upload - show all as additions
    previewData = createPreviewFromLocal(localData);
  }

  // Show preview and get confirmation
  const confirmed = await showUploadPreview(previewData);
  if (!confirmed) return;

  // Perform upload
  const gist = await uploadToGist(...);

  // Update sync settings
  syncSettings.gistId = gist.id;
  // ...
}
```

### 5. Files to Modify

| File | Changes |
|------|---------|
| `src/options/options.html` | Add conflict and preview modals |
| `src/options/options.css` | Add styles for dialogs |
| `src/options/options.js` | Add merge logic, dialog handlers |
| `src/utils/merge.js` | **New** - Merge utility functions |

### 6. CSS Styles

**Conflict Dialog:**
```css
.conflict-dialog {
  max-width: 800px;
  max-height: 80vh;
  overflow-y: auto;
}

.conflict-item {
  margin-bottom: 20px;
  padding: 15px;
  border: 1px solid #ddd;
  border-radius: 4px;
}

.conflict-versions {
  display: flex;
  gap: 20px;
}

.version {
  flex: 1;
  padding: 10px;
  border-radius: 4px;
}

.version.local {
  background-color: #e3f2fd;
}

.version.cloud {
  background-color: #f3e5f5;
}

.version.selected {
  outline: 2px solid #2196f3;
}
```

**Preview Dialog:**
```css
.preview-changes ul {
  list-style: none;
  padding-left: 0;
}

.preview-changes li {
  padding: 8px 12px;
  margin: 4px 0;
  border-radius: 4px;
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
```

## Implementation Plan

See: [2025-03-07-smart-sync-implementation.md](./2025-03-07-smart-sync-implementation.md)
