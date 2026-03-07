# Quick Launch Chrome Extension

A Manifest V3 Chrome extension for quickly opening frequently used websites and managing AI prompts with intelligent cloud sync.

## Current Features

### 1) Website Management and Quick Launch
- Add, edit, and delete websites on the Options page
- Enable/disable each website
- Custom ordering with move up/down controls
- Launch all enabled websites from both Options and Popup pages
- Newly opened tabs are automatically pinned
- Launch-all order is **reverse order** (last item opens first)

### 2) Prompt Management
- Add, edit, and delete prompts on the Options page
- Custom prompt ordering with move up/down controls
- One-click prompt copy in the Popup page
- `Quick Launch Prompts` context menu follows the current prompt order

### 3) Enhanced Context-Menu Copy
- Service Worker handles context-menu click events
- Primary copy path: current tab context
- Fallback copy path: Offscreen Document
- Success/failure feedback via notifications

### 4) Data Import and Export
- Export all settings as a JSON backup file
- Import JSON and overwrite existing data
- Auto-refresh website and prompt lists after import

### 5) Data Persistence
- All data is stored in `chrome.storage.local`
- Data remains after browser refresh/restart

### 6) Cloud Sync with Smart Conflict Resolution (GitHub Gist)
- Save GitHub Personal Access Token in settings
- **Intelligent Merge**: Automatically merges non-conflicting data
- **Conflict Resolution**: Interactive dialog when conflicts are detected
  - Download: Choose between local and cloud versions for each conflict
  - Upload: Preview changes and choose to overwrite or skip conflicts
- Upload/download preview shows exactly what will change
- Supports using existing Gist by entering Gist ID
- First upload creates new Gist automatically

## Installation (Developer Mode)

1. Open `chrome://extensions/`
2. Enable **Developer mode**
3. Click **Load unpacked**
4. Select this project root directory (the one containing manifest.json)

## Usage

### Configure Websites
1. Open Popup and click `Settings`
2. In `Frequently Used Websites`, click `Add Website`
3. Enter name and URL (must include protocol, e.g. `https://`)
4. Save and optionally adjust order with move up/down

### Launch All Websites
- Click `Launch All Websites` in Popup or Options
- Only enabled websites are opened
- Websites open in reverse order and are pinned

### Configure Prompts
1. In `AI Prompts`, click `Add Prompt`
2. Enter title and content
3. Save and optionally reorder with move up/down

### Use Prompts
- **Popup:** click the copy button on a prompt item
- **Web page context menu:** `Quick Launch Prompts` → select a prompt to copy

### Cloud Sync Setup

#### First Time Setup
1. Go to GitHub Settings → Developer settings → Personal access tokens → Tokens (classic)
2. Generate new token with `gist` scope
3. In Options page "Cloud Sync" section, paste the token and click "Save Token"

#### Upload Data
1. Click "Upload to Cloud"
2. **Preview Changes**: See what will be added, modified, or removed
3. **Handle Conflicts** (if any):
   - Choose **Overwrite Cloud** to replace cloud versions with your local data
   - Choose **Skip Conflicts** to keep cloud versions for conflicting items
4. Confirm upload

#### Download Data
1. Enter Gist ID (or use the one from previous upload)
2. Click "Download from Cloud"
3. **Auto-Merge**: Non-conflicting items are merged automatically
4. **Resolve Conflicts** (if any):
   - Review side-by-side comparison of local and cloud versions
   - Choose which version to keep for each conflict
   - Click "Apply Resolutions" when done

### Import / Export
- `Export Data`: download a backup JSON
- `Import Data`: choose a JSON file and confirm overwrite

## Project Structure

```
quick-launch/
├── manifest.json
├── icons/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── src/
    ├── background.js         # Context menu, notifications, copy orchestration
    ├── offscreen.html        # Offscreen document
    ├── offscreen.js          # Offscreen clipboard logic
    ├── popup/
    │   ├── popup.html
    │   ├── popup.css
    │   └── popup.js
    ├── options/
    │   ├── options.html
    │   ├── options.css
    │   └── options.js
    └── utils/
        ├── storage.js
        ├── export.js
        ├── import.js
        └── merge.js          # Smart merge and conflict resolution
```

## Permissions

This extension uses the following permissions in `manifest.json`:

- `storage`: persist websites/prompts and settings
- `tabs`: create tabs and pin tabs
- `scripting`: execute clipboard copy script in active tab context
- `contextMenus`: create right-click menus
- `activeTab`: access the currently active tab
- `notifications`: show copy status notifications
- `offscreen`: create offscreen document for clipboard fallback
- `clipboardWrite`: write text to clipboard

## Sync Behavior

### Uniqueness Rules
- **Websites**: Identified by `name` (not URL)
  - Same name + different URL = Conflict
  - Different names = Different items
- **Prompts**: Identified by `title`
  - Same title + different content = Conflict
  - Different titles = Different items

### Merge Logic

**Auto-Merge (No Conflict):**
- Local-only items → kept
- Cloud-only items → added
- Identical items → kept once

**Conflict Resolution Required:**
- Same identifier exists in both but with different content
- User chooses which version to keep via interactive dialog

## Debugging

- Background / Service Worker logs: open `chrome://extensions/`, then open the extension's Service Worker
- Popup debugging: right-click extension icon → `Inspect`
- Options debugging: open the Options page and press `F12`

## Version History

### 2.0.0
- **NEW**: Smart conflict resolution for cloud sync
- **NEW**: Upload preview showing changes before overwriting
- **NEW**: Download auto-merge with interactive conflict dialog
- **NEW**: Choose between "Overwrite Cloud" or "Skip Conflicts" when uploading
- **CHANGE**: Websites now use `name` as unique identifier (was `url`)
- **FIX**: Duplicate names with different URLs now detected as conflicts

### 1.0.0
- Initial release
- Website and prompt management
- Quick launch functionality
- Basic cloud sync (simple overwrite)
