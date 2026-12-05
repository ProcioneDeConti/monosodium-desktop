// Guards the TanStack Virtual behaviour PostGrid relies on (see its doc comment): with
// laneAssignmentMode "measured" and no measureElement, lanes are never cached per index, so a
// replaced list (refresh) re-packs from scratch while an appended page leaves earlier cells put.
import { expect, it } from "vitest";
import { Virtualizer } from "@tanstack/react-virtual";

function make(heights: number[], ids: number[]) {
  const opts = (h: number[], k: number[]) => ({
    count: h.length,
    getScrollElement: () => null,
    estimateSize: (i: number) => h[i],
    getItemKey: (i: number) => k[i],
    lanes: 3,
    laneAssignmentMode: "measured" as const,
    gap: 8,
    paddingStart: 12,
    scrollToFn: () => {},
    observeElementRect: () => {},
    observeElementOffset: () => {},
  });
  const v = new Virtualizer<Element, Element>(opts(heights, ids));
  return { v, set: (h: number[], k: number[]) => v.setOptions(opts(h, k)) };
}

/** Reference packing: shortest column, ties -> lowest column. */
function ref(heights: number[]) {
  const ends = [12, 12, 12].map(() => 12 - 8);
  return heights.map((h) => {
    let lane = 0;
    for (let l = 1; l < 3; l++) if (ends[l] < ends[lane]) lane = l;
    const start = ends[lane] + 8;
    ends[lane] = start + h;
    return { lane, start };
  });
}

it("packs into the shortest column and fully rebuilds on replacement", () => {
  const h1 = [100, 300, 200, 150, 50, 400, 120];
  const { v, set } = make(h1, h1.map((_, i) => 1000 - i));
  v.getTotalSize();
  const got = v.measurementsCache.map((m) => ({ lane: m.lane, start: m.start }));
  // First `lanes` items go to lanes 0..2 at the top; the rest shortest-column.
  expect(got.slice(0, 3)).toEqual([{ lane: 0, start: 12 }, { lane: 1, start: 12 }, { lane: 2, start: 12 }]);
  expect(got).toEqual(ref(h1));

  // "Refresh": two new posts on top, same length, different heights at every index.
  const h2 = [400, 60, 60, ...h1.slice(0, 4)];
  set(h2, [1002, 1001, 1000, 999, 998, 997, 996]);
  v.getTotalSize();
  const got2 = v.measurementsCache.map((m) => ({ lane: m.lane, start: m.start }));
  expect(got2).toEqual(ref(h2));

  // Append a page: prefix positions unchanged.
  const h3 = [...h2, 90, 90, 90];
  set(h3, [1002, 1001, 1000, 999, 998, 997, 996, 995, 994, 993]);
  v.getTotalSize();
  expect(v.measurementsCache.slice(0, h2.length).map((m) => ({ lane: m.lane, start: m.start }))).toEqual(got2);
});
