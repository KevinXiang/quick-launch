// Currently editing data
let currentEditingWebsite = null;
let currentEditingPrompt = null;

// Initialize page
document.addEventListener('DOMContentLoaded', async () => {
  await loadWebsites();
  await loadPrompts();
  setupEventListeners();
});

/**
 * Load website list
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
    const row = createWebsiteRow(website, index, websites.length);
    tbody.appendChild(row);
  });
}

/**
 * Create website row
 */
function createWebsiteRow(website, index, total) {
  const row = document.createElement('tr');
  row.innerHTML = `
    <td>${escapeHtml(website.name)}</td>
    <td><a href="${escapeHtml(website.url)}" target="_blank" class="url-link">${escapeHtml(website.url)}</a></td>
    <td>${website.enabled !== false ? '✓' : '✗'}</td>
    <td>
      <button class="btn btn-sm btn-move" data-type="website" data-action="up" data-index="${index}" ${index === 0 ? 'disabled' : ''}>↑</button>
      <button class="btn btn-sm btn-move" data-type="website" data-action="down" data-index="${index}" ${index === total - 1 ? 'disabled' : ''}>↓</button>
      <button class="btn btn-sm btn-edit" data-type="website" data-index="${index}">Edit</button>
      <button class="btn btn-sm btn-delete" data-type="website" data-index="${index}">Delete</button>
    </td>
  `;
  return row;
}

/**
 * Load Prompt list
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
    const row = createPromptRow(prompt, index, prompts.length);
    tbody.appendChild(row);
  });
}

/**
 * Create Prompt row
 */
function createPromptRow(prompt, index, total) {
  const row = document.createElement('tr');
  const preview = prompt.content.length > 50
    ? prompt.content.substring(0, 50) + '...'
    : prompt.content;

  row.innerHTML = `
    <td>${escapeHtml(prompt.title)}</td>
    <td><span class="content-preview">${escapeHtml(preview)}</span></td>
    <td>
      <button class="btn btn-sm btn-move" data-type="prompt" data-action="up" data-index="${index}" ${index === 0 ? 'disabled' : ''}>↑</button>
      <button class="btn btn-sm btn-move" data-type="prompt" data-action="down" data-index="${index}" ${index === total - 1 ? 'disabled' : ''}>↓</button>
      <button class="btn btn-sm btn-edit" data-type="prompt" data-index="${index}">Edit</button>
      <button class="btn btn-sm btn-delete" data-type="prompt" data-index="${index}">Delete</button>
    </td>
  `;
  return row;
}

/**
 * Setup event listeners
 */
function setupEventListeners() {
  // Add website
  document.getElementById('addWebsite').addEventListener('click', () => {
    openWebsiteModal();
  });

  // Add Prompt
  document.getElementById('addPrompt').addEventListener('click', () => {
    openPromptModal();
  });

  // Launch all websites
  document.getElementById('launchAll').addEventListener('click', async () => {
    const websites = await getWebsites();

    if (websites.length === 0) {
      alert('Please add websites first!');
      return;
    }

    const enabledWebsites = websites.filter(site => site.enabled !== false);
    if (enabledWebsites.length === 0) {
      alert('No enabled websites!');
      return;
    }

    // Open in reverse order (last one first)
    for (let i = enabledWebsites.length - 1; i >= 0; i--) {
      const website = enabledWebsites[i];
      if (website.url) {
        try {
          const tab = await chrome.tabs.create({
            url: website.url,
            active: false
          });
          await chrome.tabs.update(tab.id, { pinned: true });
        } catch (error) {
          console.error(`Cannot open website ${website.url}:`, error);
          alert(`Cannot open website ${website.name}: ${error.message}`);
        }
      }
    }
  });

  // Export data
  document.getElementById('exportData').addEventListener('click', exportData);

  // Import data
  document.getElementById('importData').addEventListener('click', () => {
    document.getElementById('importFile').click();
  });

  document.getElementById('importFile').addEventListener('change', importData);

  // Form submit
  document.getElementById('websiteForm').addEventListener('submit', handleWebsiteSubmit);
  document.getElementById('promptForm').addEventListener('submit', handlePromptSubmit);

  // Modal close
  document.querySelectorAll('.close').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const modalId = e.target.dataset.target;
      const modal = document.getElementById(modalId);
      modal.style.display = 'none';
    });
  });

  // Cancel button
  document.querySelectorAll('.cancel-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.target.closest('.modal').style.display = 'none';
    });
  });

  // Table button event delegation
  document.getElementById('websiteList').addEventListener('click', handleTableClick);
  document.getElementById('promptList').addEventListener('click', handleTableClick);

  // Click outside modal to close
  window.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal')) {
      e.target.style.display = 'none';
    }
  });

  // Refresh lists automatically when Chrome sync delivers remote updates
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (isWebsiteStorageChange(changes, areaName)) {
      loadWebsites();
    }
    if (isPromptStorageChange(changes, areaName)) {
      loadPrompts();
    }
  });
}

/**
 * Handle table click
 */
async function handleTableClick(e) {
  if (!e.target.classList.contains('btn-edit') &&
      !e.target.classList.contains('btn-delete') &&
      !e.target.classList.contains('btn-move')) {
    return;
  }

  const type = e.target.dataset.type;
  const index = parseInt(e.target.dataset.index);

  if (e.target.classList.contains('btn-move')) {
    const action = e.target.dataset.action;
    if (type === 'website') {
      const websites = await getWebsites();
      const targetIndex = action === 'up' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= websites.length) {
        return;
      }
      [websites[index], websites[targetIndex]] = [websites[targetIndex], websites[index]];
      await saveWebsites(websites);
      await loadWebsites();
    } else if (type === 'prompt') {
      const prompts = await getPrompts();
      const targetIndex = action === 'up' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= prompts.length) {
        return;
      }
      [prompts[index], prompts[targetIndex]] = [prompts[targetIndex], prompts[index]];
      await savePrompts(prompts);
      await loadPrompts();
    }
    return;
  }

  if (type === 'website') {
    if (e.target.classList.contains('btn-edit')) {
      const websites = await getWebsites();
      openWebsiteModal(websites[index], index);
    } else if (e.target.classList.contains('btn-delete')) {
      if (confirm('Are you sure you want to delete this website?')) {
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
      if (confirm('Are you sure you want to delete this Prompt?')) {
        const prompts = await getPrompts();
        prompts.splice(index, 1);
        await savePrompts(prompts);
        await loadPrompts();
      }
    }
  }
}

/**
 * Open website modal
 */
function openWebsiteModal(website = null, index = null) {
  currentEditingWebsite = website ? { ...website, index } : null;
  const modal = document.getElementById('websiteModal');

  if (website) {
    document.getElementById('websiteModalTitle').textContent = 'Edit Website';
    document.getElementById('websiteName').value = website.name;
    document.getElementById('websiteUrl').value = website.url;
    document.getElementById('websiteEnabled').checked = website.enabled !== false;
  } else {
    document.getElementById('websiteModalTitle').textContent = 'Add Website';
    document.getElementById('websiteForm').reset();
    document.getElementById('websiteEnabled').checked = true;
  }

  modal.style.display = 'block';
  document.getElementById('websiteName').focus();
}

/**
 * Open Prompt modal
 */
function openPromptModal(prompt = null, index = null) {
  currentEditingPrompt = prompt ? { ...prompt, index } : null;
  const modal = document.getElementById('promptModal');

  if (prompt) {
    document.getElementById('promptModalTitle').textContent = 'Edit Prompt';
    document.getElementById('promptTitle').value = prompt.title;
    document.getElementById('promptContent').value = prompt.content;
  } else {
    document.getElementById('promptModalTitle').textContent = 'Add Prompt';
    document.getElementById('promptForm').reset();
  }

  modal.style.display = 'block';
  document.getElementById('promptTitle').focus();
}

/**
 * Handle website form submit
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
 * Handle Prompt form submit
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
 * Close all modals
 */
function closeModals() {
  document.querySelectorAll('.modal').forEach(modal => {
    modal.style.display = 'none';
  });
  currentEditingWebsite = null;
  currentEditingPrompt = null;
}

/**
 * HTML escape
 */
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
