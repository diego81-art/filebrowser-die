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
      <template v-else-if="!showHeaderSwitchView">
        <action
          class="overflow-menu-button button"
          :icon="iconName"
          :disabled="noItems || isSidebarFloating"
          @click="toggleOverflow"
        />
      </template>
    </template>
    <button
      v-if="showHeaderMoreButton"
      type="button"
      class="action button header-more-button"
      :aria-label="$t('general.actions')"
      :title="$t('general.actions')"
      :aria-expanded="showHeaderMoreMenu ? 'true' : 'false'"
      aria-haspopup="menu"
      @click.stop="toggleHeaderMoreMenu"
    >
      <i class="material-symbols">more_vert</i>
    </button>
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

  <!-- Top-Right Contextual Actions Dropdown (⋮) -->
  <Teleport to="body">
    <div
      v-if="showHeaderMoreMenu"
      class="header-more-backdrop"
      @click="showHeaderMoreMenu = false"
    >
      <div
        class="header-more-dropdown floating-window"
        role="menu"
        :aria-label="$t('general.actions')"
        @click.stop
      >
        <template v-if="selectedCount === 0">
          <template v-if="canCreateInCurrentDir">
            <button
              type="button"
              class="header-more-item"
              role="menuitem"
              @click="onHeaderNewDir"
            >
              <i class="material-symbols">create_new_folder</i>
              <span>{{ $t('files.newFolder') }}</span>
            </button>
            <button
              type="button"
              class="header-more-item"
              role="menuitem"
              @click="onHeaderNewFile"
            >
              <i class="material-symbols">note_add</i>
              <span>{{ $t('files.newFile') }}</span>
            </button>
            <button
              type="button"
              class="header-more-item"
              role="menuitem"
              @click="onHeaderUpload"
            >
              <i class="material-symbols">file_upload</i>
              <span>{{ $t('general.upload') }}</span>
            </button>
            <button
              v-if="hasClipboardItems"
              type="button"
              class="header-more-item"
              role="menuitem"
              @click="onHeaderPaste"
            >
              <i class="material-symbols">content_paste</i>
              <span>{{ $t('general.paste') }}</span>
            </button>
            <hr class="header-more-divider" />
          </template>
          <button
            type="button"
            class="header-more-item"
            role="menuitem"
            @click="onHeaderRefresh"
          >
            <i class="material-symbols">refresh</i>
            <span>{{ $t('buttons.refresh') }}</span>
          </button>
        </template>
        <template v-else>
          <button
            v-if="canRenameSelected"
            type="button"
            class="header-more-item"
            role="menuitem"
            @click="onHeaderRename"
          >
            <i class="material-symbols">edit</i>
            <span>{{ $t('general.rename') }}</span>
          </button>
          <button
            v-if="canCopyOrMoveSelected"
            type="button"
            class="header-more-item"
            role="menuitem"
            @click="onHeaderCopy"
          >
            <i class="material-symbols">file_copy</i>
            <span>{{ $t('buttons.copyFile') }}</span>
          </button>
          <button
            v-if="canCopyOrMoveSelected"
            type="button"
            class="header-more-item"
            role="menuitem"
            @click="onHeaderMove"
          >
            <i class="material-symbols">forward</i>
            <span>{{ $t('buttons.moveFile') }}</span>
          </button>
          <button
            v-if="canArchiveSelected"
            type="button"
            class="header-more-item"
            role="menuitem"
            @click="onHeaderArchive"
          >
            <i class="material-symbols">archive</i>
            <span>{{ $t('prompts.archive') }}</span>
          </button>
          <button
            v-if="canUnarchiveSelected"
            type="button"
            class="header-more-item"
            role="menuitem"
            @click="onHeaderUnarchive"
          >
            <i class="material-symbols">unarchive</i>
            <span>{{ $t('prompts.unarchive') }}</span>
          </button>
          <button
            type="button"
            class="header-more-item"
            role="menuitem"
            @click="onHeaderInfo"
          >
            <i class="material-symbols">info</i>
            <span>{{ $t('general.info', { suffix: '' }) }}</span>
          </button>
          <button
            v-if="canShareSelected"
            type="button"
            class="header-more-item"
            role="menuitem"
            @click="onHeaderShare"
          >
            <i class="material-symbols">share</i>
            <span>{{ $t('general.share') }}</span>
          </button>
          <hr v-if="canDeleteSelected" class="header-more-divider" />
          <button
            v-if="canDeleteSelected"
            type="button"
            class="header-more-item header-more-item--danger"
            role="menuitem"
            @click="onHeaderDelete"
          >
            <i class="material-symbols">delete</i>
            <span>{{ $t('general.delete') }}</span>
          </button>
        </template>
      </div>
    </div>
  </Teleport>
</template>

<script>
import { router } from "@/router/index.ts";
import { getters, state, mutations } from "@/store/index.ts";
import { notify } from "@/notify/index.ts";
import Action from "@/components/Action.vue";
import { globalVars } from "@/utils/constants.ts";
import { url } from "@/utils/index.ts";
import downloadFiles from "@/utils/download.js";
import { useListingClipboard } from "@/composables/useListingClipboard.ts";
import { settingsApi } from "@/api/index.js";

const { handleInternalPaste, hasInternalItems } = useListingClipboard();

export default {
  name: "UnifiedHeader",
  components: {
    Action,
  },
  data() {
    return {
      viewModes: ["list", "normal", "icons"],
      showViewMenu: false,
      showHeaderMoreMenu: false,
      lastNonListGallerySize: null,
    };
  },
  watch: {
    "$route.fullPath"() {
      this.showViewMenu = false;
      this.showHeaderMoreMenu = false;
    },
    selectedCount() {
      this.showHeaderMoreMenu = false;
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
          !state.req?.isVolumesHome &&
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
    showHeaderMoreButton() {
      return this.isListingView && !this.disableNavButtons;
    },
    canCreateInCurrentDir() {
      if (state.req?.isVolumesHome) return false;
      if (getters.isShare()) {
        return state.shareInfo?.allowCreate === true;
      }
      return Boolean(getters.sourcePermissions().create);
    },
    hasClipboardItems() {
      return (Array.isArray(state.clipboard?.items) && state.clipboard.items.length > 0) || hasInternalItems();
    },
    canArchiveSelected() {
      return (
        this.selectedCount > 0 &&
        !getters.isShare() &&
        Boolean(getters.sourcePermissions().modify) &&
        !this.canUnarchiveSelected
      );
    },
    canUnarchiveSelected() {
      if (this.selectedCount !== 1 || getters.isShare() || !getters.sourcePermissions().modify) {
        return false;
      }
      const item = this.getSelectedItems()[0];
      const name = (item?.path || item?.name || "").toLowerCase();
      return name.endsWith(".zip") || name.endsWith(".tar.gz") || name.endsWith(".tgz");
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
    showHeaderSwitchView() {
      return this.isListingView;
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
      const shareDisabled = state.shareInfo?.disableSidebar && getters.multibuttonState() === "menu";
      return Boolean(shareDisabled);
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
      notify.hideMultipleSelection?.(true);
      downloadFiles(state.selected);
    },
    openSelectedInfo() {
      if (this.selectedCount === 0) return;
      const item = this.getSelectedItems()[0];
      if (!item) return;
      notify.hideMultipleSelection?.(true);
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
      notify.hideMultipleSelection?.(true);
      mutations.closeHovers();
      mutations.showPrompt({ name: "share", props: { item } });
    },
    renameSelected() {
      const item = this.getSelectedItems()[0];
      if (!item) return;
      notify.hideMultipleSelection?.(true);
      mutations.closeHovers();
      mutations.showPrompt({ name: "rename", props: { item, parentItems: state.req?.items || [] } });
    },
    copySelected() {
      const items = this.getSelectedItems();
      if (items.length === 0) return;
      notify.hideMultipleSelection?.(true);
      mutations.closeHovers();
      mutations.showPrompt({ name: "move", props: { items, operation: "copy" } });
    },
    moveSelected() {
      const items = this.getSelectedItems();
      if (items.length === 0) return;
      notify.hideMultipleSelection?.(true);
      mutations.closeHovers();
      mutations.showPrompt({ name: "move", props: { items, operation: "move" } });
    },
    deleteSelected() {
      const items = this.getSelectedItems();
      if (items.length === 0) return;
      notify.hideMultipleSelection?.(true);
      mutations.closeHovers();
      mutations.showPrompt({ name: "delete", props: { items } });
    },
    toggleHeaderMoreMenu() {
      this.showViewMenu = false;
      mutations.closeHovers();
      this.showHeaderMoreMenu = !this.showHeaderMoreMenu;
    },
    onHeaderNewDir() {
      this.showHeaderMoreMenu = false;
      mutations.closeHovers();
      mutations.showPrompt({ name: "newDir", props: { base: null } });
    },
    onHeaderNewFile() {
      this.showHeaderMoreMenu = false;
      mutations.closeHovers();
      mutations.showPrompt({ name: "newFile", props: { base: null } });
    },
    onHeaderUpload() {
      this.showHeaderMoreMenu = false;
      mutations.closeHovers();
      mutations.showPrompt({
        name: "upload",
        props: { targetPath: state.req?.path || "/", targetSource: state.req?.source || "" },
      });
    },
    async onHeaderPaste() {
      this.showHeaderMoreMenu = false;
      mutations.closeHovers();
      await handleInternalPaste();
    },
    async onHeaderRefresh() {
      this.showHeaderMoreMenu = false;
      if (state.req?.isVolumesHome) {
        try {
          const sourceinfo = await settingsApi.sources();
          mutations.updateSourceInfo(sourceinfo);
        } catch (err) {
          console.error("Failed to refresh sources:", err);
        }
      }
      mutations.setReload(true);
    },
    onHeaderRename() {
      this.showHeaderMoreMenu = false;
      this.renameSelected();
    },
    onHeaderCopy() {
      this.showHeaderMoreMenu = false;
      this.copySelected();
    },
    onHeaderMove() {
      this.showHeaderMoreMenu = false;
      this.moveSelected();
    },
    onHeaderArchive() {
      this.showHeaderMoreMenu = false;
      const items = this.getSelectedItems().map((item) => ({
        path: item.path,
        name: item.name,
        source: item.source || state.req?.source,
      }));
      if (items.length === 0) return;
      notify.hideMultipleSelection?.(true);
      mutations.closeHovers();
      mutations.showPrompt({
        name: "archive",
        props: {
          items,
          source: state.req?.source,
          currentPath: state.req?.path || "/",
        },
      });
    },
    onHeaderUnarchive() {
      this.showHeaderMoreMenu = false;
      const item = this.getSelectedItems()[0];
      if (!item) return;
      notify.hideMultipleSelection?.(true);
      mutations.closeHovers();
      mutations.showPrompt({
        name: "unarchive",
        props: {
          item: {
            path: item.path,
            source: item.source || state.req?.source,
            name: item.name,
          },
        },
      });
    },
    onHeaderInfo() {
      this.showHeaderMoreMenu = false;
      this.openSelectedInfo();
    },
    onHeaderShare() {
      this.showHeaderMoreMenu = false;
      this.shareSelected();
    },
    onHeaderDelete() {
      this.showHeaderMoreMenu = false;
      this.deleteSelected();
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
        if (getters.isStickySidebar()) {
          void mutations.updateCurrentUser({ stickySidebar: false });
          mutations.setSidebarVisible(false);
        } else {
          mutations.toggleSidebar();
        }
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

header :deep(.action.button) {
  min-width: 40px;
  min-height: 40px;
  padding: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

header :deep(.action.button i) {
  font-size: 26px;
  padding: 0;
  line-height: 1;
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
    min-width: 38px;
    min-height: 38px;
  }

  header :deep(.action.button i) {
    font-size: 26px;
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
  z-index: 5;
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
  min-width: 40px;
  min-height: 40px;
  padding: 0;
  border-radius: 50%;
}

.multi-select-close i {
  font-size: 26px;
  padding: 0;
  line-height: 1;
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
  font-size: 26px;
  padding: 0;
  line-height: 1;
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

.header-more-button {
  flex-shrink: 0;
  margin-left: 0.15em;
}

.header-more-backdrop {
  position: fixed;
  inset: 0;
  z-index: 250;
  background: transparent;
}

.header-more-dropdown {
  position: fixed;
  top: calc(var(--header-height) + 4px);
  right: max(8px, var(--safe-area-right));
  width: min(230px, 86vw);
  max-height: calc(100dvh - var(--header-height) - 16px);
  overflow-y: auto;
  padding: 0.35rem;
  border-radius: 0.75rem;
  background-color: var(--surfacePrimary, #ebebeb);
  border: 1px solid var(--divider);
  box-shadow: 0 10px 28px rgb(0 0 0 / 24%);
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}

:global(.dark-mode) .header-more-dropdown {
  background-color: var(--surfacePrimary, #20292f);
}

.header-more-item {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 0.75rem;
  width: 100%;
  min-height: 40px;
  padding: 0.5rem 0.75rem;
  border: none;
  border-radius: 0.5rem;
  background: transparent;
  color: var(--textPrimary);
  font-size: 0.94rem;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: background-color 0.15s ease, opacity 0.15s ease;
}

.header-more-item:hover,
.header-more-item:active {
  background: var(--hoverOverlay);
}

.header-more-dropdown .header-more-item > .material-symbols {
  font-size: 20px;
  color: var(--textSecondary);
  flex-shrink: 0;
}

.header-more-dropdown .header-more-item--danger,
.header-more-dropdown .header-more-item--danger > .material-symbols {
  color: #e53935;
}

.header-more-divider {
  border: none;
  border-top: 1px solid var(--divider);
  margin: 0.2rem 0.35rem;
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
