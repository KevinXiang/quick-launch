# Cloud Sync Feature Design

**Date:** 2025-03-07
**Status:** Approved

## Overview

Add cloud sync functionality to the Quick Launch Chrome extension using GitHub Gist as the storage backend. Users can manually upload and download their data (websites and prompts) to/from GitHub Gist.

## Requirements Summary

| Requirement | Choice |
|-------------|--------|
| Storage Service | GitHub Gist API |
| Sync Trigger | Manual (user clicks buttons) |
| Token Management | Save in settings page |
| Gist Management | Auto-create on first upload, user editable |
| Conflict Resolution | Simple overwrite |

## Design

### 1. UI Design

Add a new "Cloud Sync" section in the Options page below "Data Management":

```html
<section class="section">
  <h2>Cloud Sync (GitHub Gist)</h2>

  <div class="form-group">
    <label for="githubToken">GitHub Personal Access Token:</label>
    <input type="password" id="githubToken" placeholder="ghp_xxxxxxxxxxxx" />
    <small>Token will be saved locally. Requires <code>gist</code> scope.</small>
  </div>

  <div class="form-group">
    <label for="gistId">Gist ID:</label>
    <input type="text" id="gistId" placeholder="Auto-created on first upload" readonly />
    <small>Leave empty to create a new Gist, or enter existing Gist ID to use.</small>
  </div>

  <div class="actions">
    <button id="saveToken" class="btn btn-primary">Save Token</button>
    <button id="uploadData" class="btn btn-success">Upload to Cloud</button>
    <button id="downloadData" class="btn btn-info">Download from Cloud</button>
  </div>

  <div id="syncStatus" class="sync-status"></div>
</section>
```

### 2. Data Storage

**Local Storage (`chrome.storage.local`):**

```javascript
{
  githubToken: string,      // GitHub Personal Access Token
  gistId: string,           // Gist ID (empty if not created yet)
  gistUrl: string,          // Gist URL (optional, for display)
  lastSyncTime: number,     // Last sync timestamp
  lastUploadTime: number    // Last upload timestamp
}
```

**Gist Data Format:**

```json
{
  "description": "Quick Launch Extension Data",
  "public": false,
  "files": {
    "quick-launch-data.json": {
      "content": "{\"websites\":[...],\"prompts\":[...]}"
    }
  }
}
```

### 3. API Interaction

| Operation | Method | Endpoint | Description |
|-----------|--------|----------|-------------|
| Create Gist | POST | `https://api.github.com/gists` | First upload |
| Update Gist | PATCH | `https://api.github.com/gists/{gist_id}` | Has existing Gist |
| Get Gist | GET | `https://api.github.com/gists/{gist_id}` | Download data |

**Request Headers:**
```
Authorization: Bearer {token}
Accept: application/vnd.github+json
```

### 4. Error Handling

| Error Scenario | Status Code | Handling | User Message |
|----------------|-------------|----------|--------------|
| Invalid Token | 401 | Clear token, re-enter | "GitHub Token 无效，请重新输入" |
| Insufficient Permissions | 403 | Check token scope | "Token 缺少 gist 权限" |
| Gist Not Found | 404 | Clear Gist ID | "Gist 不存在，请重新上传" |
| Network Error | - | Retry once | "网络错误，请检查网络连接" |
| Parse Error | - | Show raw content | "云端数据格式错误" |
| Data Too Large | - | Alert user | "数据过大，无法同步" |

### 5. Testing Strategy

| Test Case | Method |
|-----------|--------|
| Token validation | Enter valid/invalid token, verify error messages |
| Upload - create new Gist | First upload, verify Gist ID saved |
| Upload - update existing | Modify data, upload, verify cloud update |
| Download | Download cloud data, verify local overwrite |
| Network error | Test offline, verify error message |
| Gist replacement | Change Gist ID, test different Gist |

## Implementation Plan

See: [2025-03-07-cloud-sync-implementation.md](./2025-03-07-cloud-sync-implementation.md)
