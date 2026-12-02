import { computed, onBeforeUnmount, onMounted, ref, watch, type Ref } from "vue";
import { state, getters } from "@/store/index.ts";
import throttle from "@/utils/throttle.js";

export function useListingLayout(options: { container?: Ref<HTMLElement | null> } = {}) {
  const columnWidth = ref(250 + state.user.gallerySize * 50);
  const width = ref(window.innerWidth);

  const numColumns = computed(() => {
    void width.value;
    if (!getters.isCardView()) {
      return 1;
    }
    const elem = document.querySelector<HTMLElement>("#main");
    if (!elem) {
      return 1;
    }
    if (getters.viewMode() === "icons" || getters.viewMode() === "gallery") {
      const size = state.user.gallerySize;
      const cellWidth = 75 + size * 26 + Math.max(0, size - 5) * 15;
      let columns = Math.floor(elem.offsetWidth / cellWidth);
      if (columns === 0) {
        columns = 1;
      }
      return columns;
    }
    let columns = Math.floor(elem.offsetWidth / columnWidth.value);
    if (columns === 0) {
      columns = 1;
    }
    return columns;
  });

  const itemStyles = computed(() => {
    const viewMode = getters.viewMode();
    const styles: Record<string, string> = {};
    const size = state.user.gallerySize;

    if (viewMode === "icons" || viewMode === "gallery") {
      const baseCalc = 75 + (size * 26);
      const extraScaling = Math.max(0, size - 5) * 15;
      const baseSize = baseCalc + extraScaling; // Size 1: 101px .. Size 5: 205px .. Size 9: 369px
      const iconFontSize = (2.6 + (size * 0.5)).toFixed(2); // 3.1em to 7.1em
      styles["--icon-font-size"] = `${iconFontSize}em`;

      if (getters.isMobile()) {
        const minWidth =
          size <= 1 ? 68 : size <= 2 ? 84 : size <= 3 ? 102 : size <= 4 ? 122 : size <= 7 ? 140 + (size - 5) * 20 : 220;
        const mobileHeight = size <= 4 ? minWidth : 110 + (size * 16);
        styles["--gallery-mobile-min-width"] = `${minWidth}px`;
        styles["--item-width"] = `${minWidth}px`;
        styles["--item-height"] = `${mobileHeight}px`;
      } else {
        styles["--item-width"] = `${baseSize}px`;
        styles["--item-height"] = `${size <= 4 ? baseSize : Math.round(baseSize * 1.2)}px`;
      }
    } else if (viewMode === "list" || viewMode === "compact") {
      const baseHeight = viewMode === "compact"
        ? 28 + (size * 2)    // 30px to 46px (compact ~50% tighter)
        : 32 + (size * 2.5); // 34.5px to 54.5px (snug to thumbnail)
      const iconSize = Math.max(24, Math.round(baseHeight) - 1);
      const iconFontSize = (1.25 + (size * 0.12)).toFixed(2); // 1.37em to 2.33em

      styles["--item-width"] = `calc(${(100 / numColumns.value).toFixed(2)}% - 1em)`;
      styles["--item-height"] = `${baseHeight}px`;
      styles["--icon-size"] = `${iconSize}px`;
      styles["--icon-font-size"] = `${iconFontSize}em`;
    } else {
      // Normal view
      const iconSize = (3.2 + (size * 0.15)).toFixed(2); // 3.35em to 4.55em
      const iconFontSize = (2.2 + (size * 0.12)).toFixed(2); // 2.32em to 3.28em

      styles["--item-width"] = `calc(${(100 / numColumns.value)}% - 1em)`;
      styles["--item-height"] = "auto";
      styles["--icon-size"] = `${iconSize}em`;
      styles["--icon-font-size"] = `${iconFontSize}em`;
    }

    return styles;
  });

  watch(
    () => state.user.gallerySize,
    () => {
      columnWidth.value = 250 + state.user.gallerySize * 50;
    },
  );

  let resizeTimeout: ReturnType<typeof setTimeout> | null = null;

  const windowsResize = throttle(() => {
    width.value = window.innerWidth;
    const el = options.container?.value;
    if (!el) return;
    el.classList.add("resizing");
    if (resizeTimeout) {
      clearTimeout(resizeTimeout);
    }
    resizeTimeout = setTimeout(() => {
      resizeTimeout = null;
      el.classList.remove("resizing");
    }, 150);
  }, 100);

  onMounted(() => window.addEventListener("resize", windowsResize));
  onBeforeUnmount(() => {
    window.removeEventListener("resize", windowsResize);
    if (resizeTimeout) {
      clearTimeout(resizeTimeout);
      resizeTimeout = null;
    }
  });
  return { numColumns, itemStyles };
}
