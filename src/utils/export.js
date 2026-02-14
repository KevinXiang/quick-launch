/**
 * Export data
 */
async function exportData() {
  try {
    const data = await getAllData();

    // Add export timestamp
    const exportData = {
      version: '1.0.0',
      exportDate: new Date().toISOString(),
      data: data
    };

    // Convert to JSON string
    const jsonString = JSON.stringify(exportData, null, 2);

    // Create Blob
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    // Create download link
    const a = document.createElement('a');
    a.href = url;
    a.download = `quick-launch-backup-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    // Release URL
    URL.revokeObjectURL(url);

    alert('Data exported successfully!');
  } catch (error) {
    console.error('Export failed:', error);
    alert('Export failed: ' + error.message);
  }
}
