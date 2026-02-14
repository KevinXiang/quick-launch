/**
 * 导出数据
 */
async function exportData() {
  try {
    const data = await getAllData();

    // 添加导出时间戳
    const exportData = {
      version: '1.0.0',
      exportDate: new Date().toISOString(),
      data: data
    };

    // 转换为 JSON 字符串
    const jsonString = JSON.stringify(exportData, null, 2);

    // 创建 Blob
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    // 创建下载链接
    const a = document.createElement('a');
    a.href = url;
    a.download = `quick-launch-backup-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    // 释放 URL
    URL.revokeObjectURL(url);

    alert('数据导出成功！');
  } catch (error) {
    console.error('导出失败:', error);
    alert('导出失败: ' + error.message);
  }
}
