import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { ArrowUp, EyeOff, RefreshCw, SearchX, TriangleAlert } from "lucide-react";
import { EmptyState } from "../ui/EmptyState";
import { BlacklistedResultsHelp, NoResultsHelp } from "./NoResultsHelp";
import { mascotReact } from "../../state/mascotStore";
import { aspectRatio, isVideo, playableUrl, type Post } from "../../models/post";
import { setMorph, withViewTransition } from "../../lib/theme";

/** How long after the grid mounts newly mounted cells still get the entrance ripple. */
const ENTRANCE_WINDOW_MS = 400;
import type { Site } from "../../models/site";
import { PostThumbnail } from "./PostThumbnail";
import { isBlacklisted, visiblePosts, type BlacklistEntries } from "../../lib/blacklist";
import { usePostMutations } from "../../queries/usePostMutations";
import { useAccountStore } from "../../state/accountStore";
import { useSettingsStore } from "../../state/settingsStore";
import { useDownloadsStore } from "../../state/downloadsStore";

interface PostGridProps {
  site: Site;
  posts: Post[];
  /** Posts filtered out before reaching the grid by "Hide seen posts" (for the empty state). */
  hiddenSeenCount?: number;
  /** Already-viewed post ids to render dimmed; undefined = don't dim. */
  dimIds?: Set<number>;
  blacklistEntries: BlacklistEntries;
  blacklistDisabled: boolean;
  thumbnailSizePx: number;
  /** Uniform mode: every cell is a square crop, so the masonry packs into plain rows. */
  uniform?: boolean;
  isFetchingNextPage: boolean;
  hasNextPage: boolean;
  onLoadMore: () => void;
  /** A load-more or refresh failed while posts were already showing: a small retry banner. */
  loadError?: { message: string; onRetry: () => void } | null;
  onPostClick: (index: number) => void;
  /** Multi-select. When `selectionActive`, a thumbnail click toggles selection instead of
   *  opening the viewer; a ctrl/cmd/shift-click always toggles (and enters selection mode). */
  selectionActive?: boolean;
  selectedIds?: Set<number>;
  onSelectToggle?: (post: Post, opts: { range: boolean }) => void;
  /** Identifies this result list for scroll-position memory (survives remounts - tab switches,
   *  Back to an earlier search). */
  scrollKey?: string;
  /** The open viewer's index (null = closed). When the viewer closes, the grid moves its focus
   *  ring to the last-viewed post, scrolls it into view and briefly flashes it. */
  viewerIndex?: number | null;
  /** The user's search (without rating filters) - lets the no-results state suggest which term
   *  to drop. Omit, along with `onSearch`, for the plain empty state. */
  query?: string;
  onSearch?: (query: string) => void;
  /** Flips "Show blacklisted posts" on - offered when the blacklist hid every result. */
  onShowBlacklisted?: () => void;
  /** post id -> 1-based fetched page, for the "Page N" markers and floating page indicator. */
  pageOfPost?: Map<number, number>;
}

/** Last scroll offset per result list, for the session (module-level so it outlives the grid's
 *  remount-per-search `key`). */
const savedScrollTops = new Map<string, number>();
/** Show the jump-to-top button once scrolled this many viewport heights down. */
const JUMP_TOP_AFTER_SCREENS = 2;
const FLASH_MS = 1400;

const GUTTER_PX = 8;
/** Vertical padding above the first row / below the last, inside the scroll container. */
const PAD_Y_PX = 12;
/** Start fetching the next page once the rendered range is within this many rows of the end. */
const LOAD_AHEAD_ROWS = 4;

interface CellPos {
  top: number;
  left: number;
  height: number;
}

type RenderCell = (index: number, post: Post) => React.ReactNode;

/** Memoized per cell so scrolling (which re-renders the grid every frame the visible range moves)
 *  doesn't re-render every on-screen thumbnail - only cells whose post, index or renderer changed. */
const GridCell = memo(function GridCell({ index, post, render }: { index: number; post: Post; render: RenderCell }) {
  return <>{render(index, post)}</>;
});

/** A Pinterest-style masonry grid (variable-height cells sized from each post's own aspect
 *  ratio, packed into whichever column is currently shortest), matching the reference Android
 *  app's LazyVerticalStaggeredGrid look. Virtualized with TanStack Virtual's `lanes` (one lane per
 *  column) over this component's own bounded scroll container (the shell header stays fixed above
 *  it).
 *
 *  Every cell's height is known up front - `colWidth / aspectRatio(post)`, exactly what
 *  PostThumbnail's CSS `aspect-ratio` box resolves to - so nothing is ever measured from the DOM.
 *  With `laneAssignmentMode: "measured"` and no `measureElement`, the virtualizer never caches a
 *  lane per index either: the whole layout is a pure function of (posts, column width), rebuilt
 *  whenever `getItemKey`'s identity changes (it's memoized on exactly those inputs). That's the
 *  point of the swap from masonic, whose per-index position cache went stale whenever the list was
 *  replaced rather than appended to (a refresh with new uploads, a blacklist toggle). Appending a
 *  page rebuilds too, but the packing is deterministic, so cells already on screen don't move. */
export function PostGrid({
  site,
  posts,
  hiddenSeenCount = 0,
  dimIds,
  blacklistEntries,
  blacklistDisabled,
  thumbnailSizePx,
  uniform = false,
  isFetchingNextPage,
  hasNextPage,
  onLoadMore,
  loadError = null,
  onPostClick,
  selectionActive = false,
  selectedIds,
  onSelectToggle,
  scrollKey,
  viewerIndex = null,
  pageOfPost,
  query,
  onSearch,
  onShowBlacklisted,
}: PostGridProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  // Hover quick-actions on each thumbnail (favourite / upvote / download) - wired here rather
  // than threaded through every PostGrid caller. `mutate` and the store selectors are all
  // referentially stable, so the callbacks below stay stable and don't churn the grid's cells.
  const canInteract = useAccountStore((s) => s.isAuthenticated(site));
  const downloadDir = useSettingsStore((s) => s.downloadDir);
  const enqueueDownload = useDownloadsStore((s) => s.enqueue);
  const { vote, favorite, unfavorite } = usePostMutations(site);
  // `mutateAsync` (not `mutate`) so PostThumbnail can await the round trip and show an in-flight
  // spinner on the button - e621 can take a beat to respond. Still referentially stable.
  const onToggleFavorite = useCallback(
    (post: Post) =>
      post.is_favorited ? unfavorite.mutateAsync(post.id) : favorite.mutateAsync(post.id),
    [favorite.mutateAsync, unfavorite.mutateAsync],
  );
  const onUpvote = useCallback(
    (post: Post) => vote.mutateAsync({ postId: post.id, direction: 1 }),
    [vote.mutateAsync],
  );
  // Route thumbnail downloads through the shared queue (see state/downloadsStore.ts + the
  // Downloads panel). Resolves immediately - the thumbnail's own check just means "queued".
  const onDownload = useCallback(
    (post: Post) => {
      if (playableUrl(post)) enqueueDownload([post], downloadDir);
      return Promise.resolve();
    },
    [downloadDir, enqueueDownload],
  );
  const scrollRafPending = useRef(false);

  const [size, setSize] = useState({ width: 0, height: 0 });
  // Tracked here rather than read off the virtualizer: it only re-renders when the visible
  // *range* changes, but the page indicator / jump-to-top / end-of-results checks need the offset.
  const [scrollTop, setScrollTop] = useState(0);
  // Keyboard navigation: a focus ring you move with the arrows / h-j-k-l, Enter (or Space) to
  // open - or, in selection mode, to toggle-select. Only acts while the grid container holds
  // focus. `null` = no ring yet.
  const [focusIndex, setFocusIndex] = useState<number | null>(null);
  // Briefly pulsed cell after the viewer closes (see the viewer-close effect below).
  const [flashIndex, setFlashIndex] = useState<number | null>(null);
  // The focus index last scrolled into view (see the reveal effect below).
  const revealedIndex = useRef<number | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Coalesce scroll events to one state update per frame - the raw event can fire several times
  // between paints. The ripple-in only plays for the cells mounted with the first page, right
  // after this grid mounts (new search remounts it) - and never once the user has scrolled. Cells
  // mounted while scrolling must appear instantly: with the ripple, each sat invisible through its
  // stagger delay + fade, leaving cell/row-shaped gaps if you scrolled right after a load.
  const gridMountedAt = useRef(performance.now());
  const entranceOpen = useRef(true);

  const onScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    entranceOpen.current = false;
    if (scrollRafPending.current) return;
    scrollRafPending.current = true;
    requestAnimationFrame(() => {
      scrollRafPending.current = false;
      setScrollTop(el.scrollTop);
      if (scrollKey && !restoringRef.current) savedScrollTops.set(scrollKey, el.scrollTop);
    });
  }, [scrollKey]);

  // Restore the remembered offset on mount. The full content height is known as soon as the
  // container has a width, but that's a frame or two after mount - keep re-applying until it
  // sticks (or give up after ~half a second and leave the user wherever it got to).
  const restoringRef = useRef(false);
  useEffect(() => {
    const target = scrollKey ? savedScrollTops.get(scrollKey) : undefined;
    const el = containerRef.current;
    if (!el || !target) return;
    restoringRef.current = true;
    let frames = 0;
    let raf = 0;
    const step = () => {
      el.scrollTop = target;
      frames += 1;
      if ((Math.abs(el.scrollTop - target) < 2 && frames > 4) || frames > 30) {
        restoringRef.current = false;
        return;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      restoringRef.current = false;
    };
  }, [scrollKey]);

  const visible = useMemo(
    () => visiblePosts(posts, blacklistEntries, blacklistDisabled),
    [posts, blacklistEntries, blacklistDisabled],
  );

  // Jump back to the top when the list is replaced rather than appended to: it shrank (refresh
  // discarding every page but the first), or its first post changed (a refresh that brought in
  // new uploads usually comes back the *same* length, but pagination only ever appends, so a
  // different first post means a replacement). Otherwise you'd land on an arbitrary stretch of
  // the new list. Checked on the unfiltered `posts` only: a blacklist edit/toggle re-filters the
  // same posts and keeps your place instead (anchoring below). "Ref as previous-render memory",
  // compared synchronously in render.
  const prevPostsLength = useRef(posts.length);
  const prevFirstId = useRef(posts[0]?.id);
  const resetNonce = useRef(0);
  if (
    posts.length < prevPostsLength.current ||
    (prevFirstId.current !== undefined && posts[0]?.id !== prevFirstId.current)
  ) {
    resetNonce.current += 1;
  }
  prevPostsLength.current = posts.length;
  prevFirstId.current = posts[0]?.id;

  useLayoutEffect(() => {
    if (resetNonce.current > 0) containerRef.current?.scrollTo({ top: 0 });
  }, [resetNonce.current]);

  // Keep the focus ring and the close-flash on the same *post* when `visible` changes (a blacklist
  // edit re-filters, a page appends, a post is patched in place), not the same index - an index
  // would silently land on whichever post slid into that slot. If the post itself was hidden, the
  // one after it takes the slot. A replaced list (refresh) clears both.
  const focusIndexRef = useRef(focusIndex);
  focusIndexRef.current = focusIndex;
  const remapSeen = useRef({ visible, nonce: resetNonce.current });
  useLayoutEffect(() => {
    const prev = remapSeen.current;
    remapSeen.current = { visible, nonce: resetNonce.current };
    if (prev.visible === visible) return;
    const replaced = prev.nonce !== resetNonce.current;
    const newIndexOf = new Map(visible.map((p, i) => [p.id, i]));
    const remap = (i: number | null): number | null => {
      if (i == null || replaced || visible.length === 0) return null;
      const id = prev.visible[i]?.id;
      return (id == null ? undefined : newIndexOf.get(id)) ?? Math.min(i, visible.length - 1);
    };
    const f = focusIndexRef.current;
    const nf = remap(f);
    // Already on screen before -> still on screen after (the anchoring below keeps the viewport
    // on the same posts), so don't let the reveal effect treat the new index as a fresh move.
    if (revealedIndex.current === f) revealedIndex.current = nf;
    setFocusIndex(nf);
    setFlashIndex(remap);
  }, [visible]);

  // --- layout ---
  // Same column math masonic used: as many `thumbnailSizePx` columns as fit, then stretched to
  // fill the row exactly.
  const columns = Math.max(1, Math.floor((size.width + GUTTER_PX) / (thumbnailSizePx + GUTTER_PX)));
  const colWidth = Math.max(1, Math.floor((size.width - GUTTER_PX * (columns - 1)) / columns));

  const layout = useMemo(
    () => ({
      ids: visible.map((p) => p.id),
      heights: visible.map((p) => (uniform ? colWidth : colWidth / aspectRatio(p))),
    }),
    [visible, colWidth, uniform],
  );
  // Its identity is what tells the virtualizer to rebuild every position - see the doc comment.
  const getItemKey = useCallback((i: number) => layout.ids[i] ?? i, [layout]);
  const estimateSize = useCallback((i: number) => layout.heights[i] ?? colWidth, [layout, colWidth]);

  const virtualizer = useVirtualizer({
    count: visible.length,
    getScrollElement: () => containerRef.current,
    estimateSize,
    getItemKey,
    lanes: columns,
    laneAssignmentMode: "measured",
    gap: GUTTER_PX,
    paddingStart: PAD_Y_PX,
    paddingEnd: PAD_Y_PX,
    // Items each side of the viewport (the range is widened to whole rows). About one screen
    // each way covers a fast fling without popping, without keeping lots of thumbnail DOM resident.
    overscan: columns * Math.max(2, Math.ceil((size.height || 800) / colWidth)),
    enabled: size.width > 0,
  });
  const virtualItems = virtualizer.getVirtualItems();
  const totalSize = virtualizer.getTotalSize();
  // Populated by the two calls above; one entry per item, all known up front.
  const measurements = virtualizer.measurementsCache;

  const posOf = (index: number): CellPos | undefined => {
    const m = measurements[index];
    return m ? { top: m.start, left: m.lane * (colWidth + GUTTER_PX), height: m.size } : undefined;
  };

  // Scroll anchor: the topmost on-screen post and how far below the viewport top it sits, plus
  // the id list it was measured against. Whenever the grid re-flows without the list being
  // replaced - a blacklist edit or the show-blacklisted toggle (cells below the change shift), a
  // window resize, the thumbnail-size slider or the Masonry/Uniform switch (every cell moves) -
  // put the same post (or, if it was just hidden, the next one after it that's still shown) back
  // at the same spot. Without this the raw scroll offset is kept and lands you on an unrelated
  // stretch of the grid. Both effects are layout effects in this order, so the restore reads the
  // anchor from the previous commit and the new scrollTop is applied before paint.
  const anchorRef = useRef<{ ids: number[]; index: number; delta: number } | null>(null);
  const anchoredThisCommit = useRef(false);
  const anchorSeen = useRef({ nonce: resetNonce.current, colWidth, columns, uniform });
  useLayoutEffect(() => {
    const prev = anchorSeen.current;
    anchorSeen.current = { nonce: resetNonce.current, colWidth, columns, uniform };
    const a = anchorRef.current;
    const el = containerRef.current;
    // A replaced list jumps to the top instead (above).
    if (prev.nonce !== resetNonce.current || !a || !el || el.scrollTop <= 0) return;
    const geometryChanged =
      prev.colWidth !== colWidth || prev.columns !== columns || prev.uniform !== uniform;
    // Appending a page (or patching a post in place) never moves an already-placed cell - and
    // re-applying an anchor recorded a frame ago would tug back a fling in progress.
    if (!geometryChanged && a.ids.length <= layout.ids.length && a.ids.every((id, i) => layout.ids[i] === id)) {
      return;
    }
    const newIndexOf = new Map(layout.ids.map((id, i) => [id, i]));
    for (let i = a.index; i < a.ids.length; i++) {
      const j = newIndexOf.get(a.ids[i]);
      const m = j == null ? undefined : virtualizer.measurementsCache[j];
      if (!m) continue;
      const target = Math.max(0, m.start - a.delta);
      if (Math.abs(el.scrollTop - target) < 1) return;
      el.scrollTop = target;
      anchoredThisCommit.current = true;
      return;
    }
  }, [layout, columns, virtualizer]);

  useLayoutEffect(() => {
    // This commit's rendered range was computed for the pre-restore offset; the scroll event the
    // restore fires re-renders and records a fresh anchor.
    if (anchoredThisCommit.current) {
      anchoredThisCommit.current = false;
      return;
    }
    const el = containerRef.current;
    if (!el || virtualItems.length === 0) return;
    const top = el.scrollTop;
    let best: (typeof virtualItems)[number] | undefined;
    for (const v of virtualItems) {
      if (v.end > top && (!best || v.start < best.start)) best = v;
    }
    if (best) anchorRef.current = { ids: layout.ids, index: best.index, delta: best.start - top };
  });

  // Mascot "that's everything" - once per search, when the user has actually scrolled down to the
  // bottom of a result set with no further pages (a one-screen result doesn't count).
  const endReacted = useRef(false);
  useEffect(() => {
    const el = containerRef.current;
    if (endReacted.current || !el || hasNextPage || isFetchingNextPage || visible.length === 0) return;
    if (scrollTop <= 0 || el.scrollHeight - scrollTop - el.clientHeight > 200) return;
    endReacted.current = true;
    mascotReact("endOfResults");
  }, [scrollTop, hasNextPage, isFetchingNextPage, visible.length]);

  // Infinite scroll: fetch the next page once the rendered range gets near the end of the list.
  // A blacklist edit can hide every post loaded so far. With nothing rendered the check below
  // never fires, so pull one more page (whose fetch already hops past fully hidden raw pages)
  // before settling on the "all hidden by your blacklist" help. Once per grid, so a blacklist
  // that hides an entire tag can't walk its whole history unattended.
  const lastRendered = virtualItems.length ? virtualItems[virtualItems.length - 1].index : -1;
  const allHiddenLoads = useRef(0);
  useEffect(() => {
    if (!hasNextPage || isFetchingNextPage) return;
    if (visible.length === 0) {
      if (posts.length > 0 && allHiddenLoads.current < 1) {
        allHiddenLoads.current += 1;
        onLoadMore();
      }
      return;
    }
    if (lastRendered < 0) return;
    if (lastRendered >= visible.length - 1 - columns * LOAD_AHEAD_ROWS) onLoadMore();
  }, [lastRendered, visible.length, posts.length, columns, hasNextPage, isFetchingNextPage, onLoadMore]);

  // Opening a post morphs its thumbnail into the viewer (View Transitions - lib/theme.ts). Images
  // only: the viewer's morph target is ZoomableImage's preview placeholder, videos have none.
  const openPost = useCallback(
    (index: number, post: Post) => {
      const img =
        !isVideo(post) && post.file.url
          ? containerRef.current?.querySelector<HTMLElement>(`[data-post-thumb="${post.id}"] img`)
          : null;
      setMorph(img, true);
      withViewTransition(() => {
        onPostClick(index);
        setMorph(img, false);
      });
    },
    [onPostClick],
  );

  // Stable identity so GridCell's memo holds - a fresh render function every pass would
  // re-render every visible thumbnail on any parent state change (scroll included).
  const renderCell = useCallback<RenderCell>(
    (index, data) => {
      const blacklisted = blacklistDisabled && isBlacklisted(blacklistEntries, data);
      return (
        <PostThumbnail
          post={data}
          site={site}
          blacklisted={blacklisted}
          seen={!!dimIds?.has(data.id)}
          onClick={(e) => {
            if (onSelectToggle && (selectionActive || e.ctrlKey || e.metaKey || e.shiftKey)) {
              onSelectToggle(data, { range: e.shiftKey });
            } else {
              openPost(index, data);
            }
          }}
          // Ripple-in stagger for a fresh batch: ~one 30-post page spread over ~360ms.
          enterDelayMs={
            entranceOpen.current && performance.now() - gridMountedAt.current < ENTRANCE_WINDOW_MS
              ? (index % 30) * 12
              : null
          }
          canInteract={canInteract}
          onToggleFavorite={onToggleFavorite}
          onUpvote={onUpvote}
          onDownload={onDownload}
          selectionActive={selectionActive}
          selected={selectedIds?.has(data.id) ?? false}
          cellWidthPx={thumbnailSizePx}
          square={uniform}
        />
      );
    },
    [
      blacklistDisabled,
      blacklistEntries,
      openPost,
      canInteract,
      onToggleFavorite,
      onUpvote,
      onDownload,
      selectionActive,
      selectedIds,
      onSelectToggle,
      thumbnailSizePx,
      uniform,
      dimIds,
    ],
  );

  // --- keyboard navigation ---

  // Where a fresh focus ring starts: the first cell already on screen, not index 0 - seeding 0
  // makes the reveal effect below yank a scrolled grid back to the very top.
  const firstInView = useCallback((): number => {
    const el = containerRef.current;
    if (!el || visible.length === 0) return 0;
    const top = el.scrollTop;
    const bottom = top + el.clientHeight;
    for (const m of virtualizer.measurementsCache) {
      if (m.end > top && m.start < bottom) return Math.min(m.index, visible.length - 1);
    }
    return 0;
  }, [virtualizer, visible.length]);

  // Take keyboard focus on mount if nothing else holds it (e.g. right after a search submitted
  // from the search bar, which blurs itself), so arrows / h-j-k-l work without a click first.
  // No ring is seeded for this - it's not the user tabbing in.
  const quietFocus = useRef(false);
  useEffect(() => {
    const active = document.activeElement;
    if (active && active !== document.body) return;
    quietFocus.current = true;
    containerRef.current?.focus({ preventScroll: true });
    quietFocus.current = false;
  }, []);

  // Viewer closed -> land the focus ring on the post you were last looking at.
  const prevViewerIndex = useRef(viewerIndex);
  useEffect(() => {
    const prev = prevViewerIndex.current;
    prevViewerIndex.current = viewerIndex;
    if (prev == null || viewerIndex != null || prev >= visible.length) return;
    setFocusIndex(prev);
    setFlashIndex(prev);
    containerRef.current?.focus({ preventScroll: true });
  }, [viewerIndex, visible.length]);

  // Clear the flash after its pulse. Its own effect: the timer used to live in the viewer-close
  // effect above, whose cleanup also runs when `visible.length` changes - a page appending within
  // the 1.4s (likely right after the reveal scroll) cancelled it and left the pulse stuck on.
  useEffect(() => {
    if (flashIndex == null) return;
    const t = window.setTimeout(() => setFlashIndex(null), FLASH_MS);
    return () => window.clearTimeout(t);
  }, [flashIndex]);

  // Bring the focused cell into view - once per focus change, so a later user scroll isn't yanked
  // back to the ring. Every cell's position is known up front (even far past the rendered range,
  // e.g. after paging ahead in the viewer), so this is a single direct scroll. Re-runs when the
  // layout changes so a ring set before the container had a width still gets revealed.
  const focusPos = focusIndex != null ? posOf(focusIndex) : undefined;
  useEffect(() => {
    if (focusIndex == null || revealedIndex.current === focusIndex) return;
    const el = containerRef.current;
    if (!el || !focusPos) return;
    revealedIndex.current = focusIndex;
    const top = focusPos.top;
    const bottom = focusPos.top + focusPos.height;
    const pad = 14;
    if (top < el.scrollTop + pad) el.scrollTo({ top: Math.max(0, top - pad) });
    else if (bottom > el.scrollTop + el.clientHeight - pad)
      el.scrollTo({ top: bottom - el.clientHeight + pad });
    // focusPos is derived from focusIndex + the layout; its fields are the real inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusIndex, focusPos?.top, focusPos?.height]);

  const onGridKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      const move = (delta: number) =>
        setFocusIndex((cur) =>
          visible.length === 0
            ? null
            : cur == null
              ? firstInView()
              : Math.min(visible.length - 1, Math.max(0, cur + delta)),
        );
      switch (e.key) {
        case "ArrowRight":
        case "l":
          move(1);
          break;
        case "ArrowLeft":
        case "h":
          move(-1);
          break;
        case "ArrowDown":
        case "j":
          move(columns);
          break;
        case "ArrowUp":
        case "k":
          move(-columns);
          break;
        case "Home":
          setFocusIndex(visible.length ? 0 : null);
          break;
        case "End":
          setFocusIndex(visible.length ? visible.length - 1 : null);
          break;
        case "Enter":
        case " ": {
          const post = focusIndex != null ? visible[focusIndex] : undefined;
          if (!post) break;
          if (selectionActive && onSelectToggle) onSelectToggle(post, { range: e.shiftKey });
          else openPost(focusIndex!, post);
          break;
        }
        default:
          return;
      }
      e.preventDefault();
    },
    [visible, columns, focusIndex, selectionActive, onSelectToggle, openPost, firstInView],
  );

  // The container below must never conditionally unmount - the ResizeObserver that measures it
  // is attached once, on mount, and a ref pointing at a since-removed/replaced DOM node would
  // silently stop reporting size changes forever (this used to be a separate early `return` for
  // the empty state, which did exactly that: if that branch ever rendered - e.g. every result in
  // a search matches a tag you just blacklisted - the container came and went, size stuck at 0,
  // and the grid never rendered again even after posts became visible).
  const empty = visible.length === 0 && !isFetchingNextPage;
  // Distinguish "the search genuinely returned nothing" from "results came back but the blacklist
  // hid every one of them" - the fix for each is different.
  const allHiddenByBlacklist = empty && posts.length > 0;
  const allHiddenAsSeen = empty && posts.length === 0 && hiddenSeenCount > 0;

  const flashPos = flashIndex != null ? posOf(flashIndex) : undefined;

  // --- page markers ---
  // A masonry layout can't take a full-width divider without breaking column packing, so each
  // page boundary is marked with a pill on that page's first cell instead, plus a floating
  // "Page N" indicator for wherever the viewport currently is.
  const pageStarts = useMemo(() => {
    const out: { index: number; page: number }[] = [];
    if (!pageOfPost) return out;
    let last = 0;
    visible.forEach((p, i) => {
      const page = pageOfPost.get(p.id) ?? last;
      if (page > last) {
        if (page > 1) out.push({ index: i, page });
        last = page;
      }
    });
    return out;
  }, [visible, pageOfPost]);
  let currentPage = 1;
  const viewMid = scrollTop + size.height / 2;
  for (const { index, page } of pageStarts) {
    const pos = posOf(index);
    if (pos && pos.top <= viewMid) currentPage = page;
  }
  const showJumpTop = size.height > 0 && scrollTop > size.height * JUMP_TOP_AFTER_SCREENS;

  return (
    <div className="relative h-full">
    <div
      ref={containerRef}
      id="post-grid"
      onScroll={onScroll}
      onWheel={() => (revealedIndex.current = focusIndex)}
      onKeyDown={onGridKeyDown}
      // Seed the ring only when keyboard focus lands on the grid itself (Tab, or Escape out of
      // the search bar). The viewer-close effect above calls focus() right after its own
      // setFocusIndex(prev), before that commits - so on the first close after a search this
      // handler still saw `focusIndex == null` and queued a 0 that overrode `prev`, scrolling the
      // grid back to the top. The functional update keeps a ring set earlier in the same tick.
      onFocus={(e) => {
        if (e.target !== e.currentTarget || quietFocus.current || visible.length === 0) return;
        if (!e.currentTarget.matches(":focus-visible")) return;
        setFocusIndex((f) => f ?? firstInView());
      }}
      tabIndex={0}
      role="grid"
      aria-label="Post results"
      className="h-full overflow-y-auto px-3 focus:outline-none"
    >
      {empty ? (
        <div className="py-3">
          {allHiddenAsSeen ? (
            <EmptyState
              icon={<EyeOff />}
              title={`You've already seen all ${hiddenSeenCount} loaded post${hiddenSeenCount === 1 ? "" : "s"}`}
              hint={
                hasNextPage
                  ? "Scroll-skipping paused after a few pages. Turn off “Hide seen posts” in the View menu, or try a narrower search."
                  : "Nothing new here. Turn off “Hide seen posts” in the View menu to see them again."
              }
            />
          ) : allHiddenByBlacklist ? (
            <BlacklistedResultsHelp
              posts={posts}
              entries={blacklistEntries}
              onShowBlacklisted={onShowBlacklisted}
            />
          ) : query != null && onSearch ? (
            <NoResultsHelp site={site} query={query} onSearch={onSearch} />
          ) : (
            <EmptyState
              mascot="sad"
              icon={<SearchX />}
              title="No posts matched"
              hint="Try fewer tags, or more general ones. Check your spelling and any excluded (−) tags too."
            />
          )}
        </div>
      ) : (
        <div
          className="relative"
          style={{
            height: totalSize,
            // Skip hover hit-testing on cells sliding under the cursor mid-fling.
            pointerEvents: virtualizer.isScrolling ? "none" : undefined,
          }}
        >
          {size.width > 0 &&
            virtualItems.map((item) => {
              const post = visible[item.index];
              if (!post) return null;
              return (
                <div
                  key={item.key}
                  role="gridcell"
                  className="absolute"
                  style={{ top: item.start, left: item.lane * (colWidth + GUTTER_PX), width: colWidth }}
                >
                  <GridCell index={item.index} post={post} render={renderCell} />
                </div>
              );
            })}
          {focusPos && (
            <div
              className="pointer-events-none absolute z-[5] rounded-[var(--radius-md)] outline outline-2
                         outline-offset-2 outline-[rgb(var(--accent))]"
              style={{
                top: focusPos.top,
                left: focusPos.left,
                width: colWidth,
                height: focusPos.height,
              }}
            />
          )}
          {flashPos && (
            <div
              className="pointer-events-none absolute z-[5] animate-pulse rounded-[var(--radius-md)]
                         bg-[rgb(var(--accent))]/25"
              style={{
                top: flashPos.top,
                left: flashPos.left,
                width: colWidth,
                height: flashPos.height,
              }}
            />
          )}
          {pageStarts.map(({ index, page }) => {
            const pos = posOf(index);
            if (!pos) return null;
            return (
              <div
                key={page}
                className="pointer-events-none absolute z-[6] -translate-y-1/2 rounded-full bg-[rgb(var(--accent))]
                           px-2 py-0.5 text-[10px] font-semibold text-white shadow"
                style={{ top: pos.top, left: pos.left + 6 }}
              >
                Page {page}
              </div>
            );
          })}
        </div>
      )}
    </div>
    {!empty && !selectionActive && (showJumpTop || currentPage > 1) && (
      <div className="pointer-events-none absolute bottom-4 right-5 z-10 flex items-center gap-2">
        <span className="rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-medium text-white shadow-lg">
          Page {currentPage} · {visible.length} posts
        </span>
        {showJumpTop && (
          <button
            type="button"
            onClick={() => {
              containerRef.current?.scrollTo({ top: 0, behavior: "smooth" });
              mascotReact("rocket");
            }}
            title="Back to top"
            className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-full
                       bg-[rgb(var(--accent))] text-white shadow-lg hover:brightness-110"
          >
            <ArrowUp size={16} />
          </button>
        )}
      </div>
    )}
    {loadError && (
      <div
        role="alert"
        className="absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-full
                   bg-black/75 py-1 pl-3 pr-1 text-[11px] font-medium text-white shadow-lg"
      >
        <TriangleAlert size={13} className="text-amber-400" />
        {loadError.message}
        <button
          type="button"
          onClick={loadError.onRetry}
          className="flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 hover:bg-white/25"
        >
          <RefreshCw size={11} />
          Retry
        </button>
      </div>
    )}
    </div>
  );
}
