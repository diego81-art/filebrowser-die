const MEDIA_EXTENSIONS = new Set([
  '.mp3', '.m4a', '.flac', '.wav', '.ogg', '.oga', '.opus', '.aac', '.wma',
  '.mp4', '.m4v', '.mp4v', '.mpg4', '.mpeg4', '.mov', '.moov', '.qt',
  '.mkv', '.mk3d', '.webm', '.avi', '.divx', '.wmv', '.asf', '.flv', '.f4v',
  '.mts', '.m2ts', '.m2t', '.3gp', '.3gpp', '.3g2', '.3gp2', '.ogv', '.ogm',
  '.mpg', '.mpeg', '.mpe', '.m1v', '.m2v', '.vob', '.rm', '.rmvb', '.dv', '.dif',
  '.tod', '.wtv', '.mxf', '.insv', '.lrv', '.hevc', '.h265', '.av1', '.vvc', '.h266',
])

/** @param {string | undefined | null} typeOrName MIME type or file name */
export function isMediaFile(typeOrName) {
  if (!typeOrName || typeof typeOrName !== 'string') {
    return false
  }
  if (typeOrName.startsWith('audio/') || typeOrName.startsWith('video/')) {
    return true
  }
  const dot = typeOrName.lastIndexOf('.')
  if (dot < 0) {
    return false
  }
  return MEDIA_EXTENSIONS.has(typeOrName.slice(dot).toLowerCase())
}

/** @param {{ type?: string, name?: string, path?: string } | null | undefined} req */
export function isMediaRequest(req) {
  if (!req) {
    return false
  }
  return isMediaFile(req.type) || isMediaFile(req.name) || isMediaFile(req.path)
}

/** @param {string | undefined | null} typeOrName MIME type or file name/path */
export function isPdfFile(typeOrName) {
  if (!typeOrName || typeof typeOrName !== 'string') {
    return false
  }
  const lower = typeOrName.toLowerCase()
  if (lower === 'application/pdf') {
    return true
  }
  return lower.endsWith('.pdf')
}
