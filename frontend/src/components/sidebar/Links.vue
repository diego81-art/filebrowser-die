<template>
  <div class="sidebar-links card">

    <!-- Links section header -->
    <div class="sidebar-links-header"
      :class="{ 'with-top-spacing': isShare && !disableShareCard }">
      <i :class="{ 'disabled': !isLoggedIn }"
        aria-label="Navigate Home"
        @click="goHome()" class="material-symbols action button">home</i>
      <span
        class="sidebar-mode-toggle-wrap item"
        @mouseenter="showTooltip($event, $t('sidebar.switchMode'))"
        @mouseleave="hideTooltip"
      >
        <ToggleSwitch
          class="sidebar-mode-toggle"
          variant="neutral"
          :model-value="mode === 'navigation'"
          off-icon="format_list_bulleted"
          on-icon="link"
          :name="$t('general.links')"
          :aria-label="$t('sidebar.switchMode')"
          @update:model-value="onSidebarModeToggle"
        />
      </span>
      <i v-if="isShare" aria-label="Edit Share" @mouseenter="showTooltip($event, editShareText)" @mouseleave="hideTooltip"
        :class="{ 'disabled': !canEdit }"
        @click="showEditShareHover" class="material-symbols action button">edit</i>
      <i v-else @mouseenter="showTooltip($event, $t('sidebar.customizeLinks'))" @mouseleave="hideTooltip"
        aria-label="Edit Links"
        @click="openSidebarLinksPrompt" class="material-symbols action button">edit</i>
    </div>
    <!-- Source switcher only in navigation mode and when multiple sources exist (hidden in shares).
         Kept outside the scrollable content area so it does not scroll horizontally with the folder tree. -->
    <div
      v-if="mode === 'navigation' && !isShare && sourceNames.length > 1"
      class="source-card-container"
    >
      <ExpandDropdown
        class="sidebar-source-switcher"
        :model-value="activeSource"
        :options="sourceDropdownOptions"
        :aria-label="$t('general.source')"
        @update:model-value="navigateToSource"
      />
    </div>
    <!-- Scrollable Content Area -->
    <div class="sidebar-links-content">
      <!-- Links Mode -->
      <template v-if="mode === 'links'">
        <!-- Share Info section - shown when viewing a share -->
        <div v-if="isShare && !disableShareCard" class="share-info-section">
          <ShareInfo :hash="hash" :token="token" :sub-path="subPath" />
        </div>
        <transition-group :css="false" tag="div" class="inner-card" @enter="slideEnter" @leave="slideLeave">
          <template v-for="(link, index) in sidebarLinksToDisplay" :key="`link-${index}-${link.category}`">
            <!-- Divider: renders as hr line or text label -->
            <div v-if="link.category === 'divider'" class="sidebar-divider-container">
              <hr v-if="!link.name || link.name.toLowerCase() === 'divider'" class="sidebar-divider" />
              <span v-else class="sidebar-divider-text">{{ link.name }}</span>
            </div>
            <!-- Source Location custom link -->
            <a v-else-if="link.category === 'custom' && link.name === 'sourceLocation'" :href="link.target"
              :aria-label="link.name" class="action button sidebar-link-button" @click.prevent="handleLinkClick(link)">
              <div class="link-container">
                <i class="material-symbols link-icon">open_in_new</i>
                <span>{{ $t('buttons.goToSource') }}</span>
              </div>
            </a>
            <!-- Source-type links (source, source-minimal, source-alt, source-hybrid, source-hybrid-2); usage bar hidden for source-minimal -->
            <a v-else-if="isSourceCategory(link.category)" :href="getLinkHref(link)"
              class="action button source-button sidebar-link-button" :class="{
                active: isLinkActive(link),
                disabled: !isLinkAccessible(link)
              }" @click.prevent="handleLinkClick(link)" :aria-label="link.name">
              <div class="source-container" :class="{ 'has-usage-info': hasUsageInfo(link) }">
                <!-- Show custom icon if user has set one -->
                <i v-if="link.icon" :class="`${getIconClass(link.icon)} link-icon`">{{ link.icon }}</i>
                <HelpTooltipIcon
                  v-else-if="!isLinkAccessible(link)"
                  icon="warning"
                  icon-style="symbols"
                  icon-class="warning-icon"
                  :text="$t('sidebar.sourceNotAccessible')"
                />
                <span>{{ link.name }}</span>
              </div>
              <div v-if="hasUsageInfo(link) && baseSidebarCategory(link.category) !== 'source-minimal'" class="usage-info">
                <!-- For source-hybrid, show single bar with background value for disk usage -->
                <ProgressBar
                  v-if="isHybridCategory(link.category)"
                  :key="`progress-hybrid-${link.sourceName}-${sourceInfo[link.sourceName]?.used || 0}-${getDiskUsed(link, sourceInfo[link.sourceName] || {})}-${getUsageTotal(link, sourceInfo[link.sourceName] || {})}`"
                  :val="getDiskUsed(link, sourceInfo[link.sourceName] || {}) || sourceInfo[link.sourceName]?.used || 0"
                  :val-background="getDiskUsed(link, sourceInfo[link.sourceName] || {})"
                  :val-text="baseSidebarCategory(link.category) === 'source-hybrid-2' ? getDiskUsed(link, sourceInfo[link.sourceName] || {}) : null"
                  :max="getUsageTotal(link, sourceInfo[link.sourceName] || {})"
                  :status="getProgressBarStatus(link, sourceInfo[link.sourceName] || {})"
                  unit="bytes">
                </ProgressBar>
                <!-- For other source types, show single bar -->
                <ProgressBar
                  v-else
                  :key="`progress-${link.sourceName}-${sourceInfo[link.sourceName]?.used || 0}-${getDiskUsed(link, sourceInfo[link.sourceName] || {})}-${getUsageTotal(link, sourceInfo[link.sourceName] || {})}`"
                  :val="getProgressBarValue(link, sourceInfo[link.sourceName] || {})"
                  :val-background="getProgressBarReserved(sourceInfo[link.sourceName] || {})"
                  :max="getProgressBarMax(link, sourceInfo[link.sourceName] || {})"
                  :status="getProgressBarStatus(link, sourceInfo[link.sourceName] || {})"
                  unit="bytes">
                </ProgressBar>
              </div>
            </a>

            <!-- Non-source links: tool and custom links with simple icon style -->
            <a v-else :aria-label="link.name" :href="getLinkHref(link)" class="action button sidebar-link-button"
              :class="{ active: isLinkActive(link) }" @click.prevent="handleLinkClick(link)">
              <div  class="link-container">
                <i v-if="link.icon" :class="`${getIconClass(link.icon)} link-icon`">{{ link.icon }}</i>
                <span>{{ link.name }}</span>
              </div>
            </a>
          </template>
        </transition-group>
      </template>
      <!-- Navigation Mode -->
      <template v-else>
        <FileTree
          :currentPath="currentPath"
          :currentSource="currentSource"
          class="file-tree-container"
        />
      </template>
    </div>
  </div>
</template>

<script>
import HelpTooltipIcon from "@/components/HelpTooltipIcon.vue";
import { state, getters, mutations } from "@/store/index.ts";
import {
  hideInteractiveTooltip,
  showHoverTooltip,
} from "@/utils/tooltipHelp.js";
import ProgressBar from "@/components/ProgressBar.vue";
import { goToItem } from "@/utils/url.js";
import { getIconClass } from "@/utils/material-symbols.js";
import { baseSidebarCategory, isRootOnlySidebarCategory, isSourceSidebarCategory } from "@/utils/sidebarCategory.ts";
import { getObjectProperty } from '@/utils/object.js';
import { globalVars } from "@/utils/constants.ts";
import { showShareDownloadPrompt } from "@/utils/download.js";
import ShareInfo from "@/components/files/ShareInfo.vue";
import FileTree from '@/components/files/FileTree.vue';
import ExpandDropdown from "@/components/settings/ExpandDropdown.vue";
import { slideEnter, slideLeave } from "@/utils/transitions.ts";
import ToggleSwitch from "@/components/settings/ToggleSwitch.vue";
export default {
  name: "SidebarLinks",
  components: {
    HelpTooltipIcon,
    ProgressBar,
    ShareInfo,
    FileTree,
    ExpandDropdown,
    ToggleSwitch,
  },
  data() {
    return {};
  },
  computed: {
    editShareText() {
      return this.$t("general.shareManagement");
    },
    canEdit() {
      return state.shareInfo?.canEditShare || false;
    },
    isLoggedIn() {
      return getters.isLoggedIn();
    },
    currentSource() {
      return state.req?.source || null;
    },
    currentPath() {
      return state.req?.path || '/';
    },
    isShare: () => getters.isShare(),
    hasLinks() {
      return this.sidebarLinksToDisplay.length > 0;
    },
    user: () => (state.user || {username: 'anonymous'}),
    sourceInfo() {
      // Access state.sources.info to create reactive dependency
      return state.sources.info;
    },
    activeSource: () => state.sources.current,
    realtimeActive: () => state.realtimeActive,
    hasSourceInfo: () => state.sources.hasSourceInfo,
    showSidebarLinks() {
      // Always show sidebar links section (replaces sources)
      return true;
    },
    hasCustomLinks() {
      // Check if user has customized their links
      return this.user?.sidebarLinks && this.user.sidebarLinks.length > 0;
    },
    // Share info card props
    disableShareCard() {
      return state.shareInfo?.disableShareCard;
    },
    hash() {
      return state.shareInfo?.hash || this.$route.params.hash || "";
    },
    token() {
      return state.shareInfo?.token || this.$route.query.token || "";
    },
    subPath() {
      return state.shareInfo?.path || "/";
    },
    sidebarLinksToDisplay() {
      const isToolLink = (link) =>
        link?.category === "tool" || String(link?.target || "").startsWith("/tools");
      // If viewing a share, use share's links
      if (getters.isShare() && state.shareInfo?.sidebarLinks?.length > 0) {
        return state.shareInfo.sidebarLinks.filter((link) => !isToolLink(link));
      }
      // If user has custom links, use those (excluding removed Tools links)
      if (this.hasCustomLinks) {
        return this.user.sidebarLinks.filter((link) => !isToolLink(link));
      }
      // Otherwise, return default links (sources)
      return this.getDefaultLinks();
    },
    // List all source names for the dropdown menu
    sourceNames() {
      return Object.keys(state.sources.info || {});
    },
    mode() {
      return getters.sidebarMode();
    },
    // Build a map from source name to its custom link (if any)
    sourceLinkMap() {
      const map = {};
      if (this.user?.sidebarLinks) {
        for (const link of this.user.sidebarLinks) {
          if (this.isSourceCategory(link.category) && link.sourceName && !map[link.sourceName]) {
            map[link.sourceName] = link;
          }
        }
      }
      return map;
    },
    dropdownSourceItems() {
      return this.sourceNames.map(rawName => {
        const customLink = getObjectProperty(this.sourceLinkMap, rawName);
        return {
          rawName,
          displayName: customLink ? customLink.name : rawName,
        };
      });
    },
    sourceDropdownOptions() {
      return this.dropdownSourceItems.map((item) => ({
        value: item.rawName,
        label: item.displayName,
      }));
    },
  },
  beforeUnmount() {
    hideInteractiveTooltip(true);
  },
  methods: {
    slideEnter,
    slideLeave,
    isSourceCategory(category) {
      return isSourceSidebarCategory(category);
    },
    isHybridCategory(category) {
      const base = baseSidebarCategory(category);
      return base === 'source-hybrid' || base === 'source-hybrid-2';
    },
    baseSidebarCategory,
    /** Disk capacity for the link's volume: prefer root filesystem statfs (`totalRoot`) so nested container/overlay mounts never inflate a volume's reported size. */
    getUsageTotal(_link, sourceInfo) {
      const total = sourceInfo.totalRoot > 0 ? sourceInfo.totalRoot : (sourceInfo.total || 0);
      return total > 0 ? total : 1;
    },
    /** Disk-reported used bytes for the link's volume (matching `totalRoot` when available). */
    getDiskUsed(_link, sourceInfo) {
      if (sourceInfo.totalRoot > 0 && sourceInfo.usedAltRoot > 0) {
        return sourceInfo.usedAltRoot;
      }
      return sourceInfo.usedAlt || 0;
    },
    getIconClass,
    hasUsageInfo(link) {
      if (!this.isSourceCategory(link.category) || !link.sourceName) return false;
      if (!this.hasSourceInfo || !this.isLinkAccessible(link)) return false;
      if (baseSidebarCategory(link.category) === 'source-minimal') return false;
      const info = this.sourceInfo[link.sourceName] || {};
      if (info.scopeQuota?.limitBytes > 0) return true;
      return (info.used || 0) > 0 || (info.usedAlt || 0) > 0;
    },
    getLinkHref(link) {
      // Add baseURL to target for href display
      if (!link.target) return '#';
      const lowerTarget = link.target.toLowerCase();
      if (lowerTarget.startsWith('http://') || lowerTarget.startsWith('https://')) return link.target;

      const baseURL = globalVars.baseURL || '';
      let fullPath;

      // Construct full path based on link category
      if (this.isSourceCategory(link.category)) {
        // For source links, use sourceName and relative target
        if (!link.sourceName) return '#';
        const sourceInfo = this.sourceInfo[link.sourceName];
        if (!sourceInfo) return '#'; // Source not found
        const encodedSourceName = encodeURIComponent(link.sourceName);
        const targetPath = link.target.startsWith('/') ? link.target.slice(1) : link.target;
        fullPath = `/files/${encodedSourceName}/${targetPath}`;
      } else {
        // For other links (tools, custom, share), use target as-is
        fullPath = link.target;
      }

      const target = fullPath.startsWith('/') ? fullPath.slice(1) : fullPath;
      return baseURL + target;
    },
    goHome() {
      if (!this.isLoggedIn) {
        return;
      }
      mutations.resetSelected();
      mutations.setMultiple(false);
      if (getters.isShare()) {
        this.$router.push(getters.sharePathBase());
      } else {
        this.$router.push("/files/");
      }
      if (!getters.isStickySidebar()) {
        mutations.closeSidebar();
      }
    },
    getDefaultLinks() {
      // Generate default links from sources the user can access.
      const defaultLinks = [];
      const scopedSourceNames = new Set(
        (this.user?.scopes || [])
          .map((scope) => scope?.name)
          .filter((name) => typeof name === "string" && name.length > 0),
      );
      const limitToScopes = scopedSourceNames.size > 0;

      if (this.sourceInfo) {
        for (const sourceName of Object.keys(this.sourceInfo)) {
          if (limitToScopes && !scopedSourceNames.has(sourceName)) {
            continue;
          }
          defaultLinks.push({
            name: sourceName,
            category: "source",
            target: "/",
            icon: "",
            sourceName: sourceName,
          });
        }
      }

      return defaultLinks;
    },
    isLinkAccessible(link) {
      // Check if link is accessible
      if (this.isSourceCategory(link.category)) {
        // Use sourceName to check if the source is accessible
        if (!link.sourceName) return false;
        for (const [name] of Object.entries(this.sourceInfo || {})) {
          if (name === link.sourceName) {
            return true;
          }
        }
        return false;
      }
      // Tools section has been removed
      return !(link.category === "tool" || String(link.target || "").startsWith("/tools"));
    },
    isLinkActive(link) {
      // Check if the current route matches this link
      if (this.isSourceCategory(link.category)) {
        // Use sourceName to check if we're currently in this source
        return link.sourceName && state.req.source === link.sourceName;
      }
      // For all other links (tools, custom, share), compare target with route path
      return this.$route.path === link.target;
    },
    getSourceInfoForLink(link) {
      // Method that directly accesses reactive sourceInfo
      // Vue will track this dependency when called in template
      if (!this.isSourceCategory(link.category) || !link.sourceName) return {};
      // Direct access to reactive computed property ensures Vue tracks changes
      return this.sourceInfo && link.sourceName ? this.sourceInfo[link.sourceName] || {} : {};
    },
    getProgressBarStatus(link, sourceInfo) {
      if (sourceInfo.status === 'indexing' && sourceInfo.complexity === 0) {
        return 'indexing';
      }
      if (this.hasUsageScopeMismatch(link, sourceInfo)) {
        return 'conflict';
      }
      return 'default';
    },
    hasUsageScopeMismatch(link, sourceInfo) {
      if (!link || !sourceInfo) return false;
      const base = baseSidebarCategory(link.category);
      if (base !== 'source' && base !== 'source-hybrid' && base !== 'source-hybrid-2') {
        return false;
      }
      if (sourceInfo.usageScopeMismatch && !isRootOnlySidebarCategory(link.category)) {
        return true;
      }
      const used = Number(sourceInfo.used) || 0;
      const total = Number(this.getUsageTotal(link, sourceInfo)) || 0;
      return total > 0 && used > total;
    },
    getProgressBarValue(link, sourceInfo) {
      if (sourceInfo.scopeQuota?.limitBytes > 0) {
        return sourceInfo.scopeQuota.usedBytes || 0;
      }
      const diskUsed = this.getDiskUsed(link, sourceInfo);
      return diskUsed > 0 ? diskUsed : (sourceInfo.used || 0);
    },
    getProgressBarMax(link, sourceInfo) {
      if (sourceInfo.scopeQuota?.limitBytes > 0) {
        return sourceInfo.scopeQuota.limitBytes;
      }
      return this.getUsageTotal(link, sourceInfo);
    },
    getProgressBarReserved(sourceInfo) {
      return sourceInfo.scopeQuota?.reservedBytes || 0;
    },
    handleLinkClick(link) {
      mutations.resetSelected();
      mutations.setMultiple(false);
      // Handle special share actions
      if (link.category === 'shareInfo') {
        mutations.showPrompt({ name: "ShareInfo" });
        return;
      }
      if (link.category === 'download') {
        this.goToDownload();
        return;
      }

      // Don't navigate if link is not accessible
      if (!this.isLinkAccessible(link)) {
        return;
      }

      if (this.isSourceCategory(link.category)) {
        // For source links, use sourceName and target (relative path)
        if (!link.sourceName) return;
        const path = link.target || "/";
        goToItem(link.sourceName, path, {}, false, false);
        return;
      }

      const lowerTarget = link.target.toLowerCase();
      if (lowerTarget.startsWith('http://') || lowerTarget.startsWith('https://')) {
        window.open(link.target, "_blank");
        return;
      }
      // For all other links (tools, custom, share), navigate using target directly
      const currentBase = this.$route.path;
      const targetBase = link.target.split('?')[0]; // strip any query from target -- this to avoid an error when navigating back with browser history

      if (currentBase === targetBase) {
        this.$router.replace(link.target);
      } else {
        this.$router.push(link.target);
      }
      mutations.closeTopPrompt();
    },
    goToDownload() {
      showShareDownloadPrompt([{
        path: state.req?.path || "/",
        name: state.req?.name,
        type: state.req?.type,
        size: state.req?.size,
        isDir: state.req?.type === "directory",
      }]);
    },
    navigateTo(path, hash) {
      mutations.setPreviousHistoryItem({
        name: state.req?.name,
        source: state.req?.source,
        path: state.req?.path,
      });
      this.$router.push({ path: path, hash: hash });
      mutations.closeTopPrompt();
    },
    openSidebarLinksPrompt() {
      if (!this.isLoggedIn) {
        return;
      }
      mutations.showPrompt({
        name: "SidebarLinks",
      });
    },
    showTooltip(event, text) {
      if (text) {
        showHoverTooltip(text, event);
      }
    },
    hideTooltip() {
      hideInteractiveTooltip();
    },
    async showEditShareHover() {
      if (!this.canEdit) {
        return;
      }
      // Get the current share hash and fetch full share details
      const shareHash = state.shareInfo?.hash;
      if (!shareHash) {
        console.error("No share hash found");
        return;
      }

      try {
        // Fetch the full share details to pass to the edit dialog
        // The shareInfo object should already have most details we need
        const shareData = {
          ...state.shareInfo,
          hash: shareHash,
        };

        mutations.showPrompt({
          name: "share",
          props: {
            editing: true,
            link: shareData,
          },
        });
      } catch (err) {
        console.error("Failed to open edit share dialog:", err);
      }
    },
    onSidebarModeToggle(isNavigation) {
      mutations.setSidebarMode(isNavigation ? "navigation" : "links");
    },
    navigateToSource(sourceName) {
      if (!sourceName || sourceName === this.activeSource) {
        return;
      }
      goToItem(sourceName, '/', {}, false, false);
    },
  },
};
</script>

<style scoped>
.sidebar-links {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 1em;
  overflow: auto;
}

.sidebar-links-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0;
  flex-shrink: 0;
}

.sidebar-links-header .material-symbols.action {
  --button-width: auto;
  --button-padding-x: 0;
  --button-padding-y: 0;
  --button-min-width: 1.5em;
  --button-min-height: 1.5em;
  --hover-transform: scale(1.15);
  --hover-shadow: inset 0 0 0 3em var(--hoverOverlay);
  flex-shrink: 0;
}

.sidebar-links-header .sidebar-mode-toggle-wrap {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  align-self: center;
  min-width: 0;
  max-width: 100%;
  margin: 0 0.25em;
}

.sidebar-links-header :deep(.sidebar-mode-toggle) {
  width: auto;
}

.sidebar-links-header :deep(.sidebar-mode-toggle .toggle-row--icon-mode) {
  width: auto;
}

.sidebar-links-content {
  flex: 1;
  overflow: auto;
  min-height: 0;
  margin-top: 0.5em;
}

.file-tree-container {
  margin-top: 0;
}

.no-edit-options {
  justify-content: center !important;
}

.share-info-section {
  margin-top: 0 !important;
  margin-bottom: 0.5em;
  padding-bottom: 0.25em;
  border-bottom: 1px solid var(--divider);
}

.vue-simple-progress {
  margin-top: 0 !important;
}

.usage-info .vue-simple-progress {
  border: var(--borderWidth) solid var(--surfaceSecondary);
}

.sidebar-links .inner-card {
  display: flex;
  justify-content: center;
  align-items: center;
  flex-direction: column;
  width: 100%;
}

/* Non-source link styles (tools, custom) */
.sidebar-link-button {
  margin: 0;
  margin-top: 0.25em;
  border-radius: var(--borderRadius);

  --button-padding-x: 0.5em;
  --button-padding-y: 0;
  justify-content: flex-start;
  max-width: 98%;
}

.sidebar-link-button:first-child {
  margin-top: 0 !important;
}

.sidebar-link-button.active {
  background: var(--alt-background);
}

/* Make anchor tags behave like buttons */
a.source-button,
a.sidebar-link-button {
  text-decoration: none;
  cursor: pointer;
}

.link-container {
  display: flex;
  flex-direction: row;
  color: var(--textPrimary);
  align-content: center;
  align-items: center;
  gap: 0.5em;
  min-height: 2.75em;
}

.link-icon {
  color: var(--primaryColor);
}

/* Warning icon for inaccessible sources */
.source-button.disabled {
  opacity: 0.5;
  cursor: not-allowed;
  pointer-events: none;
}

.source-button.disabled:hover {
  background: var(--hoverOverlay);
  box-shadow: none !important;
  transform: none !important;
}

.source-button {
  display: block;
}

.source-button.active {
  background: var(--alt-background);
}

.realtime-pulse>.pulse {
  display: none;
  fill-opacity: 0;
  transform-origin: 50% 50%;
  animation: pulse 10s infinite backwards;
}

.realtime-pulse.active>.pulse {
  display: block;
}

.realtime-pulse.ready>.pulse {
  fill: #21d721;
  stroke: #21d721;
}

.realtime-pulse.danger>.pulse {
  fill: rgb(190 147 147);
  stroke: rgb(235 55 55);
}

.realtime-pulse.warning>.pulse {
  fill: rgb(255 157 0);
  stroke: rgb(255 157 0);
}

@keyframes pulse {
  from {
    stroke-width: 3px;
    stroke-opacity: 1;
    transform: scale(0.3);
  }
  to {
    stroke-width: 0;
    stroke-opacity: 0;
    transform: scale(1.5);
  }
}

.source-container {
  display: flex;
  flex-direction: row;
  color: var(--textPrimary);
  align-content: center;
  align-items: center;
  min-height: 3em;
}

.disabled .source-container {
  display: block;
}

.source-container.has-usage-info {
  min-height: 2.5em;
}

.realtime-pulse {
  width: 2em;
  height: 2em;
  margin: 0.25em;
}

.realtime-pulse.ready>.center {
  fill: #21d721;
}

.realtime-pulse.danger>.center {
  fill: rgb(235 55 55);
}

.realtime-pulse.warning>.center {
  fill: rgb(255 157 0);
}

.edit-share-button {
  margin-top: 0.5em;
  border-top: 1px solid var(--surfaceSecondary);
  padding-top: 0.5em;
}

.edit-share-button .link-icon {
  color: var(--primaryColor);
}

.source-card-container {
  position: relative;
  margin-top: 0.5em;
  margin-bottom: 0;
  padding-bottom: 0;
  border-bottom: 1px solid var(--divider);
}

/* When the source switcher sits above the scroll area, the content keeps its tree flush under the divider. */
.source-card-container + .sidebar-links-content {
  margin-top: 0;
}

.sidebar-source-switcher {
  margin-top: 0;
  margin-bottom: 0.5em;
}

.sidebar-divider-container {
  width: 100%;
  margin-top: 0.5em;
}

.sidebar-divider {
  width: 50%;
  border: none;
  border-top: 0.1em solid var(--divider);
}

.sidebar-divider-text {
  display: flex;
  font-size: .85em;
  color: var(--textSecondary);
  letter-spacing: .05em;
  place-content: center center;
  align-items: center;
}

@media (width <= 768px) {
  .sidebar-links {
    padding: 0.45em 0.6em;
    flex: 1 1 auto;
    min-height: 11em;
    overflow: hidden;
  }

  .sidebar-links-header {
    min-height: 2em;
  }

  .sidebar-links-content {
    margin-top: 0.35em;
    flex: 1 1 auto;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
  }

  .sidebar-link-button {
    margin-top: 0.2em;
  }

  .link-container,
  .source-container {
    min-height: 2.2em;
  }
}

</style>
