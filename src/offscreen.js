chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action !== 'copy') {
    return;
  }

  navigator.clipboard.writeText(request.text).then(() => {
    sendResponse({ success: true });
  }).catch((err) => {
    try {
      const textArea = document.createElement('textarea');
      textArea.value = request.text;
      document.body.appendChild(textArea);
      textArea.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(textArea);

      if (copied) {
        sendResponse({ success: true });
      } else {
        sendResponse({ success: false, error: 'execCommand copy returned false' });
      }
    } catch (fallbackError) {
      sendResponse({ success: false, error: fallbackError.message || err.message });
    }
  });

  return true;
});
