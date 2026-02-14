/**
 * 导入数据
 */
async function importData(event) {
  const file = event.target.files[0];
  if (!file) return;

  try {
    const text = await file.text();
    const importData = JSON.parse(text);

    // 验证数据格式
    if (!importData.data || !importData.data.websites || !importData.data.prompts) {
      throw new Error('无效的数据格式');
    }

    // 确认导入
    const message = `找到 ${importData.data.websites.length} 个网站和 ${importData.data.prompts.length} 个 Prompts。\n\n` +
                   `是否要覆盖现有数据？`;

    if (confirm(message)) {
      await saveAllData(importData.data);

      // 刷新页面数据
      if (typeof loadWebsites === 'function') {
        await loadWebsites();
      }
      if (typeof loadPrompts === 'function') {
        await loadPrompts();
      }

      alert('数据导入成功！');
    }
  } catch (error) {
    console.error('导入失败:', error);
    alert('导入失败: ' + error.message);
  }

  // 清空文件输入
  event.target.value = '';
}
