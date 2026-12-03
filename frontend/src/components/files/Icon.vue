<template>
  <!-- Unified preview container for all types -->
  <span
    v-if="hasPreviewImage || (shouldUse3DPreview && !threeJsError) || shouldUseTextPreview"
    ref="tileEl"
    class="image-preview"
  >
    <!-- Overlay icons (animation/video play) -->
    <i v-if="hasPreviewImage && hasMotion && isFile" class="material-symbols-outlined overlay-icon">animation</i>
    <i v-if="isShared" class="material-symbols overlay-icon">group</i>
    <span v-if="hasPreviewImage && isVideo && isFile" class="video-play-badge" aria-hidden="true">
      <i class="material-symbols">play_arrow</i>
    </span>
    <!-- Preview content: image, 3D, or fallback -->
    <img
      v-if="hasPreviewImage && imageDisplaySrc"
      :src="imageDisplaySrc"
      aria-hidden="true"
      decoding="async"
    />
    <i v-else-if="hasPreviewImage" class="material-symbols placeholder-icon" aria-hidden="true">broken_image</i>
    <ThreeJs v-else-if="shouldUse3DPreview && !threeJsError"
      :key="`3d-${path}-${gallerySizeKey}`"
      :fbdata="threeDFbdata"
      :is-thumbnail="true"
      :add-load-delay="true"
      @load-error="handle3DError" />
    <TextPreview v-else-if="shouldUseTextPreview"
      :url="textPreviewUrl"
      :language="textPreviewLanguage"
      :modified="modified"
      @load-error="handleTextPreviewError" />
  </span>
  <!-- Regular material icon (no preview) -->
  <span
    v-else
    ref="tileEl"
    class="image-preview"
  >
    <i :class="[classes, { active: active, clickable: clickable }]"> {{ materialSymbol }} </i>
    <i v-if="isShared" class="material-symbols overlay-icon">group</i>
    <span v-if="isVideo && isFile" class="video-play-badge" aria-hidden="true">
      <i class="material-symbols">play_arrow</i>
    </span>
  </span>
</template>

<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, ref, unref, useTemplateRef, watch, type Ref } from "vue";
import { createAsyncComponent } from "@/utils/asyncComponent.js";
import { getTypeInfo } from "@/utils/mimetype.js";
import { getters, state } from "@/store/index.ts";
import {
  acquireThumbnailBlob,
  getThumbnailBlobKey,
  releaseThumbnailBlob,
  setImageLoaded,
  storeThumbnailBlob,
} from "@/utils/cache/imageCache.ts";
import { queuedFetchPreview } from "@/utils/previewRequests.ts";
import { isTextPreviewableType, languageFromPath, MIN_TEXT_PREVIEW_WIDTH_PX } from "@/utils/textPreview.ts";

const props = withDefaults(
  defineProps<{
    filename: string;
    mimetype: string;
    hasPreview?: boolean;
    active?: boolean;
    thumbnailUrl?: string;
    source?: string | null;
    path?: string | null;
    modified?: string | null;
    clickable?: boolean;
    size?: number | null;
    isShared?: boolean;
    isDir?: boolean;
    viewToken?: string;
    inView?: boolean;
    /** Text preview API URL from getTextPreviewURL / getTextPreviewURLPublic. */
    textPreviewUrl?: string;
  }>(),
  {
    hasPreview: false,
    active: false,
    thumbnailUrl: "",
    source: null,
    path: null,
    modified: null,
    clickable: false,
    size: null,
    isShared: false,
    isDir: false,
    viewToken: "",
    inView: true,
    textPreviewUrl: "",
  },
);

type ImageState = "loading" | "loaded" | "error";

// a shallowRef from ListingItem, so a visibility change re-renders only the Icon
const injectedInView = inject<Ref<boolean> | null>("inView", null);

const ThreeJs = createAsyncComponent(() => import("@/views/files/ThreeJs.vue"));
const TextPreview = createAsyncComponent(() => import("@/components/files/TextPreview.vue"));

const showLargeIcon = computed(() => getters.viewMode() === "gallery" || getters.viewMode() === "icons");

function buildImageTargetSrc(thumbnailUrl: string): string {
  if (!thumbnailUrl) {
    return "";
  }
  return showLargeIcon.value ? `${thumbnailUrl}&size=large` : thumbnailUrl;
}

const imageBlobUrl = ref<string | null>(null);
const imageState = ref<ImageState>("loading"); // Can be 'loading', 'loaded', or 'error'
const imageTargetSrc = ref(buildImageTargetSrc(props.thumbnailUrl));
const threeJsError = ref(false); // track if 3D preview failed
const textPreviewError = ref(false); // track if text preview failed, falls back to the icon
const everInView = ref<boolean>(unref(injectedInView) ?? props.inView);

// non-reactive on purpose cuz never read by template
let previewAbortController: AbortController | null = null;
let loadPaused = false;
let blobKey: string | null = null;

const isInView = computed(() => unref(injectedInView) ?? props.inView);
const typeInfo = computed(() => getTypeInfo(props.mimetype));
const classes = computed(() => typeInfo.value.classes || "material-symbols");
const materialSymbol = computed(() => typeInfo.value.materialSymbol || "");
const isFile = computed(() => props.mimetype !== "directory");

const previewExtDisabled = computed(() => {
  const disabled = state.user?.disablePreviewExt;
  if (!disabled) {
    return false;
  }
  const dot = props.filename.lastIndexOf(".");
  if (dot <= 0) return false;
  const ext = `.${(dot === -1 ? props.filename : props.filename.slice(dot + 1)).toLowerCase()}`;
  return disabled.includes(ext);
});

/** Users without view access to the source get no previews, so none are requested (the backend would 403). */
const canViewSource = computed(
  () => !!getters.sourcePermissions(props.source ?? undefined).view,
);

/** Everything that decides whether a thumbnail may be shown */
const previewAllowed = computed(() => {
  if (!canViewSource.value) {
    return false;
  }
  // Text-like files use the text preview endpoint. They never use the image endpoint.
  if (isTextPreviewable.value) {
    return false;
  }
  if (state.shareInfo?.disableThumbnails) {
    return false;
  }
  if (props.thumbnailUrl === "") {
    return false;
  }
  if (!props.hasPreview) {
    return false;
  }
  const perms = getters.previewPerms();
  const simpleType = typeInfo.value.simpleType;
  if (simpleType === "audio" && !perms.audio) {
    return false;
  }
  if (simpleType === "video" && !perms.video) {
    return false;
  }
  if (simpleType === "image" && !perms.image) {
    return false;
  }
  if (simpleType === "ebook" && !perms.image) {
    return false;
  }
  // office files
  if ((simpleType === "document" || simpleType === "text") && !perms.office) {
    return false;
  }
  // Folders always render a clean folder icon without photo thumbnails
  if (props.mimetype === "directory" || props.isDir) {
    return false;
  }
  // 3D models - show preview thumbnails (if backend provides them)
  if (simpleType === "3d-model" && !perms.models) {
    return false;
  }
  return !previewExtDisabled.value;
});

const hasPreviewImage = computed(() => previewAllowed.value && imageState.value !== "error");
const imageDisplaySrc = computed(() => (imageState.value === "loaded" ? imageBlobUrl.value : null));

const VIDEO_EXTENSIONS = new Set([
  ".mp4", ".m4v", ".mp4v", ".mpg4", ".mpeg4", ".mov", ".moov", ".qt",
  ".mkv", ".mk3d", ".webm", ".avi", ".divx", ".wmv", ".asf", ".flv", ".f4v",
  ".mts", ".m2ts", ".m2t", ".3gp", ".3gpp", ".3g2", ".3gp2", ".ogv", ".ogm",
  ".mpg", ".mpeg", ".mpe", ".m1v", ".m2v", ".vob", ".rm", ".rmvb", ".dv", ".dif",
  ".tod", ".wtv", ".mxf", ".insv", ".lrv", ".hevc", ".h265", ".av1", ".vvc", ".h266",
]);
const isVideo = computed(() => {
  if (typeInfo.value.simpleType === "video") return true;
  const dot = props.filename.lastIndexOf(".");
  if (dot === -1) return false;
  return VIDEO_EXTENSIONS.has(props.filename.slice(dot).toLowerCase());
});

const hasMotion = computed(() => {
  const perms = getters.previewPerms();
  return Boolean(
    typeInfo.value.simpleType === "video" &&
      perms.video &&
      perms.motionVideoPreview,
  );
});

const shouldUse3DPreview = computed(() => {
  // Check if we should use 3D preview instead of regular icon
  if (props.mimetype === "directory" || !props.size || !props.path) return false;
  if (!canViewSource.value || !everInView.value) return false;
  if (!getters.previewPerms().models) return false;

  const MAX_SIZE = 250 * 1024; // 250KB in bytes
  if (props.size > MAX_SIZE) return false;

  return typeInfo.value.simpleType === "3d-model";
});

/** True when the filename has an extension the text preview endpoint supports. */
const isTextPreviewable = computed(
  () => props.mimetype !== "directory" && isTextPreviewableType(props.mimetype),
);

/** Extension used for syntax highlighting and the CSV/TSV delimiter. */
const textPreviewLanguage = computed(() => languageFromPath(props.filename));

// Measured tile width; only observed for text-previewable files so image tiles pay nothing.
const tileWidth = ref(0);
const tileEl = useTemplateRef<HTMLElement>("tileEl");
let tileResizeObserver: ResizeObserver | null = null;

function observeTileWidth(el: HTMLElement | null): void {
  tileResizeObserver?.disconnect();
  tileResizeObserver = null;
  if (!el || !isTextPreviewable.value || typeof ResizeObserver === "undefined") {
    return;
  }
  // ResizeObserver fires once on observe, so no manual initial measurement is needed.
  tileResizeObserver = new ResizeObserver((entries) => {
    tileWidth.value = entries[0]?.contentRect.width ?? 0;
  });
  tileResizeObserver.observe(el);
}

// The tile element switches between the icon span and the preview span, so re-observe it.
watch(tileEl, observeTileWidth, { flush: "post" });

/** True when the tile is wide enough to render readable text instead of an icon. */
const tileWideEnough = computed(() => tileWidth.value >= MIN_TEXT_PREVIEW_WIDTH_PX);

/**
 * True when this item has a text preview to show (inline or via the hover popup).
 * Kept separate from shouldUseTextPreview so the popup still works on small tiles.
 */
const hasTextPreview = computed(() => {
  if (!canViewSource.value || !isTextPreviewable.value || !props.hasPreview || !everInView.value) return false;
  if (textPreviewError.value || props.textPreviewUrl === "") return false;
  if (state.shareInfo?.disableThumbnails || previewExtDisabled.value) return false;
  // Same permission as other document-style previews (txt/md/html were already gated by office).
  return getters.previewPerms().office;
});

const shouldUseTextPreview = computed(() => hasTextPreview.value && tileWideEnough.value);

function handleTextPreviewError(): void {
  textPreviewError.value = true;
}

/** Directory listing items for sibling viewToken lookup in 3D previews. */
const parentDirItemsForPreview = computed(() => {
  const req = state.req;
  if (!req) {
    return undefined;
  }
  if (req.type === "directory" && req.items?.length) {
    return req.items;
  }
  return req.parentDirItems;
});

// Returns gallery size to force 3D preview re-initialization on size change
// Also includes view mode to handle view changes
const gallerySizeKey = computed(() => `${state.user?.gallerySize || 1}-${getters.viewMode()}`);

const threeDFbdata = computed(() => ({
  name: props.filename,
  path: props.path,
  source: props.source,
  size: props.size,
  type: props.mimetype,
  viewToken: props.viewToken,
  parentDirItems: parentDirItemsForPreview.value,
}));

function handle3DError(): void {
  // When 3D preview fails, fall back to material icon
  threeJsError.value = true;
}

function cancelActivePreviews(): void {
  if (previewAbortController) {
    previewAbortController.abort();
    previewAbortController = null;
  }
  if (imageBlobUrl.value) {
    releaseThumbnailBlob(blobKey);
    blobKey = null;
    imageBlobUrl.value = null;
  }
}

function cacheModified(): string {
  return props.modified || state.req?.modified || "";
}

/** Shows a thumbnail that was already fetched, without a request */
function showCachedThumbnail(url: string): boolean {
  const key = getThumbnailBlobKey(url, cacheModified());
  const blobUrl = acquireThumbnailBlob(key);
  if (!blobUrl) {
    return false;
  }
  blobKey = key;
  imageBlobUrl.value = blobUrl;
  imageState.value = "loaded";
  loadPaused = false;
  return true;
}

function loadImage(url: string): void {
  if (!url) {
    imageState.value = "error";
    return;
  }

  cancelActivePreviews();
  if (showCachedThumbnail(url)) {
    return;
  }
  imageState.value = "loading";
  if (!isInView.value) {
    loadPaused = true;
    return;
  }
  loadPaused = false;

  const controller = new AbortController();
  previewAbortController = controller;
  const loadUrl = url;
  const modified = cacheModified();

  queuedFetchPreview(loadUrl, controller.signal)
    .then(({ blobUrl, bytes }) => {
      // Keep what was fetched even if moved on, another one may need it
      const key = getThumbnailBlobKey(loadUrl, modified);
      const sharedBlobUrl = storeThumbnailBlob(key, blobUrl, bytes);
      if (previewAbortController !== controller || imageTargetSrc.value !== loadUrl) {
        releaseThumbnailBlob(key);
        return;
      }
      blobKey = key;
      imageBlobUrl.value = sharedBlobUrl;
      imageState.value = "loaded";
      previewAbortController = null;
      if (props.path) {
        const source = getters.isShare() ? state.shareInfo?.hash : props.source || state.req?.source;
        const size = showLargeIcon.value ? "large" : "small";
        setImageLoaded(source, props.path, size, modified, loadUrl);
      }
    })
    .catch((err) => {
      if (err?.name === "AbortError") {
        return;
      }
      if (imageTargetSrc.value === loadUrl && previewAbortController === controller) {
        imageState.value = "error";
        previewAbortController = null;
      }
    });
}

function updateImageTargetSrc(): void {
  // If we need large thumbnails and have a thumbnail URL, append &size=large
  // Otherwise use the URL as-is (defaults to small)
  const newSrc = buildImageTargetSrc(props.thumbnailUrl);
  if (imageTargetSrc.value !== newSrc) {
    imageTargetSrc.value = newSrc;
  }
}

/** stop the request if the item scrolled away while the thumb was still loading */
function pauseThumbnailLoad(): void {
  if (previewAbortController) {
    previewAbortController.abort();
    previewAbortController = null;
    imageState.value = "loading";
    loadPaused = true;
  }
}

/** request the thumb again if the item came back into view */
function resumeThumbnailLoad(): void {
  if (loadPaused && imageTargetSrc.value) {
    loadImage(imageTargetSrc.value);
  }
}

watch(() => props.thumbnailUrl, updateImageTargetSrc);
watch(showLargeIcon, updateImageTargetSrc);
watch(isInView, (visible) => {
  if (visible) {
    everInView.value = true;
    resumeThumbnailLoad();
  } else {
    pauseThumbnailLoad();
  }
});
watch(
  imageTargetSrc,
  (newSrc) => {
    if (!previewAllowed.value) {
      return;
    }
    loadImage(newSrc);
  },
  { immediate: true }, // Run on component mount
);

onMounted(() => {
  // Only text previews need the measured width, so image tiles never create an observer.
  observeTileWidth(tileEl.value);
});

onBeforeUnmount(() => {
  tileResizeObserver?.disconnect();
  tileResizeObserver = null;
  cancelActivePreviews();
});
</script>

<style>

/* Overlay icons (folder/animation) positioned top-left */
.overlay-icon {
  position: absolute;
  width: 100% !important;
  height: 100% !important;
  top: 0.2em;
  left: 0.2em;
  font-size: 1.2em !important;
  text-shadow: 0 0 3px rgb(0 0 0 / 80%);
  z-index: 2;
  color: white;
  opacity: 0.7;
}

.overlay-icon--bottom {
  inset: auto 0 0 auto;
  width: auto !important;
  height: auto !important;
  pointer-events: auto;
  cursor: pointer;
  border: none;
  padding: 0;
  margin: 0;
  background: none;
  line-height: 1;
}

/* "Preview available in popup" badge on tiles too small to render the text itself.
   Top-left, matching the other overlay icons; offset when the shared badge shares that corner. */
.overlay-icon--preview-hint {
  inset: 0.2em auto auto 0.2em;
  width: auto !important;
  height: auto !important;
  pointer-events: none;
}

.overlay-icon--preview-hint-shared {
  inset: 0.2em auto auto 2.2em;
}

.overlay-icon--bottom.clickable:hover {
  transform: none;
  box-shadow: none !important;
  opacity: 1;
}

.file-icons [aria-label^="."] {
  opacity: 0.33;
}

.file-icons [aria-label$=".bak"] {
  opacity: 0.33;
}

.svg-icons {
  display: flex;
  max-width: 100px;
}

.icon {
  font-size: 1.5rem;
  fill: currentcolor;
  /* Uses inherited color */
  border-radius: 0.2em;
  padding: 0.1em;
  background: var(--iconBackground);
  will-change: auto;
  transform: translateZ(0);
}

.icon.active {
  background: var(--background);
}

/* -----------
   Icon Colors
   ----------- */
.primary-icons {
  color: var(--primaryColor);
}

.primary-icons.active {
  text-shadow: 0 0 1px #000;
}

/* blue variations */
.blue-icons {
  color: var(--icon-blue);
}

.deep-blue-icons {
  color: rgb(29 95 191);
}

.lightblue-icons {
  color: lightskyblue;
}

/* purple variations */
.purple-icons {
  color: var(--icon-violet);
}

.plum-icons {
  color: var(--icon-plum);
}

.yellow-icons {
  color: var(--icon-yellow)
}

.orange-icons {
  color: var(--icon-orange)
}

.red-icons {
  color: var(--red)
}

.deep-orange-icons {
  color: var(--icon-deep-orange)
}

.brown-icons {
  color: var(--icon-brown)
}

.coral-icons {
  color: var(--icon-coral);
}

.tan-icons {
  color: var(--icon-tan);
}

/* green variations */
.green-icons {
  color: var(--icon-green)
}

/* white variations */
.white-icons {
  color: white;
}

.gray-icons {
  color: var(--divider);
}

.lightgray-icons {
  color: var(--light-gray)
}

#listingView.gallery .listing-item i.white-icons,
.active.white-icons {
  color: var(--activeWhiteIcon);
}

/* Unified .image-preview container - works universally, always square */
.image-preview {
  width: var(--icon-size);
  height: var(--icon-size);
  aspect-ratio: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 0.5em;
  background: var(--iconBackground);
  overflow: hidden;
  position: relative;
}

.gallery .image-preview {
  border-radius: 0;
}

.list .image-preview,
.compact .image-preview {
  border-radius: 2px;
}

/* Universal icon styling - uses --icon-font-size variable */
.image-preview i {
  padding: 0.1em;
  box-sizing: border-box;
  transform: translateZ(0);
  font-size: var(--icon-font-size, 3em);
}

/* Images - default */
.image-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
  display: block;
}

.image-preview .placeholder-icon {
  color: white;
  opacity: 0.7;
  text-shadow: 0 0 3px rgb(0 0 0 / 80%);
}

/* 3D viewers - universal */
.image-preview .threejs-icon-container {
  width: 100%;
  height: 100%;
  background: #000;
  display: flex;
  align-items: center;
  justify-content: center;
}

.image-preview .threejs-icon-container canvas {
  width: 100% !important;
  height: 100% !important;
  display: block;
}

/* Video play badge in bottom-right corner on thumbnails & icons */
.image-preview .video-play-badge {
  position: absolute;
  top: auto;
  left: auto;
  right: 3px;
  bottom: 3px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: rgb(0 0 0 / 68%);
  backdrop-filter: blur(2px);
  border: 1px solid rgb(255 255 255 / 88%);
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  z-index: 2;
  box-shadow: 0 1px 4px rgb(0 0 0 / 45%);
}

.image-preview .video-play-badge i.material-symbols {
  font-size: 13px !important;
  padding: 0;
  margin: 0;
  color: #fff;
  line-height: 1;
  background: none;
  font-variation-settings: 'FILL' 1;
}

.list .image-preview .video-play-badge,
.compact .image-preview .video-play-badge {
  right: 2px;
  bottom: 2px;
  width: 14px;
  height: 14px;
}

.list .image-preview .video-play-badge i.material-symbols,
.compact .image-preview .video-play-badge i.material-symbols {
  font-size: 10px !important;
}

.gallery .image-preview .video-play-badge,
.icons .image-preview .video-play-badge {
  right: 6px;
  bottom: 6px;
  width: 24px;
  height: 24px;
}

.gallery .image-preview .video-play-badge i.material-symbols,
.icons .image-preview .video-play-badge i.material-symbols {
  font-size: 16px !important;
}
</style>
