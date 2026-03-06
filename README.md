# Quick Launch Chrome Extension

A Manifest V3 Chrome extension for quickly opening frequently used websites and managing AI prompts.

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

### 6) Cloud Sync (GitHub Gist)
- Save GitHub Personal Access Token in settings
- Upload all data (websites + prompts) to GitHub Gist
- Download data from Gist to local storage
- Auto-creates new Gist on first upload
- Supports using existing Gist by entering Gist ID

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
1. Go to GitHub Settings → Developer settings → Personal access tokens → Tokens (classic)
2. Generate new token with `gist` scope
3. In Options page "Cloud Sync" section, paste the token and click "Save Token"
4. Click "Upload to Cloud" to create/update your Gist
5. On another device, enter the same token and Gist ID, then click "Download from Cloud"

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
        └── import.js
```

## Permissions

This extension currently uses the following permissions in `manifest.json`:

- `storage`: persist websites/prompts and settings
- `tabs`: create tabs and pin tabs
- `scripting`: execute clipboard copy script in active tab context
- `contextMenus`: create right-click menus
- `activeTab`: access the currently active tab
- `notifications`: show copy status notifications
- `offscreen`: create offscreen document for clipboard fallback
- `clipboardWrite`: write text to clipboard

## Debugging

- Background / Service Worker logs: open `chrome://extensions/`, then open the extension's Service Worker
- Popup debugging: right-click extension icon → `Inspect`
- Options debugging: open the Options page and press `F12`

## Known Behavior

- Data is local-only (`chrome.storage.local`) and does not auto-sync across devices
- Website and prompt ordering are based on array order in storage


