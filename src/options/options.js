// 当前编辑的数据
let currentEditingWebsite = null;
let currentEditingPrompt = null;

// 初始化页面
document.addEventListener('DOMContentLoaded', async () => {
  await loadWebsites();
  await loadPrompts();
  setupEventListeners();
});

/**
 * 加载网站列表
 */
async function loadWebsites() {
  const websites = await getWebsites();
  const tbody = document.getElementById('websiteList');
  const emptyHint = document.getElementById('websiteEmptyHint');
  tbody.innerHTML = '';

  if (websites.length === 0) {
    emptyHint.style.display = 'block';
    return;
  }

  emptyHint.style.display = 'none';

  websites.forEach((website, index) => {
    const row = createWebsiteRow(website, index);
    tbody.appendChild(row);
  });
}

/**
 * 创建网站行
 */
function createWebsiteRow(website, index) {
  const row = document.createElement('tr');
  row.innerHTML = `
    <td>${escapeHtml(website.name)}</td>
    <td><a href="${escapeHtml(website.url)}" target="_blank" class="url-link">${escapeHtml(website.url)}</a></td>
    <td>${website.enabled !== false ? '✓' : '✗'}</td>
    <td>
      <button class="btn btn-sm btn-edit" data-type="website" data-index="${index}">编辑</button>
      <button class="btn btn-sm btn-delete" data-type="website" data-index="${index}">删除</button>
    </td>
  `;
  return row;
}

/**
 * 加载 Prompt 列表
 */
async function loadPrompts() {
  const prompts = await getPrompts();
  const tbody = document.getElementById('promptList');
  const emptyHint = document.getElementById('promptEmptyHint');
  tbody.innerHTML = '';

  if (prompts.length === 0) {
    emptyHint.style.display = 'block';
    return;
  }

  emptyHint.style.display = 'none';

  prompts.forEach((prompt, index) => {
    const row = createPromptRow(prompt, index);
    tbody.appendChild(row);
  });
}

/**
 * 创建 Prompt 行
 */
function createPromptRow(prompt, index) {
  const row = document.createElement('tr');
  const preview = prompt.content.length > 50
    ? prompt.content.substring(0, 50) + '...'
    : prompt.content;

  row.innerHTML = `
    <td>${escapeHtml(prompt.title)}</td>
    <td><span class="content-preview">${escapeHtml(preview)}</span></td>
    <td>
      <button class="btn btn-sm btn-edit" data-type="prompt" data-index="${index}">编辑</button>
      <button class="btn btn-sm btn-delete" data-type="prompt" data-index="${index}">删除</button>
    </td>
  `;
  return row;
}

/**
 * 设置事件监听
 */
function setupEventListeners() {
  // 添加网站
  document.getElementById('addWebsite').addEventListener('click', () => {
    openWebsiteModal();
  });

  // 添加 Prompt
  document.getElementById('addPrompt').addEventListener('click', () => {
    openPromptModal();
  });

  // 一键打开所有网站
  document.getElementById('launchAll').addEventListener('click', async () => {
    const result = await chrome.storage.local.get(['quick_launch_websites']);
    const websites = result.quick_launch_websites || [];

    if (websites.length === 0) {
      alert('请先添加网站！');
      return;
    }

    const enabledWebsites = websites.filter(site => site.enabled !== false);
    if (enabledWebsites.length === 0) {
      alert('没有启用的网站！');
      return;
    }

    for (const website of enabledWebsites) {
      if (website.url) {
        try {
          const tab = await chrome.tabs.create({
            url: website.url,
            active: false
          });
          await chrome.tabs.update(tab.id, { pinned: true });
        } catch (error) {
          console.error(`无法打开网站 ${website.url}:`, error);
          alert(`无法打开网站 ${website.name}: ${error.message}`);
        }
      }
    }
  });

  // 导出数据
  document.getElementById('exportData').addEventListener('click', exportData);

  // 导入数据
  document.getElementById('importData').addEventListener('click', () => {
    document.getElementById('importFile').click();
  });

  document.getElementById('importFile').addEventListener('change', importData);

  // 表单提交
  document.getElementById('websiteForm').addEventListener('submit', handleWebsiteSubmit);
  document.getElementById('promptForm').addEventListener('submit', handlePromptSubmit);

  // 模态框关闭
  document.querySelectorAll('.close').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const modalId = e.target.dataset.target;
      document.getElementById(modalId).style.display = 'none';
    });
  });

  // 取消按钮
  document.querySelectorAll('.cancel-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.target.closest('.modal').style.display = 'none';
    });
  });

  // 表格按钮事件委托
  document.getElementById('websiteList').addEventListener('click', handleTableClick);
  document.getElementById('promptList').addEventListener('click', handleTableClick);

  // 点击模态框外部关闭
  window.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal')) {
      e.target.style.display = 'none';
    }
  });
}

/**
 * 处理表格点击
 */
async function handleTableClick(e) {
  if (!e.target.classList.contains('btn-edit') && !e.target.classList.contains('btn-delete')) {
    return;
  }

  const type = e.target.dataset.type;
  const index = parseInt(e.target.dataset.index);

  if (type === 'website') {
    if (e.target.classList.contains('btn-edit')) {
      const websites = await getWebsites();
      openWebsiteModal(websites[index], index);
    } else if (e.target.classList.contains('btn-delete')) {
      if (confirm('确定要删除这个网站吗？')) {
        const websites = await getWebsites();
        websites.splice(index, 1);
        await saveWebsites(websites);
        await loadWebsites();
      }
    }
  } else if (type === 'prompt') {
    if (e.target.classList.contains('btn-edit')) {
      const prompts = await getPrompts();
      openPromptModal(prompts[index], index);
    } else if (e.target.classList.contains('btn-delete')) {
      if (confirm('确定要删除这个 Prompt 吗？')) {
        const prompts = await getPrompts();
        prompts.splice(index, 1);
        await savePrompts(prompts);
        await loadPrompts();
      }
    }
  }
}

/**
 * 打开网站模态框
 */
function openWebsiteModal(website = null, index = null) {
  currentEditingWebsite = website ? { ...website, index } : null;
  const modal = document.getElementById('websiteModal');

  if (website) {
    document.getElementById('websiteModalTitle').textContent = '编辑网站';
    document.getElementById('websiteName').value = website.name;
    document.getElementById('websiteUrl').value = website.url;
    document.getElementById('websiteEnabled').checked = website.enabled !== false;
  } else {
    document.getElementById('websiteModalTitle').textContent = '添加网站';
    document.getElementById('websiteForm').reset();
    document.getElementById('websiteEnabled').checked = true;
  }

  modal.style.display = 'block';
  document.getElementById('websiteName').focus();
}

/**
 * 打开 Prompt 模态框
 */
function openPromptModal(prompt = null, index = null) {
  currentEditingPrompt = prompt ? { ...prompt, index } : null;
  const modal = document.getElementById('promptModal');

  if (prompt) {
    document.getElementById('promptModalTitle').textContent = '编辑 Prompt';
    document.getElementById('promptTitle').value = prompt.title;
    document.getElementById('promptContent').value = prompt.content;
  } else {
    document.getElementById('promptModalTitle').textContent = '添加 Prompt';
    document.getElementById('promptForm').reset();
  }

  modal.style.display = 'block';
  document.getElementById('promptTitle').focus();
}

/**
 * 处理网站表单提交
 */
async function handleWebsiteSubmit(e) {
  e.preventDefault();

  const website = {
    name: document.getElementById('websiteName').value.trim(),
    url: document.getElementById('websiteUrl').value.trim(),
    enabled: document.getElementById('websiteEnabled').checked
  };

  let websites = await getWebsites();

  if (currentEditingWebsite && currentEditingWebsite.index !== null) {
    websites[currentEditingWebsite.index] = website;
  } else {
    websites.push(website);
  }

  await saveWebsites(websites);
  await loadWebsites();
  closeModals();
}

/**
 * 处理 Prompt 表单提交
 */
async function handlePromptSubmit(e) {
  e.preventDefault();

  const prompt = {
    title: document.getElementById('promptTitle').value.trim(),
    content: document.getElementById('promptContent').value.trim()
  };

  let prompts = await getPrompts();

  if (currentEditingPrompt && currentEditingPrompt.index !== null) {
    prompts[currentEditingPrompt.index] = prompt;
  } else {
    prompts.push(prompt);
  }

  await savePrompts(prompts);
  await loadPrompts();
  closeModals();
}

/**
 * 关闭所有模态框
 */
function closeModals() {
  document.querySelectorAll('.modal').forEach(modal => {
    modal.style.display = 'none';
  });
  currentEditingWebsite = null;
  currentEditingPrompt = null;
}

/**
 * HTML 转义
 */
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
