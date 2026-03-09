/**
 * GitHub Gist API Utility
 */

const GIST_API_BASE = 'https://api.github.com/gists';
const DEFAULT_GIST_FILENAME = 'quick-launch-data.json';

/**
 * Upload data to GitHub Gist
 * @param {string} token - GitHub Personal Access Token
 * @param {string} gistId - Existing Gist ID (empty for new Gist)
 * @param {object} data - Data to upload {websites, prompts}
 * @param {string} gistName - Optional custom filename (default: 'quick-launch-data.json')
 * @returns {Promise<object>} - Gist response {id, html_url, files}
 */
async function uploadToGist(token, gistId, data, gistName = null) {
  const filename = gistName || DEFAULT_GIST_FILENAME;

  const payload = {
    description: "Quick Launch Extension Data",
    public: false,
    files: {
      [filename]: {
        content: JSON.stringify(data)
      }
    }
  };

  const url = gistId ? `${GIST_API_BASE}/${gistId}` : GIST_API_BASE;
  const method = gistId ? 'PATCH' : 'POST';

  const response = await fetch(url, {
    method: method,
    headers: {
      'Authorization': `Bearer ${token}`,
      'Accept': 'application/vnd.github+json',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const error = await response.json();
    throw new GistError(response.status, error.message);
  }

  return await response.json();
}

/**
 * Download data from GitHub Gist
 * @param {string} token - GitHub Personal Access Token
 * @param {string} gistId - Gist ID
 * @param {string} gistName - Optional custom filename (default: 'quick-launch-data.json')
 * @returns {Promise<object>} - Downloaded data {websites, prompts}
 */
async function downloadFromGist(token, gistId, gistName = null) {
  const filename = gistName || DEFAULT_GIST_FILENAME;

  const response = await fetch(`${GIST_API_BASE}/${gistId}`, {
    headers: {
      'Authorization': `Bearer ${token}`,
      'Accept': 'application/vnd.github+json'
    }
  });

  if (!response.ok) {
    const error = await response.json();
    throw new GistError(response.status, error.message);
  }

  const gist = await response.json();

  // Validate gistName if provided
  if (gistName && !gist.files[filename]) {
    const availableFiles = Object.keys(gist.files).join(', ');
    throw new Error(
      `Gist校验失败: 在 Gist ID "${gistId}" 中找不到文件名为 "${filename}" 的文件。\n` +
      `该 Gist 中包含的文件: ${availableFiles || '(无)'}\n\n` +
      `请检查 Gist ID 和 Gist Filename 是否正确。`
    );
  }

  // Use default filename if gistName not provided and default doesn't exist
  const targetFile = gist.files[filename] || gist.files[DEFAULT_GIST_FILENAME];

  if (!targetFile) {
    const availableFiles = Object.keys(gist.files).join(', ');
    throw new Error(
      `Gist数据文件未找到: 在 Gist 中找不到 "${filename}" 或 "${DEFAULT_GIST_FILENAME}"。\n` +
      `该 Gist 中包含的文件: ${availableFiles || '(无)'}`
    );
  }

  const content = targetFile.content;
  return JSON.parse(content);
}

/**
 * Verify GitHub Token
 * @param {string} token - GitHub Personal Access Token
 * @returns {Promise<boolean>} - True if token is valid
 */
async function verifyToken(token) {
  try {
    const response = await fetch('https://api.github.com/user', {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/vnd.github+json'
      }
    });
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Custom Gist Error class
 */
class GistError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
    this.name = 'GistError';
  }

  static isAuthError(error) {
    return error.status === 401;
  }

  static isForbiddenError(error) {
    return error.status === 403;
  }

  static isNotFoundError(error) {
    return error.status === 404;
  }
}
