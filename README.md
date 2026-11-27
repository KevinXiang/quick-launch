# Quick Launch Chrome 扩展

一个 Manifest V3 Chrome 扩展，用于快速打开常用网站和管理 AI 提示词。

## 当前功能

### 1) 网站管理和快速启动
- 在选项页面添加、编辑和删除网站
- 启用/禁用每个网站
- 通过上/下控件自定义排序
- 从选项页面和弹窗页面一键启动所有启用的网站
- 新打开的标签页会自动固定
- 批量启动顺序为**倒序**（最后一项最先打开）

### 2) 提示词管理
- 在选项页面添加、编辑和删除提示词
- 通过上/下控件自定义提示词排序
- 在弹窗页面一键复制提示词
- `Quick Launch Prompts` 右键菜单遵循当前提示词顺序

### 3) 增强的右键菜单复制
- Service Worker 处理右键菜单点击事件
- 主复制路径：当前标签页上下文
- 备用复制路径：Offscreen Document
- 通过通知显示成功/失败反馈

### 4) 数据导入和导出
- 将所有设置导出为 JSON 备份文件
- 导入 JSON 并覆盖现有数据
- 导入后自动刷新网站和提示词列表

### 5) 数据持久化
- 所有数据存储在 `chrome.storage.local`
- 浏览器刷新/重启后数据保持不变

## 安装（开发者模式）

1. 打开 `chrome://extensions/`
2. 启用 **开发者模式**
3. 点击 **加载已解压的扩展程序**
4. 选择此项目的根目录（包含 manifest.json 的目录）

## 使用方法

### 配置网站
1. 打开弹窗并点击 `设置`
2. 在 `常用网站` 中，点击 `添加网站`
3. 输入名称和 URL（必须包含协议，例如 `https://`）
4. 保存并通过上/下按钮调整顺序

### 启动所有网站
- 在弹窗或选项中点击 `启动所有网站`
- 只有启用的网站才会被打开
- 网站按倒序打开并自动固定

### 配置提示词
1. 在 `AI 提示词` 中，点击 `添加提示词`
2. 输入标题和内容
3. 保存并可通过上/下按钮重新排序

### 使用提示词
- **弹窗**：点击提示词项上的复制按钮
- **网页右键菜单**：`Quick Launch Prompts` → 选择一个提示词进行复制

### 导入 / 导出
- `导出数据`：下载 JSON 备份文件
- `导入数据`：选择 JSON 文件并确认覆盖

## 项目结构

```
quick-launch/
├── manifest.json
├── icons/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── src/
    ├── background.js         # 右键菜单、通知、复制编排
    ├── offscreen.html        # Offscreen 文档
    ├── offscreen.js          # Offscreen 剪贴板逻辑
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

## 权限

此扩展在 `manifest.json` 中使用以下权限：

- `storage`：持久化网站/提示词和设置
- `tabs`：创建标签页和固定标签页
- `scripting`：在当前标签页上下文中执行剪贴板复制脚本
- `contextMenus`：创建右键菜单
- `activeTab`：访问当前活动的标签页
- `notifications`：显示复制状态通知
- `offscreen`：为剪贴板备用方案创建 offscreen 文档
- `clipboardWrite`：写入文本到剪贴板

## 调试

- 后台/Service Worker 日志：打开 `chrome://extensions/`，然后打开扩展的 Service Worker
- 弹窗调试：右键点击扩展图标 → `检查`
- 选项调试：打开选项页面并按 `F12`
