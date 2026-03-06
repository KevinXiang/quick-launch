/**
 * GitHub Gist API Utility
 */

const GIST_API_BASE = 'https://api.github.com/gists';
const GIST_FILENAME = 'quick-launch-data.json';

/**
 * Upload data to GitHub Gist
 * @param {string} token - GitHub Personal Access Token
 * @param {string} gistId - Existing Gist ID (empty for new Gist)
 * @param {object} data - Data to upload {websites, prompts}
 * @returns {Promise<object>} - Gist response {id, html_url, files}
 */
async function uploadToGist(token, gistId, data) {
  const payload = {
    description: "Quick Launch Extension Data",
    public: false,
    files: {
      [GIST_FILENAME]: {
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
 * @returns {Promise<object>} - Downloaded data {websites, prompts}
 */
async function downloadFromGist(token, gistId) {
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

  if (!gist.files || !gist.files[GIST_FILENAME]) {
    throw new Error('Gist data file not found');
  }

  const content = gist.files[GIST_FILENAME].content;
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
