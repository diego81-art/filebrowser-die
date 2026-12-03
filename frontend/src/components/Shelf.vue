<template>
  <transition name="shelf-slide">
    <div
      v-show="!isHidden && showShelf"
      id="shelf"
      :class="{ 'add-padding': addPadding }"
      :style="moveWithSidebar"
    >
      <Breadcrumbs v-if="showBreadcrumbs" />
      <ListingHeader v-if="showListingHeader" :hasDuration="hasDuration" />
    </div>
  </transition>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import Breadcrumbs from "@/components/files/Breadcrumbs.vue";
import ListingHeader from "@/components/files/ListingHeader.vue";
import { getters, state } from "@/store/index.ts";

const route = useRoute();

const isHidden = ref(false);

let lastScrollTop = 0;
let scrollElement: Element | null = null;
let scrollFrame: number | null = null;

const addPadding = computed(() => getters.isStickySidebar() || getters.isShare());
const showBreadcrumbs = computed(() => getters.showBreadCrumbs());
const showListingHeader = computed(() => {
  if (state.req?.isVolumesHome) return false;
  if ((state.req?.items?.length ?? 0) <= 0) return false;
  if (getters.currentView() !== "listingView") return false;
  if (getters.isMobile()) return false;
  const mode = getters.viewMode();
  return mode === "list" || mode === "compact";
});

const showShelf = computed(
  () => showBreadcrumbs.value || showListingHeader.value,
);

// Whether any file has duration metadata (scanned once per listing, shared with ListingView)
const hasDuration = computed(() => getters.hasDuration());

const moveWithSidebar = computed(() =>
  getters.isStickySidebar() && getters.isSidebarVisible() ? { left: "var(--sidebar-width)" } : {},
);

function handleScroll(event: Event) {
  if (scrollFrame) return;
  const target = event.target as HTMLElement;

  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = null;
    const scrollTop = target.scrollTop;

    if (scrollTop <= 10) {
      isHidden.value = false;
      lastScrollTop = scrollTop;
      return;
    }
    const scrollDiff = scrollTop - lastScrollTop;
    if (Math.abs(scrollDiff) < 30) return;
    isHidden.value = scrollDiff > 0;
    lastScrollTop = scrollTop;
  });
}

function attachScrollListener() {
  const scrollWrapper = document.querySelector(".scroll-wrapper");
  if (scrollWrapper) {
    scrollWrapper.addEventListener("scroll", handleScroll, { passive: true });
    scrollElement = scrollWrapper;
  }
}

function detachScrollListener() {
  if (scrollElement) {
    scrollElement.removeEventListener("scroll", handleScroll);
    scrollElement = null;
  }
  if (scrollFrame) {
    cancelAnimationFrame(scrollFrame);
    scrollFrame = null;
  }
}

watch(
  () => route.fullPath,
  () => {
    isHidden.value = false;
    lastScrollTop = 0;
  },
);

watch(showShelf, (visible, wasVisible) => {
  if (visible && !wasVisible) isHidden.value = false;
});

onMounted(async () => {
  await nextTick();
  attachScrollListener();
});

onBeforeUnmount(() => {
  detachScrollListener();
});
</script>

<style scoped>
#shelf {
  overflow: hidden visible;
  position: fixed;
  top: var(--header-height);
  padding: 0.4em 0.75em 0;
  z-index: 2;
  right: 0;
  left: 0;
  transition: left 0.22s cubic-bezier(0.2, 0, 0, 1);
  box-sizing: border-box;
  height: auto;
  min-height: 0;
  pointer-events: auto;
  background: color-mix(in srgb, var(--background) 88%, transparent);
  backdrop-filter: blur(8px);
  border-bottom: 1px solid color-mix(in srgb, var(--divider) 45%, transparent);
}

.shelf-slide-enter-active,
.shelf-slide-leave-active {
  transition: transform 0.3s ease, opacity 0.3s ease !important;
}

.shelf-slide-enter-from,
.shelf-slide-leave-to {
  transform: translateY(-100%);
  opacity: 0;
}

.shelf-slide-enter-to,
.shelf-slide-leave-from {
  transform: translateY(0);
  opacity: 1;
}

@media (width <= 768px) {
  #shelf {
    padding: 0.35em 0.55em 0;
  }
}

</style>
