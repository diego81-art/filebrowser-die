<template>
  <header
    v-if="!isOnlyOffice && !isImageLightbox"
    :class="['flexbar', { 'multi-select-header': isMultiSelectActive }]"
    :inert="overlayShown"
  >
    <template v-if="isMultiSelectActive">
      <button
        type="button"
        class="action button multi-select-close"
        :aria-label="$t('general.close')"
        :title="$t('general.close')"
        @click="exitMultiSelect"
      >
        <i class="material-symbols">close</i>
      </button>
      <div class="multi-select-count">
        <span>{{ selectedCount }}</span>
        <span class="multi-select-label">{{ $t('general.selected', { prefix: '', suffix: '' }) }}</span>
      </div>
      <div class="multi-select-actions">
        <button
          type="button"
          class="action button"
          :aria-label="allSelected ? $t('general.clearSelection') : $t('buttons.selectAll')"
          :title="allSelected ? $t('general.clearSelection') : $t('buttons.selectAll')"
          @click="toggleSelectAll"
        >
          <i class="material-symbols">{{ allSelected ? 'deselect' : 'select_all' }}</i>
        </button>
        <button
          v-if="selectedCount > 0"
          type="button"
          class="action button"
          :aria-label="$t('general.info', { suffix: '' })"
          :title="$t('general.info', { suffix: '' })"
          @click="openSelectedInfo"
        >
          <i class="material-symbols">info</i>
        </button>
        <button
          v-if="canDownloadSelected"
          type="button"
          class="action button"
          :aria-label="$t('general.download', { suffix: '' })"
          :title="$t('general.download', { suffix: '' })"
          @click="downloadSelected"
        >
          <i class="material-symbols">file_download</i>
        </button>
        <template v-if="!isMobile && selectedCount > 0">
          <button
            v-if="canShareSelected"
            type="button"
            class="action button"
            :aria-label="$t('general.share')"
            :title="$t('general.share')"
            @click="shareSelected"
          >
            <i class="material-symbols">share</i>
          </button>
          <button
            v-if="canRenameSelected"
            type="button"
            class="action button"
            :aria-label="$t('general.rename')"
            :title="$t('general.rename')"
            @click="renameSelected"
          >
            <i class="material-symbols">edit</i>
          </button>
          <button
            v-if="canCopyOrMoveSelected"
            type="button"
            class="action button"
            :aria-label="$t('buttons.copyFile')"
            :title="$t('buttons.copyFile')"
            @click="copySelected"
          >
            <i class="material-symbols">file_copy</i>
          </button>
          <button
            v-if="canCopyOrMoveSelected"
            type="button"
            class="action button"
            :aria-label="$t('buttons.moveFile')"
            :title="$t('buttons.moveFile')"
            @click="moveSelected"
          >
            <i class="material-symbols">forward</i>
          </button>
          <button
            v-if="canDeleteSelected"
            type="button"
            class="action button"
            :aria-label="$t('general.delete')"
            :title="$t('general.delete')"
            @click="deleteSelected"
          >
            <i class="material-symbols">delete</i>
          </button>
          <button
            type="button"
            class="action button"
            :aria-label="$t('general.actions')"
            :title="$t('general.actions')"
            @click="openSelectedContextMenu"
          >
            <i class="material-symbols">more_vert</i>
          </button>
        </template>
      </div>
    </template>
    <template v-else>
      <action
        v-if="!disableNavButtons"
        class="nav-toggle-button button"
        icon="close_back"
        :label="$t('general.close')"
        :disabled="isDisabledMultiAction"
        @action="multiAction"
      />
      <div class="search-bar-container"
           v-if="showSearch && !isSearchActive" @click="openSearch" >
        <i class="material-symbols">search</i>
        <input
          type="text"
          id="search-bar-input"
          :placeholder="$t('general.search', { suffix: '...' })"
          readonly
        />
      </div>
      <title v-if="!showSearch" class="topTitle">{{ getTopTitle }}</title>
      <action
        v-if="showHeaderSwitchView && !disableNavButtons"
        class="menu-button button"
        :icon="viewIcon"
        :label="viewModeActionLabel"
        @action="toggleViewMenu"
        :disabled="viewModeChangeLocked"
      />
      <template v-else>
        <action
          class="overflow-menu-button button"
          :icon="iconName"
          :disabled="noItems || isSidebarFloating"
          @click="toggleOverflow"
        />
      </template>
    </template>
  </header>

  <!-- Quick View Switcher & Icon Size Slider (Bottom-sheet on mobile, popover on desktop) -->
  <Teleport to="body">
    <div
      v-if="showViewMenu"
      class="view-switcher-backdrop"
      @click="showViewMenu = false"
    >
      <div
        class="view-switcher-sheet floating-window"
        role="dialog"
        :aria-label="$t('buttons.switchView')"
        @click.stop
      >
        <div class="view-switcher-handle" aria-hidden="true"></div>
        <div class="view-switcher-header">
          <span class="view-switcher-title">{{ $t('buttons.switchView') }}</span>
          <button
            type="button"
            class="action button view-switcher-close"
            :aria-label="$t('general.close')"
            @click="showViewMenu = false"
          >
            <i class="material-symbols">close</i>
          </button>
        </div>

        <div class="view-switcher-modes" role="radiogroup" :aria-label="$t('buttons.switchView')">
          <button
            v-for="option in viewModeOptions"
            :key="option.family"
            type="button"
            class="view-mode-pill"
            :class="{ active: currentViewFamily === option.family }"
            :aria-checked="currentViewFamily === option.family"
            role="radio"
            @click="selectViewFamily(option.family)"
          >
            <i class="material-symbols">{{ option.icon }}</i>
            <span>{{ option.label }}</span>
          </button>
        </div>

        <div class="view-switcher-slider">
          <div class="view-switcher-slider-label">
            <span>{{ $t('general.size', { suffix: '' }) }}</span>
            <span class="view-switcher-size-badge">{{ gallerySizeValue }}</span>
          </div>
          <div class="view-switcher-slider-row">
            <i class="material-symbols" aria-hidden="true">photo_size_select_small</i>
            <input
              type="range"
              min="1"
              max="9"
              step="1"
              :value="gallerySizeValue"
              :aria-label="$t('general.size', { suffix: '' })"
              @input="onGallerySizeInput"
              @change="onGallerySizeChange"
            />
            <i class="material-symbols" aria-hidden="true">photo_size_select_large</i>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script>
import { router } from "@/router/index.ts";
import { getters, state, mutations } from "@/store/index.ts";
import Action from "@/components/Action.vue";
import { globalVars } from "@/utils/constants.ts";
import { url } from "@/utils/index.ts";
import downloadFiles from "@/utils/download.js";

export default {
  name: "UnifiedHeader",
  components: {
    Action,
  },
  data() {
    return {
      viewModes: ["list", "normal", "icons"],
      showViewMenu: false,
      lastNonListGallerySize: null,
    };
  },
  watch: {
    "$route.fullPath"() {
      this.showViewMenu = false;
    },
  },
  computed: {
    getTopTitle() {
      if (getters.isSettings()) {
        return this.$t("general.settings");
      }
      if (getters.isShare()) {
        if (state.req?.type === "directory" || state.shareInfo?.shareType === "upload") {
          return state.shareInfo?.title;
        }
        return state.req.name;
      }
      const currentTool = getters.currentTool();
      if (currentTool) {
        return currentTool.name;
      }
      return state.req.name;
    },
    disableNavButtons() {
      const isShare = getters.isShare();
      const regularDisabled = globalVars.disableNavButtons && this.isListingView;
      const shareDisabled = isShare && state.shareInfo?.hideNavButtons && getters.currentView() === "listingView";
      const uploadShare = isShare && state.shareInfo?.shareType === "upload"
      return regularDisabled || shareDisabled || uploadShare;
    },
    isOnlyOffice() {
      return ["onlyOfficeEditor", "wopiEditor"].includes(getters.currentView());
    },
    isImageLightbox() {
      return Boolean(state.isImageLightbox && getters.currentView() === "preview");
    },
    isMultiSelectActive() {
      return Boolean(
        this.isListingView &&
          (state.multiple || this.selectedCount > 0),
      );
    },
    selectedCount() {
      return state.selected.length;
    },
    allSelected() {
      const total = state.req?.items?.length ?? 0;
      return total > 0 && this.selectedCount >= total;
    },
    isMobile() {
      return getters.isMobile();
    },
    canDownloadSelected() {
      return this.selectedCount > 0 && Boolean(getters.sourcePermissions().download);
    },
    canShareSelected() {
      return (
        this.selectedCount === 1 &&
        !getters.isShare() &&
        Boolean(getters.globalPermissions().share)
      );
    },
    canRenameSelected() {
      return this.selectedCount === 1 && Boolean(getters.sourcePermissions().modify);
    },
    canCopyOrMoveSelected() {
      return this.selectedCount > 0 && Boolean(getters.sourcePermissions().modify);
    },
    canDeleteSelected() {
      return this.selectedCount > 0 && Boolean(getters.sourcePermissions().delete);
    },
    gallerySizeValue() {
      return state.user?.gallerySize ?? 5;
    },
    currentViewFamily() {
      const mode = getters.viewMode();
      if (mode === "list" || mode === "compact") return "list";
      if (mode === "gallery" || mode === "icons") return "icons";
      return "normal";
    },
    viewModeOptions() {
      return [
        { family: "list", icon: "view_list", label: this.$t("buttons.listView") },
        { family: "normal", icon: "view_module", label: this.$t("buttons.normalView") },
        { family: "icons", icon: "grid_view", label: this.$t("buttons.galleryView") },
      ];
    },
    isListingView() {
      return getters.currentView() === "listingView";
    },
    isAdvancedSearchRoute() {
      return (state.route?.path || "") === "/tools/advancedSearch";
    },
    showHeaderSwitchView() {
      return this.isListingView || this.isAdvancedSearchRoute;
    },
    iconName() {
      return getters.currentPromptName() === "OverflowMenu"
        ? "keyboard_arrow_up"
        : "more_vert";
    },
    viewIcon() {
      const icons = {
        list: "view_list",
        compact: "view_list",
        normal: "view_module",
        gallery: "grid_view",
      };
      return icons[getters.viewMode()] || "grid_view";
    },
    isShare() {
      return getters.isShare();
    },
    isSidebarFloating() {
      return getters.isSidebarVisible() && !getters.isStickySidebar();
    },
    noItems() {
      return !state.contextMenuHasItems && !getters.isPreviewView();
    },
    showSearch() {
      return getters.isLoggedIn() && getters.currentView() === "listingView" && !getters.isShare();
    },
    isSearchActive() {
      return state.isSearchActive;
    },
    overlayShown() {
      return state.isSearchActive || getters.currentPromptName() !== "";
    },
    viewModeChangeLocked() {
      return getters.viewModeChangeLocked();
    },
    viewModeActionLabel() {
      if (this.viewModeChangeLocked) {
        return this.$t("profileSettings.enforcedByAdmin");
      }
      return this.$t("buttons.switchView");
    },
    isDisabledMultiAction() {
      const regularDisabled = getters.isStickySidebar() && getters.multibuttonState() === "menu";
      const shareDisabled = state.shareInfo?.disableSidebar && getters.multibuttonState() === "menu";
      return regularDisabled || shareDisabled;
    },
    showSwitchView() {
      return this.showHeaderSwitchView;
    },
    showSidebarToggle() {
      return getters.currentView() === "listingView";
    },
    req() {
      return state.req;
    },
    isSettings() {
      return getters.isSettings();
    },
  },
  methods: {
    openSearch() {
      if (!state.isSearchActive) {
        mutations.closeHovers();
        mutations.closeSidebar();
        mutations.resetSelected();
        mutations.setSearch(true);
        setTimeout(() => {
          document.querySelector("#search-input").focus();
        }, 100);
      }
    },
    toggleOverflow() {
      if (getters.currentPromptName() === "OverflowMenu") {
        mutations.closeHovers();
      } else {
        mutations.showPrompt({ name: "OverflowMenu" });
      }
    },
    /** Match StatusBar.adjustViewMode: list vs compact, icons vs gallery from gallery size. */
    resolveViewModeForFamily(baseMode) {
      const size = state.user?.gallerySize ?? 5;
      if (baseMode === "list") {
        return size <= 3 ? "compact" : "list";
      }
      if (baseMode === "icons") {
        return size <= 4 ? "icons" : "gallery";
      }
      return baseMode;
    },
    /** Map concrete viewMode to one of the three switch-view families (list|compact → list, etc.). */
    viewModeCycleIndex(mode) {
      if (mode === "list" || mode === "compact") {
        return 0;
      }
      if (mode === "normal") {
        return 1;
      }
      if (mode === "gallery" || mode === "icons") {
        return 2;
      }
      return 1;
    },
    toggleViewMenu() {
      mutations.closeHovers();
      this.showViewMenu = !this.showViewMenu;
    },
    selectViewFamily(baseMode) {
      this.applyViewFamily(baseMode);
    },
    applyViewFamily(baseMode) {
      const currentFamily = this.currentViewFamily;
      const currentSize = state.user?.gallerySize ?? 5;
      let nextSize = null;
      if (baseMode === "list" && currentFamily !== "list" && currentSize > 2) {
        this.lastNonListGallerySize = currentSize;
        nextSize = 2;
      } else if (baseMode !== "list" && currentFamily === "list" && currentSize <= 2) {
        nextSize = this.lastNonListGallerySize && this.lastNonListGallerySize > 2
          ? this.lastNonListGallerySize
          : 5;
      }
      if (nextSize !== null) {
        mutations.setGallerySize(nextSize);
      }
      const newViewMode = this.resolveViewModeForFamily(baseMode);
      mutations.updateDisplayPreferences({ viewMode: newViewMode });
      if (getters.isShare()) {
        mutations.setShareViewMode(newViewMode);
      } else {
        const userPatch = nextSize !== null ? { viewMode: newViewMode, gallerySize: nextSize } : { viewMode: newViewMode };
        void mutations.updateCurrentUser(userPatch);
      }
    },
    applyViewModeChoice(newViewMode) {
      mutations.updateDisplayPreferences({ viewMode: newViewMode });
      if (getters.isShare()) {
        mutations.setShareViewMode(newViewMode);
      } else {
        void mutations.updateCurrentUser({ viewMode: newViewMode });
      }
    },
    onGallerySizeInput(event) {
      const val = Number.parseInt(event.target.value, 10);
      if (!Number.isFinite(val)) return;
      mutations.setGallerySize(val);
      const family = this.currentViewFamily;
      if (family === "list" || family === "icons") {
        const nextMode = this.resolveViewModeForFamily(family);
        if (nextMode !== getters.viewMode()) {
          this.applyViewModeChoice(nextMode);
        }
      }
    },
    onGallerySizeChange(event) {
      const val = Number.parseInt(event.target.value, 10);
      if (!Number.isFinite(val)) return;
      if (!getters.isShare()) {
        void mutations.updateCurrentUser({ gallerySize: val });
      }
    },
    exitMultiSelect() {
      mutations.resetSelected();
    },
    toggleSelectAll() {
      if (this.allSelected) {
        mutations.resetSelected();
      } else {
        mutations.selectAllItems({ multiple: true });
      }
    },
    downloadSelected() {
      if (this.selectedCount === 0) return;
      downloadFiles(state.selected);
    },
    openSelectedInfo() {
      if (this.selectedCount === 0) return;
      const item = this.getSelectedItems()[0];
      if (!item) return;
      mutations.closeHovers();
      mutations.showPrompt({
        name: "info",
        props: { item },
      });
    },
    getSelectedItems() {
      const items = Array.isArray(state.req?.items) ? state.req.items : [];
      return state.selected
        .map((entry) => (typeof entry === "number" ? items.at(entry) : entry))
        .filter(Boolean);
    },
    shareSelected() {
      const item = this.getSelectedItems()[0];
      if (!item) return;
      mutations.closeHovers();
      mutations.showPrompt({ name: "share", props: { item } });
    },
    renameSelected() {
      const item = this.getSelectedItems()[0];
      if (!item) return;
      mutations.closeHovers();
      mutations.showPrompt({ name: "rename", props: { item, parentItems: state.req?.items || [] } });
    },
    copySelected() {
      const items = this.getSelectedItems();
      if (items.length === 0) return;
      mutations.closeHovers();
      mutations.showPrompt({ name: "move", props: { items, operation: "copy" } });
    },
    moveSelected() {
      const items = this.getSelectedItems();
      if (items.length === 0) return;
      mutations.closeHovers();
      mutations.showPrompt({ name: "move", props: { items, operation: "move" } });
    },
    deleteSelected() {
      const items = this.getSelectedItems();
      if (items.length === 0) return;
      mutations.closeHovers();
      mutations.showPrompt({ name: "delete", props: { items } });
    },
    openSelectedContextMenu() {
      if (this.selectedCount === 0) return;
      mutations.showPrompt({
        name: "ContextMenu",
        props: { showCentered: true },
      });
    },
    switchView() {
      mutations.closeHovers();
      const current = getters.viewMode();
      const cycleIndex = this.viewModeCycleIndex(current);
      const nextIndex = (cycleIndex + 1) % this.viewModes.length;
      const baseMode = this.viewModes.at(nextIndex);
      this.applyViewFamily(baseMode);
    },
    multiAction() {
      const cv = getters.currentView();

      // Check for unsaved editor changes before navigation
      if (cv === "editor" && state.editor.dirty) {
        this.showSaveBeforeExitPrompt(() => this.performNavigation(cv));
        return;
      }

      this.performNavigation(cv);
    },
    performNavigation(cv) {
      if (cv === "listingView" || ( getters.isShare() && getters.multibuttonState() !== "close") || cv === "tools") {
        mutations.toggleSidebar();
      } else if (cv === "settings" && getters.isMobile()) {
        mutations.toggleSidebar();
      } else {
        mutations.closeHovers();
        if (cv === "settings") {
          if (state.previousHistoryItem?.name) {
            const prev = state.previousHistoryItem;
            mutations.setPreviousHistoryItem(null);
            url.goToItem(prev.source, prev.path, prev, false, prev.isShare);
            return;
          }
          if (state.shareInfo?.hash && state.req?.source === state.shareInfo.hash) {
            url.goToItem(state.shareInfo.hash, state.req.path, {}, false, true);
            return;
          }
          // otherwise navigate to files
          void router.push({ path: "/files" });
          return;
        }
        if (getters.isPreviewView()) {
          mutations.resetSelected();
          if (state.pendingHighlight) {
            state.pendingHighlight = { ...state.pendingHighlight, select: false };
          }
          const prev = state.previousHistoryItem;
          // Consume the remembered item: leaving it set would send the next
          // close back to this same file instead of its parent directory.
          mutations.setPreviousHistoryItem(null);
          if (prev?.name && !this.isCurrentPreviewItem(prev)) {
            url.goToItem(prev.source, prev.path, prev, false, prev.isShare);
            return;
          }
          // navigate to parent directory of current url
          const parentPath = url.removeLastDir(state.route.path);
          void router.push({ path: parentPath });
          return;
        }

        router.go(-1);
      }
    },
    /** True when a remembered history item points at the file being previewed. */
    isCurrentPreviewItem(item) {
      const current = state.req;
      if (!item?.path || !current?.path || item.returnTo) return false;
      return item.source === current.source && item.path === current.path;
    },
    showSaveBeforeExitPrompt(onConfirmAction) {
      mutations.showPrompt({
        name: "SaveBeforeExit",
        pinned: true,
        confirm: async () => {
          // Save and exit - trigger the save action
          // If save fails, this will throw and be caught by SaveBeforeExit component
          if (!state.editor.saveHandler) {
            throw new Error("No editor save handler registered");
          }
          await state.editor.saveHandler();
          mutations.setEditorDirty(false);
          onConfirmAction();
        },
        discard: () => {
          // Discard changes and exit
          mutations.setEditorDirty(false);
          onConfirmAction();
        },
        cancel: () => {
          // Keep editing - do nothing
        },
      });
    },
  },
};
</script>

<style scoped>
header button:hover {
  box-shadow: unset !important;
}

header {
  background-color: var(--panel-bg);
  backdrop-filter: var(--panel-blur);
  color: var(--textPrimary);
}

:deep(.action.nav-toggle-button .line),
:deep(.action.menu-button),
:deep(.action.overflow-menu-button) {
  stroke: var(--textPrimary);
  color: var(--textPrimary);
}


.search-bar-container {
  display: flex;
  align-items: center;
  background-color: color-mix(in srgb, var(--surfaceSecondary) 75%, transparent);
  border-radius: var(--borderRadius);
  padding: 0.5em 0.75em;
  transition: background-color 0.2s ease;
  gap: 0.5em;
  min-width: 35em;
  max-width: 300px;
  flex: 1;
  height: 3em;
  box-sizing: border-box;
}

.search-bar-container:hover {
  filter:brightness(1.15);
}

#search-bar-input {
  background: transparent;
  border: none;
  outline: none;
  color: var(--textPrimary);
  width: 100%;
  font-size: 0.95em;
  user-select: none;
}

@media (width <= 768px) {
  .search-bar-container {
    min-width: 0;
    max-width: none;
    flex: 1 1 auto;
    margin: 0 0.25em;
  }

  header title.topTitle {
    padding: 0 0.4em;
    font-size: 1.05em;
  }

  header :deep(.action.button) {
    min-width: 36px;
    min-height: 36px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  header :deep(.action.button i) {
    font-size: 20px;
  }
}

.search-bar-container .material-symbols {
  font-size: 1.25em;
  user-select: none;
}

#search-bar-input::placeholder {
  color: gray;
}

/* Multi-select top bar */
header.multi-select-header {
  background-color: color-mix(in srgb, var(--primaryColor) 18%, var(--background));
  border-bottom: 1px solid color-mix(in srgb, var(--primaryColor) 35%, var(--divider));
}

.multi-select-count {
  display: flex;
  align-items: center;
  gap: 0.35em;
  flex: 1 1 auto;
  min-width: 0;
  padding: 0 0.5em;
  font-weight: 600;
  font-size: 1em;
  color: var(--textPrimary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.multi-select-actions {
  display: flex;
  align-items: center;
  gap: 0.25em;
  flex-shrink: 0;
}

.multi-select-actions .action.button,
.multi-select-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 36px;
  min-height: 36px;
  padding: 0.3em;
  border-radius: 50%;
}

.multi-select-close i {
  font-size: 20px;
}

/* Quick View Switcher (Popover on desktop, Bottom-Sheet on mobile) */
.view-switcher-backdrop {
  position: fixed;
  inset: 0;
  z-index: 2500;
  background: rgb(0 0 0 / 35%);
  display: flex;
  align-items: flex-start;
  justify-content: flex-end;
  padding: calc(var(--header-height) + 0.35em) 0.75em 0;
}

.view-switcher-sheet {
  width: 22rem;
  max-width: calc(100dvw - 1.5rem);
  border-radius: var(--borderRadius);
  padding: 1rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
  color: var(--textPrimary);
  background-color: var(--surfacePrimary, #ebebeb);
  border: 1px solid var(--divider);
  box-shadow: 0 12px 32px rgb(0 0 0 / 28%);
  backdrop-filter: none;
  opacity: 1;
}

:global(.dark-mode) .view-switcher-sheet {
  background-color: var(--surfacePrimary, #20292f);
}

.view-switcher-handle {
  display: none;
}

.view-switcher-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.view-switcher-title {
  font-size: 1rem;
  font-weight: 600;
}

.view-switcher-close {
  min-width: 36px;
  min-height: 36px;
  padding: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
}

.view-switcher-modes {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.5rem;
}

.view-mode-pill {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  padding: 0.65rem 0.35rem;
  border-radius: var(--borderRadius);
  border: 1.5px solid var(--divider);
  background: var(--surfaceSecondary);
  color: var(--textPrimary);
  cursor: pointer;
  font-size: 0.82rem;
  font-weight: 500;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}

.view-mode-pill i {
  font-size: 1.4rem;
}

.view-mode-pill.active {
  background: color-mix(in srgb, var(--primaryColor) 18%, transparent);
  border-color: var(--primaryColor);
  color: var(--primaryColor);
  font-weight: 600;
}

.view-switcher-slider {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.view-switcher-slider-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.9rem;
  font-weight: 500;
}

.view-switcher-size-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.75rem;
  height: 1.5rem;
  padding: 0 0.4rem;
  border-radius: 999px;
  background: color-mix(in srgb, var(--primaryColor) 18%, transparent);
  color: var(--primaryColor);
  font-weight: 700;
  font-size: 0.85rem;
}

.view-switcher-slider-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.view-switcher-slider-row i {
  color: var(--textSecondary);
  font-size: 1.25rem;
}

.multi-select-actions .action.button i {
  font-size: 20px;
}

.view-switcher-slider-row input[type="range"] {
  flex: 1;
  accent-color: var(--primaryColor);
  height: 6px;
  cursor: pointer;
}

@media (width <= 768px) {
  .view-switcher-backdrop {
    align-items: flex-end;
    justify-content: center;
    padding: 0;
    background: rgb(0 0 0 / 50%);
  }

  .view-switcher-sheet {
    width: 100%;
    max-width: 100%;
    border-radius: 1.25rem 1.25rem 0 0;
    padding: 0.75rem 1.25rem calc(1.25rem + var(--safe-area-bottom));
    animation: sheet-slide-up 0.2s ease-out;
  }

  .view-switcher-handle {
    display: block;
    width: 2.5rem;
    height: 4px;
    border-radius: 999px;
    background: var(--divider);
    margin: 0 auto 0.25rem;
  }

  .view-mode-pill {
    min-height: 64px;
  }

  .view-switcher-slider-row input[type="range"]::-webkit-slider-thumb {
    width: 22px;
    height: 22px;
  }
}

@keyframes sheet-slide-up {
  from {
    transform: translateY(100%);
  }
  to {
    transform: translateY(0);
  }
}

</style>
