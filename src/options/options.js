// Currently editing data
let currentEditingWebsite = null;
let currentEditingPrompt = null;
// Sync settings state
let syncSettings = null;
// Conflict resolution state
let conflictResolutions = null;
// Conflict dialog resolve function for proper cleanup
let conflictDialogResolve = null;
// Upload preview resolve function for proper cleanup
let uploadPreviewResolve = null;

// Initialize page
document.addEventListener('DOMContentLoaded', async () => {
  await loadWebsites();
  await loadPrompts();
  await loadSyncSettings();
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
 * Load sync settings from storage
 */
async function loadSyncSettings() {
  try {
    syncSettings = await getSyncSettings();
    document.getElementById('githubToken').value = syncSettings.githubToken || '';
    document.getElementById('gistId').value = syncSettings.gistId || '';
    document.getElementById('gistName').value = syncSettings.gistName || '';
  } catch (error) {
    console.error('Failed to load sync settings:', error);
  }
}

/**
 * Show sync status message
 */
function showSyncStatus(type, message) {
  const statusEl = document.getElementById('syncStatus');
  statusEl.className = `sync-status show sync-${type}`;

  const icon = type === 'loading' ? '⏳' : type === 'success' ? '✓' : '✗';
  statusEl.innerHTML = `
    <span class="status-icon">${icon}</span>
    <span class="status-text">${escapeHtml(message)}</span>
  `;

  // Auto-hide success/error messages after 5 seconds
  if (type !== 'loading') {
    setTimeout(() => {
      statusEl.classList.remove('show');
    }, 5000);
  }
}

/**
 * Show conflict resolution dialog
 * @param {Object} conflicts - Conflicts object
 * @returns {Promise<Object>} - Resolutions or {cancelled: true}
 */
function showConflictDialog(conflicts) {
  return new Promise((resolve) => {
    // Store resolve function for cleanup handlers
    conflictDialogResolve = resolve;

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

    // Add website conflicts (with null check)
    (conflicts.websites || []).forEach((conflict, index) => {
      const item = createConflictItem(conflict, 'website', `website-${index}`);
      listEl.appendChild(item);
    });

    // Add prompt conflicts (with null check)
    (conflicts.prompts || []).forEach((conflict, index) => {
      const item = createConflictItem(conflict, 'prompt', `prompt-${index}`);
      listEl.appendChild(item);
    });

    // Apply button handler
    applyBtn.onclick = (e) => {
      e.stopPropagation();
      modal.style.display = 'none';
      conflictDialogResolve = null;
      resolve(conflictResolutions);
    };

    // Cancel button handler
    cancelBtn.onclick = (e) => {
      e.stopPropagation();
      modal.style.display = 'none';
      conflictDialogResolve = null;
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

/**
 * Show upload preview dialog
 * @param {Object} previewData - Preview data from compareForUpload
 * @returns {Promise<boolean>} - True if user confirms upload
 */
function showUploadPreview(previewData) {
  return new Promise((resolve) => {
    // Store resolve function for cleanup handlers
    uploadPreviewResolve = resolve;

    const modal = document.getElementById('uploadPreviewModal');
    const changesEl = document.getElementById('previewChanges');
    const summaryEl = document.getElementById('previewSummary');
    const confirmBtn = modal.querySelector('.confirm-btn');
    const cancelBtn = modal.querySelector('.cancel-btn');

    // Build changes HTML
    let html = '';

    // Check if there are conflicts (modify items)
    const hasConflicts = previewData.websites.modify.length > 0 ||
                        previewData.prompts.modify.length > 0;

    // Add conflict warning if needed
    if (hasConflicts) {
      html += '<div class="conflict-warning" style="background: #fff3cd; padding: 12px; border-radius: 4px; margin-bottom: 16px; border-left: 4px solid #ffc107;">';
      html += '<strong>⚠️ Conflicts Detected:</strong> Some items exist in both local and cloud with different content.';
      html += ' Review below and choose how to handle.';
      html += '</div>';
    }

    // Websites
    if (previewData.websites.add.length > 0 ||
        previewData.websites.modify.length > 0 ||
        previewData.websites.remove.length > 0) {

      html += '<h3>Websites</h3><ul>';

      previewData.websites.add.forEach(item => {
        html += `<li class="add">+ Add: ${escapeHtml(item.name || item.url)}</li>`;
      });

      // Show detailed conflict information for modify items
      previewData.websites.modify.forEach(({local, cloud}) => {
        html += `<li class="modify">~ Conflict: <strong>${escapeHtml(local.name)}</strong></li>`;
        html += `<li class="modify-details" style="margin-left: 20px; font-size: 13px; color: #666;">`;
        html += `📍 Local: ${escapeHtml(local.url)}<br>`;
        html += `☁️ Cloud: ${escapeHtml(cloud.url)}`;
        html += `</li>`;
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

      // Show detailed conflict information for modify items
      previewData.prompts.modify.forEach(({local, cloud}) => {
        html += `<li class="modify">~ Conflict: <strong>${escapeHtml(local.title)}</strong></li>`;
        html += `<li class="modify-details" style="margin-left: 20px; font-size: 13px; color: #666;">`;
        const localPreview = local.content ? local.content.substring(0, 50) + (local.content.length > 50 ? '...' : '') : '(empty)';
        const cloudPreview = cloud.content ? cloud.content.substring(0, 50) + (cloud.content.length > 50 ? '...' : '') : '(empty)';
        html += `📍 Local: ${escapeHtml(localPreview)}<br>`;
        html += `☁️ Cloud: ${escapeHtml(cloudPreview)}`;
        html += `</li>`;
      });

      previewData.prompts.remove.forEach(item => {
        html += `<li class="delete">- Remove: ${escapeHtml(item.title)}</li>`;
      });

      html += '</ul>';
    }

    // Summary
    const { add, modify, remove } = previewData.summary;
    summaryEl.textContent = `Total: ${add} addition${add !== 1 ? 's' : ''}, ${modify} conflict${modify !== 1 ? 's' : ''}, ${remove} removal${remove !== 1 ? 's' : ''}`;

    changesEl.innerHTML = html || '<p>No changes to preview</p>';

    // Add conflict resolution options if conflicts exist
    const actionsDiv = modal.querySelector('.preview-actions');
    const existingButtons = actionsDiv.querySelectorAll('button');
    existingButtons.forEach(btn => btn.remove());

    if (hasConflicts) {
      // Create option buttons for conflicts
      const optionsHtml = `
        <div style="margin-bottom: 12px; padding: 12px; background: #f8f9fa; border-radius: 4px;">
          <div style="font-weight: 600; margin-bottom: 8px;">How to handle conflicts?</div>
          <label style="display: block; margin: 6px 0;">
            <input type="radio" name="conflictAction" value="overwrite" checked>
            <strong>Overwrite Cloud</strong> - Replace cloud versions with local (use local)
          </label>
          <label style="display: block; margin: 6px 0;">
            <input type="radio" name="conflictAction" value="skip">
            <strong>Skip Conflicts</strong> - Only upload additions and removals
          </label>
        </div>
      `;
      actionsDiv.insertAdjacentHTML('beforebegin', optionsHtml);
    }

    // Recreate buttons
    const cancelButton = document.createElement('button');
    cancelButton.className = 'btn btn-secondary cancel-btn';
    cancelButton.textContent = 'Cancel';

    const confirmButton = document.createElement('button');
    confirmButton.className = 'btn btn-success confirm-btn';
    confirmButton.textContent = hasConflicts ? 'Upload to Cloud' : 'Upload to Cloud';

    actionsDiv.appendChild(cancelButton);
    actionsDiv.appendChild(confirmButton);

    // Cancel button handler
    cancelButton.onclick = (e) => {
      e.stopPropagation();
      modal.style.display = 'none';
      uploadPreviewResolve = null;
      resolve({ cancelled: true });
    };

    // Confirm button handler
    confirmButton.onclick = (e) => {
      e.stopPropagation();
      modal.style.display = 'none';
      uploadPreviewResolve = null;

      // Get conflict action choice
      let conflictAction = 'overwrite';
      if (hasConflicts) {
        const selected = document.querySelector('input[name="conflictAction"]:checked');
        if (selected) {
          conflictAction = selected.value;
        }
      }

      resolve({ confirmed: true, conflictAction });
    };

    // Show modal
    modal.style.display = 'block';
  });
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
    const result = await chrome.storage.local.get(['quick_launch_websites']);
    const websites = result.quick_launch_websites || [];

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

  // Save token button
  document.getElementById('saveToken').addEventListener('click', handleSaveToken);

  // Upload data button
  document.getElementById('uploadData').addEventListener('click', handleUploadData);

  // Download data button
  document.getElementById('downloadData').addEventListener('click', handleDownloadData);

  // Form submit
  document.getElementById('websiteForm').addEventListener('submit', handleWebsiteSubmit);
  document.getElementById('promptForm').addEventListener('submit', handlePromptSubmit);

  // Modal close
  document.querySelectorAll('.close').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const modalId = e.target.dataset.target;
      const modal = document.getElementById(modalId);
      modal.style.display = 'none';

      // Handle conflict modal close
      if (modalId === 'conflictModal' && conflictDialogResolve) {
        conflictDialogResolve({ cancelled: true });
        conflictDialogResolve = null;
      }

      // Handle upload preview modal close
      if (modalId === 'uploadPreviewModal' && uploadPreviewResolve) {
        uploadPreviewResolve(false);
        uploadPreviewResolve = null;
      }
    });
  });

  // Cancel button (skip conflict and upload preview modals - they have their own handlers)
  document.querySelectorAll('.cancel-btn').forEach(btn => {
    // Skip conflict modal cancel button - it has its own handler
    if (btn.closest('#conflictModal')) return;
    // Skip upload preview modal cancel button - it has its own handler
    if (btn.closest('#uploadPreviewModal')) return;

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

      // Handle conflict modal close
      if (e.target.id === 'conflictModal' && conflictDialogResolve) {
        conflictDialogResolve({ cancelled: true });
        conflictDialogResolve = null;
      }

      // Handle upload preview modal close
      if (e.target.id === 'uploadPreviewModal' && uploadPreviewResolve) {
        uploadPreviewResolve(false);
        uploadPreviewResolve = null;
      }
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

/**
 * Handle save token button
 */
async function handleSaveToken() {
  const token = document.getElementById('githubToken').value.trim();

  if (!token) {
    showSyncStatus('error', 'Please enter a GitHub Token');
    return;
  }

  try {
    showSyncStatus('loading', 'Verifying token...');

    const isValid = await verifyToken(token);

    if (!isValid) {
      showSyncStatus('error', 'GitHub Token 无效，请重新输入');
      return;
    }

    syncSettings.githubToken = token;
    await saveSyncSettings(syncSettings);

    showSyncStatus('success', 'Token saved successfully!');
  } catch (error) {
    console.error('Save token failed:', error);
    showSyncStatus('error', `Failed to save token: ${error.message}`);
  }
}

/**
 * Handle upload data button with preview
 */
async function handleUploadData() {
  if (!syncSettings?.githubToken) {
    showSyncStatus('error', 'Please save a GitHub Token first');
    return;
  }

  // Get gist ID and name from input (use current input values, not saved settings)
  const gistId = document.getElementById('gistId').value.trim() || null;
  const gistName = document.getElementById('gistName').value.trim() || null;

  try {
    // Get all local data
    const localData = await getAllData();

    // Fetch cloud data for comparison if Gist exists
    let previewData = null;

    if (gistId) {
      showSyncStatus('loading', 'Comparing with cloud data...');

      try {
        const cloudData = await downloadFromGist(syncSettings.githubToken, gistId, gistName);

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
    const result = await showUploadPreview(previewData);

    if (result.cancelled || !result.confirmed) {
      showSyncStatus('error', 'Upload cancelled');
      return;
    }

    // Prepare data to upload
    let dataToUpload = localData;

    // If user chose to skip conflicts, we need to merge local with cloud
    // keeping cloud versions for conflicts, local for additions
    if (result.conflictAction === 'skip' && gistId) {
      showSyncStatus('loading', 'Preparing data (skipping conflicts)...');

      try {
        const cloudData = await downloadFromGist(syncSettings.githubToken, gistId, gistName);

        if (cloudData.websites && cloudData.prompts) {
          // Create merged data keeping cloud for conflicts, local for new items
          const mergedData = {
            websites: [...localData.websites || []],
            prompts: [...localData.prompts || []]
          };

          // Keep cloud versions for conflicting websites (same name, different content)
          const cloudWebsitesByName = keyBy(cloudData.websites || [], 'name');
          const localWebsitesByName = keyBy(localData.websites || [], 'name');

          for (const name of Object.keys(cloudWebsitesByName)) {
            if (localWebsitesByName[name]) {
              // Conflict exists - keep cloud version
              const idx = mergedData.websites.findIndex(w => w.name === name);
              if (idx !== -1) {
                mergedData.websites[idx] = cloudWebsitesByName[name];
              }
            }
          }

          // Keep cloud versions for conflicting prompts (same title, different content)
          const cloudPromptsByTitle = keyBy(cloudData.prompts || [], 'title');
          const localPromptsByTitle = keyBy(localData.prompts || [], 'title');

          for (const title of Object.keys(cloudPromptsByTitle)) {
            if (localPromptsByTitle[title]) {
              // Conflict exists - keep cloud version
              const idx = mergedData.prompts.findIndex(p => p.title === title);
              if (idx !== -1) {
                mergedData.prompts[idx] = cloudPromptsByTitle[title];
              }
            }
          }

          dataToUpload = mergedData;
        }
      } catch (error) {
        console.warn('Failed to fetch cloud data for conflict skipping:', error);
        // Fall back to uploading local data
      }
    }

    // Perform upload
    showSyncStatus('loading', 'Uploading to GitHub Gist...');

    const gist = await uploadToGist(
      syncSettings.githubToken,
      gistId,
      dataToUpload,
      gistName
    );

    // Update sync settings
    syncSettings.gistId = gist.id;
    syncSettings.gistUrl = gist.html_url;
    syncSettings.gistName = gistName;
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

    // Get gist name from input
    const gistName = document.getElementById('gistName').value.trim() || null;

    // Download from gist
    const cloudData = await downloadFromGist(syncSettings.githubToken, gistId, gistName);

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
  if (conflicts.websites && resolutions.websites) {
    conflicts.websites.forEach((conflict, index) => {
      const id = `website-${index}`;
      const choice = resolutions.websites[id];

      if (choice === 'local') {
        // Find and replace with local version (websites are keyed by name)
        const idx = merged.websites.findIndex(w => w.name === conflict.key);
        if (idx !== -1) {
          merged.websites[idx] = conflict.local;
        }
      } else if (choice === 'cloud') {
        // Cloud version is already in merged data as placeholder, do nothing
      } else {
        console.warn(`Unexpected choice for ${id}:`, choice);
      }
    });
  }

  // Apply prompt resolutions
  if (conflicts.prompts && resolutions.prompts) {
    conflicts.prompts.forEach((conflict, index) => {
      const id = `prompt-${index}`;
      const choice = resolutions.prompts[id];

      if (choice === 'local') {
        const idx = merged.prompts.findIndex(p => p.title === conflict.key);
        if (idx !== -1) {
          merged.prompts[idx] = conflict.local;
        }
      } else if (choice === 'cloud') {
        // Cloud version is already in merged data as placeholder, do nothing
      } else {
        console.warn(`Unexpected choice for ${id}:`, choice);
      }
    });
  }
}
