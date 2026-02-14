# Quick Launch Chrome Extension

一个高效的 Chrome 浏览器插件，帮助你快速启动常用工作网站，管理 AI Prompt。

## 功能特性

### 1. 常用网站快速启动
- 在设置页面配置你常用的网站
- 一键打开所有配置的网站
- 自动将打开的网站设置为固定标签页（Pinned）
- 支持启用/禁用单个网站

### 2. AI Prompt 管理
- 添加和编辑常用的 AI Prompt
- 通过右键菜单快速访问
- 一键复制 Prompt 内容到剪贴板
- 自动显示通知提示复制成功

### 3. 数据持久化
- 所有数据保存在浏览器本地存储
- 刷新页面不会丢失数据
- 卸载插件前数据一直保留

### 4. 数据导入导出
- 支持将所有配置导出为 JSON 文件
- 支持从 JSON 文件导入数据
- 方便数据备份和迁移

## 安装方法

### 方式一：开发者模式安装

1. 下载或克隆本项目到本地
2. 打开 Chrome 浏览器，访问 `chrome://extensions/`
3. 开启右上角的"开发者模式"
4. 点击"加载已解压的扩展程序"
5. 选择项目根目录（包含 manifest.json 的目录）
6. 插件安装完成！

### 方式二：打包安装

1. 在 `chrome://extensions/` 页面
2. 点击"打包扩展程序"
3. 选择项目根目录
4. 生成 .crx 文件后拖入浏览器安装

## 使用指南

### 配置常用网站

1. 点击插件图标，打开弹出页面
2. 点击底部的"设置"按钮，进入设置页面
3. 在"常用网站"部分点击"添加网站"
4. 填写网站名称和 URL（例如：GitHub, https://github.com）
5. 点击保存

### 一键打开网站

在弹出页面或设置页面点击"打开所有网站"按钮，所有已启用的网站将在新标签页中打开并自动固定。

### 管理 AI Prompts

1. 进入设置页面
2. 在"AI Prompts"部分点击"添加 Prompt"
3. 填写标题和内容
4. 点击保存

### 使用右键菜单

在任何网页上右键点击，选择"Quick Launch Prompts"子菜单中的 Prompt，内容会自动复制到剪贴板。

### 导入导出数据

- **导出**：在设置页面"数据管理"部分点击"导出数据"，会下载一个 JSON 文件
- **导入**：点击"导入数据"选择之前导出的 JSON 文件，确认后覆盖现有数据

## 项目结构

```
quick-launch/
├── manifest.json              # 插件配置文件
├── icons/                    # 插件图标
├── src/
│   ├── background.js         # 后台服务（Service Worker）
│   ├── offscreen.html       # 离屏文档（用于剪贴板操作）
│   ├── popup/               # 弹出页面
│   │   ├── popup.html
│   │   ├── popup.js
│   │   └── popup.css
│   ├── options/             # 设置页面
│   │   ├── options.html
│   │   ├── options.js
│   │   └── options.css
│   └── utils/              # 工具函数
│       ├── storage.js      # 存储操作
│       ├── export.js       # 导出功能
│       └── import.js       # 导入功能
└── README.md
```

## 技术栈

- **Manifest V3**: Chrome 最新扩展标准
- **原生 JavaScript**: 无框架依赖
- **Chrome Storage API**: 数据持久化
- **Chrome Context Menus API**: 右键菜单
- **Chrome Tabs API**: 标签页管理
- **Chrome Offscreen API**: 剪贴板操作

## 开发说明

### 权限说明

插件需要以下权限：
- `storage`: 用于保存配置数据
- `tabs`: 用于创建和固定标签页
- `contextMenus`: 用于创建右键菜单
- `activeTab`: 用于访问当前标签页
- `notifications`: 用于显示通知

### 调试方法

1. **后台脚本调试**：
   - 访问 `chrome://extensions/`
   - 找到插件，点击"Service Worker"查看日志

2. **弹出页面调试**：
   - 右键点击插件图标
   - 选择"检查"

3. **设置页面调试**：
   - 打开设置页面
   - 按 F12 打开开发者工具

## 常见问题

**Q: 为什么点击"打开所有网站"后有些网站没有打开？**
A: 请检查网站的 URL 是否正确，必须包含协议（如 https://）。

**Q: 右键菜单中没有显示我的 Prompts？**
A: 请确保在设置页面已经添加了 Prompts，并且刷新页面后菜单会自动更新。

**Q: 数据会同步到其他设备吗？**
A: 目前数据存储在本地，不会同步。如需同步，可以使用导入导出功能。

## 许可证

MIT License

## 贡献

欢迎提交 Issue 和 Pull Request！
