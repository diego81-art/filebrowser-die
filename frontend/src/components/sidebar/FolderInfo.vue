<template>
  <div v-if="visible" class="card sidebar-folder-info">
    <div class="folder-info-header">
      <i class="material-symbols" aria-hidden="true">folder</i>
      <span class="folder-info-title" :title="folderName">{{ folderName }}</span>
    </div>

    <div class="folder-info-rows">
      <div class="folder-info-row">
        <span class="folder-info-label">{{ $t("general.size", { suffix: "" }) }}</span>
        <span class="folder-info-value">{{ sizeText }}</span>
      </div>

      <div class="folder-info-row">
        <span class="folder-info-label">{{ $t("general.created", { suffix: "" }) }}</span>
        <span class="folder-info-value">{{ createdText }}</span>
      </div>

      <div class="folder-info-row">
        <span class="folder-info-label">Link</span>
        <span class="folder-info-value">{{ linkDurationText }}</span>
      </div>

      <div class="folder-info-row">
        <span class="folder-info-label">{{ $t("general.password", { suffix: "" }) }}</span>
        <span class="folder-info-value folder-info-lock-value" :class="{ locked: isPasswordProtected }">
          <i class="material-symbols" aria-hidden="true">{{ isPasswordProtected ? "lock" : "lock_open" }}</i>
          <span>{{ isPasswordProtected ? "Protetto" : "Senza password" }}</span>
        </span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { fetchJSON } from "@/api/utils.ts";
import { getters, state } from "@/store/index.ts";
import { getHumanReadableFilesize } from "@/utils/filesizes.js";
import { formatTimestamp } from "@/utils/moment.ts";
import { getApiPath } from "@/utils/url.js";

interface FolderShareSummary {
  hash?: string;
  expire?: number;
  hasPassword?: boolean;
}

const activeShare = ref<FolderShareSummary | null>(null);
let fetchGeneration = 0;

const visible = computed(() => {
  if (getters.isInvalidShare()) return false;
  const cv = getters.currentView();
  if (cv !== "listingView" && !getters.isShare()) return false;
  return Boolean(state.req?.name);
});

const folderName = computed(() => state.req?.name || state.sources?.current || "/");

const sizeText = computed(() => {
  const bytes = getHumanReadableFilesize(state.req?.size || 0);
  if (state.req?.type === "directory" && Array.isArray(state.req?.items)) {
    return `${bytes} (${state.req.items.length})`;
  }
  return bytes;
});

const createdText = computed(() => {
  const raw = state.req?.created || state.req?.modified;
  if (!raw) return "—";
  return formatTimestamp(raw, state.user?.locale, { seconds: false }) || "—";
});

function formatRemainingDuration(expireSeconds: number): string {
  const diffSec = Math.floor(expireSeconds - Date.now() / 1000);
  if (diffSec <= 0) return "Scaduto";
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const mins = Math.max(1, Math.floor((diffSec % 3600) / 60));
  const expireDate = formatTimestamp(new Date(expireSeconds * 1000).toISOString(), state.user?.locale, {
    seconds: false,
  });
  if (days > 0) return `${days}g ${hours}h (${expireDate})`;
  if (hours > 0) return `${hours}h ${mins}m (${expireDate})`;
  return `${mins}m (${expireDate})`;
}

const linkDurationText = computed(() => {
  if (getters.isShare()) {
    const exp = state.shareInfo?.expire;
    if (exp === 0) return "Permanente";
    if (typeof exp === "number" && exp > 0) return formatRemainingDuration(exp);
    return "Attivo";
  }
  if (!activeShare.value) {
    return "Nessun link";
  }
  const exp = activeShare.value.expire;
  if (!exp || exp === 0) return "Permanente";
  return formatRemainingDuration(exp);
});

const isPasswordProtected = computed(() => {
  if (getters.isShare()) {
    return Boolean(state.shareInfo?.hasPassword);
  }
  return Boolean(activeShare.value?.hasPassword);
});

watch(
  () => [state.req?.path, state.req?.source, getters.isShare(), state.user?.permissions?.share] as const,
  async ([reqPath, reqSource, isShare, canShare]) => {
    const gen = ++fetchGeneration;
    if (isShare || !canShare || !reqPath || !reqSource) {
      activeShare.value = null;
      return;
    }
    try {
      const apiPath = getApiPath("share", { path: reqPath, source: reqSource });
      const data = await fetchJSON<FolderShareSummary[]>(apiPath);
      if (gen !== fetchGeneration) return;
      activeShare.value = Array.isArray(data) && data.length > 0 ? data[0] ?? null : null;
    } catch {
      if (gen === fetchGeneration) {
        activeShare.value = null;
      }
    }
  },
  { immediate: true },
);
</script>

<style scoped>
.sidebar-folder-info {
  margin: 0.75em 0;
  padding: 0.85em 1em;
  display: flex;
  flex-direction: column;
  gap: 0.6em;
  color: var(--textPrimary);
}

.folder-info-header {
  display: flex;
  align-items: center;
  gap: 0.45em;
  font-weight: 600;
  font-size: 0.95em;
  padding-bottom: 0.45em;
  border-bottom: 1px solid var(--divider);
}

.folder-info-header i {
  font-size: 1.2em;
  color: var(--primaryColor);
  flex-shrink: 0;
}

.folder-info-title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
}

.folder-info-rows {
  display: flex;
  flex-direction: column;
  gap: 0.4em;
  font-size: 0.84em;
}

.folder-info-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5em;
}

.folder-info-label {
  color: var(--textSecondary);
  flex-shrink: 0;
}

.folder-info-value {
  color: var(--textPrimary);
  font-weight: 500;
  text-align: right;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.folder-info-lock-value {
  display: inline-flex;
  align-items: center;
  gap: 0.3em;
}

.folder-info-lock-value i {
  font-size: 1.15em;
  color: var(--textSecondary);
}

.folder-info-lock-value.locked i {
  color: var(--primaryColor);
}

@media (width <= 768px) {
  .sidebar-folder-info {
    margin: 0;
    padding: 0.45em 0.65em;
    gap: 0.3em;
    flex-shrink: 0;
  }

  .folder-info-header {
    font-size: 0.85em;
    padding-bottom: 0.25em;
  }

  .folder-info-rows {
    gap: 0.2em;
    font-size: 0.78em;
  }
}
</style>
