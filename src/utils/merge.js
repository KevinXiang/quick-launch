/**
 * Data Merge Utility for Smart Sync
 */

/**
 * Create a key-value map from array
 * @param {Array} array - Array of objects
 * @param {string} key - Property to use as key
 * @returns {Object} - Map of key to object
 */
function keyBy(array, key) {
  const map = {};
  for (const item of array) {
    if (item && item[key]) {
      map[item[key]] = item;
    }
  }
  return map;
}

/**
 * Check if two objects are deeply equal (for comparing items)
 * @param {Object} a - First object
 * @param {Object} b - Second object
 * @returns {boolean} - True if equal
 */
function isEqual(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Get union of two object's keys
 * @param {Object} a - First object
 * @param {Object} b - Second object
 * @returns {Array} - Array of unique keys
 */
function unionKeys(a, b) {
  return [...new Set([...Object.keys(a), ...Object.keys(b)])];
}

/**
 * Merge local and cloud data
 * @param {Object} localData - Local data {websites, prompts}
 * @param {Object} cloudData - Cloud data {websites, prompts}
 * @returns {Object} - {merged, conflicts} where merged is the result and conflicts are unresolved
 */
function mergeData(localData, cloudData) {
  const merged = { websites: [], prompts: [] };
  const conflicts = { websites: [], prompts: [] };

  // Merge websites by name (name is the unique identifier)
  const localWebsitesByName = keyBy(localData.websites || [], 'name');
  const cloudWebsitesByName = keyBy(cloudData.websites || [], 'name');

  for (const name of unionKeys(localWebsitesByName, cloudWebsitesByName)) {
    const local = localWebsitesByName[name];
    const cloud = cloudWebsitesByName[name];

    if (!local) {
      // Cloud only - add from cloud
      merged.websites.push(cloud);
    } else if (!cloud) {
      // Local only - keep local
      merged.websites.push(local);
    } else if (isEqual(local, cloud)) {
      // Same - keep local (doesn't matter which)
      merged.websites.push(local);
    } else {
      // Conflict - both exist but different
      conflicts.websites.push({
        key: name,
        local: local,
        cloud: cloud
      });
      // Add cloud version as placeholder to merged (will be replaced by user's choice)
      merged.websites.push(cloud);
    }
  }

  // Merge prompts by title
  const localPromptsByTitle = keyBy(localData.prompts || [], 'title');
  const cloudPromptsByTitle = keyBy(cloudData.prompts || [], 'title');

  for (const title of unionKeys(localPromptsByTitle, cloudPromptsByTitle)) {
    const local = localPromptsByTitle[title];
    const cloud = cloudPromptsByTitle[title];

    if (!local) {
      merged.prompts.push(cloud);
    } else if (!cloud) {
      merged.prompts.push(local);
    } else if (isEqual(local, cloud)) {
      merged.prompts.push(local);
    } else {
      conflicts.prompts.push({
        key: title,
        local: local,
        cloud: cloud
      });
      // Add cloud version as placeholder to merged (will be replaced by user's choice)
      merged.prompts.push(cloud);
    }
  }

  return { merged, conflicts };
}

/**
 * Check if conflicts object has any conflicts
 * @param {Object} conflicts - Conflicts object
 * @returns {boolean} - True if there are conflicts
 */
function hasConflicts(conflicts) {
  return (conflicts.websites && conflicts.websites.length > 0) ||
         (conflicts.prompts && conflicts.prompts.length > 0);
}

/**
 * Compare local data with cloud data for upload preview
 * @param {Object} localData - Local data
 * @param {Object} cloudData - Cloud data (or null for first upload)
 * @returns {Object} - Preview data with changes
 */
function compareForUpload(localData, cloudData) {
  const result = {
    websites: { add: [], modify: [], remove: [], unchanged: [] },
    prompts: { add: [], modify: [], remove: [], unchanged: [] },
    summary: { add: 0, modify: 0, remove: 0 }
  };

  if (!cloudData) {
    // First upload - everything is added
    result.websites.add = localData.websites || [];
    result.prompts.add = localData.prompts || [];
    result.summary.add = (localData.websites?.length || 0) + (localData.prompts?.length || 0);
    return result;
  }

  // Compare websites by name (name is the unique identifier)
  const localWebsitesByName = keyBy(localData.websites || [], 'name');
  const cloudWebsitesByName = keyBy(cloudData.websites || [], 'name');

  for (const name of unionKeys(localWebsitesByName, cloudWebsitesByName)) {
    const local = localWebsitesByName[name];
    const cloud = cloudWebsitesByName[name];

    if (!local) {
      result.websites.remove.push(cloud);
      result.summary.remove++;
    } else if (!cloud) {
      result.websites.add.push(local);
      result.summary.add++;
    } else if (isEqual(local, cloud)) {
      result.websites.unchanged.push(local);
    } else {
      result.websites.modify.push({ local, cloud });
      result.summary.modify++;
    }
  }

  // Compare prompts
  const localPromptsByTitle = keyBy(localData.prompts || [], 'title');
  const cloudPromptsByTitle = keyBy(cloudData.prompts || [], 'title');

  for (const title of unionKeys(localPromptsByTitle, cloudPromptsByTitle)) {
    const local = localPromptsByTitle[title];
    const cloud = cloudPromptsByTitle[title];

    if (!local) {
      result.prompts.remove.push(cloud);
      result.summary.remove++;
    } else if (!cloud) {
      result.prompts.add.push(local);
      result.summary.add++;
    } else if (isEqual(local, cloud)) {
      result.prompts.unchanged.push(local);
    } else {
      result.prompts.modify.push({ local, cloud });
      result.summary.modify++;
    }
  }

  return result;
}
