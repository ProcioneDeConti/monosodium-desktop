import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RefreshCw, TriangleAlert } from "lucide-react";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { listen } from "@tauri-apps/api/event";
import { AppShell } from "./components/shell/AppShell";
import { TabBar, type SearchTab } from "./components/shell/TabBar";
import { PostGrid } from "./components/PostGrid/PostGrid";
import { MascotLayer } from "./components/Mascot/MascotLayer";
import { getCurrent as getCurrentDeepLinks, onOpenUrl } from "@tauri-apps/plugin-deep-link";
import { openUrl } from "@tauri-apps/plugin-opener";
import { parseSiteUrl, unwrapDeepLink } from "./lib/deepLink";
import { useMascotTriggers } from "./components/Mascot/useMascotTriggers";
import { mascotReact } from "./state/mascotStore";
import { LINGER_VIEW_MS } from "./lib/mascot";
import { SelectionBar } from "./components/PostGrid/SelectionBar";
import { SetPickerDialog } from "./components/Sets/SetPickerDialog";
import { PostViewer } from "./components/PostViewer/PostViewer";
import { SettingsPanel } from "./components/Settings/SettingsPanel";
import { ProfilePanel } from "./components/Profile/ProfilePanel";
import { SavedSearchesPanel } from "./components/SavedSearches/SavedSearchesPanel";
import { GamesPanel, resumeGameOnReturn } from "./components/Games/GamesPanel";
import { shareWithGus } from "./lib/gusShare";
import { MessagesPanel } from "./components/Messages/MessagesPanel";
import { UploadPanel } from "./components/Upload/UploadPanel";
import { ForumPanel } from "./components/Forum/ForumPanel";
import { PoolPanel } from "./components/Pool/PoolPanel";
import { PopularPanel } from "./components/Popular/PopularPanel";
import { RecoveredPanel } from "./components/Recovery/RecoveredPanel";
import { ForYouPanel } from "./components/ForYou/ForYouPanel";
import { ArtistPanel } from "./components/Artist/ArtistPanel";
import { WikiPanel } from "./components/Wiki/WikiPanel";
import { SetsPanel } from "./components/Sets/SetsPanel";
import { CollectionsPanel } from "./components/Collections/CollectionsPanel";
import { CollectionPicker } from "./components/Collections/CollectionPicker";
import { CollectionPickerDialog } from "./components/Collections/CollectionPickerDialog";
import { DownloadsPanel } from "./components/Downloads/DownloadsPanel";
import { RecoveryQueuePanel } from "./components/Recovery/RecoveryQueuePanel";
import { recoverablePosts, useRecoveryQueueStore } from "./state/recoveryQueueStore";
import { useRecoveredStore } from "./state/recoveredStore";
import { KeyboardCheatsheet } from "./components/KeyboardCheatsheet";
import { HelpPanel } from "./components/Help/HelpPanel";
import { DashboardPanel } from "./components/Dashboard/DashboardPanel";
import { AboutPanel } from "./components/About/AboutPanel";
import { SearchBuilder } from "./components/Search/SearchBuilder";
import { IdListImportDialog } from "./components/Search/IdListImportDialog";
import { ReverseSearchPanel } from "./components/ReverseSearch/ReverseSearchPanel";
import { EulaScreen } from "./components/Eula/EulaScreen";
import { UnlockScreen } from "./components/Vault/UnlockScreen";
import { Button } from "./components/ui/Button";
import { Spinner } from "./components/ui/Spinner";
import { EmptyState } from "./components/ui/EmptyState";
import { Mascot } from "./components/ui/Mascot";
import { focusManager, useQueryClient } from "@tanstack/react-query";
import { usePostsQuery } from "./queries/usePostsQuery";
import { usePostMutations } from "./queries/usePostMutations";
import { removePostsFromCache } from "./queries/postCache";
import { useUserProfileQuery } from "./queries/useUserProfileQuery";
import { e621Api } from "./api/client";
import { loadSettings, useSettingsStore } from "./state/settingsStore";
import { loadAllAccounts, useAccountStore } from "./state/accountStore";
import { loadSavedSearches } from "./state/savedSearchesStore";
import { loadCollections } from "./state/collectionsStore";
import { loadWallpaperSettings } from "./state/wallpaperStore";
import { useWallpaperRotation } from "./lib/wallpaperRotation";
import { loadSearchHistory, useSearchHistoryStore } from "./state/searchHistoryStore";
import { flushSeen, loadSeen, useSeenIds, useSeenStore } from "./state/seenStore";
import { loadFavoritesAnalysisCache } from "./state/favoritesAnalysisCache";
import { loadTasteProfiles } from "./state/tasteProfileStore";
import { loadStats, flushStats, useStatsStore } from "./state/statsStore";
import { startUsageSession } from "./lib/usageSession";
import { useApiMetricsFold } from "./queries/useApiMetricsFold";
import { useSaucenaoStore } from "./state/saucenaoStore";
import { useShlinkStore } from "./state/shlinkStore";
import { parseBlacklist, visiblePosts } from "./lib/blacklist";
import { addToBlacklist, autoSyncAllBlacklists, autoSyncBlacklist } from "./state/blacklistSync";
import { isOwnFavoritesView, normalizeQuery, withRandomOrder } from "./lib/searchQuery";
import { useDownloadsStore } from "./state/downloadsStore";
import { useFullscreen } from "./lib/useFullscreen";
import { hexToRgbTriplet } from "./lib/color";
import { applyMotion, applyPalette, applyTheme } from "./lib/theme";
import { cacheTagCategory } from "./lib/tagCategoryCache";
import { CURRENT_EULA_HASH } from "./lib/eula";
import { notify } from "./lib/notifications";
import { useGusPings } from "./lib/gusPings";
import { errorMessage } from "./lib/errors";
import { categorizedTags, type Post } from "./models/post";

// The app has no router - every "screen" is a full-screen overlay (viewer, profile, pool,
// messages, forum, settings, saved searches) toggled by a field here, layered over the search
// grid. `NavState` is a snapshot of that whole top-level view; App keeps a stack of them so a
// single Back control can step back through everything, browser-style - including restoring the
// previous search when a tag action or a profile shortcut swapped it out.
interface NavState {
  activeQuery: string;
  viewerIndex: number | null;
  slideshowActive: boolean;
  settingsOpen: boolean;
  profileTarget: number | "me" | null;
  savedSearchesOpen: boolean;
  gamesOpen: boolean;
  messagesOpen: boolean;
  uploadOpen: boolean;
  forumOpen: boolean;
  poolTarget: number | null;
  popularOpen: boolean;
  recoveredOpen: boolean;
  /** "me" or a username/id - see ForYouPanel. */
  forYouTarget: string | null;
  artistTarget: string | null;
  wikiTarget: string | null;
  setsOpen: boolean;
  collectionsOpen: boolean;
  downloadsOpen: boolean;
  dashboardOpen: boolean;
}

const INITIAL_NAV: NavState = {
  activeQuery: "",
  viewerIndex: null,
  slideshowActive: false,
  settingsOpen: false,
  profileTarget: null,
  savedSearchesOpen: false,
  gamesOpen: false,
  messagesOpen: false,
  uploadOpen: false,
  forumOpen: false,
  poolTarget: null,
  popularOpen: false,
  recoveredOpen: false,
  forYouTarget: null,
  artistTarget: null,
  wikiTarget: null,
  setsOpen: false,
  collectionsOpen: false,
  downloadsOpen: false,
  dashboardOpen: false,
};

const MAX_NAV_HISTORY = 50;
/** Pages "Hide seen posts" will auto-skip per search when a whole page is already seen. */
const MAX_SEEN_HOPS = 5;

function App() {
  const [booted, setBooted] = useState(false);
  useWallpaperRotation(booted);
  // null = still checking; true = password protection is on and not yet unlocked this session
  // (see src-tauri/src/vault.rs) - the boot effect below waits for this to become false before
  // touching settingsStore/savedSearchesStore, since their encrypted files aren't readable yet.
  const [vaultLocked, setVaultLocked] = useState<boolean | null>(null);
  const [nav, setNav] = useState<NavState>(INITIAL_NAV);
  const [navHistory, setNavHistory] = useState<NavState[]>([]);
  const [droppedImagePath, setDroppedImagePath] = useState<string | null>(null);
  // While the uploader is open, a dropped file goes to it instead of reverse image search.
  const [uploadDropPath, setUploadDropPath] = useState<string | null>(null);
  const uploadOpenRef = useRef(false);
  const saucenaoApiKey = useSaucenaoStore((s) => s.apiKey);

  // Refs mirror the latest nav/history so the navigate/goBack callbacks stay identity-stable
  // (the same "ref as render memory" pattern PostGrid uses) instead of taking `nav` as a dep.
  const navRef = useRef(nav);
  navRef.current = nav;
  const navHistoryRef = useRef(navHistory);
  navHistoryRef.current = navHistory;

  // Move to a new screen, pushing the current one onto the back stack.
  const navigate = useCallback((patch: Partial<NavState>) => {
    setNavHistory((h) => [...h, navRef.current].slice(-MAX_NAV_HISTORY));
    setNav({ ...navRef.current, ...patch });
  }, []);

  // Change the current screen in place, without a back-stack entry - e.g. paging the viewer with
  // the arrow keys shouldn't cost one Back press per post.
  const replaceNav = useCallback((patch: Partial<NavState>) => {
    setNav({ ...navRef.current, ...patch });
  }, []);

  const canGoBack = navHistory.length > 0;
  const goBack = useCallback(() => {
    const h = navHistoryRef.current;
    if (h.length === 0) {
      // Shouldn't happen (every overlay opens via `navigate`), but never leave an overlay with
      // no way out: fall back to a bare grid on the current search.
      setNav((n) => ({ ...INITIAL_NAV, activeQuery: n.activeQuery }));
      return;
    }
    setNav(h[h.length - 1]);
    setNavHistory(h.slice(0, -1));
  }, []);

  const {
    activeQuery,
    viewerIndex,
    slideshowActive,
    settingsOpen,
    profileTarget,
    savedSearchesOpen,
    gamesOpen,
    messagesOpen,
    uploadOpen,
    forumOpen,
    poolTarget,
    popularOpen,
    recoveredOpen,
    forYouTarget,
    artistTarget,
    wikiTarget,
    setsOpen,
    collectionsOpen,
    downloadsOpen,
    dashboardOpen,
  } = nav;
  uploadOpenRef.current = uploadOpen;

  useEffect(() => {
    void e621Api.getVaultStatus().then((status) => setVaultLocked(status.locked));
  }, []);

  // F11 toggles OS fullscreen from anywhere (most useful for the viewer/slideshow).
  const { toggle: toggleFullscreen } = useFullscreen();
  const [cheatsheetOpen, setCheatsheetOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [idListOpen, setIdListOpen] = useState(false);
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "F11") {
        e.preventDefault();
        void toggleFullscreen();
        return;
      }
      if (e.key === "?") {
        const t = e.target;
        const editing =
          t instanceof HTMLInputElement ||
          t instanceof HTMLTextAreaElement ||
          (t instanceof HTMLElement && t.isContentEditable);
        if (!editing) {
          e.preventDefault();
          setCheatsheetOpen((v) => !v);
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggleFullscreen]);

  // Global "back" affordances beyond the header button (which the full-screen overlays cover):
  // Alt+Left, the mouse's dedicated back button, and Backspace when not typing into a field.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const editing =
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        (e.target instanceof HTMLElement && e.target.isContentEditable);
      if ((e.altKey && e.key === "ArrowLeft") || (e.key === "Backspace" && !editing)) {
        e.preventDefault();
        goBack();
      }
    }
    function onMouseUp(e: MouseEvent) {
      if (e.button === 3) {
        e.preventDefault();
        goBack();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, [goBack]);

  useEffect(() => {
    if (vaultLocked !== false) return;
    Promise.all([
      loadSettings(),
      loadAllAccounts(),
      loadSavedSearches(),
      loadCollections(),
      loadSearchHistory(),
      loadSeen(),
      loadStats(),
      loadFavoritesAnalysisCache(),
      loadTasteProfiles(),
      useSaucenaoStore.getState().load(),
      useShlinkStore.getState().load(),
      loadWallpaperSettings(),
    ]).finally(() => {
      setBooted(true);
      startUsageSession();
      // Pick up lines added on other clients (the Android app) since last launch - every signed-in
      // site, since each has its own list.
      autoSyncAllBlacklists();
    });
  }, [vaultLocked]);

  // A restored backup can carry a Shlink config (backend-only secret, spliced in by backup.rs).
  useEffect(() => {
    const unlisten = listen("source-secrets-restored", () => void useShlinkStore.getState().load());
    return () => void unlisten.then((f) => f());
  }, []);

  // Force a stats write when the window is hidden (tray / minimise) so a later kill doesn't lose
  // the tail; usageSession.ts handles beforeunload + the periodic flush itself.
  useEffect(() => {
    function onHide() {
      if (document.visibilityState === "hidden") {
        void flushStats();
        void flushSeen();
      }
    }
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, []);

  // Hiding to the tray doesn't reliably fire `visibilitychange` in WebView2, so the backend
  // emits its own event (lib.rs). Telling TanStack's focusManager the app is unfocused pauses
  // every `refetchInterval` poll (health dot, unread-dmail badge) while hidden; restoring hands
  // focus tracking back to the browser default, which also triggers a catch-up refetch.
  useEffect(() => {
    const unlisten = listen<boolean>("main-window-visibility", ({ payload: visible }) => {
      focusManager.setFocused(visible ? undefined : false);
      if (!visible) {
        void flushStats();
        void flushSeen();
      }
    });
    return () => void unlisten.then((f) => f());
  }, []);

  // Drag-and-drop reverse image search - Tauri's native drag-drop event hands over local file
  // system paths directly (unlike the browser's own HTML5 File API), so this never needs to read
  // file bytes in JS at all; src-tauri/src/saucenao.rs reads the file itself from that path.
  useEffect(() => {
    const unlisten = getCurrentWebview().onDragDropEvent((event) => {
      if (event.payload.type !== "drop") return;
      if (uploadOpenRef.current) {
        const media = event.payload.paths.find((p) => /\.(jpe?g|png|gif|webp|webm|mp4)$/i.test(p));
        if (media) setUploadDropPath(media);
        return;
      }
      const path = event.payload.paths.find((p) => /\.(jpe?g|png|gif|webp|bmp)$/i.test(p));
      if (path) setDroppedImagePath(path);
    });
    return () => void unlisten.then((f) => f());
  }, []);

  const site = useSettingsStore((s) => s.site);
  const blacklist = useSettingsStore((s) => s.blacklist);
  // Switching sites: refresh that site's list from its account (launch already synced them all).
  const syncedSite = useRef(site);
  useEffect(() => {
    if (syncedSite.current === site) return;
    syncedSite.current = site;
    autoSyncBlacklist(site);
  }, [site]);
  const blacklistDisabled = useSettingsStore((s) => s.blacklistDisabled);
  const setBlacklistDisabled = useSettingsStore((s) => s.setBlacklistDisabled);
  const thumbnailSizePx = useSettingsStore((s) => s.gridThumbnailSizePx);
  const gridMode = useSettingsStore((s) => s.gridMode);
  const seenMode = useSettingsStore((s) => s.seenMode);
  const setSeenMode = useSettingsStore((s) => s.setSeenMode);
  const seenIds = useSeenIds(site);
  const downloadDir = useSettingsStore((s) => s.downloadDir);
  const accentColor = useSettingsStore((s) => s.accentColor);
  const themeMode = useSettingsStore((s) => s.themeMode);
  const ratingTagFilter = useSettingsStore((s) => s.ratingTagFilter);
  const adultModeEnabled = useSettingsStore((s) => s.adultModeEnabled);
  const enabledRatings = useSettingsStore((s) => s.enabledRatings);
  const account = useAccountStore((s) => s.accounts[site]);
  const eulaAcceptedHash = useSettingsStore((s) => s.eulaAcceptedHash);
  const setEulaAccepted = useSettingsStore((s) => s.setEulaAccepted);
  const usageStatsEnabled = useSettingsStore((s) => s.usageStatsEnabled);

  // Fold the Rust backend's API call/byte counters into local usage stats (no-op when tracking
  // is off). Mounted once, here.
  useApiMetricsFold(booted && usageStatsEnabled);

  // Backs AppShell's Messages badge - shares its cache/query key with ProfilePanel's own-profile
  // fetch, just with polling turned on here so the badge stays current without opening Settings.
  const { data: ownProfile } = useUserProfileQuery(site, "me", !!account?.username, 60_000);
  const unreadMessageCount = ownProfile?.unread_dmail_count ?? 0;
  const forumUnread = ownProfile?.forum_notification_dot ?? false;

  useGusPings(booted);

  // Native notifications for new dmail/forum activity while the window is unfocused (e.g.
  // minimized to the tray) - see lib/notifications.ts.
  const prevUnreadMessageCount = useRef(unreadMessageCount);
  const prevForumUnread = useRef(forumUnread);
  useEffect(() => {
    if (unreadMessageCount > prevUnreadMessageCount.current) {
      void notify(
        "New message",
        unreadMessageCount === 1 ? "You have a new message." : `You have ${unreadMessageCount} unread messages.`,
      );
    }
    prevUnreadMessageCount.current = unreadMessageCount;
  }, [unreadMessageCount]);
  useEffect(() => {
    if (forumUnread && !prevForumUnread.current) {
      void notify("Forum activity", "There's new activity on a forum topic you've posted in.");
    }
    prevForumUnread.current = forumUnread;
  }, [forumUnread]);

  useEffect(() => {
    document.documentElement.style.setProperty("--accent", hexToRgbTriplet(accentColor));
  }, [accentColor]);

  // Re-applies whenever the mode changes and keeps a live listener for OS theme changes while
  // on "system" - see lib/theme.ts.
  useEffect(() => applyTheme(themeMode), [themeMode]);
  const palette = useSettingsStore((s) => s.palette);
  const motionMode = useSettingsStore((s) => s.motionMode);
  useEffect(() => applyPalette(palette), [palette]);
  useEffect(() => applyMotion(motionMode), [motionMode]);

  const blacklistEntries = useMemo(() => parseBlacklist(blacklist), [blacklist]);

  // `ratingTagFilter` itself is a stable function reference (defined once in the settings store)
  // that reads live state via `get()` when called - it never changes identity, so it can't be the
  // thing this memo invalidates on. `adultModeEnabled`/`enabledRatings` are the actual reactive
  // inputs that determine its output and have to be listed explicitly, or toggling a rating in
  // Settings silently keeps querying under the old filter until `activeQuery` happens to change
  // for an unrelated reason (e.g. a new search).
  const effectiveTags = useMemo(() => {
    const ratingFilter = ratingTagFilter();
    return [activeQuery, ratingFilter].filter(Boolean).join(" ").trim();
  }, [activeQuery, ratingTagFilter, adultModeEnabled, enabledRatings]);

  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
    isError,
    isFetchNextPageError,
    isRefetchError,
    error,
    refresh,
    isRefetching,
  } = usePostsQuery(site, effectiveTags, blacklistEntries, booted);


  // Flatten pages, de-duping by id. Numbered pagination for `order:random` (and any transient
  // overlap at a page boundary) can hand back a post that's already on screen; the grid keys
  // cells by `post.id`, so a duplicate would collide. Dropping repeats here keeps the grid and
  // the viewer's index mapping clean.
  const posts = useMemo(() => {
    const seen = new Set<number>();
    const out: Post[] = [];
    for (const page of data?.pages ?? []) {
      for (const p of page.posts) {
        if (!seen.has(p.id)) {
          seen.add(p.id);
          out.push(p);
        }
      }
    }
    return out;
  }, [data]);

  // Which fetched page each post arrived on (1-based) - drives the grid's page markers.
  const pageOfPost = useMemo(() => {
    const m = new Map<number, number>();
    (data?.pages ?? []).forEach((page, i) => {
      for (const p of page.posts) if (!m.has(p.id)) m.set(p.id, i + 1);
    });
    return m;
  }, [data]);

  // Opportunistically learns each loaded post's tag categories so SearchBar's committed-tag
  // chips can be category-colored like TagChip/the autocomplete dropdown already are, without a
  // dedicated lookup - see lib/tagCategoryCache.ts. Only walks posts appended since the last run
  // (the array only ever grows via pagination, or shrinks wholesale on refresh) rather than
  // re-scanning the entire accumulated list on every page.
  const cachedTagPostCount = useRef(0);
  useEffect(() => {
    if (posts.length < cachedTagPostCount.current) cachedTagPostCount.current = 0;
    for (let i = cachedTagPostCount.current; i < posts.length; i++) {
      for (const { name, category } of categorizedTags(posts[i])) cacheTagCategory(name, category);
    }
    cachedTagPostCount.current = posts.length;
  }, [posts]);

  // "Hide seen posts" filters against a snapshot taken when the search (or the mode) changes,
  // not the live set - otherwise the post you just opened would vanish from under the viewer and
  // shift every index after it. Posts seen during this search stay put until the next one.
  const hiddenSeenSnapshot = useMemo(
    () => (seenMode === "hide" ? new Set(useSeenStore.getState().seen[site]) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- effectiveTags re-snapshots per search
    [seenMode, site, effectiveTags],
  );
  const gridPosts = useMemo(
    () => (hiddenSeenSnapshot ? posts.filter((p) => !hiddenSeenSnapshot.has(p.id)) : posts),
    [posts, hiddenSeenSnapshot],
  );
  const shownPosts = useMemo(
    () => visiblePosts(gridPosts, blacklistEntries, blacklistDisabled),
    [gridPosts, blacklistEntries, blacklistDisabled],
  );

  // If every loaded post has been hidden as seen, pull the next page instead of showing an empty
  // grid - capped per search so an all-seen tag doesn't walk its whole history unattended.
  const seenHops = useRef(0);
  useEffect(() => {
    seenHops.current = 0;
  }, [site, effectiveTags, seenMode]);
  useEffect(() => {
    if (!hiddenSeenSnapshot || gridPosts.length > 0 || posts.length === 0) return;
    if (!hasNextPage || isFetchingNextPage || seenHops.current >= MAX_SEEN_HOPS) return;
    seenHops.current++;
    void fetchNextPage();
  }, [hiddenSeenSnapshot, gridPosts.length, posts.length, hasNextPage, isFetchingNextPage, fetchNextPage]);

  // --- Grid multi-select ---
  const [selectionActive, setSelectionActive] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(() => new Set());
  const [setPickerOpen, setSetPickerOpen] = useState(false);
  const [collectionPickerOpen, setCollectionPickerOpen] = useState(false);
  const [bulkAction, setBulkAction] = useState<
    { kind: "favorite" | "unfavorite"; done: number; total: number } | null
  >(null);
  const lastSelIndexRef = useRef<number | null>(null);
  const shownPostsRef = useRef(shownPosts);
  shownPostsRef.current = shownPosts;
  const { favorite: favoriteMutation, unfavorite: unfavoriteMutation } = usePostMutations(site);
  const queryClient = useQueryClient();
  const enqueueDownloads = useDownloadsStore((s) => s.enqueue);
  const downloadsPending = useDownloadsStore(
    (s) => s.jobs.filter((j) => j.status === "queued" || j.status === "active").length,
  );

  const handleSelectToggle = useCallback((post: Post, opts: { range: boolean }) => {
    setSelectionActive(true);
    const list = shownPostsRef.current;
    const idx = list.findIndex((p) => p.id === post.id);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (opts.range && lastSelIndexRef.current !== null && idx >= 0) {
        const a = Math.min(lastSelIndexRef.current, idx);
        const b = Math.max(lastSelIndexRef.current, idx);
        for (let i = a; i <= b; i++) next.add(list[i].id);
      } else if (next.has(post.id)) {
        next.delete(post.id);
      } else {
        next.add(post.id);
      }
      return next;
    });
    if (!opts.range) lastSelIndexRef.current = idx;
  }, []);

  const exitSelection = useCallback(() => {
    setSelectionActive(false);
    setSelectedIds(new Set());
    lastSelIndexRef.current = null;
    setBulkAction(null);
    setSetPickerOpen(false);
    setCollectionPickerOpen(false);
  }, []);

  // --- Search tabs ---
  // Lightweight layer over the single-search model: each tab remembers a query, switching one
  // just points the (one) grid at it. `nav.activeQuery` stays the single source of truth for the
  // search - a sync effect writes it back into whichever tab is active, so tag actions / Back /
  // shuffle all keep the active tab's stored query current. Tabs are session-only and are NOT in
  // the nav back-stack (Ctrl+W isn't undone by Back in a browser either).
  const [tabs, setTabs] = useState<SearchTab[]>(() => [{ id: "tab-0", query: "" }]);
  const [activeTabId, setActiveTabId] = useState("tab-0");
  const tabsRef = useRef(tabs);
  tabsRef.current = tabs;
  const activeTabIdRef = useRef(activeTabId);
  activeTabIdRef.current = activeTabId;

  useEffect(() => {
    setTabs((ts) => {
      const t = ts.find((x) => x.id === activeTabId);
      if (!t || t.query === activeQuery) return ts;
      return ts.map((x) => (x.id === activeTabId ? { ...x, query: activeQuery } : x));
    });
  }, [activeQuery, activeTabId]);

  const switchViewToQuery = useCallback(
    (query: string) => {
      // Per-tab nav history isn't modelled - switching tabs resets the back stack (Back within a
      // tab works until you switch away), which keeps the sync effect from writing a restored
      // *other*-tab query back into this tab.
      setNavHistory([]);
      replaceNav({ ...INITIAL_NAV, activeQuery: query });
      exitSelection();
    },
    [replaceNav, exitSelection],
  );

  const newTab = useCallback(() => {
    const id = `tab-${Date.now()}`;
    setTabs((ts) => [...ts, { id, query: "" }]);
    setActiveTabId(id);
    switchViewToQuery("");
  }, [switchViewToQuery]);

  const selectTab = useCallback(
    (id: string) => {
      if (id === activeTabIdRef.current) return;
      const t = tabsRef.current.find((x) => x.id === id);
      if (!t) return;
      setActiveTabId(id);
      switchViewToQuery(t.query);
    },
    [switchViewToQuery],
  );

  const closeTab = useCallback(
    (id: string) => {
      const cur = tabsRef.current;
      if (cur.length <= 1) return;
      const idx = cur.findIndex((x) => x.id === id);
      const next = cur.filter((x) => x.id !== id);
      setTabs(next);
      if (id === activeTabIdRef.current) {
        const neighbor = next[Math.min(idx, next.length - 1)];
        setActiveTabId(neighbor.id);
        switchViewToQuery(neighbor.query);
      }
    },
    [switchViewToQuery],
  );

  // Ctrl+T new tab, Ctrl+W close, Ctrl+Tab / Ctrl+Shift+Tab cycle, Ctrl+1..9 jump.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (!e.ctrlKey && !e.metaKey) return;
      if (e.key === "t") {
        e.preventDefault();
        newTab();
      } else if (e.key === "w") {
        e.preventDefault();
        closeTab(activeTabIdRef.current);
      } else if (e.key === "Tab") {
        e.preventDefault();
        const list = tabsRef.current;
        const i = list.findIndex((x) => x.id === activeTabIdRef.current);
        const nextI = (i + (e.shiftKey ? -1 : 1) + list.length) % list.length;
        selectTab(list[nextI].id);
      } else if (/^[1-9]$/.test(e.key)) {
        const target = tabsRef.current[Number(e.key) - 1];
        if (target) {
          e.preventDefault();
          selectTab(target.id);
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [newTab, closeTab, selectTab]);

  const selectedPosts = useMemo(
    () => shownPosts.filter((p) => selectedIds.has(p.id)),
    [shownPosts, selectedIds],
  );
  // Re-evaluated when a recovery lands (a recovered post stops counting).
  const recoveredForSite = useRecoveredStore((s) => s.bySite[site]);
  const recoverableSelected = useMemo(
    () => recoverablePosts(site, selectedPosts),
    [site, selectedPosts, recoveredForSite],
  );
  const enqueueRecovery = useRecoveryQueueStore((s) => s.enqueue);

  async function bulkFavorite() {
    const targets = selectedPosts.filter((p) => !p.is_favorited);
    if (targets.length === 0 || bulkAction) return;
    setBulkAction({ kind: "favorite", done: 0, total: targets.length });
    for (const p of targets) {
      try {
        await favoriteMutation.mutateAsync(p.id);
      } catch {
        /* skip a single failure - a bulk op shouldn't abort on one */
      }
      setBulkAction((s) => (s ? { ...s, done: s.done + 1 } : s));
    }
    setBulkAction(null);
  }

  async function bulkUnfavorite() {
    const targets = selectedPosts.filter((p) => p.is_favorited);
    if (targets.length === 0 || bulkAction) return;
    setBulkAction({ kind: "unfavorite", done: 0, total: targets.length });
    const removed: number[] = [];
    for (const p of targets) {
      try {
        await unfavoriteMutation.mutateAsync(p.id);
        removed.push(p.id);
      } catch {
        /* skip a single failure */
      }
      setBulkAction((s) => (s ? { ...s, done: s.done + 1 } : s));
    }
    setBulkAction(null);
    // On your own favourites view, prune the just-removed posts from the grid so it reads as a
    // cleanup; anywhere else the posts are still valid results, so leave them (heart just empties).
    if (removed.length > 0 && isOwnFavoritesView(activeQuery, account?.username)) {
      removePostsFromCache(queryClient, removed);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const id of removed) next.delete(id);
        return next;
      });
    }
  }

  // Blacklisting a tag the open post matches can shrink `shownPosts` out from under the viewer's
  // index. Clamp to the last still-visible post (or close the viewer when nothing's left) instead
  // of leaving `index` past the end - which rendered `shownPosts[index]` as undefined and blanked
  // the whole app. In place, so it doesn't add a bogus back-stack entry.
  useEffect(() => {
    if (viewerIndex !== null && viewerIndex >= shownPosts.length) {
      replaceNav({
        viewerIndex: shownPosts.length > 0 ? shownPosts.length - 1 : null,
        slideshowActive: shownPosts.length > 0 && slideshowActive,
      });
    }
  }, [viewerIndex, shownPosts.length, slideshowActive, replaceNav]);

  // Usage stats: record a post view whenever the viewer lands on a new post (open, arrow-key nav,
  // slideshow auto-advance) - dedupes consecutive repeats. Pool/Popular panels have their own
  // nested viewers and aren't covered here.
  const viewStart = useRef<{ id: number | null; at: number }>({ id: null, at: 0 });
  const lastViewedIdRef = useRef<number | null>(null);
  useEffect(() => {
    // Time spent on the previous post, measured only when the shown post actually changes (this
    // effect also re-runs when more pages load) - a long look gets a remark from Gus, held until
    // the viewer closes like every reaction fired under it.
    const currentId = viewerIndex === null ? null : (shownPosts[viewerIndex]?.id ?? null);
    if (currentId !== viewStart.current.id) {
      if (viewStart.current.id != null && Date.now() - viewStart.current.at >= LINGER_VIEW_MS) {
        mascotReact("lingered");
      }
      viewStart.current = { id: currentId, at: Date.now() };
    }
    if (viewerIndex === null) {
      lastViewedIdRef.current = null;
      return;
    }
    const post = shownPosts[viewerIndex];
    if (!post || post.id === lastViewedIdRef.current) return;
    lastViewedIdRef.current = post.id;
    useStatsStore.getState().recordPostView(post, site);
    if (seenMode !== "off") useSeenStore.getState().markSeen(site, post.id);
  }, [viewerIndex, shownPosts, site, seenMode]);

  // Usage stats: bank slideshow watch time when it stops (or the viewer closes while running).
  const slideshowStartRef = useRef<number | null>(null);
  useEffect(() => {
    const running = slideshowActive && viewerIndex !== null;
    if (running && slideshowStartRef.current === null) {
      slideshowStartRef.current = Date.now();
    } else if (!running && slideshowStartRef.current !== null) {
      useStatsStore.getState().recordSlideshow(Date.now() - slideshowStartRef.current);
      slideshowStartRef.current = null;
    }
  }, [slideshowActive, viewerIndex]);

  const anyOverlayOpen =
    viewerIndex !== null ||
    settingsOpen ||
    profileTarget !== null ||
    savedSearchesOpen ||
    gamesOpen ||
    messagesOpen ||
    uploadOpen ||
    forumOpen ||
    poolTarget !== null ||
    popularOpen ||
    recoveredOpen ||
    forYouTarget !== null ||
    artistTarget !== null ||
    wikiTarget !== null ||
    setsOpen ||
    collectionsOpen ||
    downloadsOpen ||
    dashboardOpen;

  // Escape leaves selection mode when it's the frontmost thing (no overlay, no set picker).
  useEffect(() => {
    if (!selectionActive) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !anyOverlayOpen && !setPickerOpen && !collectionPickerOpen)
        exitSelection();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectionActive, anyOverlayOpen, setPickerOpen, collectionPickerOpen, exitSelection]);

  // A new search is a fresh grid screen: it supersedes any open overlay/viewer, and becomes a
  // back-stack entry so a tag action or profile shortcut that triggers one can be undone.
  // Re-running the search that's *already* showing (nothing else open) just refetches instead -
  // so the Shuffle button, or re-submitting `order:random`, actually re-rolls the results (e621
  // re-randomises per request) rather than no-op'ing on an unchanged query key.
  function runNewSearch(query: string) {
    exitSelection();
    useSearchHistoryStore.getState().record(query);
    useStatsStore.getState().recordSearch(query, site);
    if (!anyOverlayOpen && normalizeQuery(query) === normalizeQuery(activeQuery)) {
      void refresh();
      return;
    }
    navigate({
      activeQuery: query,
      viewerIndex: null,
      slideshowActive: false,
      settingsOpen: false,
      profileTarget: null,
      savedSearchesOpen: false,
      gamesOpen: false,
      messagesOpen: false,
      uploadOpen: false,
      forumOpen: false,
      poolTarget: null,
      popularOpen: false,
      recoveredOpen: false,
      forYouTarget: null,
      artistTarget: null,
      wikiTarget: null,
      setsOpen: false,
      collectionsOpen: false,
      downloadsOpen: false,
      dashboardOpen: false,
    });
  }

  // --- monosodium:// deep links (browser extension -> app); see lib/deepLink.ts ---
  // A post link runs an `id:` search and opens the viewer once that single result lands. State
  // (with a nonce) rather than a ref so re-clicking the same link re-runs the open effect even
  // when the query and its cached data are unchanged.
  // `status:any` because e621 drops deleted posts from searches by default, even `id:` ones -
  // and links from SauceNAO often point at deleted posts (the viewer can recover those).
  const postLinkQuery = (id: number) => `id:${id} status:any`;
  const [pendingPost, setPendingPost] = useState<{ id: number; nonce: number } | null>(null);
  function openDeepLink(raw: string) {
    const url = unwrapDeepLink(raw);
    if (!url) return;
    const target = parseSiteUrl(url);
    if (!target) {
      // Not a page the app has - hand it back to the browser rather than swallow the click.
      if (/^https?:\/\//i.test(url)) void openUrl(url);
      return;
    }
    if (target.site !== site) useSettingsStore.getState().setSite(target.site);
    switch (target.kind) {
      case "post":
        setPendingPost({ id: target.id, nonce: Date.now() });
        runNewSearch(postLinkQuery(target.id));
        break;
      case "search":
        runNewSearch(target.query);
        break;
      case "pool":
        navigate({ poolTarget: target.id });
        break;
      case "user":
        navigate({ profileTarget: target.id });
        break;
      case "wiki":
        navigate({ wikiTarget: target.tag });
        break;
      case "artist":
        navigate({ artistTarget: target.tag });
        break;
      case "popular":
        navigate({ popularOpen: true });
        break;
    }
  }
  useEffect(() => {
    if (!pendingPost) return;
    // The user searched for something else before it landed - drop it so a later, unrelated
    // `id:` search doesn't pop the viewer open.
    if (activeQuery !== postLinkQuery(pendingPost.id)) {
      setPendingPost(null);
      return;
    }
    const i = shownPosts.findIndex((p) => p.id === pendingPost.id);
    if (i >= 0) {
      setPendingPost(null);
      navigate({ viewerIndex: i });
    } else if (!isLoading) {
      // Loaded but filtered out (blacklist / hide-seen / rating) or gone - leave the grid's own
      // empty state to explain it.
      setPendingPost(null);
    }
  }, [pendingPost, shownPosts, activeQuery, isLoading, navigate]);
  // The listener is registered once; route through a ref so it always sees current state.
  const openDeepLinkRef = useRef(openDeepLink);
  openDeepLinkRef.current = openDeepLink;
  // Links that arrive before the stores hydrate are queued: handling them earlier would compare
  // against the default site and record into (and persist over) the not-yet-loaded search history.
  const deepLinkQueue = useRef<string[]>([]);
  const bootedRef = useRef(booted);
  bootedRef.current = booted;
  function handleDeepLinks(urls: string[] | null | undefined) {
    urls?.forEach((u) => {
      if (!bootedRef.current) deepLinkQueue.current.push(u);
      else {
        try {
          openDeepLinkRef.current(u);
        } catch (e) {
          console.warn("deep link failed", u, e);
        }
      }
    });
  }
  const handleDeepLinksRef = useRef(handleDeepLinks);
  handleDeepLinksRef.current = handleDeepLinks;
  useEffect(() => {
    if (!booted || deepLinkQueue.current.length === 0) return;
    const queued = deepLinkQueue.current;
    deepLinkQueue.current = [];
    handleDeepLinksRef.current(queued);
  }, [booted]);
  useEffect(() => {
    let unlisten: (() => void) | undefined;
    let cancelled = false;
    // Cold start: the link that launched the app.
    void getCurrentDeepLinks().then((urls) => handleDeepLinksRef.current(urls), () => {});
    // Warm: links clicked while running (forwarded by single-instance).
    void onOpenUrl((urls) => handleDeepLinksRef.current(urls)).then((f) => {
      if (cancelled) f();
      else unlisten = f;
    });
    return () => {
      cancelled = true;
      unlisten?.();
    };
  }, []);

  function startSlideshow() {
    navigate({ viewerIndex: 0, slideshowActive: true });
  }

  // Stable so PostGrid's memoised cells don't all re-render whenever App re-renders for an
  // unrelated reason (a poll result, a settings tweak).
  const openViewerAt = useCallback((i: number) => navigate({ viewerIndex: i }), [navigate]);

  function addTagToBlacklist(tag: string) {
    addToBlacklist(tag);
    mascotReact("blacklistAdd");
  }

  function showBlacklisted(show: boolean) {
    setBlacklistDisabled(show);
    if (show) mascotReact("queasy");
  }

  // Password-protection gate (Settings > Encryption, src-tauri/src/vault.rs) - even earlier than
  // the EULA gate below, since settingsStore/savedSearchesStore can't be read at all until this
  // resolves. `null` (still checking vault_status) renders nothing rather than flashing the rest
  // of the app for a frame; that check is fast enough not to need its own spinner.
  // Mascot reactions to app/search state (components/Mascot/useMascotTriggers.ts). Down here so
  // tabs and the flattened post list are in scope - but above every early return (hook rules).
  useMascotTriggers({
    site,
    query: activeQuery,
    ownName: account?.username ?? null,
    searchKey: `${site}:${effectiveTags}`,
    loadedCount: posts.length,
    pageCount: data?.pages.length ?? 0,
    resultsSettled: !isLoading && !isFetchingNextPage && !hasNextPage,
    tabCount: tabs.length,
    unreadMessageCount,
    favoriteCount: ownProfile?.favorite_count ?? null,
    apiError: isError ? error : null,
  });

  if (vaultLocked === null) return null;
  if (vaultLocked) return <UnlockScreen onUnlocked={() => setVaultLocked(false)} />;

  // First-launch (and re-launch-after-a-EULA-text-change) gate - replaces the entire app, not
  // just its content area, matching the reference app's own EulaScreen/MainActivity wiring.
  // Waits for `booted` so a not-yet-hydrated store's default `null` hash doesn't flash the EULA
  // for a frame even for an already-agreed user.
  if (booted && eulaAcceptedHash !== CURRENT_EULA_HASH) {
    return <EulaScreen onAgree={() => setEulaAccepted(CURRENT_EULA_HASH)} />;
  }

  return (
    <AppShell
      activeQuery={activeQuery}
      canGoBack={canGoBack}
      onBack={goBack}
      onSearch={runNewSearch}
      onOpenSearchBuilder={() => setBuilderOpen(true)}
      onOpenIdList={() => setIdListOpen(true)}
      onOpenWiki={() => navigate({ wikiTarget: "" })}
      onOpenSettings={() => navigate({ settingsOpen: true })}
      onOpenCheatsheet={() => setCheatsheetOpen(true)}
      onOpenHelp={() => setHelpOpen(true)}
      onOpenDashboard={() => navigate({ dashboardOpen: true })}
      onOpenAbout={() => setAboutOpen(true)}
      onOpenFavorites={account?.username ? () => runNewSearch(`fav:${account.username}`) : null}
      onOpenDeletedFavorites={account?.username ? () => runNewSearch(`fav:${account.username} status:deleted`) : null}
      onOpenProfile={account?.username ? () => navigate({ profileTarget: "me" }) : null}
      onOpenMessages={account?.username ? () => navigate({ messagesOpen: true }) : null}
      onOpenUpload={site === "e621" && account?.username ? () => navigate({ uploadOpen: true }) : null}
      onOpenSets={account?.username ? () => navigate({ setsOpen: true }) : null}
      unreadMessageCount={unreadMessageCount}
      onOpenForum={() => navigate({ forumOpen: true })}
      forumUnread={forumUnread}
      onOpenPopular={() => navigate({ popularOpen: true })}
      onOpenRecovered={() => navigate({ recoveredOpen: true })}
      onOpenForYou={account?.username ? () => navigate({ forYouTarget: "me" }) : null}
      onOpenCollections={() => navigate({ collectionsOpen: true })}
      onOpenSavedSearches={() => navigate({ savedSearchesOpen: true })}
      onOpenGames={() => navigate({ gamesOpen: true })}
      onStartSlideshow={shownPosts.length > 0 ? startSlideshow : null}
      onRefresh={() => {
        mascotReact("refresh");
        void refresh();
      }}
      onShuffle={() => runNewSearch(withRandomOrder(activeQuery))}
      onToggleSelection={() => (selectionActive ? exitSelection() : setSelectionActive(true))}
      selectionActive={selectionActive}
      onOpenDownloads={() => navigate({ downloadsOpen: true })}
      downloadsPending={downloadsPending}
      onNewTab={newTab}
      blacklistActive={blacklistEntries.length > 0}
      blacklistDisabled={blacklistDisabled}
      onToggleBlacklistDisabled={showBlacklisted}
      seenMode={seenMode}
      onSeenModeChange={(mode) => {
        setSeenMode(mode);
        if (mode === "hide") mascotReact("peekaboo");
      }}
      accountAvatarId={ownProfile?.avatar_id ?? null}
      tabBar={
        tabs.length >= 2 ? (
          <TabBar
            tabs={tabs}
            activeTabId={activeTabId}
            onSelect={selectTab}
            onClose={closeTab}
            onNew={newTab}
          />
        ) : null
      }
      isRefreshing={isRefetching}
      isLoadingPosts={isLoading || isFetchingNextPage || isRefetching}
    >
      {!booted || isLoading ? (
        <div className="flex h-full flex-col items-center justify-center gap-3 text-sm">
          <Mascot size={104} />
          <span className="flex items-center gap-2 opacity-60">
            <Spinner size={15} />
            Loading posts…
          </span>
        </div>
      ) : isError && !data ? (
        // Only when nothing loaded at all. A failed load-more or refresh keeps the posts already
        // on screen (and your scroll position) - PostGrid shows a small retry banner instead.
        <EmptyState
          mascot="sad"
          icon={<TriangleAlert />}
          title="Couldn't load posts"
          hint={errorMessage(error)}
          action={
            <Button icon={<RefreshCw size={13} />} onClick={() => void refresh()}>
              Retry
            </Button>
          }
        />
      ) : (
        <div className="depth-recede flex h-full flex-col">
          {/* "Show blacklisted posts" moved into the View menu (AppShell). A caution stripe still
              marks any shown-but-blacklisted post so the state stays visible. */}
          <div className="relative flex-1 min-h-0">
            <PostGrid
              key={`${site}:${effectiveTags}`}
              site={site}
              posts={gridPosts}
              hiddenSeenCount={posts.length - gridPosts.length}
              dimIds={seenMode === "dim" ? seenIds : undefined}
              blacklistEntries={blacklistEntries}
              blacklistDisabled={blacklistDisabled}
              thumbnailSizePx={thumbnailSizePx}
              uniform={gridMode === "uniform"}
              isFetchingNextPage={isFetchingNextPage}
              hasNextPage={!!hasNextPage}
              onLoadMore={fetchNextPage}
              loadError={
                isFetchNextPageError
                  ? { message: "Couldn't load more posts", onRetry: () => void fetchNextPage() }
                  : isRefetchError
                    ? { message: "Couldn't refresh", onRetry: () => void refresh() }
                    : null
              }
              onPostClick={openViewerAt}
              scrollKey={`${site}:${effectiveTags}`}
              viewerIndex={viewerIndex}
              pageOfPost={pageOfPost}
              query={activeQuery}
              onSearch={runNewSearch}
              onShowBlacklisted={() => showBlacklisted(true)}
              selectionActive={selectionActive}
              selectedIds={selectedIds}
              onSelectToggle={handleSelectToggle}
            />
            <MascotLayer suppressed={selectionActive} />
            {selectionActive && (
              <SelectionBar
                count={selectedIds.size}
                total={shownPosts.length}
                canInteract={!!account?.username}
                favoritedCount={selectedPosts.filter((p) => p.is_favorited).length}
                progress={bulkAction}
                onSelectAll={() => setSelectedIds(new Set(shownPosts.map((p) => p.id)))}
                onClear={() => {
                  setSelectedIds(new Set());
                  lastSelIndexRef.current = null;
                }}
                onFavorite={() => void bulkFavorite()}
                onUnfavorite={() => void bulkUnfavorite()}
                onAddToSet={() => setSetPickerOpen(true)}
                onAddToCollection={() => setCollectionPickerOpen(true)}
                onDownload={() => {
                  enqueueDownloads(selectedPosts, downloadDir);
                  navigate({ downloadsOpen: true });
                }}
                recoverableCount={recoverableSelected.length}
                onRecoverDeleted={() => void enqueueRecovery(site, recoverableSelected)}
                onExit={exitSelection}
              />
            )}
          </div>
        </div>
      )}

      {viewerIndex !== null && (
        <PostViewer
          site={site}
          posts={shownPosts}
          index={viewerIndex}
          hasNextPage={!!hasNextPage}
          blacklistEntries={blacklistEntries}
          blacklistDisabled={blacklistDisabled}
          onIndexChange={(i) => replaceNav({ viewerIndex: i })}
          onLoadMore={fetchNextPage}
          onClose={goBack}
          onSearchTag={runNewSearch}
          onAddTagToSearch={(tag) => runNewSearch(`${activeQuery} ${tag}`.trim())}
          onExcludeTag={(tag) => runNewSearch(`${activeQuery} -${tag}`.trim())}
          onBlacklistTag={addTagToBlacklist}
          onOpenProfile={(id) => navigate({ profileTarget: id })}
          onOpenPool={(id) => navigate({ poolTarget: id })}
          onOpenArtist={(tag) => navigate({ artistTarget: tag })}
          onOpenWiki={(tag) => navigate({ wikiTarget: tag })}
          onShareWithGus={(post) => {
            shareWithGus(post);
            resumeGameOnReturn("gusChat");
            navigate({ gamesOpen: true });
          }}
          slideshowActive={slideshowActive}
          onToggleSlideshow={() => replaceNav({ slideshowActive: !slideshowActive })}
          extraToolbarActions={(post) => <CollectionPicker posts={[post]} />}
        />
      )}

      {settingsOpen && (
        <SettingsPanel
          onClose={goBack}
          onOpenProfile={() => navigate({ profileTarget: "me" })}
        />
      )}

      {profileTarget !== null && (
        <ProfilePanel
          site={site}
          userId={profileTarget}
          onClose={goBack}
          onSearch={runNewSearch}
          onSuggestFor={(name) => navigate({ forYouTarget: name })}
        />
      )}

      {savedSearchesOpen && (
        <SavedSearchesPanel
          currentQuery={activeQuery}
          onClose={goBack}
          onApply={runNewSearch}
        />
      )}

      {gamesOpen && (
        <GamesPanel
          site={site}
          onClose={goBack}
          onSearch={runNewSearch}
          onOpenPopular={() => navigate({ popularOpen: true })}
        />
      )}

      {uploadOpen && site === "e621" && (
        <UploadPanel
          site={site}
          droppedPath={uploadDropPath}
          onClose={() => {
            setUploadDropPath(null);
            goBack();
          }}
          onOpenPost={(id) => {
            setUploadDropPath(null);
            setPendingPost({ id, nonce: Date.now() });
            runNewSearch(`id:${id}`);
          }}
        />
      )}

      {messagesOpen && (
        <MessagesPanel
          site={site}
          onClose={goBack}
          onOpenProfile={(id) => navigate({ profileTarget: id })}
        />
      )}

      {forumOpen && (
        <ForumPanel
          site={site}
          onClose={goBack}
          onOpenSettings={() => navigate({ forumOpen: false, settingsOpen: true })}
          onOpenProfile={(id) => navigate({ profileTarget: id })}
        />
      )}

      {poolTarget !== null && (
        <PoolPanel
          site={site}
          poolId={poolTarget}
          onClose={goBack}
          onSearch={runNewSearch}
          onOpenProfile={(id) => navigate({ profileTarget: id })}
          onOpenArtist={(tag) => navigate({ artistTarget: tag })}
          onOpenWiki={(tag) => navigate({ wikiTarget: tag })}
        />
      )}

      {forYouTarget !== null && (
        <ForYouPanel
          key={forYouTarget}
          site={site}
          initialUser={forYouTarget}
          onClose={goBack}
          onSearch={runNewSearch}
          onOpenProfile={(id) => navigate({ profileTarget: id })}
          onOpenArtist={(tag) => navigate({ artistTarget: tag })}
          onOpenWiki={(tag) => navigate({ wikiTarget: tag })}
        />
      )}

      {popularOpen && (
        <PopularPanel
          site={site}
          onClose={goBack}
          onSearch={runNewSearch}
          onOpenProfile={(id) => navigate({ profileTarget: id })}
          onOpenArtist={(tag) => navigate({ artistTarget: tag })}
          onOpenWiki={(tag) => navigate({ wikiTarget: tag })}
        />
      )}

      {recoveredOpen && (
        <RecoveredPanel
          site={site}
          onClose={goBack}
          onSearch={runNewSearch}
          onOpenProfile={(id) => navigate({ profileTarget: id })}
          onOpenArtist={(tag) => navigate({ artistTarget: tag })}
          onOpenWiki={(tag) => navigate({ wikiTarget: tag })}
        />
      )}

      {artistTarget !== null && (
        <ArtistPanel
          site={site}
          name={artistTarget}
          onClose={goBack}
          onSearch={runNewSearch}
          onOpenProfile={(id) => navigate({ profileTarget: id })}
        />
      )}

      {wikiTarget !== null && (
        <WikiPanel site={site} initialTag={wikiTarget} onClose={goBack} onSearch={runNewSearch} />
      )}

      {setsOpen && (
        <SetsPanel
          site={site}
          onClose={goBack}
          onSearch={runNewSearch}
          onOpenProfile={(id) => navigate({ profileTarget: id })}
          onOpenArtist={(tag) => navigate({ artistTarget: tag })}
          onOpenWiki={(tag) => navigate({ wikiTarget: tag })}
        />
      )}

      {setPickerOpen && selectedPosts.length > 0 && account?.username && (
        <SetPickerDialog
          site={site}
          postIds={selectedPosts.map((p) => p.id)}
          onClose={() => setSetPickerOpen(false)}
        />
      )}

      {collectionPickerOpen && selectedPosts.length > 0 && (
        <CollectionPickerDialog
          posts={selectedPosts}
          onClose={() => setCollectionPickerOpen(false)}
        />
      )}

      {collectionsOpen && (
        <CollectionsPanel
          site={site}
          onClose={goBack}
          onSearch={runNewSearch}
          onOpenProfile={(id) => navigate({ profileTarget: id })}
          onOpenArtist={(tag) => navigate({ artistTarget: tag })}
          onOpenWiki={(tag) => navigate({ wikiTarget: tag })}
        />
      )}

      {downloadsOpen && <DownloadsPanel onClose={goBack} />}
      <RecoveryQueuePanel />

      {dashboardOpen && (
        <DashboardPanel site={site} onClose={goBack} onSearch={runNewSearch} />
      )}

      {cheatsheetOpen && <KeyboardCheatsheet onClose={() => setCheatsheetOpen(false)} />}

      {helpOpen && <HelpPanel onClose={() => setHelpOpen(false)} />}

      {aboutOpen && <AboutPanel onClose={() => setAboutOpen(false)} />}

      {builderOpen && (
        <SearchBuilder
          initialQuery={activeQuery}
          onClose={() => setBuilderOpen(false)}
          onApply={(q) => {
            setBuilderOpen(false);
            runNewSearch(q);
          }}
        />
      )}

      {idListOpen && (
        <IdListImportDialog
          onClose={() => setIdListOpen(false)}
          onSubmit={(q) => {
            setIdListOpen(false);
            runNewSearch(q);
          }}
        />
      )}

      {droppedImagePath && (
        <ReverseSearchPanel
          filePath={droppedImagePath}
          apiKey={saucenaoApiKey}
          onClose={() => setDroppedImagePath(null)}
          onOpenSettings={() => {
            setDroppedImagePath(null);
            navigate({ settingsOpen: true });
          }}
          onOpenSiteUrl={(url) => {
            // e621-family matches open in-app (SauceNAO links e621 as legacy /post/show/<id>);
            // other sources (FA, Pixiv...) still go to the browser.
            if (!parseSiteUrl(url)) return false;
            setDroppedImagePath(null);
            openDeepLink(url);
            return true;
          }}
        />
      )}
    </AppShell>
  );
}

export default App;
