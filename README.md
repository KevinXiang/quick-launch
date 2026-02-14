# Quick Launch Chrome Extension

A high-efficiency Chrome browser extension that helps you quickly launch frequently used work websites and manage AI Prompts.

## Features

### 1. Quick Launch for Frequently Used Websites
- Configure your frequently used websites in the settings page
- Launch all configured websites with one click
- Automatically pin opened tabs
- Enable/disable individual websites

### 2. AI Prompt Management
- Add and edit commonly used AI Prompts
- Quick access via context menu (right-click menu)
- One-click copy Prompt content to clipboard
- Auto notification when copy succeeds

### 3. Data Persistence
- All data saved in browser local storage
- Data persists after page refresh
- Data remains until extension is uninstalled

### 4. Data Import/Export
- Export all settings as JSON file
- Import data from JSON file
- Easy data backup and migration

## Installation

### Method 1: Developer Mode Installation

1. Download or clone this project locally
2. Open Chrome browser and visit `chrome://extensions/`
3. Enable "Developer mode" (top right toggle)
4. Click "Load unpacked extension"
5. Select the project root directory (containing manifest.json)
6. Extension installation complete!

### Method 2: Packaged Installation

1. At `chrome://extensions/` page
2. Click "Pack extension"
3. Select project root directory
4. Generate .crx file and drag into browser to install

## Usage Guide

### Configure Frequently Used Websites

1. Click extension icon to open popup
2. Click "Settings" button at bottom to enter settings page
3. In "Frequently Used Websites" section, click "Add Website"
4. Fill in website name and URL (e.g., GitHub, https://github.com)
5. Click Save

### Launch All Websites

In popup or settings page, click "Launch All Websites" button, all enabled websites will open in new tabs and automatically pin.

### Manage AI Prompts

1. Go to settings page
2. In "AI Prompts" section, click "Add Prompt"
3. Fill in title and content
4. Click Save

### Use Context Menu

Right-click anywhere on a webpage, select "Quick Launch Prompts" submenu, choose a Prompt, content will be automatically copied to clipboard.

### Import/Export Data

- **Export**: In settings page "Data Management" section, click "Export Data", a JSON file will be downloaded
- **Import**: Click "Import Data" and select previously exported JSON file, confirm to overwrite existing data

## Project Structure

```
quick-launch/
├── manifest.json              # Extension configuration
├── icons/                    # Extension icons
├── src/
│   ├── background.js          # Background service (Service Worker)
│   ├── offscreen.html          # Offscreen document (for clipboard operations)
│   ├── popup/                # Popup page
│   │   ├── popup.html
│   │   ├── popup.js
│   │   └── popup.css
│   ├── options/              # Settings page
│   │   ├── options.html
│   │   ├── options.js
│   │   └── options.css
│   └── utils/               # Utility functions
│       ├── storage.js          # Storage operations
│       ├── export.js          # Export functionality
│       └── import.js          # Import functionality
└── README.md
```

## Tech Stack

- **Manifest V3**: Chrome latest extension standard
- **Vanilla JavaScript**: No framework dependencies
- **Chrome Storage API**: Data persistence
- **Chrome Context Menus API**: Context menu
- **Chrome Tabs API**: Tab management
- **Chrome Offscreen API**: Clipboard operations

## Development Notes

### Permissions Explanation

The extension requires the following permissions:
- `storage`: For saving configuration data
- `tabs`: For creating and pinning tabs
- `contextMenus`: For creating context menu
- `activeTab`: For accessing current tab
- `notifications`: For showing notifications

### Debugging Methods

1. **Background script debugging**:
   - Visit `chrome://extensions/`
   - Find the extension, click "Service Worker" to view logs

2. **Popup page debugging**:
   - Right-click extension icon
   - Select "Inspect"

3. **Options page debugging**:
   - Open settings page
   - Press F12 to open developer tools

## FAQ

**Q: Why don\'t some websites open when clicking "Launch All Websites"?**
A: Please check if the website URL is correct, must include protocol (like https://).

**Q: Why don\'t my Prompts show in the context menu?**
A: Make sure you have added Prompts in the settings page, and the menu will update automatically after refreshing the page.

**Q: Will data sync to other devices?**
A: Currently data is stored locally and will not sync. If you need sync, you can use the import/export functionality.

## License

MIT License

## Contributing

Issues and Pull Requests are welcome!
