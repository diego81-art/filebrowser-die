import { notify } from "@/notify/index.ts";
import { globalVars } from "@/utils/constants.ts";
import { getApiPath, getPublicApiPath, normalizeShareUrl } from "@/utils/url.js";
import { adjustedData, fetchJSON, fetchURL } from "./utils.ts";

function normalizeShareRecord(record) {
  if (!record || typeof record !== "object") {
    return record;
  }
  const normalized = { ...record };
  const fallbackSharePath = normalized.hash
    ? `${globalVars.baseURL || "/"}public/share/${normalized.hash}`
    : "";
  if (normalized.shareURL || fallbackSharePath) {
    normalized.shareURL = normalizeShareUrl(normalized.shareURL, fallbackSharePath);
  }
  if (normalized.downloadURL) {
    normalized.downloadURL = normalizeShareUrl(normalized.downloadURL);
  }
  return normalized;
}

function normalizeShareList(items) {
  return Array.isArray(items) ? items.map(normalizeShareRecord) : items;
}


// ============================================================================
// SHARE MANAGEMENT API (permission-based authentication)
// ============================================================================

// List all shares
export async function list() {
  try {
  const apiPath = getApiPath("share/list");
    const data = await fetchJSON(apiPath);
    return normalizeShareList(data);
  } catch (/** @type {any} */ err) {
    notify.showError(err.message || "Error listing shares");
    throw err;
  }
}

// Get share information
/**
 * @param {string} path
 * @param {string} source
 * @returns {Promise<any>}
 */
export async function get(path, source) {
  try {
    const params = { path, source };
    const apiPath = getApiPath("share", params);
    const data = await fetchJSON(apiPath);
    return normalizeShareList(adjustedData(data));
  } catch (/** @type {any} */ err) {
    notify.showError(err.message || "Error fetching data");
    throw err;
  }
}

// Remove/delete a share
/**
 * @param {string} hash
 * @returns {Promise<void>}
 */
export async function remove(hash) {
  try {
    const params = { hash };
    const apiPath = getApiPath("share", params);
    await fetchURL(apiPath, {
      method: "DELETE",
    });
  } catch (/** @type {any} */ err) {
    notify.showError(err.message || "Error deleting share");
    throw err;
  }
}

// Create a new share
/**
 * @param {Record<string, any>} bodyObj
 * @returns {Promise<Share>}
 */
export async function create(bodyObj = {}) {
  try {
    const apiPath = getApiPath("share");
    const data = await fetchJSON(apiPath, {
      method: "POST",
      body: JSON.stringify(bodyObj),
    });
    return normalizeShareRecord(data);
  } catch (/** @type {any} */ err) {
    notify.showError(err.message || "Error creating share");
    throw err;
  }
}

// Update share path
/**
 * @param {string} hash
 * @param {string} newPath
 * @returns {Promise<Share>}
 */
export async function updatePath(hash, newPath) {
  try {
    const apiPath = getApiPath("share");
    const data = await fetchJSON(apiPath, {
      method: "PATCH",
      body: JSON.stringify({ hash, path: newPath }),
      headers: { 'Content-Type': 'application/json' }
    });
    return normalizeShareRecord(data);
  } catch (/** @type {any} */ err) {
    notify.showError(err.message || "Error updating share path");
    throw err;
  }
}

/**
 * @typedef {object} Share
 * @property {string} hash
 * @property {string} path
 * @property {string} sourceName
 * @property {string} sourcePath
 * @property {number} expire
 * @property {number} downloadsLimit
 * @property {number} maxBandwidth
 * @property {string} shareTheme
 * @property {boolean} disableAnonymous
 * @property {boolean} disableThumbnails
 * @property {boolean} keepAfterExpiration
 * @property {string[]} allowedUsernames
 * @property {string} viewMode
 * @property {string} token
 * @property {boolean} inline
 */

// ============================================================================
// PUBLIC API ENDPOINTS (hash-based authentication)
// ============================================================================

export async function getShareInfoPublic(hash, signal = undefined) {
  try {
    const apiPath = getPublicApiPath('share/info', { hash: hash })
    const response = await fetch(apiPath, signal ? { signal } : undefined)
    const data = await response.json()
    return normalizeShareRecord(data)
  } catch (err) {
    if (err?.name !== 'AbortError') {
      notify.showError(err.message || 'Error getting share info')
    }
    throw err
  }
}

// PATCH /public/api/share/pinned-items (add by default; ?action=remove to unpin)
export async function patchPinnedItem({ hash, path, name, action = 'add' }) {
  const params = { hash, action }
  const apiPath = getPublicApiPath('share/pinned-items', params)
  await fetchURL(apiPath, {
    method: 'PATCH',
    body: JSON.stringify({ path, name }),
    headers: { 'Content-Type': 'application/json' },
  })
}
