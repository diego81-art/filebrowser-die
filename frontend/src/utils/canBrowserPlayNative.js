const CONTAINER_MIME = new Map([
  ['mkv', 'video/x-matroska'],
  ['mk3d', 'video/x-matroska'],
  ['webm', 'video/webm'],
  ['mp4', 'video/mp4'],
  ['m4v', 'video/mp4'],
  ['mp4v', 'video/mp4'],
  ['mpg4', 'video/mp4'],
  ['mpeg4', 'video/mp4'],
  ['f4v', 'video/mp4'],
  ['insv', 'video/mp4'],
  ['lrv', 'video/mp4'],
  ['mov', 'video/mp4'],
  ['moov', 'video/mp4'],
  ['qt', 'video/mp4'],
  ['avi', 'video/avi'],
  ['divx', 'video/avi'],
  ['wmv', 'video/x-ms-wmv'],
  ['asf', 'video/x-ms-asf'],
  ['flv', 'video/x-flv'],
  ['ts', 'video/mp2t'],
  ['m2ts', 'video/mp2t'],
  ['mts', 'video/mp2t'],
  ['m2t', 'video/mp2t'],
  ['tod', 'video/mp2t'],
  ['ogv', 'video/ogg'],
  ['ogm', 'video/ogg'],
  ['3gp', 'video/3gpp'],
  ['3gpp', 'video/3gpp'],
  ['3g2', 'video/3gpp2'],
  ['3gp2', 'video/3gpp2'],
  ['mpg', 'video/mpeg'],
  ['mpeg', 'video/mpeg'],
  ['mpe', 'video/mpeg'],
  ['m1v', 'video/mpeg'],
  ['m2v', 'video/mpeg'],
  ['vob', 'video/mpeg'],
]);

const FFPROBE_TO_MIME = {
  h264: 'avc1.42E01E',
  avc: 'avc1.42E01E',
  avc1: 'avc1.42E01E',
  avc3: 'avc1.42E01E',
  hevc: 'hvc1.1.6.L93.B0',
  h265: 'hvc1.1.6.L93.B0',
  hvc1: 'hvc1.1.6.L93.B0',
  hev1: 'hvc1.1.6.L93.B0',
  vp8: 'vp8',
  vp9: 'vp09.00.10.08',
  vp09: 'vp09.00.10.08',
  av1: 'av01.0.05M.08',
  av01: 'av01.0.05M.08',
  theora: 'theora',
  mpeg4: 'mp4v.20.8',
  mp4v: 'mp4v.20.8',
  aac: 'mp4a.40.2',
  mp4a: 'mp4a.40.2',
  mp3: 'mp3',
  vorbis: 'vorbis',
  opus: 'opus',
  ac3: 'ac-3',
  'ac-3': 'ac-3',
  eac3: 'ec-3',
  'ec-3': 'ec-3',
  flac: 'flac',
  alac: 'alac',
};

// Camera MP4/MOV containers (e.g. Sony XAVC S/HS/S-I) store uncompressed LPCM
// audio (pcm_s16be / twos / lpcm). Browsers have no RFC 6381 codecs= string
// for PCM inside MP4/MOV so canPlayType() always returns "", even though
// Chromium/Safari natively demux and decode these streams.
const UNPROBABLE_PCM_AUDIO_CODECS = new Set([
  'pcm_s16be',
  'pcm_s16le',
  'pcm_s24be',
  'pcm_s24le',
  'pcm_s32be',
  'pcm_s32le',
  'pcm_f32le',
  'pcm_f32be',
  'pcm_f64le',
  'pcm_f64be',
  'pcm_u8',
  'pcm_s8',
  'pcm_alaw',
  'pcm_mulaw',
  'pcm_dvd',
  'pcm_bluray',
  'twos',
  'sowt',
  'lpcm',
  'ipcm',
  'in24',
  'in32',
  'fl32',
  'fl64',
]);

const BROWSER_PLAYABLE_CONTAINERS = new Set([
  'video/mp4',
  'video/x-matroska',
  'video/webm',
  'video/ogg',
  'video/3gpp',
  'video/3gpp2',
]);

const UNSUPPORTED_NATIVE_EXTS = new Set([
  'wmv',
  'asf',
  'avi',
  'divx',
  'flv',
  'vob',
  'rm',
  'rmvb',
  'mxf',
  'dv',
  'dif',
  'mpg',
  'mpeg',
  'mpe',
  'm1v',
  'm2v',
  'ts',
  'm2ts',
  'mts',
  'm2t',
  'tod',
  'wtv',
]);

function mimeCodec(name) {
  if (!name) {
    return '';
  }
  return FFPROBE_TO_MIME[name.toLowerCase()] || name.toLowerCase();
}

function isUnprobeablePcmAudio(audioCodec) {
  return Boolean(audioCodec && UNPROBABLE_PCM_AUDIO_CODECS.has(String(audioCodec).toLowerCase()));
}

function extensionFromName(fileName) {
  if (!fileName || typeof fileName !== 'string') {
    return '';
  }
  const dot = fileName.lastIndexOf('.');
  if (dot < 0) {
    return '';
  }
  return fileName.slice(dot + 1).toLowerCase();
}

function containerMimeFromFileName(fileName, mimeType) {
  const ext = extensionFromName(fileName);
  const mapped = ext ? CONTAINER_MIME.get(ext) : undefined;
  if (mapped) {
    return mapped;
  }
  if (mimeType === 'video/quicktime') {
    return 'video/mp4';
  }
  if (mimeType && (mimeType.startsWith('video/') || mimeType.startsWith('audio/'))) {
    return mimeType;
  }
  return '';
}

function buildCodecMime(containerMime, videoCodec, audioCodec) {
  const parts = [];
  const v = mimeCodec(videoCodec);
  const a = mimeCodec(audioCodec);
  if (v) {
    parts.push(v);
  }
  if (a) {
    parts.push(a);
  }
  if (parts.length === 0) {
    return containerMime;
  }
  return `${containerMime}; codecs="${parts.join(', ')}"`;
}

function probeCanPlayType(mime) {
  if (!mime || typeof document === 'undefined') {
    return null;
  }
  const video = document.createElement('video');
  const support = video.canPlayType(mime);
  if (support === 'probably') {
    return true;
  }
  if (support === 'maybe') {
    return null;
  }
  if (support === '') {
    return false;
  }
  return null;
}

const MP4_FAMILY_EXTS = new Set([
  'mp4', 'm4v', 'mp4v', 'mpg4', 'mpeg4', 'f4v', 'insv', 'lrv', 'mov', 'moov', 'qt',
]);

export function isBrowserPlayableContainer({ mimeType, fileName } = {}) {
  const ext = extensionFromName(fileName);
  if (ext && UNSUPPORTED_NATIVE_EXTS.has(ext)) {
    return false;
  }
  const containerMime = containerMimeFromFileName(fileName, mimeType);
  return BROWSER_PLAYABLE_CONTAINERS.has(containerMime);
}

/**
 * Returns true when the browser can likely play the source natively,
 * false when transcode is recommended, or null when unknown.
 *
 * MKV and other containers are evaluated by codec + container via canPlayType,
 * not by extension alone (Chrome supports H.264 in MKV; Firefox often does not).
 */
export function canBrowserPlayNative({ videoCodec, audioCodec, mimeType, fileName } = {}) {
  const ext = extensionFromName(fileName);
  if (ext && UNSUPPORTED_NATIVE_EXTS.has(ext)) {
    return false;
  }
  const containerMime = containerMimeFromFileName(fileName, mimeType);

  if (containerMime && isUnprobeablePcmAudio(audioCodec) && BROWSER_PLAYABLE_CONTAINERS.has(containerMime)) {
    if (videoCodec) {
      const videoOnlyMime = buildCodecMime(containerMime, videoCodec, '');
      const canPlayVideo = probeCanPlayType(videoOnlyMime);
      if (canPlayVideo === false) {
        if (
          typeof MediaSource !== 'undefined'
          && typeof MediaSource.isTypeSupported === 'function'
          && MediaSource.isTypeSupported(videoOnlyMime)
        ) {
          return null;
        }
        return false;
      }
    }
    return null;
  }

  if (containerMime && (videoCodec || audioCodec)) {
    const codecMime = buildCodecMime(containerMime, videoCodec, audioCodec);
    const canPlay = probeCanPlayType(codecMime);
    if (canPlay === true || canPlay === false) {
      return canPlay;
    }
    if (
      typeof MediaSource !== 'undefined'
      && typeof MediaSource.isTypeSupported === 'function'
      && MediaSource.isTypeSupported(codecMime)
    ) {
      return true;
    }
  }

  const containerOnly = probeCanPlayType(containerMime);
  if (containerOnly === true) {
    return true;
  }
  if (containerOnly === false) {
    if (!videoCodec && !audioCodec && (MP4_FAMILY_EXTS.has(ext) || ext === 'webm')) {
      return null;
    }
    return false;
  }

  if (MP4_FAMILY_EXTS.has(ext)) {
    return null;
  }
  if (ext === 'mkv' || ext === 'webm') {
    return null;
  }

  return null;
}

export function needsTranscodeFirst({ videoCodec, audioCodec, mimeType, fileName } = {}) {
  const result = canBrowserPlayNative({ videoCodec, audioCodec, mimeType, fileName });
  return result === false;
}
