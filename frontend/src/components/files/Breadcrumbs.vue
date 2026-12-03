<template>
  <div v-if="showBreadcrumbsBar" id="breadcrumbs">
    <!-- Row 1: Quick navigation & refresh controls -->
    <div class="nav-actions-row">
      <button
        type="button"
        class="nav-action-button"
        :disabled="!canGoUp"
        :aria-label="t('general.back', { suffix: '' })"
        :title="t('general.back', { suffix: '' })"
        @click="goUp"
      >
        <i class="material-symbols">arrow_back</i>
      </button>
      <button
        type="button"
        class="nav-action-button"
        :class="{ active: isAtHome }"
        :aria-label="shareHomeLabel || t('general.home', { suffix: '' })"
        :title="shareHomeLabel || t('general.home', { suffix: '' })"
        @click="goHome"
      >
        <i class="material-symbols">home</i>
      </button>
      <button
        type="button"
        class="nav-action-button"
        :class="{ 'is-refreshing': refreshing }"
        :aria-label="t('buttons.refresh')"
        :title="t('buttons.refresh')"
        @click="refreshCurrent"
      >
        <i class="material-symbols">refresh</i>
      </button>
    </div>

    <!-- Row 2: Compact breadcrumb path tree -->
    <div ref="pathRowRef" class="nav-path-row">
      <ul>
        <li v-if="isVolumesHome" class="item item--root">
          <span class="breadcrumb-static" :title="t('general.home', { suffix: '' })">
            <span class="breadcrumb-text">{{ t('general.home', { suffix: '' }) }}</span>
          </span>
        </li>
        <template v-else>
          <li class="item item--root">
            <router-link
              :to="base"
              :aria-label="rootCrumbFullLabel"
              :title="rootCrumbFullLabel"
              :class="{ 'drag-over': dragOverItem?.type === 'home', 'context-item': isSelected(homeLink) }"
              @click="onCrumbClick"
              @dragenter.prevent="dragEnter($event, homeLink)"
              @dragleave.prevent="dragLeave($event, homeLink)"
              @dragover.prevent="dragOver($event, homeLink)"
              @drop.prevent="drop($event, homeLink)"
              @contextmenu.prevent.stop="openMenu($event, homeLink)"
            >
              <span class="breadcrumb-text">{{ rootCrumbDisplayLabel }}</span>
            </router-link>
          </li>
          <li class="item" v-for="(link, index) in items" :key="`${link.path}-${index}`">
            <i class="material-symbols breadcrumb-sep" aria-hidden="true">chevron_right</i>
            <router-link
              :to="link.url"
              :aria-label="`breadcrumb-link-${link.name}`"
              :title="link.name"
              :class="{
                'drag-over': dragOverItem?.path === link.path,
                'context-item': isSelected(link),
                'is-current': index === items.length - 1,
              }"
              @click="onCrumbClick"
              @dragenter="dragEnter($event, link)"
              @dragleave="dragLeave($event, link)"
              @dragover="dragOver($event, link)"
              @drop="drop($event, link)"
              @contextmenu.prevent.stop="openMenu($event, link)"
            >
              <span class="breadcrumb-text">{{ link.displayName }}</span>
            </router-link>
          </li>
        </template>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "@/i18n/index.ts";
import { resourcesApi, settingsApi } from "@/api/index.js";
import { notify } from "@/notify/index.ts";
import { getters, mutations, state } from "@/store/index.ts";
import { encodedPath, joinPath } from "@/utils/url.js";
import { goToItemNotificationButton } from "@/utils/notificationActions.js";
import { notifyMoveCopyFailure } from "@/utils/appNotifications.js";
import { invalidateDirMetadataCache } from "@/utils/cache/metadataCache.ts";
import { clearListingCache } from "@/utils/cache/listingCache.ts";
import { clearImageCache } from "@/utils/cache/imageCache.ts";

type BreadcrumbType = "home" | "normal" | "truncated";

interface BreadcrumbLink {
  name: string;
  displayName: string;
  url: string;
  path: string;
  type: BreadcrumbType;
}

const INTERNAL_DRAG_TYPE = "application/x-filebrowser-internal-drag";
const MAX_SINGLE_WORD_CHARS = 12;

/**
 * Compact folder label for the breadcrumb bar:
 * - Multi-word names show the first word followed by "..." (e.g. "Fotocamera Pixel 7" -> "Fotocamera...").
 * - Long single-word names are truncated with "..." so many path levels fit on a single row.
 */
function formatCompactBreadcrumbLabel(rawName: string, keepShortMultiWord = false): string {
  const trimmed = (rawName || "").trim();
  if (!trimmed) return "";

  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length > 1) {
    // Keep short volume labels like "Volume 1" distinguishable when requested
    if (keepShortMultiWord && trimmed.length <= MAX_SINGLE_WORD_CHARS) {
      return trimmed;
    }
    const firstWord = words[0] ?? trimmed;
    if (firstWord.length > MAX_SINGLE_WORD_CHARS) {
      return `${firstWord.slice(0, MAX_SINGLE_WORD_CHARS - 1)}...`;
    }
    return `${firstWord}...`;
  }

  if (trimmed.length > MAX_SINGLE_WORD_CHARS) {
    const tokenMatch = /^([^_-]{2,12})[_-]/.exec(trimmed);
    if (tokenMatch?.[1]) {
      return `${tokenMatch[1]}...`;
    }
    return `${trimmed.slice(0, MAX_SINGLE_WORD_CHARS - 1)}...`;
  }
  return trimmed;
}

const { t } = useI18n();
const router = useRouter();

const dragOverItem = ref<BreadcrumbLink | null>(null);
const pathRowRef = useTemplateRef<HTMLElement>("pathRowRef");
const refreshing = ref(false);
let refreshTimer: ReturnType<typeof setTimeout> | null = null;

const isShare = computed(() => getters.isShare());
const isVolumesHome = computed(() => !isShare.value && Boolean(state.req?.isVolumesHome || !state.req?.source));
const shareHomeLabel = computed(() => state.shareInfo?.title || state.req?.name || "");
const base = computed(() => {
  if (isShare.value) return getters.sharePathBase();
  if (isVolumesHome.value) return "/files/";
  return `/files/${encodeURIComponent(state.req.source || "")}/`;
});
const isDroppable = computed(() => !isVolumesHome.value && !!getters.sourcePermissions().modify);

const rootCrumbFullLabel = computed(() => {
  if (isShare.value) return shareHomeLabel.value || t("general.home", { suffix: "" });
  return state.req?.source || t("general.home", { suffix: "" });
});

const rootCrumbDisplayLabel = computed(() => {
  if (isShare.value) {
    return formatCompactBreadcrumbLabel(rootCrumbFullLabel.value, false);
  }
  return formatCompactBreadcrumbLabel(rootCrumbFullLabel.value, true);
});

const homeLink = computed<BreadcrumbLink>(() => ({
  name: rootCrumbFullLabel.value,
  displayName: rootCrumbDisplayLabel.value,
  url: base.value,
  path: "/",
  type: "home",
}));

const items = computed<BreadcrumbLink[]>(() => {
  if (isVolumesHome.value) return [];
  const req = state.req;
  if (!req.path) return [];
  const originalParts = req.path.split("/");
  const encodedParts = encodedPath(req.path).split("/");
  if (originalParts[0] === "") {
    originalParts.shift();
    encodedParts.shift();
  }
  if (originalParts.at(-1) === "") {
    originalParts.pop();
    encodedParts.pop();
  }
  const breadcrumbs: BreadcrumbLink[] = [];
  let buildRef = base.value;
  let accumulatedPath = "";

  for (const [i, origPart] of originalParts.entries()) {
    buildRef = `${buildRef + (encodedParts.at(i) ?? "")}/`;
    accumulatedPath = accumulatedPath ? `${accumulatedPath}/${origPart}` : origPart;
    breadcrumbs.push({
      name: origPart,
      displayName: formatCompactBreadcrumbLabel(origPart, false),
      url: buildRef,
      path: `/${accumulatedPath}`,
      type: "normal",
    });
  }
  return breadcrumbs;
});

const showBreadcrumbsBar = computed(() => getters.currentView() === "listingView");

const isAtHome = computed(() => {
  if (isShare.value) return items.value.length === 0;
  return isVolumesHome.value;
});

const canGoUp = computed(() => {
  if (isShare.value) return items.value.length > 0;
  return !isVolumesHome.value;
});

function onCrumbClick() {
  mutations.resetSelected();
  mutations.setMultiple(false);
}

function goUp() {
  if (!canGoUp.value) return;
  mutations.resetSelected();
  mutations.setMultiple(false);
  if (items.value.length >= 2) {
    const parentUrl = items.value.at(-2)?.url ?? base.value;
    void router.push({ path: parentUrl });
    return;
  }
  if (items.value.length === 1) {
    void router.push({ path: base.value });
    return;
  }
  // At root of a Volume -> go back to Home Volumes overview
  if (!isShare.value) {
    void router.push({ path: "/files/" });
  }
}

function goHome() {
  mutations.resetSelected();
  mutations.setMultiple(false);
  const target = isShare.value ? base.value : "/files/";
  if (state.route.path !== target) {
    void router.push({ path: target });
  }
}

async function refreshCurrent() {
  mutations.resetSelected();
  mutations.setMultiple(false);
  refreshing.value = true;
  if (refreshTimer) clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => {
    refreshing.value = false;
  }, 550);

  if (isVolumesHome.value) {
    try {
      const sourceinfo = await settingsApi.sources();
      mutations.updateSourceInfo(sourceinfo);
    } catch (err) {
      console.error("Failed to refresh sources:", err);
    }
    mutations.setReload(true);
    return;
  }

  invalidateDirMetadataCache();
  clearListingCache();
  clearImageCache();
  mutations.setReload(true);
}

// Keep the rightmost (current) breadcrumb visible when navigating into deep folders
watch(
  () => [state.req?.source, state.req?.path, items.value.length],
  async () => {
    await nextTick();
    const row = pathRowRef.value;
    if (row) {
      row.scrollLeft = row.scrollWidth;
    }
  },
  { immediate: true },
);

/** Name of the folder a breadcrumb stands for ("..." and home have no name of their own). */
function linkName(link: BreadcrumbLink, source: string): string {
  if (link.type === "home") return source || link.name;
  if (link.type === "truncated") return link.path.split("/").filter(Boolean).pop() ?? link.name;
  return link.name;
}

interface BreadcrumbSelection {
  source?: string;
  path?: string;
  heldSelected?: boolean;
}

interface PromptProps {
  items?: unknown;
  item?: BreadcrumbSelection;
  sourceName?: string;
  path?: string;
  targetPath?: string;
  targetSource?: string;
}

function selectionKey(source: string | undefined, path: string) {
  return getters.isShare() ? path : `${source ?? ""}\u0000${path}`;
}

const selectedKeys = computed(() => {
  const keys = new Set<string>();
  for (const prompt of state.prompts) {
    const promptProps = (prompt.props || {}) as PromptProps;
    let candidates: BreadcrumbSelection[] = [];
    if (Array.isArray(promptProps.items)) {
      candidates = promptProps.items as BreadcrumbSelection[];
    } else if (promptProps.item) {
      candidates = [promptProps.item];
    } else if (promptProps.sourceName && promptProps.path) {
      candidates = [{ source: promptProps.sourceName, path: promptProps.path }];
    } else if (promptProps.targetPath && promptProps.targetSource) {
      candidates = [{ source: promptProps.targetSource, path: promptProps.targetPath }];
    }
    for (const selected of candidates) {
      if (!selected.path || selected.heldSelected) continue; // picked from ListingView
      keys.add(selectionKey(selected.source, selected.path));
    }
  }
  return keys;
});

function isSelected(link: BreadcrumbLink): boolean {
  return selectedKeys.value.has(selectionKey(state.req.source || state.sources?.current, link.path));
}

function openMenu(event: MouseEvent, link: BreadcrumbLink) {
  if (isVolumesHome.value || getters.isMobile()) return;
  if (getters.currentPromptName() === "ContextMenu") return;
  mutations.resetSelected();
  const source = state.req.source || state.sources?.current || "";
  const isCurrent = normalizePath(link.path) === normalizePath(state.req.path);
  mutations.showPrompt({
    name: "ContextMenu",
    props: {
      posX: event.clientX,
      posY: event.clientY,
      breadcrumb: true,
      items: [
        {
          name: linkName(link, source),
          path: link.path,
          url: link.url,
          source,
          type: "directory",
          isDir: true,
          ...(isCurrent && {
            size: state.req.size,
            modified: state.req.modified,
            created: state.req.created,
          }),
        },
      ],
    },
  });
}

onMounted(() => window.addEventListener("dragend", clearDragState));
onBeforeUnmount(() => {
  window.removeEventListener("dragend", clearDragState);
  if (refreshTimer) clearTimeout(refreshTimer);
});

function isInternalDrag(event: DragEvent): boolean {
  return Array.from(event.dataTransfer?.types ?? []).includes(INTERNAL_DRAG_TYPE);
}

function dragEnter(event: DragEvent, link: BreadcrumbLink) {
  if (!isDroppable.value || link.type === "truncated") return;
  if (!isInternalDrag(event)) return;
  event.preventDefault();
  dragOverItem.value = link;
}

function dragOver(event: DragEvent, link: BreadcrumbLink) {
  if (!isDroppable.value || link.type === "truncated") return;
  if (!isInternalDrag(event)) return;
  event.preventDefault();
}

function dragLeave(event: DragEvent, link: BreadcrumbLink) {
  if ((event.currentTarget as Node | null)?.contains(event.relatedTarget as Node | null)) {
    return;
  }
  if (
    dragOverItem.value?.path === link.path ||
    (dragOverItem.value?.type === "home" && link.type === "home")
  ) {
    clearDragState();
  }
}

function clearDragState() {
  dragOverItem.value = null;
}

interface MoveItem {
  from: string;
  fromSource: string | undefined;
  to: string;
  toSource: string;
  itemType: string | undefined;
  isDir: boolean;
  name: string;
}

function normalizePath(path: string | undefined): string {
  if (!path || path === "/") return "/";
  return path.replace(/\/$/, "");
}

async function drop(event: DragEvent, link: BreadcrumbLink) {
  if (link.type === "truncated") return;
  if (!isDroppable.value) return;

  event.preventDefault();
  event.stopPropagation();
  clearDragState();

  if (!isInternalDrag(event)) return;

  const targetPath = link.path;
  const currentPath = state.req.path;
  const source = state.req.source ?? "";
  const isShareMove = getters.isShare();
  const shareHash = isShareMove ? state.shareInfo.hash : "";

  if (normalizePath(targetPath) === normalizePath(currentPath)) {
    notify.showErrorToast(t("files.sameFolder"));
    console.error("Cannot move to same folder");
    return;
  }

  let itemsToMove: MoveItem[] = [];
  for (const i of state.selected) {
    if (typeof i !== "number" || i < 0 || i >= state.req.items.length) continue;

    const selectedItem = state.req.items.at(i);
    if (!selectedItem) continue;

    const fromPath = selectedItem.path || joinPath(state.req.path, selectedItem.name);

    itemsToMove.push({
      from: fromPath,
      fromSource: selectedItem.source,
      to: joinPath(targetPath, selectedItem.name),
      toSource: source,
      itemType: selectedItem.type,
      isDir: selectedItem.type === "directory",
      name: selectedItem.name,
    });
  }

  itemsToMove = itemsToMove.filter((item) => {
    if (item.from === item.to) return false;
    if (item.itemType === "directory") {
      const fromDir = normalizePath(item.from);
      const toDir = normalizePath(item.to);
      if (toDir.startsWith(`${fromDir}/`)) {
        return false;
      }
    }
    return true;
  });

  let targetDirItems: { name: string }[] = [];
  try {
    if (isShareMove) {
      const response = await resourcesApi.fetchFilesPublic(targetPath, shareHash);
      targetDirItems = response?.items ?? [];
    } else {
      const response = await resourcesApi.fetchFiles(source, targetPath);
      targetDirItems = response?.items ?? [];
    }
  } catch (_e) {
    notify.showError(t("files.cannotAccesDir"));
    return;
  }

  const conflict = itemsToMove.some((item) => {
    const itemName = item.to.split("/").pop();
    return targetDirItems.some((targetItem) => targetItem.name === itemName);
  });

  const moveAction = async (overwrite: boolean, rename: boolean) => {
    mutations.showPrompt({
      name: "move",
      props: { operationInProgress: true },
    });

    try {
      if (isShareMove) {
        await resourcesApi.moveCopyPublic(shareHash, itemsToMove, "move", overwrite, rename);
      } else {
        await resourcesApi.moveCopy(itemsToMove, "move", overwrite, rename);
      }
      notify.showSuccess(t("prompts.moveSuccess"), {
        icon: "folder",
        buttons: [
          goToItemNotificationButton(t("buttons.goToItem"), source, targetPath, isShareMove),
        ],
      });
      mutations.closeTopPrompt();
      mutations.setReload(true);
    } catch (error) {
      mutations.closeTopPrompt();
      notifyMoveCopyFailure(error);
    }
  };
  if (conflict) {
    mutations.showPrompt({
      name: "replace-rename",
      pinned: true,
      confirm: (e: Event, option: string) => {
        const overwrite = option === "overwrite";
        const rename = option === "rename";
        e.preventDefault();
        mutations.closeTopPrompt();
        void moveAction(overwrite, rename);
      },
    });
    return;
  }
  try {
    await moveAction(false, false);
  } catch (error) {
    notifyMoveCopyFailure(error);
  }
}
</script>

<style scoped>
#breadcrumbs {
  display: flex;
  flex-direction: column;
  gap: 0.3em;
  width: 100%;
  padding-bottom: 0.35em;
}

.nav-actions-row {
  display: flex;
  align-items: center;
  gap: 0.4em;
}

.nav-action-button {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.35em;
  height: 2.35em;
  border: 1px solid color-mix(in srgb, var(--divider) 70%, transparent);
  border-radius: 50%;
  background: var(--surfacePrimary);
  color: var(--textPrimary);
  cursor: pointer;
  transition: background-color 0.18s ease, color 0.18s ease, opacity 0.18s ease;
}

.nav-action-button:hover:not(:disabled) {
  background: var(--primaryColor);
  border-color: var(--primaryColor);
  color: white;
}

.nav-action-button.active {
  background: color-mix(in srgb, var(--primaryColor) 16%, var(--surfacePrimary));
  border-color: color-mix(in srgb, var(--primaryColor) 45%, var(--divider));
  color: var(--primaryColor);
}

.nav-action-button:disabled {
  opacity: 0.38;
  cursor: default;
}

.nav-action-button i {
  font-size: 1.2em;
}

.nav-action-button.is-refreshing i {
  animation: nav-spin 0.55s linear;
}

@keyframes nav-spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

.nav-path-row {
  display: flex;
  align-items: center;
  width: 100%;
  overflow-x: auto;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
}

.nav-path-row::-webkit-scrollbar {
  display: none;
}

#breadcrumbs ul {
  display: flex;
  align-items: center;
  flex-wrap: nowrap;
  gap: 0.15em;
  margin: 0;
  padding: 0;
  list-style: none;
  min-width: 0;
}

#breadcrumbs ul li {
  display: inline-flex;
  align-items: center;
  flex: 0 0 auto;
  min-width: 0;
}

.breadcrumb-sep {
  font-size: 1.05em;
  color: var(--textSecondary);
  opacity: 0.7;
  user-select: none;
  margin: 0 -0.05em;
}

#breadcrumbs ul li a,
#breadcrumbs ul li .breadcrumb-static {
  display: inline-flex;
  align-items: center;
  height: 1.85em;
  padding: 0 0.65em;
  border-radius: 999px;
  background: var(--surfacePrimary);
  border: 1px solid color-mix(in srgb, var(--divider) 55%, transparent);
  color: var(--textPrimary);
  text-decoration: none;
  font-size: 0.85em;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
  user-select: none;
  transition: background-color 0.18s ease, color 0.18s ease, border-color 0.18s ease;
}

#breadcrumbs ul li a.is-current,
#breadcrumbs ul li .breadcrumb-static {
  background: color-mix(in srgb, var(--primaryColor) 14%, var(--surfacePrimary));
  border-color: color-mix(in srgb, var(--primaryColor) 38%, var(--divider));
  color: var(--primaryColor);
  font-weight: 600;
}

#breadcrumbs ul li a .breadcrumb-text,
#breadcrumbs ul li .breadcrumb-static .breadcrumb-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

#breadcrumbs ul li a:hover {
  background: var(--primaryColor);
  border-color: var(--primaryColor);
  color: white;
}

#breadcrumbs ul li a.context-item {
  background: var(--primaryColor);
  border-color: var(--primaryColor);
  color: white;
}

.drag-over {
  background: var(--primaryColor) !important;
  color: white !important;
  border-color: var(--primaryColor) !important;
  animation: breadcrumb-pulse 0.5s ease-in-out infinite;
}

@keyframes breadcrumb-pulse {
  0% { transform: scale(1); }
  50% { transform: scale(1.05); }
  100% { transform: scale(1); }
}

@media (width <= 768px) {
  #breadcrumbs {
    gap: 0.25em;
    padding-bottom: 0.25em;
  }

  .nav-action-button {
    width: 36px;
    height: 36px;
  }

  .nav-action-button i {
    font-size: 20px;
  }

  #breadcrumbs ul li a,
  #breadcrumbs ul li .breadcrumb-static {
    height: 1.75em;
    padding: 0 0.55em;
    font-size: 0.82em;
  }
}
</style>
