import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/notify/index.ts", () => ({
  notify: {
    showMultipleSelection: vi.fn(),
    hideMultipleSelection: vi.fn(),
  },
}));

import { state } from "./state.ts";
import { mutations } from "./mutations.ts";

describe("mobile multi-block range selection mutations", () => {
  beforeEach(() => {
    mutations.resetSelected();
  });

  it("tracks anchorIndex across long-press blocks and resets on exit", () => {
    // 1. Long-press on A (index 1): enter multiple selection, select 1, anchor = 1
    mutations.setMultiple(true);
    mutations.addSelected(1);
    mutations.setLastSelectedIndex(1);
    expect(state.multiple).toBe(true);
    expect(state.selected).toEqual([1]);
    expect(state.lastSelectedIndex).toBe(1);

    // 2. Long-press on B (index 4): range [1..4], anchor = 4
    mutations.addSelectedRange(state.lastSelectedIndex!, 4);
    mutations.setLastSelectedIndex(4);
    expect(state.selected).toEqual([1, 2, 3, 4]);
    expect(state.lastSelectedIndex).toBe(4);

    // 3. Single tap on C (index 8): add 8, anchor = 8
    mutations.addSelected(8);
    mutations.setLastSelectedIndex(8);
    expect(state.selected).toEqual([1, 2, 3, 4, 8]);
    expect(state.lastSelectedIndex).toBe(8);

    // 4. Long-press backward on D (index 6): add [6..8] keeping [1..4], anchor = 6
    mutations.addSelectedRange(state.lastSelectedIndex!, 6);
    mutations.setLastSelectedIndex(6);
    expect(state.selected).toEqual([1, 2, 3, 4, 8, 6, 7]);
    expect(state.lastSelectedIndex).toBe(6);

    // 5. Close selection mode: resets selected and anchorIndex
    mutations.resetSelected();
    expect(state.multiple).toBe(false);
    expect(state.selected).toEqual([]);
    expect(state.lastSelectedIndex).toBeNull();
  });

  it("resets anchorIndex when setMultiple(false) is called directly", () => {
    mutations.setMultiple(true);
    mutations.addSelected(3);
    mutations.setLastSelectedIndex(3);
    mutations.setMultiple(false);
    expect(state.lastSelectedIndex).toBeNull();
  });
});
