import { describe, expect, it, vi } from 'vitest';
import {
  canBrowserPlayNative,
  isBrowserPlayableContainer,
  needsTranscodeFirst,
} from './canBrowserPlayNative.js';

describe('canBrowserPlayNative', () => {
  it('does not blanket-reject mkv by extension when container support is unknown', () => {
    const result = canBrowserPlayNative({ fileName: 'clip.mkv' });
    expect([false, null]).toContain(result);
    if (result === false) {
      expect(needsTranscodeFirst({ fileName: 'clip.mkv' })).toBe(true);
    }
  });

  it('allows mp4 extension as unknown/native-first', () => {
    expect(canBrowserPlayNative({ fileName: 'clip.mp4' })).toBeNull();
  });

  it('rejects matroska mime without codec metadata when browser says no', () => {
    const video = document.createElement('video');
    if (video.canPlayType('video/x-matroska') === '') {
      expect(canBrowserPlayNative({ mimeType: 'video/x-matroska', fileName: 'clip.mkv' })).toBe(false);
    }
  });

  it('rejects wmv and legacy broadcast containers by extension', () => {
    for (const fileName of ['clip.wmv', 'clip.avi', 'clip.flv', 'clip.mxf', 'clip.mts', 'clip.m2ts', 'clip.rmvb']) {
      expect(canBrowserPlayNative({ fileName })).toBe(false);
      expect(needsTranscodeFirst({ fileName })).toBe(true);
      expect(isBrowserPlayableContainer({ fileName })).toBe(false);
    }
  });

  it('does not reject Sony XAVC S MP4 with h264 video and pcm_s16be audio', () => {
    const originalCreate = document.createElement.bind(document);
    const spy = vi.spyOn(document, 'createElement').mockImplementation((tag) => {
      if (tag === 'video') {
        return {
          canPlayType: (mime) => {
            if (mime === 'video/mp4; codecs="avc1.42E01E"') return 'probably';
            if (mime.includes('pcm_s16be')) return '';
            return 'maybe';
          },
        };
      }
      return originalCreate(tag);
    });
    try {
      const params = {
        videoCodec: 'h264',
        audioCodec: 'pcm_s16be',
        mimeType: 'video/mp4',
        fileName: 'C0377.MP4',
      };
      expect(canBrowserPlayNative(params)).toBeNull();
      expect(needsTranscodeFirst(params)).toBe(false);
      expect(isBrowserPlayableContainer(params)).toBe(true);
    } finally {
      spy.mockRestore();
    }
  });

  it('still rejects unsupported video codec even with pcm audio', () => {
    const originalCreate = document.createElement.bind(document);
    const spy = vi.spyOn(document, 'createElement').mockImplementation((tag) => {
      if (tag === 'video') {
        return {
          canPlayType: (mime) => (mime.includes('prores') ? '' : 'maybe'),
        };
      }
      return originalCreate(tag);
    });
    try {
      const params = {
        videoCodec: 'prores',
        audioCodec: 'pcm_s16le',
        mimeType: 'video/quicktime',
        fileName: 'clip.mov',
      };
      expect(canBrowserPlayNative(params)).toBe(false);
      expect(needsTranscodeFirst(params)).toBe(true);
    } finally {
      spy.mockRestore();
    }
  });

  it('maps vp9 to vp09.00.10.08 so mp4 and mkv vp9 probe accurately', () => {
    const probed = [];
    const originalCreate = document.createElement.bind(document);
    const spy = vi.spyOn(document, 'createElement').mockImplementation((tag) => {
      if (tag === 'video') {
        return {
          canPlayType: (mime) => {
            probed.push(mime);
            return mime.includes('vp09.00.10.08') ? 'probably' : '';
          },
        };
      }
      return originalCreate(tag);
    });
    try {
      expect(canBrowserPlayNative({ videoCodec: 'vp9', audioCodec: 'opus', fileName: 'clip.mkv' })).toBe(true);
      expect(probed).toContain('video/x-matroska; codecs="vp09.00.10.08, opus"');
    } finally {
      spy.mockRestore();
    }
  });

  it('recognizes modern camera containers like insv and lrv as browser-playable mp4 containers', () => {
    expect(isBrowserPlayableContainer({ fileName: 'VID_001.insv' })).toBe(true);
    expect(isBrowserPlayableContainer({ fileName: 'GX010001.LRV' })).toBe(true);
    expect(canBrowserPlayNative({ fileName: 'VID_001.insv' })).toBeNull();
  });
});
