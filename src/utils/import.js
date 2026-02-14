/**
 * Import data
 */
async function importData(event) {
  const file = event.target.files[0];
  if (!file) return;

  try {
    const text = await file.text();
    const importData = JSON.parse(text);

    // Validate data format
    if (!importData.data || !importData.data.websites || !importData.data.prompts) {
      throw new Error('Invalid data format');
    }

    // Confirm import
    const message = `Found ${importData.data.websites.length} websites and ${importData.data.prompts.length} Prompts.\n\n` +
                   `Do you want to overwrite existing data?`;

    if (confirm(message)) {
      await saveAllData(importData.data);

      // Refresh page data
      if (typeof loadWebsites === 'function') {
        await loadWebsites();
      }
      if (typeof loadPrompts === 'function') {
        await loadPrompts();
      }

      alert('Data imported successfully!');
    }
  } catch (error) {
    console.error('Import failed:', error);
    alert('Import failed: ' + error.message);
  }

  // Clear file input
  event.target.value = '';
}
