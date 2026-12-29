# Monosodium Desktop — progress log

Milestone, feature, and live-bugfix history for this project. Moved out of `CLAUDE.md` so it
is not loaded into every session. Read it for the "why" behind a feature or to check whether a
bug has been seen before.


- [x] **M1** Scaffold & toolchain (Rust installed via winget, Tauri+React+Vite+Tailwind v4, git
      initialized, Mica window backdrop)
- [x] **M2** Networking layer (Rust API commands, rate limiter, credentials, TS models/client)
- [x] **M3** Post grid + search (virtualized grid, tag autocomplete, keyset pagination,
      blacklist filtering + disable toggle, thumbnail resize) — verified against live e621 API
- [x] **M4** Post viewer (zoom/pan images, video player, vote/favorite, tag actions, info
      panel, keyboard nav ←/→/Esc) — verified live: open/navigate/data-fetch all confirmed
      working against the real API, including video autoplay and the tag chip action menu
- [x] **Tag chips redesign** TagsPanel/TagChip rebuilt as category-colored pills matching the
      Android app's TagChip exactly (see `lib/tagCategoryStyle.ts`), click opens a menu (Search
      / Add to search / Exclude / Add to blacklist) instead of the old hover-button list rows
- [x] **M5** Settings (account fields + credential save/load via `tauri-plugin-dialog` for the
      folder picker, ratings/adult-mode, blacklist editor with import/push, accent color,
      thumbnail size + video defaults) — compiles clean (`tsc`/`cargo check`), not yet run live
      (see memory: feedback_no_manual_app_testing - user tests it themselves now)
- [x] **M6** Favorites (no separate screen needed - e621 favorites are just `posts.json?tags=
      fav:<username>`, confirmed from the reference app's own FavoritesViewModel comment, so a
      "♥ Favorites" shell button just runs that as a normal search through the existing
      grid/viewer) + downloads (`downloads.rs`'s `download_post_file` fetches the same CDN URL
      the webview shows and saves it via a download button in the viewer header; defaults to
      Pictures/Videos/Monosodium Desktop, or the folder set in Settings)
- [x] **M7** Polish pass — site toggle already re-searched end-to-end for free (site is part of
      `usePostsQuery`'s query key); added a green/amber/red connection health dot on the site
      button (`queries/useHealthCheck.ts`, polls `health_check` every 60s), a Retry button on
      the error state, and a `/` shortcut to focus the search box from anywhere (skipped when
      already typing in an input/textarea/contenteditable)

**Phase 1 (core browsing) is complete and has passed one live human test pass** (see memory:
feedback_no_manual_app_testing - the user tests it themselves, not Claude).

- [x] **Visual refresh** Replaced every emoji/glyph icon (♥ ⚙ × ▲ ▼ ‹ › ⏸ ▶ 🔇 🔊 ↻ ⭳ ✓ 🔍 ⊘)
      with `lucide-react` across the shell, grid, viewer, tag chip menu, video player, search
      bar, and settings; introduced shared `components/ui/` chrome (`IconButton`, `Button`,
      `Section`) to de-duplicate the button/card treatment that had been hand-copied per file;
      added subtle entrance transitions on overlays and the tag-chip menu (`fade-in`/`scale-in`
      keyframes in `index.css`). The Mica-backdrop translucency constraint (`index.css`'s
      body/#root comment) is untouched - only already-opaque overlay layers got surface treatment.
- [x] **Tag color reconciliation** Deleted `lib/tagCategoryColors.ts`; `SearchBar`'s autocomplete
      now reads color from `tagCategoryStyle.ts` too, so the dropdown and the viewer's tag chips
      agree on every category.
- [x] **Phase 2: User Profiles** `ProfilePanel` (avatar, level badge, join date, stats, feedback,
      about/artist-info, Posts/Favorites shortcuts) for both the signed-in account (shell
      "Profile" button) and any post's uploader (`InfoPanel`'s new Uploader row). Backend reused
      the `get_current_user`/`get_user` commands and `UserProfile` model that already existed
      (only used by blacklist import/push before this) - extended the struct with the remaining
      public fields (`models.rs` + `models/user.ts`), no new Tauri commands needed.
- [x] **Masonry post grid** Replaced the even CSS-grid layout (`react-virtuoso`, square
      thumbnails) with a Pinterest-style virtualized masonry grid (`masonic`) - cells keep each
      post's real aspect ratio instead of being cropped to a square, packed into whichever
      column is shortest, matching the reference Android app's `LazyVerticalStaggeredGrid` look.
      **Live-verified**, including the resize-observer-driven re-layout on window resize and the
      thumbnail-size slider (the part that couldn't be checked with `tsc`/`cargo check` alone) -
      confirmed working, no further changes needed here.
- [x] **Site-aware title + welcome greeting** The shell's top-left label now shows the active
      site ("e621" / "e6AI", accent-colored) instead of a static string, matching the reference
      app's `SiteBadge` (the label's exact text later changed with the app's rename to Monosodium
      Desktop - see that entry near the end of this list; the site-aware behavior itself hasn't).
      Settings also greets you with a random "{greeting}," atop
      the panel, re-rolled every time it's opened - `lib/greetings.ts` ports the reference app's
      `res/raw/hello.txt` list (hello in ~90 languages, plus its two joke entries) verbatim; the
      signed-in username underneath is clickable, opening your own profile, mirroring the
      drawer's greeting header exactly.
- [x] **Grid info dock** `PostThumbnail`'s hover-only score/favorite overlay plus separate
      rating/video badges are replaced with the reference app's always-visible `InfoDock` bar
      (rating chip anchors the left edge, filetype the right, "Score: N" and a gold favorite
      star between - `lib/formatCount.ts` ports its K/M count formatting) and a single small
      movie-icon badge for any animated/video post, dropping the old duration text to match the
      reference app's simplified treatment exactly.
- [x] **Refresh button + title as home** A dedicated refresh `IconButton` next to the search bar
      calls `usePostsQuery`'s new `refresh()` (spins while `isRefetching`) instead of a plain
      `refetch()` - mirrors the reference app's pull-to-refresh by discarding every page beyond
      the first before refetching, rather than re-validating a potentially long scroll history;
      the error state's Retry button now uses the same `refresh()`. The shell's site-aware title
      is now a button that always calls `onSearch("")`, resetting to the default (tagless)
      search regardless of the current query - both live in `AppShell.tsx`/`App.tsx`. Also
      restored the video-duration text next to the movie-icon badge on animated/video thumbnails
      (`PostThumbnail.tsx`) alongside the icon, after the info-dock rework had dropped it.

      **Found and fixed live**: the refresh button initially blanked the whole app - `refresh()`
      shrinking the posts array (discarding all but page 1) crashed `masonic`, which assumes
      `items` only ever grows or gets wholesale-replaced, never shrinks out from under an
      existing positioner (see `PostGrid.tsx`'s `resetNonce` ref - a same-render length check,
      the same "ref as previous-render memory" pattern `usePositioner` itself uses internally -
      that resets the positioner and scrolls back to top whenever `visible.length` drops).

      **A second live-found bug** in the same pass: `App.tsx`'s `effectiveTags` memo depended on
      `ratingTagFilter` (a stable function reference from the settings store - it never changes
      identity, since it reads live state via `get()` internally rather than through its own
      changing props/args), not on the `adultModeEnabled`/`enabledRatings` values that function
      actually reads. Toggling a rating in Settings silently kept querying under the *old* filter
      until `activeQuery` happened to change for an unrelated reason - fixed by subscribing to
      those two values directly in `App.tsx` and adding them to the memo's deps. Worth remembering
      if another derived value ever wraps a store-provided function like this: the function
      reference is not a valid proxy for "the things it reads."
- [x] **Loading indicators** New `components/ui/Spinner.tsx` (used in App.tsx's/ProfilePanel's
      initial-load states) and `TopProgressBar.tsx` (a slim indeterminate bar under the shell
      header - `AppShell`'s new `isLoadingPosts` prop, true while the posts query is
      loading/refetching/paginating). `PostThumbnail` now shows a shimmer skeleton and fades its
      image in on load instead of popping in abruptly; `ZoomableImage` and `VideoPlayer` got the
      same treatment (a centered spinner until the full image/video is ready).

      **Found and fixed live - thumbnail flicker on scroll**: the shimmer/fade-in above initially
      replayed every time a thumbnail scrolled back into view, because `masonic` unmounts cells
      that scroll past its overscan window and remounts them on the way back, resetting the
      per-component `loaded` state each time even though the browser already had the image
      cached. Fixed with a module-level `Set` of already-loaded thumbnail URLs
      (`loadedThumbUrls` in `PostThumbnail.tsx`) that survives remounts, so a URL only ever
      shows the skeleton/fade the first time it's displayed.

      **A second live-found bug**: blacklisting a tag that every result in the current search
      matched, then re-enabling "Show blacklisted posts," left the grid permanently blank.
      `PostGrid`'s empty state was a separate early `return` that skipped rendering the
      scrollable container div entirely; the `ResizeObserver` that measures it is attached once,
      on mount, via an empty-deps effect, so if the container was ever absent when that effect
      ran (or got replaced by a new DOM node later), it silently stopped reporting size forever -
      width stuck at 0, and `{size.width > 0 && grid}` never rendered again even once posts
      became visible. Fixed by keeping the container permanently mounted and rendering the empty
      state *inside* it instead of replacing it.
- [x] **Category-colored search chips** SearchBar's committed-tag chips now use the same
      `tagCategoryStyle.ts` fill/text colors as TagChip and the autocomplete dropdown, instead of
      flat neutral pills - an excluded (`-tag`) chip keeps its category color but gets a red
      outline on top, rather than the color being replaced outright (matching how TagChip already
      layers its blacklist-match outline over the category fill). A committed tag is just a
      string with no category attached, unlike a suggestion or a post's own tags, so
      `lib/tagCategoryCache.ts` is a session-only best-effort `Map` populated opportunistically
      from data already being fetched (autocomplete suggestions in `SearchBar.tsx`, loaded posts'
      tags in `App.tsx`) - a tag neither source has seen yet just renders neutral. Meta search
      operators (`rating:`, `user:`, `order:`, ...) are deliberately excluded from lookup, since
      they aren't real tags and have no category.
- [x] **Phase 2: Saved Searches** `SavedSearchesPanel` + `state/savedSearchesStore.ts`, ported
      from the reference app's `SavedSearchStore`/`SavedSearchesScreen` field-for-field: e621 has
      no server-side saved-search feature, so entries (`{id, label, query, createdAt}`) are
      local-only, stored as one JSON array in their own `tauri-plugin-store` file. Create and
      delete only - no rename, no reorder, no duplicate-name check, no delete confirmation,
      matching the reference app exactly (see its `SavedSearch.kt`/`SavedSearchStore.kt` doc
      comments and `SavedSearchesViewModel`, which guard the same way: blank label or query is a
      silent no-op). Reachable from a new shell button (works with no account, unlike
      Favorites/Profile) next to Favorites.
- [x] **Fixed: meta search operators got silently replaced by a tag suggestion** Typing
      `score:>1500` (or any `rating:`/`id:`/`user:`/`order:`/... operator) triggered a live
      autocomplete fetch same as a plain tag, and pressing Enter auto-selected whatever e621
      loosely returned for that garbage query instead of using the literal typed text - so the
      search silently ran against the wrong tag entirely. `useTagAutocomplete` now skips fetching
      whenever the prefix contains `:` (e621 tags themselves never do), and `SearchBar`'s Enter
      handler double-checks the same thing against the live (non-debounced) draft, since the
      dropdown's suggestions lag the debounce by up to 200ms.
- [x] **The "cooter" easter egg** Ported from the reference app's `PostGridScreen.kt`/
      `EasterEggDialog` verbatim: typing "cooter" into the search bar (live, or as a finalized
      token - it can never become a real search chip) opens `EasterEggDialog.tsx`, showing
      `assets/egg.png` (copied from the reference app's `res/raw/egg.png`) over an infinitely
      scrolling ROYGBIV background (`.rainbow-scroll` in `index.css`, same stripe colors as the
      reference app's `RainbowStripeColors`) with the caption "Ah ah ah! You DID say the magic
      word". Typing a close-but-incomplete prefix (4+ characters, matching the reference app's
      thresholds) shows an "Almost there…" tease in place of the real autocomplete dropdown,
      without ever revealing the word itself.

- [x] **Slideshow** Desktop-only, no reference-app equivalent. `AppShell`'s new Play button opens
      a popover (interval seconds + fade/slide/zoom/none transition, defaults persisted in
      `settingsStore`) and starts `PostViewer` auto-advancing through the current search's visible
      posts from post 1. `PostViewer` also gets its own start/stop toggle (so slideshow mode can
      be entered from whatever post is already open, not just the beginning), a pause/resume
      (Space), live interval/transition controls, and a countdown progress bar, all in a bottom
      control bar shown only while active (`lib/slideshow.ts` has the shared constants/types).
      Media re-keys on `post.id` so the configured transition (new `slideshow-slide`/
      `slideshow-zoom`/`slideshow-countdown` keyframes in `index.css`, reusing the existing
      `fade-in`) replays every advance; running out of posts (and no more pages) auto-stops
      instead of idling on the last one. Live-tested by the user (confirmed 2026-10-12).
- [x] **Phase 2: Comments** View/post/vote on a post's comment thread, reached via a new
      Tags/Comments tab switcher above `TagsPanel` in `PostViewer`'s sidebar (comment count shown
      in the tab label from `post.comment_count`). Backend: `Comment`/`CreateCommentRequest`
      models plus `get_comments`/`create_comment`/`vote_comment` Tauri commands in
      `api.rs`/`models.rs`, the latter reusing the existing `VoteRequest`/`VoteResponse` shapes
      since e621 shares one voting controller across posts and comments. `useCommentsQuery.ts`
      does a single unpaginated fetch per post (matching the reference app's
      `PostActionsRepository.fetchComments` - posts rarely have enough comments to need cursor
      pagination) and drops `is_hidden` (moderator-hidden) comments client-side, same as there;
      `useCommentMutations.ts` patches that cache directly on post/vote (and bumps the shared post
      cache's `comment_count` after posting), mirroring `usePostMutations.ts`'s pattern.
      **Diverges from the reference app on purpose** (chosen over matching it exactly): comment
      voting exists here even though the reference app has none (e621's API supports it
      identically to post votes); the input is proactively disabled with a "Sign in (Settings) to
      comment" tooltip when signed out, matching this app's own vote/favorite-button convention,
      rather than the reference app's laissez-faire "always show it, fail server-side" approach.
      Live-tested by the user (confirmed 2026-10-12).
- [x] **Phase 2: Comments, round 2 - DText, edit/delete/reply/report, avatars** Closes out every
      simplification the first Comments pass above left open.
      - **DText app-wide**: `lib/dtext.ts` is a from-scratch TS port of the reference app's
        `data/dtext/DText.kt` parser (same AST shape: blocks of paragraph/heading/code/quote/list,
        each holding spoiler-delimited segments of inline text/styled/link/mention nodes) and
        deliberately matches its documented scope, not full DText - no tables, `[color]`, or
        `>>123` post references (`[section]` was later added on top of that scope - see the
        Dmail/messages entry below). `components/ui/DText.tsx` renders the AST: nested
        `[quote]`, monospace `[code]`, `[list]`/`[*]`, tap-to-reveal `[spoiler]` (blurred until
        clicked), `[b]/[i]/[u]/[s]/[sup]/[sub]/[tn]`, named `"label":url` and `[[wiki]]` links
        (relative URLs resolved against `SITE_WEB_BASE_URL`) opened via `openUrl`, bare URLs, and
        styled (non-interactive, matching the reference app) `@mentions`. Now used app-wide, not
        just comments: `ProfilePanel`'s about/artist-info text, and a new Description section in
        `InfoPanel` for `post.description` (the reference app itself skips DText there - a
        deliberate improvement over it, not a divergence to flag as risky).
      - **Edit/delete**: `update_comment`/`delete_comment` Tauri commands (PATCH/DELETE
        `comments/:id.json`) - no prior art for these in the reference app (it has none), so the
        `{comment: {body}}` PATCH wrapping follows this API's own established convention
        (`CreateCommentRequest`) rather than a confirmed source. **Confidence caveat**: `update`'s
        success path assumes the PATCH response body is the updated `Comment` JSON, same as
        `create`/`vote`; if e621 actually returns an empty body, an edit that succeeded
        server-side would still show as a failure in the UI until the comments panel is reopened
        (a real signed-in edit is the way to confirm this one way or the other). Edit/delete only
        show for comments whose `creator_id` matches the signed-in account's own id (from
        `users/me.json`) - moderator-level permissions to edit/delete anyone's comment aren't
        modeled.
      - **Reply**: e621 comments have no server-side threading (confirmed: no `parent_id` in the
        reference app's model, and its own forum-reply feature is flat too), so this is a
        client-side DText `[quote]` insertion into the compose box (`{username} said:` + the
        original body), same convention the real e621 website's own "Reply" link uses - not a
        pattern that existed anywhere in the reference app already.
      - **Report**: `report_comment` posts to e621ng's shared ticket system
        (`tickets.json`, `{ticket: {disp_id, qtype: "comment", reason}}`). **Lowest-confidence
        piece of this pass** - the reference app has zero reporting code anywhere (grepped for
        "ticket", no matches), so this shape is inferred from the Danbooru-family API convention
        generally, not verified against this codebase or a live call. Worth a real report
        submission (or at least watching the network response) before trusting it.
      - **Avatars**: `queries/useAvatarUrl.ts`'s `useAvatarUrl` (site, avatarId → image url) is
        `ProfilePanel`'s original hook, extracted so it's shared; `useUserAvatarUrl` (site,
        userId) adds the first hop (`users/:id.json` → `avatar_id`) for comments, which only carry
        `creator_id`. Both hops are plain React Query hooks keyed by id, so - unlike the reference
        app's own bespoke `AvatarRepository` (a hand-rolled `ConcurrentHashMap` cache, two
        sequential per-user network calls with no batching) - repeat commenters and any user
        already viewed via `ProfilePanel` cost at most one round trip each, shared across every
        caller, for free from React Query's own cache. New `components/ui/Avatar.tsx` (circular,
        person-glyph fallback) replaces `ProfilePanel`'s inline avatar markup and is now shared
        with `CommentRow`. **Known simplification**: doesn't replicate the reference app's
        permanently-hidden-post safety check (it re-verifies an avatar's source post isn't a
        hidden post before showing its thumbnail) - a very old/deleted avatar could show a broken
        image here instead of silently falling back.
      - New `components/PostViewer/CommentRow.tsx` carries all of this per-comment (previously
        inlined in `CommentsPanel.tsx`): avatar, DText body or edit textarea, vote arrows, and
        reply/edit/delete/report controls, each gated the same way as the rest of this app's
        write actions (disabled + "Sign in (Settings) to …" tooltip when signed out).
      - Live-tested by the user (confirmed 2026-10-12).
- [x] **Phase 2: Dmail/messages** `MessagesPanel` (reached via a new shell Mail button, gated on
      being signed in same as Favorites/Profile) - inbox list, detail view, and compose (new or
      reply). Backend: `Dmail`/`CreateDmailRequest` models plus `get_dmails`/`get_dmail`/
      `create_dmail` Tauri commands in `api.rs`/`models.rs`; `unread_dmail_count`/`has_mail` were
      already on `UserProfile` (added earlier for Profile's own use, never surfaced in the UI
      until now) so no model changes were needed there. Inbox pagination reuses the same `b<id>`
      keyset-cursor convention as `usePostsQuery.ts`, without its blacklist-hop logic (an inbox
      has nothing to filter) - see `useDmailsQuery.ts`. **Diverges from the reference app on
      purpose**: the reference's `folder` query param (inbox vs. sent) exists in its API service
      but the app itself never actually passes a non-default value anywhere, so this port skips
      modeling `folder` at all rather than building a switch nobody asked for - same scope as
      what's actually reachable in the reference app, not a cut corner.
      - **Detail = read receipt**: e621 marks a dmail read as a side effect of `GET
        dmails/:id.json`, same as the reference app documents. `MessageDetail`'s effect patches
        the cached inbox row (`markDmailReadInCache`, mirroring `postCache.ts`'s
        `updatePostInCache` pattern) and invalidates the signed-in account's profile query, so
        both the inbox row and the shell's unread badge (`AppShell`'s new Mail button, sourced
        from `App.tsx`'s own `useUserProfileQuery(site, "me", ..., 60_000)` - the `60_000` is a
        new optional `refetchInterval` param on that hook, opt-in so it doesn't start polling
        ProfilePanel's/CommentsPanel's existing "me" lookups) update immediately instead of
        waiting for the next 60s poll.
      - **Reply**: like comments, e621 dmails have no server-side threading, so this is a
        prefilled compose (recipient locked, subject `Re: <original title>`) rather than a
        real reply - same convention `MessageComposeScreen`'s `toEditable` flag already
        establishes in the reference app, just ported field-for-field instead of invented here.
      - **Body renders as DText** (`components/ui/DText.tsx`, already shared by comments/
        profile text/post descriptions), reusing `useUserAvatarUrl` for the sender's avatar in
        both the inbox row (`DmailRow.tsx`) and detail view.
      - Live-tested by the user (confirmed 2026-10-12).
- [x] **Fixed live: `[section]` unsupported by DText, showing as literal brackets** Found via a
      real moderator feedback-record dmail (`TheGreatWolfgang created a neutral record for your
      account...`), which e621 wraps in `[section=Title]...[/section]` to quote the relevant Code
      of Conduct passage - the exact case the DText port's own scope note called out as
      unsupported (matching the reference app, which doesn't handle it either). Real dmails/
      feedback records use it often enough that the reference app's gap was worth closing here
      rather than porting it as-is: `lib/dtext.ts`'s `splitBlockTags` (renamed from
      `splitQuoteCode`, now generalized to a third region kind) recognizes `[section]`,
      `[section=Title]`, `[section,expanded]`, and `[section=Title,expanded]`, nests and depth-
      tracks the same way `[quote]` already did (just matched by tag *prefix* via a small
      `matchFrom` regex-search helper, since `[section]`'s opening form is variable-length unlike
      `[quote]`'s fixed string). `components/ui/DText.tsx`'s new `SectionBlock` renders it as a
      collapsible region - collapsed by default, or open if the source used `,expanded` -
      matching the click-to-reveal spirit `[spoiler]` already established here, with a
      chevron-icon toggle rather than the emoji-glyph one this app's own visual-refresh pass
      already moved away from elsewhere. (The same message's bare `* item` list lines, written
      without a `[list]` wrapper, render as plain paragraph text starting with a literal `*` -
      confirmed against the reference app's own `DText.kt`, which requires the same explicit
      `[list]` wrapper and treats a bare `*` line the same way, so that part is working as
      designed, not a second instance of this bug.)

- [x] **On-disk image cache management** `Settings > Cache` (`components/Settings/CacheSection.tsx`)
      shows current usage, a size-limit slider (100MB-4000MB step 50, or Unlimited - same bounds/
      slider-index scheme as the reference app's `ImageCacheLimits.kt`, see `lib/cacheLimits.ts`),
      and a Clear Cache button. **Architecturally different from the reference app on purpose**:
      the reference app's Coil disk cache is same-process and self-managed, so a `.clear()` call
      or an `ImageLoader` rebuild takes effect immediately. This app has no cache of its own -
      per the critical-constraint section above, every thumbnail/sample/full image/video loads
      directly in the webview, so what's actually being managed here is WebView2's own cache,
      owned by an external browser process (`msedgewebview2.exe`) that holds file locks on it for
      as long as the app runs. `src-tauri/src/cache.rs` handles this: `bootstrap()` runs at the
      very top of `run()`, before the webview (and so that locking process) exists - the only
      point a plain filesystem operation on the cache directory is safe. It pins WebView2's user
      data folder to a known path (`WEBVIEW2_USER_DATA_FOLDER`) so the cache is somewhere this
      module can find and measure it, applies a pending-clear marker file left by
      `request_cache_clear` (`fs::remove_dir_all`), and, if a limit was persisted by
      `set_cache_limit_mb`, passes `--disk-cache-size=<bytes>` via WebView2's own
      `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS` bootstrap env var (both are documented WebView2
      Runtime Loader env vars, not anything Tauri-specific). Net effect: both the size limit and
      Clear Cache take effect on the *next launch*, not live - the UI says so, and Clear Cache
      offers a one-click Restart Now (`tauri-plugin-process`'s `relaunch()`) rather than leaving
      the user to close and reopen the app manually. Live-tested by the user (confirmed 2026-10-12).
- [x] **Renamed to Monosodium Desktop** The app's branding - window title, package/crate names,
      bundle identifier, User-Agent, credits footer, default download folder, cache app-data
      folder - changed from "e621 Desktop" to "Monosodium Desktop", pairing it with the reference
      Android app's own codename (`MonosodiumPDC`). Split across three distinct pieces of UI,
      each intentionally different now: the shell's top-left button (next to the search bar)
      shows just the bare active site name ("e621" / "e6AI", unchanged behavior - click to reset
      to the default search); the OS window title bar shows "Monosodium Desktop - e621" /
      "Monosodium Desktop - e6AI", kept in sync with the active site by a new effect in
      `AppShell.tsx` calling `getCurrentWindow().setTitle(...)` (needed a new
      `core:window:allow-set-title` capability - the narrowest permission for it, not the whole
      `core:window:default` bundle); and Settings' credits footer/the User-Agent sent to e621
      just say "Monosodium Desktop" outright. **Deliberately not touched**: the bundle identifier
      change (`com.e621desktop.app` -> `com.monosodiumdesktop.app`, also updated in
      `credentials.rs`'s `KEYRING_SERVICE`) was explicitly requested despite orphaning whatever
      settings/credentials were already saved locally under the old identifier - a fresh start,
      not a migration, since Windows Credential Manager entries and `tauri-plugin-store`'s
      settings.json are both keyed off it. The GitHub repo itself
      (`ProcioneDeConti/e621-desktop` -> `ProcioneDeConti/monosodium-desktop`, via `gh repo
      rename`) was renamed too, on explicit follow-up instruction - the local `origin` remote and
      README's clone instructions were updated to match (`gh repo rename` renames the repo
      server-side but doesn't touch a local clone's remote URL itself).

- [x] **Update checker** `Settings > Updates` (`components/Settings/UpdateSection.tsx`) - a manual
      "Check for updates" button (never automatic, matching the reference app's own reasoning:
      GitHub's unauthenticated API is rate limited 60/hour *per IP*, not per install, and many
      users could share one IP), showing an "Update available: vX.Y.Z" link (opens the GitHub
      release page) or "You're up to date", plus GitHub's remaining-rate-limit count when the
      response includes it. `src-tauri/src/update_check.rs` hits
      `api.github.com/repos/ProcioneDeConti/monosodium-desktop/releases/latest` directly via
      `state.http` - wholly separate from `api.rs`'s rate-limited/Basic-Auth `request()` helper,
      since GitHub is a completely different host with its own unrelated quota (same "wholly
      separate" rationale the reference app's own `GitHubClient` doc comment gives). **Checks
      this app's own repo, not the reference Android app's** (`ProcioneDeConti/MonosodiumPDC`,
      what the Kotlin `UpdateCheckRepository` this was ported from actually points at) - a
      desktop build has to compare itself against desktop releases, not the Android app's. Also
      simplified relative to the reference app: no local rate-limit estimate fallback for when
      GitHub's `X-RateLimit-*` headers are absent (rare edge case), and rate-limit info isn't
      surfaced on a failed check specifically (only on success) - both traded off for a plain
      `Result<T, String>` return matching every other command in this codebase, rather than a
      Kotlin-style always-on separate rate-limit `StateFlow`. Live-tested by the user (confirmed 2026-10-12).

- [x] **Encrypted backup/restore** `Settings > Backup & Restore` (`components/Settings/BackupSection.tsx`)
      exports/imports a portable JSON snapshot of settings plus both sites' credentials
      (`lib/backup.ts`'s `buildBackup`/`applyBackup`) - optionally AES-256-GCM-encrypted, keyed by
      a PBKDF2-HMAC-SHA256 (210,000 iterations, OWASP's 2023-current minimum) stretch of a
      user-chosen password. This is a straight port of the reference app's
      `SettingsBackupManager`/`BackupCrypto` - same envelope shape (`{version, encrypted, salt?,
      iv?, payload}`, payload base64), same crypto parameters, same UX (export: encrypt checkbox
      + password/confirm-password with a plain-text warning when unchecked; import: password
      prompt that retries in place on a wrong one rather than re-picking the file) - except for
      **where the shape lives**: the reference app's `SettingsBackup` is a fixed Kotlin struct
      mirroring its own `UserSettings` one-for-one; porting that field-for-field into a Rust
      struct here would mean maintaining the same field list twice (once in
      `state/settingsStore.ts`, which already owns it, and again in Rust). Instead
      `src-tauri/src/backup.rs` knows nothing about *what* it's encrypting - `export_backup`/
      `import_backup`/`is_backup_encrypted` take a path and an opaque plaintext JSON string (or
      return one), doing only the envelope framing, crypto, and file I/O; `lib/backup.ts` is the
      only place that knows the actual field list, matching this codebase's existing boundary
      (Rust does things TS categorically can't - rate-limited API calls, Credential Manager,
      filesystem access - TS owns application/domain shapes). **Deliberately excluded**: the
      reference app's cloud-backup toggle (Android's system-level Auto Backup opt-out, via a
      dedicated `BackupAgent` - no Windows equivalent to hook into) and saved searches
      (`state/savedSearchesStore.ts` - the reference app's own `SettingsBackup` doesn't cover its
      `SavedSearchStore` either, so this matches that existing boundary, not a new one). Live-tested by the user (confirmed 2026-10-12).

- [x] **EULA** A first-launch gate (`components/Eula/EulaScreen.tsx`, wired in at the very top of
      `App.tsx` - replaces the entire app, not just its content area, until agreed) plus a
      read-only re-display from `Settings > Legal` (`EulaReadOnlyDialog.tsx`). Not something
      CLAUDE.md's own Progress list had queued - the user asked for it directly, "exactly as it
      is in the Android app," so this is a literal port rather than an adapted one: `assets/
      eula.txt` is the reference app's own `res/raw/eula.txt` copied verbatim (same legal text,
      "mobile application" phrasing and all - deliberately not reworded for desktop, since the
      instruction was fidelity to the source, not a rewrite), and `lib/eula.ts`'s `eulaHash`
      reimplements Java/Kotlin's exact `String.hashCode()` algorithm (`Math.imul` for the correct
      32-bit signed overflow) rather than using any JS-native hash, so a locally-computed
      fingerprint matches what the Kotlin `text.hashCode().toString()` this replaces would
      produce for the same text. `eulaAcceptedHash` lives in `state/settingsStore.ts` (persisted,
      and now included in `lib/backup.ts`'s backup shape too, matching the reference app's own
      `SettingsBackup.eulaAcceptedHash` - restoring a backup shouldn't re-prompt an already-agreed
      user) and gates `App.tsx`'s render: mismatched or absent shows `EulaScreen` (scroll to the
      bottom to enable Agree; Disagree shows an error and calls `@tauri-apps/plugin-process`'s
      `exit()` after 3 seconds, same as the reference app's `finishAffinity()`), matching shows
      the normal app. **Deliberately excluded**: the reference app's "What's New" dialog and
      `lastSeenVersionCode` tracking, which live in the same `MainActivity`/`SettingsViewModel`
      files as the EULA gate but are a separate changelog feature the user didn't ask for - only
      the EULA gate itself was ported. Live-tested by the user (confirmed 2026-10-12).
- [x] **Forum** `ForumPanel` (topics list with sticky-pin/lock icons, a topic detail view, and a
      reply composer) - the last item on Phase 2's original list. Backend: `ForumTopic`/
      `ForumPost`/`CreateForumPostRequest` models plus `get_forum_topics`/`get_forum_topic`/
      `get_forum_posts`/`create_forum_post` Tauri commands in `api.rs`/`models.rs`, all through
      the existing rate-limited `request()` helper. **Browsing is public** (no site credentials
      required, unlike Messages) - only the reply composer is gated on being signed in, matching
      the reference app's own `ForumViewModel` comment ("Browsing is public - no e621 account
      required, unlike Messages"). **No topic creation**: e621's own API surface this was ported
      from (`E621ApiService.kt`) only exposes reading topics and replying to an existing one
      (`POST forum_posts.json`) - there's no `POST forum_topics.json` anywhere in the reference
      app, so this app doesn't invent one either. The shell's new Forum button (a `MessagesSquare`
      icon, always enabled) shows a plain notification dot - not a count - sourced from the same
      `forum_notification_dot` field on `UserProfile` that already existed (added earlier
      alongside `unread_dmail_count`, unused until now), reusing `App.tsx`'s existing polled
      "me" profile query rather than a second one.
      - **Found and fixed before it shipped**: `TopicDetail`'s "sync the header title once the
        full topic loads" effect initially called its `onTitleChange` prop directly from
        `ForumPanel`'s render body (an inline arrow function recreated every render) - since
        calling it updates `ForumPanel`'s own state, that recreates the same inline callback,
        which the effect's dependency array picks up as "changed," re-firing it immediately: a
        tight infinite render loop. Fixed by giving `ForumPanel` a `useCallback`-stabilized
        `updateTopicTitle` (also short-circuiting via `Object.is`-safe state-updater when the
        title's already current) instead of a fresh closure per render - caught via review before
        ever running the app, not via a live crash.
      - Live-tested by the user (confirmed 2026-10-12).

Phase 2 (everything queued above, plus the EULA gate) is done. What follows is a further batch
the user asked to brainstorm and then build sequentially, on top of that completed scope - not
part of any original milestone list, so each entry below explains its own motivation rather than
checking off a pre-existing item.

- [x] **Phase 3: Pools** `PoolPanel` (full-screen overlay reusing the existing `PostGrid`/
      `PostViewer` components, fed a fixed, non-paginated post list instead of an infinite one) -
      neither this app nor the reference Android app has ever made pools browsable before: the
      reference app's `PostDetailScreen` only prints a post's pool ids as plain, non-interactive
      text (`#123, #456`); `pools: number[]` sat on this app's own `Post` model, unused, since
      M2. `InfoPanel`'s new Pools row turns those into clickable chips instead. Backend:
      `Pool` model + `get_pool` Tauri command (`GET pools/<id>.json`, public/no auth) in
      `api.rs`/`models.rs`. **The pool's actual sequence has to be assembled client-side**:
      e621 has no "fetch these posts, in this order" endpoint, so `usePoolPostsQuery`
      (`queries/usePoolQuery.ts`) fetches the pool's posts via an `id:1,2,3,...` tag search (whose
      own result order isn't a documented guarantee) and re-sorts the response against
      `pool.post_ids`, which the pool endpoint does guarantee is authoritative - a pool larger
      than e621's 320-post-per-request cap only shows its first 320, a known limitation rather
      than a paginated fetch of an otherwise-fixed, already-small list. Opening a pool from a post
      that's itself in another pool stacks a second `PoolPanel` on top via plain component
      recursion - arbitrary depth for free, no dedicated navigation stack needed. **Live-verified**
      (confirmed by the user) - a real pool fetches and browses correctly.
- [x] **Phase 3: Post notes** Translation/annotation boxes overlaid on the image in `PostViewer`
      (`ZoomableImage.tsx`'s new `NoteOverlay`) - like Pools, neither app has ever surfaced these
      before; `has_notes` sat unused on `Post` since M2. Backend: `PostNote` model + a
      `get_post_notes` command (`GET notes.json?search[post_id]=<id>`, public) in `api.rs`/
      `models.rs` - **view-only**, no note creation/editing (a real write feature with its own
      drag-to-create/resize-handle complexity that wasn't part of what was asked for). Field
      names were inferred from the general Danbooru-family note schema (same caveat
      `CreateTicketRequest` carries) - **confirmed correct live**, a real noted post's boxes
      rendered and revealed their text properly.
      - **Positioning is measured, not computed**: a note's `x`/`y`/`width`/`height` are pixel
        coordinates against the post's *original* full-size image, but `ZoomableImage` displays
        whatever resolution actually loaded, scaled to fit and further transformed by its own
        wheel-zoom/drag-pan state. Rather than duplicating that transform math to place overlays,
        `ZoomableImage` reads the `<img>` element's own `getBoundingClientRect()` (which already
        reflects the applied CSS transform - the browser did the math) via a `useLayoutEffect`
        keyed on `[loaded, scale, offset]`, then scales each note's coordinates by
        `renderedWidth / imageWidth` - correct regardless of zoom/pan/`object-contain` fitting,
        with no risk of the overlay math silently drifting out of sync with a future change to
        the zoom/pan implementation.
      - Numbered boxes (yellow outline, matching e621's own site convention) are click-to-reveal,
        same spirit as `DText`'s `[spoiler]` tap-to-reveal, showing the note's DText-rendered body
        in a small popover beneath the box.
      - **Live-verified** - overlay alignment confirmed correct on a real noted post; the
        `getBoundingClientRect()`-based positioning approach (rather than duplicating
        `ZoomableImage`'s own zoom/pan transform math) paid off exactly as intended.
- [x] **Phase 3: Post reporting** A Flag button in `PostViewer`'s toolbar (`ReportPostButton.tsx`,
      a popover form - same outside-click/Escape convention as `AppShell`'s slideshow menu)
      files a moderation ticket against a post. Comments already had this (`CommentRow.tsx`,
      from the Comments round-2 pass); posts didn't. Backend is a two-line addition: `report_post`
      in `api.rs` reuses the exact same `CreateTicketRequest`/`tickets.json` machinery
      `report_comment` already established, just `qtype: "post"` - inherits that struct's own
      confidence caveat (field names inferred from the Danbooru-family ticket convention, not
      independently verified). `usePostMutations.ts` gained a plain fire-and-forget `report`
      mutation alongside vote/favorite/unfavorite, no cache patch needed. **Unverified, assumed
      working** - the user can't/won't submit a real report right now (understandably, filing a
      moderation ticket isn't something to do just to test it) and asked to leave it as-is;
      revisit if it turns out not to work, same caveat `report_comment` already carries.
- [x] **Phase 3: Inline wiki previews** `[[wiki]]` links used to just open the browser, same as
      any other DText link - clicking one now opens a click-to-preview popover instead
      (`DText.tsx`'s new `WikiLink`), showing the target page's own DText-rendered body inline
      (recursing back into `<DText>` itself), with "No wiki page found"/"Open in browser"
      fallbacks. Backend: `WikiPage` model + `get_wiki_page` (`GET wiki_pages.json?
      search[title]=<title>&limit=1`, public) in `api.rs`/`models.rs`, returning `None` rather
      than an error for a nonexistent title (a broken link target, not a failure).
      **`lib/dtext.ts` gained a distinct `wiki` node type**: previously `[[page]]` parsed into
      the exact same generic `{type: "link", ...}` node as a plain `"label":url`, with no way to
      tell them apart downstream - fine when both just opened a URL, but fetching page content
      needs the raw title, not just a resolved URL, so this had to become its own variant.
      Threading that through required adding a `site` parameter to every one of `DText.tsx`'s
      internal `Block`/`Segment`/`Inline`/`StyledInline` render functions (previously none of
      them needed it - links carried a pre-resolved absolute URL from parse time, mentions/
      styling don't touch the network at all) - the widest-reaching, most mechanical change in
      this batch, but the more contained `useWikiPageQuery(site, page, open)` only fetches once
      the popover is actually opened, not eagerly for every wiki link in a block of text. Live-tested by the user (confirmed 2026-10-12).
- [x] **Phase 3: Global hotkey, system tray, and native notifications** Three desktop-native
      pieces built together since they share one `lib.rs` window-visibility change: `Ctrl+Shift+E`
      (`tauri-plugin-global-shortcut`) toggles the main window's visibility from anywhere, even
      without focus - the desktop answer to "just switch apps" on mobile, which needs no such
      thing. A tray icon (`tauri::tray::TrayIconBuilder`, Tauri core's own `tray-icon` cargo
      feature - not a separate plugin) gets a "Show Monosodium Desktop"/"Quit" menu and toggles
      the window on a left-click. **Closing the window now hides it to the tray instead of
      quitting** (`window.on_window_event` intercepts `WindowEvent::CloseRequested` and calls
      `api.prevent_close()`) - confirmed directly with the user before building it, since it's a
      real behavior change from every prior milestone: the app now keeps running in the
      background until "Quit" from the tray menu, which is also *why* notifications are worth
      having (a fully-quit app can't notify). Native notifications (`tauri-plugin-notification`,
      `lib/notifications.ts`) fire for new dmail/forum activity, reusing `App.tsx`'s existing
      60s-polled "me" profile query rather than a dedicated one - gated on `document.hasFocus()`
      being false, so a user already looking at the app doesn't get a redundant popup on top of
      the shell's own badges. **The tray icon/menu, the `Ctrl+Shift+E` global hotkey, and
      close-to-tray are all live-verified** (confirmed by the user). **The notification path is
      unverified but assumed working** - the user couldn't test it directly (no easy way to
      trigger real dmail/forum activity on demand) and asked to leave it as-is rather than block
      on it; flag it here if it ever turns out not to fire.
- [x] **Phase 3: Pop a post into its own window** `PostViewer`'s new `AppWindow` toolbar button
      opens the current post in a standalone OS window (`@tauri-apps/api/webviewWindow`'s
      `WebviewWindow`, no new Tauri command needed - created straight from JS) - multi-window
      isn't a mobile concept at all, so there's nothing to port here, only to design fresh.
      **This app has no client-side router anywhere** (`App.tsx` has always rendered one
      unconditional tree), so the popped-out window can't be given a "route" - instead it loads
      the same `index.html` with `?post=<id>&site=<site>` in the URL, and `main.tsx` branches on
      those params at the one shared entry point: present, render the new minimal
      `PostWindow.tsx`; absent, render `App` exactly as before. Needed a new
      `core:webview:allow-create-webview-window` capability, and widening
      `capabilities/default.json`'s `windows` match from `["main"]` to `["main", "post-*"]` -
      window labels are `post-<id>-<timestamp>`, so every popped-out window gets its own
      capability grant (Tauri locks an unmatched window label to zero permissions by default).
      **Known, accepted limitation**: a separate window is a separate webview process with its
      own `QueryClient` instance entirely - `PostWindow` does its own minimal boot
      (settings/credentials, no saved searches) rather than sharing `App.tsx`'s, and a vote/
      favorite made in the popped-out window won't live-update the main window's grid/viewer the
      way two panels *within* the same window already do (`postCache.ts`) until that window's own
      query happens to revalidate - real cross-window state sync would need Tauri's event system
      to broadcast mutations between windows, well beyond this feature's scope. Tag actions that
      would normally start a new search in the main grid instead open that search on the real
      e621 website in the OS browser, since there's no grid to run it in here and no reliable way
      to know whether a main window is even still open; opening a post's uploader profile or a
      pool similarly opens the real website rather than an in-app panel. **Live-verified**
      (confirmed by the user) - popping a window out and its own boot sequence both work; the
      tag-action browser fallbacks specifically haven't come up yet.
- [x] **Phase 3: Drag-and-drop reverse image search (SauceNAO)** The last of the brainstormed
      batch. Dragging a local image file onto the window (`App.tsx`'s `onDragDropEvent` listener,
      filtered to image extensions) opens `ReverseSearchPanel`, showing SauceNAO matches
      (thumbnail, similarity %, and every source URL it returned) - desktop-native, no
      counterpart in the reference app since drag-and-drop isn't a mobile interaction at all.
      **Uses Tauri's own native drag-drop event, not the browser's HTML5 File API on purpose**:
      Tauri's version hands over local file system *paths* directly, so `src-tauri/src/
      saucenao.rs`'s `reverse_image_search` command can read the file and build the multipart
      upload entirely server-side - no need to read file bytes in JS and ship them across the IPC
      bridge as a serialized byte array. Wholly separate from `api.rs`'s e621/e6AI `request()`
      helper, same "different host, different unrelated rate limit" reasoning as the update
      checker and the ticket-report endpoints. **Confidence caveat**: SauceNAO's JSON response
      shape varies its `data` object by which index matched (booru vs. Pixiv vs. Twitter, ...) -
      deserialized loosely via `serde_json::Value`, pulling only the handful of broadly-common
      fields (`similarity`, `thumbnail`, `title`, `ext_urls`) rather than a struct this app has no
      way to enumerate exhaustively; not independently verified against a live response.
      **The API key choice was confirmed with the user directly** (SauceNAO over e621's own
      built-in IQDB search) before building this, since it means requiring your own API key
      rather than a keyless, e621-only alternative. The key itself goes through Windows
      Credential Manager (`credentials.rs`'s new `save`/`load`/`delete_saucenao_key`,
      `state/saucenaoStore.ts`), same treatment as e621/e6AI credentials - not the plain
      settings.json store. **Originally excluded from `lib/backup.ts`'s snapshot** on the
      reasoning that it's "a third-party secret, not an e621 one" - reversed on direct user
      feedback that a settings backup should just cover everything, e621/e6AI credentials
      included it too, so this shouldn't be different. Now part of the snapshot the same way.

      **Fixed live - "works without a key at a lower rate limit" was wrong; a key is mandatory**:
      the user reported "SauceNao search failed" right after this shipped. Rather than guess,
      curled `search.php` directly (no key, a throwaway 1x1 PNG) and got back HTTP 200 with
      `{"header":{"status":-1,"message":"The anonymous account type does not permit API
      usage."}}` - SauceNAO rejects anonymous API requests outright, it was never just a lower
      rate limit without one. Two real bugs followed from that wrong assumption: (1)
      `reverse_image_search` only checked HTTP status, so this 200-with-embedded-error response
      deserialized straight past it into a silently empty result list (`RawResponse.results`
      defaulted via `#[serde(default)]`) instead of surfacing the real message - fixed by parsing
      the top-level `header.status`/`message` and erroring out when `status < 0`; (2) the command
      now fails fast client-side with "SauceNAO requires an API key - add one in Settings" when
      none is configured, rather than round-tripping a request guaranteed to be rejected -
      `ReverseSearchPanel` checks for a key up front and shows that state immediately (with an
      "Add key in Settings" button) instead of ever showing a loading spinner for it. Settings'
      own copy and `state/saucenaoStore.ts`'s doc comment were both corrected to match. Still not
      live-tested with an actual key - a real SauceNAO response actually matching the loosely-
      typed result extraction (`similarity`/`thumbnail`/`title`/`ext_urls`) is the remaining
      unverified piece, now that the anonymous-request path is confirmed and handled correctly.

All eleven items from the user's brainstormed post-Phase-2 list are now done.

- [x] **Fixed live: every error message in the app was silently replaced by a generic fallback**
      Found via a dmail send that showed "Failed to send." no matter what actually went wrong.
      Root cause: `@tauri-apps/api`'s `invoke()` rejects with a **plain string** when a Rust
      command returns `Err(String)` (confirmed against the installed package - there's no `Error`
      wrapper), but every error-display site in this app was written as `(error as
      Error)?.message ?? "fallback"` or `e instanceof Error ? e.message : "fallback"` - both
      patterns that only work on a real `Error` object, so both *always* fell through to the
      generic fallback for the overwhelming majority of this app's own errors (any Tauri command
      failure), discarding the real backend message every time. This wasn't a one-off - it was in
      **15 call sites across 9 files**: `App.tsx`, `AppShell.tsx`, `ForumPanel.tsx` (×2),
      `MessagesPanel.tsx` (×3), `ProfilePanel.tsx`, `ReverseSearchPanel.tsx`, `UpdateSection.tsx`,
      `BackupSection.tsx` (×3), `BlacklistSection.tsx` (×2). Fixed with one shared
      `lib/errors.ts`'s `errorMessage(error, fallback?)` - handles a raw string, a real `Error`,
      or anything else - used at every one of those sites instead of the ad-hoc pattern each had
      independently reinvented. Worth remembering for any future error-display code in this app:
      a Tauri command's error is a string, not an `Error` - never write `(e as Error)?.message`
      against one.
- [x] **Fixed live (in progress): `create_dmail` reported failure on a request that actually
      succeeded server-side** Multi-step live investigation, confirmed independently of the error-
      message bug above - a test dmail (to the user's own account, which works fine on the real
      website - self-messaging isn't disallowed) was visible in the inbox on e621's own site every
      single time, even when this app reported failure. That ruled out both of the first two
      theories in order: (1) `CreateDmailFields.respond_to_id` serializing as an explicit `null`
      instead of being omitted for a fresh message (still fixed regardless -
      `#[serde(skip_serializing_if = "Option::is_none")]` - it was the only optional field in any
      write payload here to serialize that way, and is more correct either way) - didn't fix it;
      (2) a `Dmail`-shape mismatch in the response body - ruled out once the *actual* error surfaced
      (thanks to the error-message-bug fix above finally showing real text): `e621 API error 406
      Not Acceptable` with an HTML "Unexpected Error" body, meaning `ensure_success` was rejecting
      the response by HTTP status before parsing ever ran, not a JSON shape problem at all.
      **Root cause**: `request()` (the shared helper every command goes through) never sent an
      `Accept` header - `reqwest`'s `.json(&payload)` only sets the *request* body's
      `Content-Type`, never a response-format `Accept`, so every command here relied solely on the
      `.json` URL suffix for Rails to resolve the response format. That's apparently not reliable
      for every route: `POST dmails.json` returned a 406 (`ActionController::UnknownFormat`'s
      standard Rails→406 mapping) even on a request e621 fully processed and saved. Fixed at the
      shared `request()` helper - every request through it now explicitly sends `Accept:
      application/json` - not special-cased to dmails, since correct REST clients should declare
      this regardless, and any other write endpoint could plausibly have had the same latent
      gap without yet being hit. `create_dmail` still has its temporary raw-body-on-parse-failure
      diagnostic in place for one more confirming test before reverting to the plain
      `.json::<Dmail>()` every other command uses.

- [x] **Portable exe + local-only storage** Two related changes, done together since both are
      about running with zero footprint outside the app's own folder. `npm run dist` (`npm run
      tauri build` + `npm run build:portable`) now also copies the raw, un-bundled
      `src-tauri/target/release/monosodium-desktop.exe` into `dist-portable/` alongside the
      existing NSIS/MSI installers - it already ran standalone with no install step (WebView2
      links directly into the binary, no companion DLLs, and Windows 11 ships the runtime by
      default), so this is just packaging what already worked, not new capability.
      **All of this app's local state moved from AppData/Windows Credential Manager into a
      `data/` folder next to the exe** (`src-tauri/src/paths.rs`'s `data_root()`), so the portable
      exe (or any install) leaves nothing else on the system - settings.json/saved-searches.json
      (`tauri-plugin-store`, redirected via a new `get_data_dir` command since the plugin always
      resolves its own path argument against Tauri's AppData dir unless given an absolute one),
      the WebView2 cache (`cache.rs`, previously its own separate `%LOCALAPPDATA%\Monosodium
      Desktop` location), and account/SauceNAO credentials (`credentials.rs`, previously three
      separate Windows Credential Manager entries via the `keyring` crate, now removed as a
      dependency entirely). `data_root()` falls back to the old `%LOCALAPPDATA%` location only if
      the exe's own folder isn't writable - the one realistic case being a per-machine MSI install
      under Program Files without elevation.
      **Credentials are now one AES-256-GCM-encrypted file** (`credentials.dat`, reusing
      `backup.rs`'s existing envelope crypto - factored out into `crypto.rs` so both modules share
      one implementation) instead of individual Credential Manager entries. There's no password-
      prompt UX for this file (Credential Manager never needed one either, being implicitly bound
      to the logged-in Windows user), so the encryption key is derived from `%COMPUTERNAME%`/
      `%USERNAME%` instead of a typed password. **Known, accepted tradeoff**: this is weaker than
      Credential Manager's DPAPI-backed protection - anyone who can read this file *and* run code
      as the same Windows user on the same machine can reproduce the key - and, unlike AppData
      (auto user-scoped by Windows), a shared machine with multiple Windows users who can all
      reach the exe's folder no longer gets that isolation for free. Traded off deliberately for
      the storage-stays-with-the-exe requirement; a decryption failure (wrong machine/user, or a
      corrupted file) is treated as "nothing saved" rather than a hard error, matching the old
      backend's `NoEntry` behavior. Live-tested by the user (2026-10-12): moving a portable copy
      between machines works, and so does the Program-Files fallback path.

- [x] **Password-based local encryption (Settings > Encryption)** Follow-up to the storage-
      relocation entry above: an optional, off-by-default way to protect settings.json/
      saved-searches.json/credentials.dat with a password the user chooses, instead of only the
      machine+Windows-user-derived key credentials.dat already fell back to. `src-tauri/src/
      vault.rs` owns this - a `.vault_check` file (an AES-GCM-encrypted known plaintext) marks
      whether it's on at all, and holds the salt the real data key is derived from
      (`crypto::derive_key`) once a submitted password decrypts it successfully. The derived key
      lives only in memory (`vault.rs`'s `MASTER_KEY`) for the life of the process - every launch
      with protection on starts locked again, by design.
      - **`tauri-plugin-store`'s encryption hook, not a hand-rolled store**: the plugin exposes
        `StoreBuilder::serialize`/`.deserialize`, so settings.json/saved-searches.json stay on
        the exact same `@tauri-apps/plugin-store` JS API the rest of the app already uses (zero
        changes needed in settingsStore.ts/savedSearchesStore.ts beyond the earlier storage-
        relocation entry) - only how the bytes on disk look changes. The catch: those hook types
        are bare `fn` pointers with no closure captures, so the derived key can't be threaded in
        directly - it's read from `MASTER_KEY` inside the hook functions instead, which is the
        one reason that global exists.
      - **Verify-before-register, not trust-and-see**: `StoreBuilder::build()` swallows a failed
        initial load internally (`let _ = store_inner.load()`), so registering the encrypted
        store with a wrong key wouldn't surface an error - it would silently look like an empty
        store, and the next autosave would overwrite the real encrypted file with that empty
        state. `unlock_vault` avoids this by verifying the password against `.vault_check` first
        (which is what confirms the derived key is correct) and only then calling
        `StoreBuilder::build()` with that already-known-good key.
      - **Enable/disable restart immediately, not "restart now" like Cache's**: turning this on
        or off re-encrypts (or decrypts) settings.json/saved-searches.json/credentials.dat in
        place via direct file I/O, bypassing this session's already-open store resources
        entirely - those were registered with the *old* hooks before the toggle ran, and would
        keep autosaving in the old format over the just-migrated file if left alive even briefly.
        `EncryptionSection.tsx` calls `relaunch()` right after the Rust command succeeds, with no
        intermediate button, closing that window instead of leaving it open like Cache's deferred
        restart.
      - **`credentials.rs` didn't need new plumbing** - `machine_secret()` (the string its
        existing AES-256-GCM envelope, shared via `crypto.rs`, is encrypted under) now checks
        `vault::current_key()` first and only falls back to the machine+Windows-user derivation
        when that's `None`. Enabling/disabling just calls the existing `read_all`/`write_all`
        around the moment `current_key()` changes, so credentials.dat re-encrypts under whichever
        secret is now active with no format change.
      - **`UnlockScreen.tsx`** (App.tsx, gating even earlier than the EULA screen - nothing in
        settingsStore/savedSearchesStore can load until this resolves) includes the "forgot
        password" path the user asked for directly: a "Reset everything" option that deletes
        settings.json/saved-searches.json/credentials.dat/`.vault_check` and starts fresh, same
        as a first launch - there's no password recovery with this kind of at-rest encryption, so
        that's the only way forward. Deliberately leaves the WebView2 cache alone, unrelated to
        what a forgotten password actually blocks.
      - Live-tested by the user (2026-10-12): password encryption and the unlock screen work as
        expected.
      - **Fixed live, found during the first real test**: "Enable & restart" appeared to crash
        (a `Chrome_WidgetWin_0` window-class-unregister error in the console) and left the app in
        an inconsistent state - `.vault_check` present (so the app thought protection was on) but
        settings.json/saved-searches.json still plaintext underneath. Root cause:
        `tauri-plugin-store` has its own `RunEvent::Exit` handler that unconditionally re-saves
        *every currently-open store* through whatever hooks it was registered with - it fired
        during `relaunch()`'s teardown, milliseconds after `enable_password_encryption` had
        correctly written the encrypted files via direct `std::fs` I/O, and silently overwrote
        them again through this session's still-open, still-plaintext store handles from before
        the toggle ran. Not a crash at all - the log line was just that same window teardown.
        Fixed with `vault.rs`'s new `detach_live_stores` - closes both store resources
        (`StoreBuilder::new(app, path).build()` finds the existing one; `.close_resource()`
        removes it from the exit handler's reach) as the very first thing both
        `enable_password_encryption` and `disable_password_encryption` do, before any file
        writes. Recovered the affected install by hand: settings/blacklist were never actually
        touched by the bug and came through intact; `credentials.dat` had been correctly
        re-encrypted under the new password before the crash-that-wasn't, so it was orphaned once
        `.vault_check` was removed to revert - the user re-entered their e621/e6AI/SauceNAO
        credentials once as the actual cost of this bug.
- [x] **Fixed: Backup & Restore wasn't actually backing up everything** Found via direct user
      report ("I don't believe the settings backup backed up my SauceNao key"), then audited for
      more of the same rather than fixing just that one field. Two real gaps: (1) the SauceNAO key
      was *deliberately* excluded from `lib/backup.ts`'s snapshot on originally-reasonable-sounding
      grounds ("a third-party secret, not an e621 one") - reversed, since that's not the bar a user
      backing up "their settings" is measuring against; it's now included the same way e621/e6AI
      credentials already were. (2) Settings > Cache's size limit lives entirely outside
      `settingsStore.ts` (its own file, owned by `cache.rs`, never went through
      `tauri-plugin-store` at all) so it was never in scope for the backup snapshot to begin with -
      added via a real round trip (`e621Api.getCacheInfo()`/`setCacheLimitMb()`), which is why
      `buildBackup()` had to become `async` (every other field comes from synchronous, already-
      in-memory Zustand state). `cacheLimitMb` is `number | null` where `null` (Unlimited) is a
      real, meaningful value - restoring checks the field's *presence*
      (`"cacheLimitMb" in backup`), not truthiness, so an old backup made before this field
      existed doesn't get misread as "explicitly set to Unlimited." Every other
      `settingsStore.ts`-persisted field (including accent color and thumbnail size, the two the
      user asked about by name) was already covered - audited field-by-field against
      `SettingsBackup` to confirm nothing else was silently missing before calling this done.
- [x] **Global back stack + fixed: blacklisting the open post blanked the app** Two changes from
      one user report ("if you're in a post and blacklist a tag that post contains, the app
      sometimes blanks out" + "add a back button that goes back to the screen before").
      - **The blank-out**: `PostViewer` called `usePostNotesQuery(site, post.id, post.has_notes)`
        with no guard, but blacklisting a tag the open post matches shrinks `shownPosts`
        (`visiblePosts()`) one render before the parent can react, so `shownPosts[index]` was
        `undefined` and `post.id` threw before the existing `if (!post) return null` (which sits
        after the hooks, as Rules of Hooks require). Fixed three ways: `post` is now typed
        `Post | undefined` and the notes hook takes `post?.id ?? 0` / `post?.has_notes ?? false`;
        `App.tsx` (and `PoolPanel`, which has the same nested-viewer setup) gained a clamp effect
        that pulls `viewerIndex` back to the last still-visible post - or closes the viewer - when
        the list shrinks past it.
      - **Back stack**: the app has no router - every "screen" is a full-screen `z-50` overlay
        toggled by a field in `App.tsx`, layered over the search grid. Those fields are now one
        `NavState` snapshot object plus a `navHistory: NavState[]` stack. `navigate(patch)` pushes
        the current screen and moves to a new one; `replaceNav(patch)` changes the current screen
        in place *without* a history entry (viewer paging via the arrow keys / chevrons / slideshow
        auto-advance, and the clamp effect above, all use this so Back isn't spammed); `goBack()`
        pops. Every overlay's close (X) button and the viewer's Esc now call `goBack` - with linear
        navigation that's identical to the old "close just this panel" behaviour, but it also
        restores the previous *search* when a tag action or a profile Posts/Favorites shortcut
        (`runNewSearch`) swapped it out. Affordances: a new `ArrowLeft` `IconButton` at the left of
        `AppShell`'s header (shown only when `canGoBack`; the header is the one surface the overlays
        don't cover), plus global `Alt+←`, the mouse's dedicated back button (`mouseup` button 3),
        and `Backspace` when not typing into a field - all wired in `App.tsx`. History is capped at
        50 entries. **Out of scope**: nested navigation *inside* a panel (`PoolPanel`'s own viewer,
        `MessagesPanel`'s detail view, `ForumPanel`'s topic view, `ProfilePanel`'s tabs) keeps its
        own local close - the stack is App-level screens only, matching what the user's example
        described. Live-tested by the user (confirmed 2026-10-12).
- [x] **Browser-opened index.html shows a notice instead of a blank page** `npm run tauri dev`
      prints the Vite dev-server URL; opening it in a real browser rendered nothing (every screen
      gates on a Tauri `invoke()` with no backend there - `App.tsx`'s `getVaultStatus()` never
      resolves, so `vaultLocked` stays `null` and the component returns `null`). `main.tsx` now
      checks `isTauri()` from `@tauri-apps/api/core` and renders `components/BrowserNotice.tsx` ("This
      page intentionally blank…") when false, ahead of the existing `?post=` / `<App>` branch.

- [x] **Performance / RAM pass** No behaviour change - static-check only, as usual. Grid: `PostGrid`
      was re-running `visiblePosts()` (which re-tokenises every loaded post's tags into a `Set`)
      on *every* scroll render; it's now `useMemo`'d, scroll events are coalesced to one
      `setScrollTop` per `requestAnimationFrame`, the `useMasonry` render fn is a stable
      `useCallback` (a fresh one each pass defeats masonic's per-cell `React.memo`), and
      `PostThumbnail` is wrapped in `memo`. `lib/blacklist.ts`'s `postTagSet` now memoises per
      post via a `WeakMap` (post objects are stable while in the Query cache), so the blacklist
      passes across grid + viewer stop rebuilding the same sets. `App.tsx`'s tag-category cache
      effect walks only newly-appended posts instead of re-scanning the whole accumulated list
      each page, and its `onPostClick` is `useCallback`-stable. React Query `gcTime` dropped
      5min→2min and `refetchOnReconnect` off, so a superseded search's accumulated infinite-scroll
      pages (the heaviest thing in memory) are released sooner. Rust: `[profile.release]` added
      (`opt-level="s"`, `lto`, `codegen-units=1`, `strip`) for a smaller binary; the shared
      `reqwest::Client` gets a bounded idle pool + connect timeout, and API JSON calls a 30s
      per-request timeout (downloads deliberately uncapped). Vite `build.target` → `esnext` (the
      only runtime is evergreen WebView2, nothing to down-level) + `sourcemap`/compressed-size
      reporting off.

Below this line is a further batch the user asked to brainstorm and then build sequentially,
picking a specific order: Popular browser, random/shuffle, grid hover quick-actions, parent/child
relationships, post sets, related tags, multi-select + bulk actions, download queue, tabs, true
fullscreen, recent search history, keyboard cheatsheet, metatag value autocomplete.

- [x] **Phase 4: Popular posts browser** `PopularPanel` - a full-screen overlay (shell `TrendingUp`
      button, `nav.popularOpen`) for e621's own `/explore/posts/popular` ranking, which neither
      app has surfaced before. Backend: `get_popular_posts` command (`GET popular.json?date=&scale=`,
      public, no auth) reusing the existing `PostsResponse` shape - the ranked set for a period is
      server-ordered and bounded, so it's fed to `PostGrid`/`PostViewer` as a fixed non-paginated
      list exactly like `PoolPanel` does (`usePopularPostsQuery`). Header has a Day/Week/Month
      segmented control and prev/next period steppers (`lib/popular.ts` owns the date math; the
      "next" stepper disables once the selected period is the current one, and a "Now" shortcut
      appears when it isn't). Nested pool-open recursion and the blacklist-shrink viewer-index
      clamp are copied from `PoolPanel`. Bumped to 1.14.12.
- [x] **Phase 4: Random post / shuffle** Two pieces. A shell `Shuffle` button next to Refresh runs
      the *current* search with `order:random` mixed in (`lib/searchQuery.ts`'s `withRandomOrder`
      drops any existing `order:*` token first). And a persisted `slideshowShuffle` setting
      (`settingsStore` + `lib/slideshow.ts` default, in the `lib/backup.ts` snapshot too) - when
      on, the slideshow auto-advance jumps to a random other post instead of `index + 1` (and
      pulls the next page when it lands near the end, so shuffle never runs out); toggled from
      both the `AppShell` slideshow popover and a `Shuffle` button in `PostViewer`'s slideshow
      control bar. `PostViewer`'s advance logic is now one `advanceSlideshow` `useCallback`
      covering shuffle / sequential / auto-stop. Bumped to 1.14.13.
      - **Follow-up (1.14.18)**: re-running the search that's already showing (nothing else open)
        now refetches instead of no-op'ing on the unchanged query key - so the Shuffle button, or
        re-submitting `order:random` in the search bar, actually re-rolls (e621 re-randomises per
        request). `runNewSearch` short-circuits to `refresh()` when `normalizeQuery(query)` matches
        the active one and no overlay is open; `usePostsQuery` also uses `staleTime: 0` whenever
        the tags contain `order:random`, so navigating back to a shuffled search re-rolls too.
- [x] **Phase 4: Grid hover quick-actions** `PostThumbnail` gets a hover cluster (top-left, opposite
      the media badge) - favourite, upvote, download - each swallowing the click so it doesn't
      also open the viewer. Wired inside `PostGrid` itself (now takes a `site` prop) rather than
      threaded through its three callers: it reads `isAuthenticated`/`downloadDir` and
      `usePostMutations` and passes stable callbacks down (favourite/vote need auth, so the
      cluster shows Download only when signed out). Favourite/vote reuse `usePostMutations`'
      `postCache` patching, so the thumbnail's own heart/score/star update instantly; download
      reuses `download_post_file` and shows a transient check/✗ on the button. Bumped to 1.14.14.
- [x] **Phase 4: Parent/child relationships** Added the `relationships` object
      (`parent_id`/`has_children`/`has_active_children`/`children`) to the `Post` model
      (`models.rs` + `models/post.ts`, `#[serde(default)]` so it's always present) - it was on the
      e621 JSON all along, never modelled. `InfoPanel` gets a Relationships row: a "Parent #X" chip
      searches `~id:X ~parent:X` (the parent plus all its siblings), a "N children" chip searches
      `parent:<id>`. The reference app only ever printed parent ids as plain text. Bumped to 1.14.15.
- [x] **Phase 4: Post sets** e621's user-curated post collections (`post_sets.json`) - never surfaced
      by either app. Backend: `PostSet` model + `get_post_sets`/`get_post_set`/`create_post_set`/
      `add_posts_to_set`/`remove_posts_from_set` commands. **Verified against e621ng source** (1.14.20)
      - `PostSetsController` + `PostSet` model + `routes.rb`: `{add,remove}_posts` are `POST
      /post_sets/:id/{add,remove}_posts` reading a top-level `post_ids` array
      (`params.extract!(:post_ids).permit(post_ids: []).require(:post_ids)`; an empty array is
      rejected, so the commands no-op on empty); `create` permits `post_set[name/shortname/
      description/is_public]`; `index` search params `name/shortname/creator_id/creator_name`; the
      model has no `api_attributes` whitelist so all columns (incl. the `post_ids` PG array) are in
      the JSON. Shortname: 3-50 `[a-z0-9_]` with at least one letter/underscore (`isValidShortname`
      now matches). Frontend: `SetsPanel`
      (shell `SquareStack` button, gated on sign-in like Favorites) lists your sets, creates one
      (name → `deriveShortname`), and opens a set into a `PostGrid`/`PostViewer` view (`SetGridView`,
      same fixed-list pattern as `PoolPanel`/`PopularPanel`, `usePostSetPostsQuery` re-sorts by
      `post_ids`). `PostViewer` gained an optional `extraToolbarActions: (post) => ReactNode`
      render-prop, used here for a "remove from set" button. `AddToSetButton` (popover in the
      viewer toolbar, next to Report) adds the current post to a set or makes a new one inline -
      uses the shared `users/me.json` query for the creator id and `usePostSetMutations`.
      `slideshowShuffle` and `relationships` (prior two entries) plus this were all live-tested by
      the user (2026-10-12) and work. Bumped to 1.14.16.
- [x] **Phase 4: Related tags** e621's `related_tag.json` (powers its search sidebar's "related
      tags"), never surfaced by either app. Backend `get_related_tags` parses defensively
      (`parse_related_tags`) - the response shape has changed across e621ng versions (keyed-by-query
      `[name, category]` pairs vs. a `related_tags` array of `{tag: {...}}` objects), so it
      normalises whatever came back into `RelatedTag { name, category }` rather than deserializing a
      fixed struct. `TagChip`'s menu gets a "Related tags" item (`Network` icon) opening
      `RelatedTagsPanel` - a modal over the viewer listing the related tags as category-coloured
      chips, each with search / add-to-search / exclude actions. `models/user.ts` gained
      `numericTagCategory` (extracted from `tagSuggestionCategory`) for the colour mapping.
      Bumped to 1.14.17.
      - **Fixed live (1.14.19)**: returned "No related tags found" for everything. Two bugs, both
        from guessing the API instead of checking e621ng source: (1) the param is
        `search[query]`, not a bare `query` (`RelatedTagsController#show` reads
        `params[:search][:query]`); (2) the current response is a **bare top-level array** of
        `{ name, category_id }`, which fell through every branch of `parse_related_tags` (and the
        object path looked for `category`, not `category_id`). Parser now handles the bare array
        + `category_id` first. Also: `related_tag.json` is `member_only`, so the panel now shows
        "Sign in to see related tags" when logged out instead of firing a doomed request.
- [x] **Phase 4: Multi-select grid + bulk actions** No new e621 endpoints. `PostThumbnail`/`PostGrid`
      gained optional selection props: `selectionActive` shows a checkbox instead of the hover
      cluster and makes a click toggle-select; a ctrl/cmd/shift-click always toggles (shift =
      range from the last click) and enters selection mode. Wired only into `App`'s main grid (not
      Pool/Popular/Sets for now). `App` owns `selectionActive`/`selectedIds` + `SelectionBar` (a
      floating bar): Select-all, Clear, and bulk **Favorite** (sequential `mutateAsync` so the
      rate limiter paces it, with `N/total` progress), **Add to set** (`SetPickerDialog` - one
      `add_posts` call for the whole array), **Download** (enqueues to the new
      `state/downloadsStore.ts`). Escape or the shell `CheckSquare` toggle exits; a new search
      clears the selection. `downloadsStore` is a session-only queue (concurrency 2, background
      `pump()`) that feeds the download queue panel (next entry). Bumped to 1.14.21.
- [x] **Viewer chevron position** The next-post chevron sat at the far right edge of the window,
      over the sidebar; both prev/next chevrons now live inside the media pane, so "next" bumps
      against the left edge of the info/tags panel. Bumped to 1.14.22.
- [x] **Phase 4: Download queue panel** `DownloadsPanel` (shell `Download` button with a pending-count
      badge, `nav.downloadsOpen`) over `state/downloadsStore.ts`. Per-job rows: queued/active
      (spinner)/done/error, with retry (error), remove, and "show in folder" (`revealItemInDir`
      from `@tauri-apps/plugin-opener` - already covered by `opener:default`, no capability change).
      Clear-finished / clear-all. **Every download now routes through the queue**: bulk "download
      selected" (opens the panel), the `PostThumbnail` hover button, and the `PostViewer` toolbar
      button (its old inline saving/saved/error state collapsed to a transient "queued" tick).
      No new e621 endpoints - all of this is `download_post_file` (the CDN) plus local state.
      Bumped to 1.14.23.
- [x] **Phase 4: True fullscreen** `lib/useFullscreen.ts` - OS-level `getCurrentWindow().setFullscreen()`
      (not the browser Fullscreen API; a Tauri window isn't in a fullscreen-capable document),
      re-syncing via `onResized` so an OS-side exit is reflected. **F11** toggles it from anywhere
      (`App`), plus a `Maximize`/`Minimize` button in `PostViewer`'s toolbar. Needed
      `core:window:allow-set-fullscreen` + `core:window:allow-is-fullscreen` capabilities (the
      narrowest, matching the existing `allow-set-title` precedent). Bumped to 1.14.24.
- [x] **Phase 4: Recent search history** `state/searchHistoryStore.ts` - auto-recorded, most-recent-
      first, deduped, capped at 25, its own `search-history.json` (`tauri-plugin-store`), same
      pattern as `savedSearchesStore` and (like it) deliberately out of the backup snapshot.
      `App`'s `runNewSearch` records every non-blank query. `SearchBar` shows a "Recent" dropdown
      (up to 8, current search filtered out) when the input is focused and empty - each entry
      runs the search or can be individually removed; a "Clear" wipes the list. Distinct from
      Saved Searches (deliberate, named, never auto-pruned). Bumped to 1.14.25.
- [x] **Phase 4: Keyboard cheatsheet** `?` (when not typing) toggles `KeyboardCheatsheet` - a modal
      grouping every shortcut in the app (Global / Post viewer / Grid), collected from the various
      keydown handlers. Plain local `App` state, not part of the nav stack. Bumped to 1.14.26.
- [x] **Phase 4: Metatag value autocomplete** Previously anything with a `:` suppressed autocomplete
      entirely. `lib/metatags.ts` defines the operators + their completion behaviour: static enums
      from e621's cheatsheet (`rating:`/`order:`/`sort:`/`type:`/`filetype:`/`status:`/`locked:`/
      `parent:none`), `user`-family (`user:`/`fav:`/`favoritedby:`/`approver:`/`commenter:`/
      `noter:`/`voter:`) and `pool:` fetched live, and syntax hints for the comparison/date ones
      (`score:`/`date:`/`filesize:`/...). Backend: `autocomplete_users` (`users.json?
      search[name_matches]=<prefix>*`) and `autocomplete_pools` (`pools.json?search[name_matches]`,
      auto-wildcarded) - both **verified against e621ng's `User`/`Pool` `SearchMethods`**.
      `queries/useMetatagValues.ts` resolves enums synchronously and debounces the fetched ones;
      `SearchBar` shows them in the dropdown (mutually exclusive with tag autocomplete / recent
      searches) with shared arrow/Enter nav, committing `prefix:value` (keeping any leading `-`)
      as a chip. Bumped to 1.14.27.
- [x] **Phase 4: Search tabs** Browser-style parallel searches, a lightweight layer over the
      single-search model rather than N grid instances: `SearchTab { id, query }` (session-only,
      not persisted, not in the nav back-stack). `nav.activeQuery` stays the one source of truth;
      a sync effect writes it back into the active tab, so tag actions / Back / shuffle keep the
      tab's stored query current. Switching a tab = `replaceNav({...INITIAL_NAV, activeQuery})`
      (+ clears nav history, since per-tab history isn't modelled) so the one `PostGrid` re-points
      - React Query's cache (`usePostsQuery` `gcTime` raised to 10 min) serves the other tab's
      already-paged results, though scroll resets to top. `TabBar` (shell, shown only at 2+ tabs)
      + a `Columns2` shell button + `Ctrl+T`/`Ctrl+W`/`Ctrl+Tab`/`Ctrl+1..9`. Bumped to 1.14.28.

- [x] **Top-bar declutter into 3 menus** The header had ~15 controls; the user asked to keep only
      Refresh + Select on the bar and fold the rest into menus. New shared `components/ui/Menu.tsx`
      (`Menu`/`MenuItem`/`MenuSeparator`/`MenuLabel`/`MenuRow`, outside-click/Escape/`MenuCloseContext`
      auto-close - replaces the hand-rolled popover pattern). Bar is now:
      `[Back?] [home] [Search] [Refresh] [Select] [View ▾] [Menu ▾] [Account ▾]`.
      - **View** (`SlidersHorizontal`): thumbnail-size slider, "Show blacklisted posts" toggle
        (moved out of the loose row above the grid), New tab, Fullscreen, and the full Slideshow
        section (interval/transition/shuffle/Start - the old `AppShell` popover, inlined).
      - **Menu** (hamburger): Popular, Saved searches, Forum (dot), Downloads (count), Random posts,
        ───, Keyboard shortcuts, Settings. Trigger shows an accent dot when forum-unread or a
        download is active.
      - **Account** (avatar via `useAvatarUrl`, or `User` glyph signed-out; mail dot): Profile,
        Your favorites, Your sets, Messages (count), ───, Switch to {other site}, and a
        non-interactive connection-health status line (absorbs the old site-toggle button + its
        health dot). Signed-out: a single "Sign in (Settings)" item + the site switch.
      Bumped to 1.14.29. View-menu icon later changed to `Eye` (1.14.30).
- [x] **Profile redesign + Help page** (1.14.31)
      - `ProfilePanel` reworked: an accent-gradient hero banner with a 112px avatar punched out
        over its lower edge, larger name + level pill, a `Joined · #id` meta line and an "Open on
        {site}" external link. "Posts" / "Favorites" are now `BigAction` cards (accent icon
        circle, hint line, chevron); the stats grid gained a per-tile lucide icon; feedback is a
        3-up tile row. Same props/data (`useUserProfileQuery` + `useAvatarUrl`), no new fields.
      - `components/Help/HelpPanel.tsx` - a full-screen guide (Menu → Help, plain local state
        like the cheatsheet, `Esc` to close) with a `md:` sticky section list on the left and 14
        prose sections (getting started, searching, ratings, blacklist, grid, multi-select,
        viewer, slideshow, tabs, places, downloads, reverse search, settings, tray/hotkey).
        Section-list clicks `scrollIntoView` the matching `<section>` ref.
      - **(1.14.32)** Profile avatar is now an aspect-preserving squircle (`rounded-[24px]`, `h/w-auto`
        + `max-h-[104px]/max-w-[168px]`, so a non-square e621 avatar shows uncropped) keeping its
        `border-4 border-[rgb(var(--accent))]`. The hero banner is **adaptive** - `lib/dominantColor.ts`
        samples the avatar's most-prevalent colour (discounting near-white/black) and washes it
        across the banner, falling back to the accent gradient. The e621 CDN sends
        `Access-Control-Allow-Origin: https://e621.net` (not `*`), so a canvas read of the plain
        `<img>` taints - a new `downloads::fetch_image_data_url` command (CDN image → `data:` URL,
        4 MB cap) makes the bytes same-origin so the canvas can read them.
      - **(1.14.33)** Three tweaks after user feedback: (1) the banner now **fades out at the
        bottom** via a `mask-image` alpha gradient instead of ending on a hard line; (2) the
        colour algorithm was picking a large grey region over the actual hue - `pickDominant` is
        now the **saturation²-weighted average** of the colourful, non-extreme pixels (falls back
        to the plain average only when there's almost no colour anywhere), which returns the
        avatar's real accent instead of grey (verified offline against a real avatar: old picked
        `#c2b9b4`, new picks `#aad560`); (3) a stronger drop shadow behind the avatar.
- [x] **Profile: upload level (upload karma)** (1.14.34) e621ng's newer `method_attributes` expose
      `upload_karma`, `level_string`, `base_upload_limit`, `post_upload_count`/`post_update_count`/
      `note_update_count`, `upload_karma_free`, `can_approve_posts`, `is_verified`, `is_banned`,
      `can_upload_free` - all added to `UserProfile` (`models.rs` + `models/user.ts`). e621 derives a
      0-10 "upload level" from `upload_karma` on a log scale (`User.level_from_karma`); it's *not*
      serialized, so `models/user.ts`'s `uploadKarmaLevel` / `uploadKarmaProgress` recompute it
      from e621ng's **default** thresholds (l1 100, l10 10 000, scale 4.5 - a caveat, but they
      check out: real top uploaders at ~80-110k karma all land at level 10). `ProfilePanel` now
      uses `level_string` for the privilege pill (was mapping the numeric `level` itself), adds an
      "Upload Lv N" pill + a "Verified" pill, and a new **Contribution** section: an upload-level
      progress bar (karma to the next level), "Post approver" / "Bypasses upload queue" chips, and
      Uploads / Tag edits / Note edits / Upload-limit tiles. Stat-tile markup factored into a
      `StatGrid` helper.

This finishes the user's brainstormed post-Phase-3 batch (Popular, random/shuffle, grid hover
quick-actions, parent/child, post sets, related tags, multi-select + bulk, download queue, true
fullscreen, recent search history, keyboard cheatsheet, metatag autocomplete, tabs). None
live-tested beyond what the user has confirmed inline (adding to sets works; shuffle reshuffle
and related-tags fixes verified via e621ng source).

- [x] **Fixed (high priority): broken pagination for non-default `order:` searches** (1.14.36)
      User hit it with `solo male order:score` - after a few pages the results collapsed to
      single-digit-score posts, with big gaps and repeats vs. the website. Root cause: `usePostsQuery`
      always used e621's `page=b<id>` keyset cursor, which **only honours the default id-descending
      order** - with `order:score` (or favcount/random/…) e621 silently reinterprets it as "id < N"
      and returns a near-random low-relevance slice. Reproduced directly against the API (keyset
      page 2 of `order:score` → scores 87/4/17/97/12 instead of ~6900). Fix: `paginationMode(tags)`
      - keyset for no-order / `order:id` / `order:id_desc`, e621's **numbered `page=N`** (capped at
      750, its hard limit) for everything else, which honours the sort. `fetchLogicalPage` handles
      both modes (the blacklist-hop logic advances a page number instead of a cursor in numbered
      mode). `App.tsx`'s `posts` memo now also **de-dupes by id** - defends against `order:random`
      handing back an already-shown post across numbered pages (masonic keys cells by id), and any
      transient page-boundary overlap.
- [x] **Delete dmails** (1.14.37) `DELETE /dmails/:id.json` - `delete_dmail` command; e621ng's
      `dmails#destroy` soft-deletes (`update_column(:is_deleted, true)`) *before* rendering a
      template-less JSON response, so like `create_dmail`'s 406 a success can come back non-2xx -
      only 401/403/404 are surfaced as errors, and the frontend refetches the inbox as the source
      of truth. `useDeleteDmails(site)` deletes a batch sequentially (rate limit), optimistically
      (`removeDmailsFromCache`), and invalidates the inbox + `me` profile on settle. `MessagesPanel`:
      a `CheckSquare` toggle in the list header enters multi-select (checkbox per `DmailRow`, click
      toggles instead of opening) with a bottom Delete/Cancel bar; `MessageDetail` gets a two-click
      Delete button.
- [ ] **Username change history** - researched, not implementable. e621ng still tracks it
      (`UserNameChangeRequest` model + `user_name_change_requests` table), but the only API is
      `moderator_only` for the index and self-only-by-id for `show` (with no way to enumerate your
      own request ids). It isn't in any of `users.json`'s serialized attribute lists, and e621's
      own current profile pages don't surface it either. No member-accessible data to build this on.
- [x] **Fixed: TagChip menu spilled off-screen / forced page scrollbars** (1.14.38) The `TagChip`
      action menu was `absolute left-0 top-full` inside the narrow (`w-80`, `overflow-y-auto`)
      viewer sidebar, so a chip near the right edge or bottom pushed the menu past the viewport and
      the page grew scrollbars. Now `position: fixed`, positioned from the chip's
      `getBoundingClientRect()` and clamped to the viewport (flips above when it won't fit below),
      rendered off-screen+hidden until measured, and closed on any scroll/resize (a fixed element
      can't track the scrolling sidebar). The `AppShell` `Menu` component is safe by construction
      (header at top, right-aligned).
- [x] **Forum: oldest-first threads + post search** (1.14.39)
      - **Ordering**: `forum_posts.json` defaults to newest-first; a thread should read
        top-to-bottom. `get_forum_posts` now sends `search[order]=id_asc` and `useForumPostsQuery`
        switched to numbered pages (keyset `b<id>` only works for the default order - same lesson
        as the `get_posts` pagination fix). A new reply is still the highest id / last page, so
        `useForumReply`'s append-to-last-page patch is still correct.
      - **Search**: `search_forum_posts` command (`forum_posts.json?search[body_matches]=`, public,
        newest-first, numbered). `ForumPanel`'s list view gets a debounced search box; a query
        (≥2 chars) swaps the topics list for result rows (topic title + creator/date + a
        tag-stripped snippet, click opens that topic). Titles come from one batched
        `get_forum_topics(ids=…)` call (new optional `ids` param → `search[id]=1,2,3`), via
        `useForumTopicTitles`.
- [x] **Fixed: intermittent "signed out / theme reset / factory reset" on relaunch** (1.14.40)
      User saw it especially during dev sessions (my rebuilds). Three compounding causes, all
      worsened by `tauri dev` SIGKILLing the running app on every rebuild:
      1. **`paths::data_root()` was not stable.** It probed `exe_dir/data` for writability every
         call and fell back to `%LOCALAPPDATA%\Monosodium Desktop` (empty) on *any* failure - and
         an antivirus scan of a freshly-built exe, or a lock during an active rebuild, makes that
         probe fail transiently. The app then read its config from the empty location = looks
         factory-reset. Now: **once either location already holds real data (any of settings.json
         / saved-searches.json / credentials.dat / .vault_check / search-history.json), that
         location wins unconditionally** - the writability probe (now retried 6×) only decides for
         a genuinely-fresh install.
      2. **Every write in the app was `std::fs::write` (non-atomic).** A kill mid-write truncates
         the file; a truncated `credentials.dat` decrypts to nothing = silently signed out. New
         `paths::write_atomic` (temp file + flush + rename-over, atomic on Windows and POSIX) now
         used by `credentials.rs`, `vault.rs` (`.vault_check` + the enable/disable rewrites), and
         `cache.rs`.
      3. **`tauri-plugin-store` also does non-atomic `fs::write`** for settings.json /
         saved-searches.json (can't patch it). `paths::guard_store_files`, run at startup before
         the plugin loads, keeps a `.bak` of the last-known-good copy and restores it if the live
         file comes back empty/corrupt. `reset_vault` clears the `.bak`s too.

Second brainstormed batch, built sequentially on the user's list order: "Advanced search builder,
artist pages, wiki browser, post history, local collections, theme override, blacklist tester, ID
list import" + a Help-page refresh. All e621 API shapes verified against e621ng source and/or a
live call before implementing (per user instruction - no more guessing).

- [x] **Advanced search builder** (1.14.42) `components/Search/SearchBuilder.tsx` - a centered
      modal opened from a `SlidersHorizontal` button in `SearchBar` (and `AppShell`'s
      `onOpenSearchBuilder`). `lib/searchBuilder.ts`: `SearchCriteria` (tags, ratings, order,
      minScore, minFav, dateFrom/To, fileType), `parseCriteria(query)` / `buildQuery(c)` round-trip
      against real e621 metatags (`score:>=N`, `favcount:>=N`, `type:X`, `date:A..B`, `order:X`,
      `~rating:` OR-groups). Applying runs it as a normal search.
- [x] **Artist pages** (1.14.43) `components/Artist/ArtistPanel.tsx` - full-screen overlay for an
      artist tag (opened from `TagChip`'s menu "Artist page" on category-1 tags, or `InfoPanel`).
      Backend: `get_artist` (`artists.json?search[name]=`), `get_artist_dnp`
      (`avoid_postings.json?search[artist_id]=`, `is_active` filtered client-side). Shows a red DNP
      warning banner, other-names chips, active + dead URL list (`urlSiteLabel` maps known hosts),
      DText notes, and View posts / Open on site / Linked account actions. `Artist`/`ArtistUrl`/
      `DnpEntry` models added to `models.rs` + `models/artist.ts`.
- [x] **Wiki browser** (1.14.44) `components/Wiki/WikiPanel.tsx` - full-screen overlay with a
      tag-autocomplete input (exact-tag only; `wiki_pages.json` wildcard/`title_matches` returns
      similarity junk). Shows the wiki body (DText), category chip + post count, and
      Aliases/Implies/Implied-by/"Frequently seen with" chip sections that navigate within the
      panel. Backend: `get_tag` (`tags.json?search[name]=`), `get_tag_relations` (3 calls:
      `tag_implications` antecedent + consequent + `tag_aliases` consequent, all
      `search[status]=active`), plus the existing `get_wiki_page`. `TagInfo`/`TagRelations` models;
      `parseRelatedTags` splits e621's `"name count name count"` string. Opened from `TagChip`'s
      "Wiki page" (all categories) and `AppShell`'s Menu → Wiki.
- [x] **Post history** (1.14.45) A third `PostViewer` sidebar tab (Tags / Comments / History).
      `components/PostViewer/HistoryPanel.tsx` + `usePostVersionsQuery` (infinite, numbered pages,
      `LIMIT=40`). Backend: `get_post_versions` (`post_versions.json?search[post_id]=`, newest
      first). Per version: `v{n}`, updater (clickable → profile), date, edit reason, +added
      (green) / −removed (red, struck) tag chips, and rating/parent/source/description-change
      flags. `PostVersion` model.
- [x] **Local collections** (1.14.46) Purely client-side post collections - no e621 account, no
      server, own `collections.json` `tauri-plugin-store` file (`state/collectionsStore.ts`, same
      pattern as `savedSearchesStore.ts`). `models/collection.ts`: `{id, title, category, postIds,
      createdAt, autoDownloadFolder}`. `category` is a freeform grouping label ("" →
      "Uncategorized"); `autoDownloadFolder`, set via `@tauri-apps/plugin-dialog`'s
      `open({directory:true})`, makes newly-added posts auto-enqueue for download there
      (`state/useAddToCollection.ts` - adds ids, then `downloadsStore.enqueue`s only the ones that
      were actually new). `components/Collections/`: `CollectionsPanel.tsx` (full-screen overlay,
      list grouped by category with a create form (title + category, category `<datalist>` of
      existing ones) + inline two-click delete; open one → `CollectionGridView` reusing
      `PostGrid`/`PostViewer` like `SetsPanel`'s `SetGridView`, with an auto-download-folder
      picker in the header and remove-from-collection via `PostViewer`'s `extraToolbarActions`),
      `CollectionPicker.tsx` (toolbar popover in the main `PostViewer` for the single open post),
      `CollectionPickerDialog.tsx` (centered modal for the multi-select bar's new "Collection"
      button - not account-gated, unlike "Add to set"). Posts fetched via
      `useCollectionPostsQuery` (`id:` search, re-sorted to stored order, 320 cap - same approach
      as `usePoolPostsQuery`). Wired into `App.tsx` as `NavState.collectionsOpen`; reachable from
      `AppShell`'s Menu → Collections (works signed out). No Rust changes.
- [x] **Theme override** (1.14.47) `Settings > Appearance` gains a System / Light / Dark segmented
      control (`settingsStore.themeMode`, persisted). `lib/theme.ts` resolves the mode to a
      concrete light/dark and stamps `data-theme` on `<html>` (+ `style.colorScheme`), keeping a
      `matchMedia` listener alive for OS changes while on "system". `index.css` swaps Tailwind's
      `dark:` variant to an `@custom-variant` that keys off `[data-theme="dark"]`, with a
      `prefers-color-scheme` + `:root:not([data-theme])` fallback for the pre-boot frame; the
      plain-CSS body rules got the same treatment. `main.tsx` calls `applyTheme(cachedThemeMode())`
      before first paint from a `localStorage` mirror so a forced theme doesn't flash the OS one
      before the store hydrates; `App.tsx`/`PostWindow.tsx` re-apply from the store on
      `themeMode` change. Added to `lib/backup.ts`'s snapshot (`?? "system"` on read). No Rust
      changes.
- [x] **Blacklist tester** (1.14.48) A `BlacklistTester` sub-component in
      `components/Settings/BlacklistSection.tsx` - paste a post ID or a `posts/<id>` URL, fetch it
      (`getPosts` `id:` search), and see a line-by-line breakdown of how the *draft* blacklist
      (unsaved edits included) treats it: verdict ("hidden by N lines" / "not blacklisted"), each
      matching line highlighted red, each non-matching line greyed with "post lacks {tags}".
      `lib/blacklist.ts`'s new `testBlacklist(entries, post)` reuses the same `postTagSet` +
      "every tag present" check the real filter uses (so it faithfully mirrors the app's
      no-negation behaviour, confirmed against the reference app's `entry.all { it in postTags }`).
      No Rust changes.
- [x] **ID list import** (1.14.49) `components/Search/IdListImportDialog.tsx` - a modal (Menu →
      "Open post IDs…") that takes a free-form paste (commas / spaces / newlines / post URLs),
      pulls every `\d+` out, dedupes, caps at 320, and runs it as one `id:a,b,c` search through
      the normal grid. Verified live that e621 accepts a comma list in one `id:` metatag (returns
      the posts in id-desc order regardless of input order - fine for a grid, and keyset
      pagination Just Works since that's the default order). No Rust changes.
- [x] **Help page refresh** (1.14.50) `components/Help/HelpPanel.tsx` updated for everything the
      two post-Phase-3 batches added: two new sections (**Artists & the wiki**, **Collections**),
      the viewer's History tab + Artist-page/Wiki-page tag actions, the advanced search builder +
      ID list import in Searching, the blacklist tester + Sort A–Z in Blacklist, the Collection
      bulk action, forum search, dmail delete, the theme control, and collection auto-download in
      Downloads.
- [x] **Fixed: "Couldn't load history" on the post viewer's History tab** (1.14.51) `get_post_versions`
      deserialized straight into `Vec<PostVersion>`, and `post_versions.json` sends `reason` (and
      potentially `updater_name`) as an explicit `null` on any edit made without an edit reason -
      `#[serde(default)]` only rescues a *missing* key, not a present-but-null one, so a single
      such row in the page failed the whole `.json::<Vec<PostVersion>>()` and surfaced as the
      generic error state. Added a `null_to_empty_string` deserializer helper in `models.rs` and
      applied it (alongside the existing `default`) to `PostVersion`'s `reason` and `updater_name`.
      Repro: post 5000000's v7 has `"reason":null`. No frontend changes. Live-tested by the user
      (2026-10-12): post 5000000's History tab loads all versions, v7 included.

- [x] **User Dashboard + About page + vote/favorite in-flight feedback** (1.14.52) A brainstormed
      batch, built together.
      - **User Dashboard** (`components/Dashboard/DashboardPanel.tsx`, Menu → Dashboard,
        `nav.dashboardOpen`) - local-only usage analytics e621 doesn't track. `state/statsStore.ts`
        (own `stats.json` tauri-plugin-store file, same pattern as savedSearchesStore; debounced
        3s writes, `flushStats()` on hide/unload) holds lifetime totals (posts viewed / unique,
        searches, favourites ±, votes ↑↓, downloads + bytes, slideshow ms, API calls + bytes,
        estimated media bytes, active ms / sessions / longest), per-site splits, 140 days of daily
        buckets, a capped seen-post-id list (20k, doubles as a future "seen" store), a searched-term
        frequency map, and viewed-artist/character/copyright tallies. Every recorder is gated on the
        new `settingsStore.usageStatsEnabled` (default **on** - all local, nothing sent; Dashboard
        → Manage toggle + Reset).
        - **Time in app**: `lib/usageSession.ts` - foreground-active time (visible + focused + input
          within a 5-min idle cutoff); a blur pauses the clock, hide/idle/unload ends the session;
          15s rolling flush so a `tauri dev` kill loses ≤15s.
        - **API calls / bytes**: two `AtomicU64` module statics in `src-tauri/src/api.rs` -
          `request()` bumps the call count, `ensure_success` adds each response's `Content-Length`.
          New `get_api_metrics` command; `queries/useApiMetricsFold.ts` polls it every 30s and folds
          the delta into statsStore (both sides reset to 0 per launch, so a 0-baseline delta is
          correct across restarts, boot calls included). Statics not `AppState` fields so
          `ensure_success` needn't thread state through ~40 call sites.
        - **Data used** is an estimate (per the user's choice): `post.file.size` for each distinct
          post opened full-size in the viewer this session + completed downloads + exact API bytes.
          Thumbnails aren't counted. Labelled "≈" everywhere.
        - **Favorites analysis** (`lib/favoritesAnalysis.ts` + `queries/useFavoritesAnalysisQuery.ts`)
          - a button-triggered fetch of up to 640 `fav:<name>` posts (2 keyset requests, React-Query
          cached 5min), rolled up client-side into rating / filetype / score-bucket / year / top-
          artist / top-character bars. **Account** section reuses the polled `users/me.json` query +
          `uploadKarmaProgress`.
        - Charts (`components/Dashboard/charts.tsx`) are hand-rolled inline SVG/CSS - single-hue
          (accent), recessive tracks, direct value labels, native `title` tooltips - no chart lib,
          matching the app's zero-extra-deps approach (the `dataviz` skill's guidance, scoped down
          to what a settings-style panel needs).
        - **Backup**: `usageStatsEnabled` + lifetime aggregates (`statsBackupAggregates()`) go in
          the snapshot; per-day history / seen-ids / tag tallies deliberately don't (per the user's
          "aggregates only" choice, matching the search-history precedent). `lib/backup.ts`.
      - **About page** (`components/About/AboutPanel.tsx`, Menu → About, plain local state like
        Help) - app name + live `getVersion()`, the tagline *"Conceptualized by humans, constructed
        by robots, built with love."*, developer (Procione DeConti, Telegram + GitHub-repo links -
        no email, per the user's choice), and a curated "Built with" stack list (languages +
        frontend/backend/platform libs; names only, with a keep-in-sync comment since the runtime
        can't read package.json/Cargo.toml).
      - **Vote/favorite in-flight feedback** (the user's third ask - e621 can lag noticeably, hard
        to tell if a tap registered): the up/down/favorite `IconButton`s in `PostViewer`'s toolbar
        swap their glyph for `<Spinner>` while the mutation `isPending` (keyed to `vote.variables
        .direction` so only the pressed arrow spins) and disable during the request. Same on
        `PostThumbnail`'s hover cluster - `PostGrid` now hands it `mutateAsync` (was `mutate`) so
        the thumbnail can `await` and show a per-button `favBusy`/`voteBusy` spinner without a
        shared/ churning pending set. `usePostMutations` also now feeds `recordVote`/`recordFavorite`
        into statsStore, and `downloadsStore` records completed-download bytes.
      - Live-tested by the user (2026-10-12): the dashboard, the About page, and the spinner
        feedback all work.

- [x] **Favorites-analysis: shareable card export + any-user analysis** (1.14.53)
      - **Share card** - `lib/favoritesCard.ts` builds a self-contained "Favorites, wrapped" SVG
        (1080×1500, accent-coloured, big score tiles + top-artist bars + a ratings segmented bar +
        character/series chips + a cheeky rating-based one-liner). `lib/exportCard.ts` rasterises
        it on a canvas at 2x → **PNG** (`canvas.toBlob`, written verbatim by `export::save_export_file`)
        or **PDF** (rasterise to JPEG, `export::save_pdf_with_jpeg` hand-builds a minimal one-page
        image PDF - `/DCTDecode` embeds the JPEG bytes directly, no PDF crate). `src-tauri/src/
        export.rs` + 2 commands; `save()` dialog is already covered by `dialog:default`. New
        `components/Dashboard/FavoritesCardDialog.tsx` - live SVG preview + Save PNG / Save PDF +
        "Show in folder".
      - **Analyze another user** - `useFavoritesAnalysisQuery` generalised to take a username **or
        numeric id** (all-digits → resolved via `users/<id>.json` first) and to return the resolved
        `name`. New `components/Dashboard/OtherUserAnalysis.tsx` (a username/ID field) + a
        "Analyze another user" Dashboard section; runs the identical breakdown on any user's public
        favourites, with the same share-card export. The old inline `FavoritesAnalysisView` moved to
        its own file and now carries the "Share card" button for both the signed-in and other-user
        cases.
      - `lib/modalStack.ts` - a depth counter so `DashboardPanel`'s window-level Escape handler
        stands down while `FavoritesCardDialog` is stacked on top (two capture-phase `window`
        listeners fire in registration order, so the inner one's `stopPropagation` is too late).
      - Live-tested by the user (2026-10-12): the PNG/PDF export works as expected.

- [x] **Favorites analysis: progressive/unbounded fetch + card fixes** (1.14.54)
      - **Progressive fetch** - replaced the fixed "2 requests / 640 posts" `useFavoritesAnalysisQuery`
        (deleted) with `queries/useFavoritesAnalysis.ts`, an imperative page-by-page fetch:
        `components/Dashboard/FavoritesAnalysisRunner.tsx` lets you type a favourite count or hit
        **ALL**, shows an estimated request count + wall-clock time (with the caveat that using the
        app shares the same rate limit and slows it), then runs with a live progress bar + elapsed
        + ETA and a **Cancel** (which still analyses whatever was fetched, flagged "stopped early").
        **The rate limit is structurally safe** - every page goes through the normal
        `get_posts` → `request()` → shared per-site governor (burst 2, then 1/sec), one `await` at a
        time, so it can't exceed the limit and naturally yields to other app activity. Pages fold
        into a streaming accumulator (`favoritesAnalysis.ts` reworked: `createFavAccumulator` /
        `addToFavAccumulator` / `finalizeFavAccumulator`) and are discarded, so memory stays bounded
        regardless of count. `favorite_count` from the resolved profile drives the pre-run estimate;
        for a name it's resolved via `autocomplete_users` → `get_user` (an id is `get_user`
        directly). Used for both "Your favorites analysis" and "Analyze another user".
      - **Excluded tags** - `sound_warning` and `conditional_dnp` are dropped from the artist and
        character/series tallies (`EXCLUDED_TAGS` in `favoritesAnalysis.ts`).
      - **Card rendering fixes** (`lib/favoritesCard.ts`) - the `font-family` was unquoted
        (`Segoe UI` parsed as two families → fallback); now `'Segoe UI', …`. Chip / legend widths
        and name truncation were guessed from character counts (overflow on wide glyphs, trailing
        slack on narrow ones); now measured with a real canvas `measureText`, and long labels
        `fit()`-truncated to the space available. Layout spacing tightened up with baseline-aware
        positions.
      - `lib/modalStack.ts` note: `DashboardPanel`'s Escape handler already guards on `modalOpen()`;
        the runner's Cancel/reset don't need it.
      - Live-tested by the user (confirmed 2026-10-12).

- [x] **Share card: avatar + segmented artist bars** (1.14.55) `avatarId` is now threaded from
      `resolveUser` (→ `UserProfile.avatar_id`) / the signed-in profile through the runner and
      `FavoritesAnalysisView` into `FavoritesCardDialog`, which resolves it via `useAvatarUrl` and
      `fetch_image_data_url` (→ a same-origin `data:` URL, since the raw CDN image would taint the
      rasterising canvas) and hands it to `buildFavoritesCardSvg`. The card draws it as a
      clipped circle top-right with an accent ring, or a monogram circle when it can't be fetched;
      the name column narrows to clear it. **Top-artist bars reworked**: the count moved out to the
      right of the bar (was overlapping the bar's end), the bar is shorter, and the fill is now a
      row of ~20 little accent blocks (`segBar()`) instead of one solid rounded rect - the "fun"
      look asked for. Live-tested by the user (confirmed 2026-10-12).

- [x] **Card avatar → aspect-preserving squircle + favourites-count gap explained** (1.14.56)
      - **Squircle** - the card avatar is now a rounded-rect (`rx 24`) sized to the image's real
        aspect ratio (max dimension 128), matching ProfilePanel, instead of a cropped circle.
        `FavoritesCardDialog` loads the fetched `data:` URL into an `Image()` to read
        `naturalWidth/Height` and passes `avatarAspect` to `buildFavoritesCardSvg`.
      - **The "2,040 favourites but only 2,021 analysed" gap** - e621's `fav:<name>` search hides
        posts that were later deleted, but `favorite_count` still counts them. Fixed by searching
        `fav:<name> status:any`; the residual (hard-removed / destroyed posts) is now surfaced as a
        one-line note under the results ("Analyzed N of M — the other K point to posts that have
        been removed…"). Also: the accumulator now slices each page to the exact remaining budget
        so "analyze 500" gives 500, not up to 819.
      - Live-tested by the user (confirmed 2026-10-12).

- [x] **Bulk un-favorite** (1.14.57) A new **Unfavorite** button in the grid multi-select
      `SelectionBar` (shown when signed in, enabled when the selection contains favourited posts;
      **two clicks to confirm** since it's bulk-destructive and tedious to undo). `App.tsx`'s
      `bulkFavorite`'s `bulkFav` state generalised to `bulkAction {kind: "favorite"|"unfavorite",
      done, total}` so the progress label + which button spins track the running op;
      `bulkUnfavorite()` mirrors `bulkFavorite()` (sequential `mutateAsync`, skip single failures).
      When the active query is the signed-in user's own favourites (`lib/searchQuery.ts`'s new
      `isOwnFavoritesView` - `fav:me` or `fav:<name>`), the removed posts are pruned from the grid
      immediately via `postCache.ts`'s new `removePostsFromCache` (and dropped from the selection);
      anywhere else they stay put (still valid results) and just lose their heart. Live-tested (2026-10-12).

- [x] **Favorites analysis: deleted-post toggle, exact user lookup, card polish** (1.14.58)
      - **"Include deleted posts" toggle** (default on) in the runner config - `status:any` is now
        opt-in rather than hardcoded; `favoritesAnalysis.ts` also counts `deletedCount` (posts
        whose `flags.deleted`), surfaced as a note under the results. The gap note now tells you to
        turn the toggle on if it's off.
      - **Exact user lookup** - "analyze another user" resolved names via `autocomplete_users`
        (prefix match, limit 10) then **fell back to `matches[0]` when the exact name wasn't in the
        top 10** - so a common prefix (or a name past result 10) silently analysed the *wrong*
        account, whose `favorite_count` might be null → "count isn't published". New
        `get_user_by_name` command (`users.json?search[name_matches]=<name>*&limit=100`, exact
        case-insensitive match, then re-fetches the show endpoint for the full stat attributes;
        **no fuzzy fallback** - a clear "No user named X" instead). The runner now **resolves the
        user up front** (before showing the count/ALL config) so the estimate is real, and says
        "the favourite count isn't shown (may be private)" only when it genuinely is.
      - **Card**: the avatar is bigger (172 vs 128) and vertically centred on the header text
        block instead of pinned to the top. The rating "vibe" line is now data-driven -
        `"72% explicit · top pick: wolf"` - replacing the three canned jokes (`RATING_VIBE`
        deleted; *"No further questions."* was the Explicit one).
      - Live-tested by the user (confirmed 2026-10-12).

- [x] **Share card: image-backed artist rows + tag chips, "Final Verdict" line** (1.14.59)
      - `favoritesAnalysis.ts`'s accumulator now also keeps, per top artist, the highest-scored
        favourited post's thumbnail URL, and per top character/series tag a small reservoir of
        favourite thumbnails (`Bar.image`). `FavoritesCardDialog` additionally does one
        rate-limited `order:score` search per top-5 artist for their *all-time* top post (falling
        back to the best favourite), then fetches every thumbnail as a `data:` URL
        (`fetch_image_data_url`, CDN, parallel) and passes `artistImages`/`tagImages` to the card.
        Save is gated behind a "Preparing card images…" state (25s timeout) while that runs.
      - `favoritesCard.ts`: **top-artist rows** are now full-width bands (`rowH` 78) with the
        artist's top post as a faded, scrimmed background (`bgImage()` - clipPath + image +
        `#0e0e14` scrim so text contrast holds); the count sits top-right, the segmented bar
        spans the bottom. **Tag chips** are bigger (h 56, 24px text) with a favourite behind each.
        Card grew to 1080×1740.
      - **"Final Verdict"** box near the bottom - a one-liner picked at random from a 25-line pool
        keyed by the dominant rating (`RATING_VERDICT`), or, when the split is near-even across all
        three ratings (max−min share ≤ 16pts), a label-less centred "secret" line from a separate
        5-line pool (`VERDICT_BALANCED`, longer/multi-line). `pickFinalVerdict()` is called once by
        `FavoritesCardDialog` (via `useState` initialiser) and passed in as `verdict`, so it's
        stable across the preview's image-load rebuilds but fresh each time the dialog opens. The
        header keeps its data-driven `"72% explicit · top pick: wolf"` line.
      - **(1.14.60)** All four verdict pools filled with the user's real lines (25/25/25 + 5).
        Card grew to 1080×1750; the verdict box wraps to 2 lines (rating pools) / up to 4 (the
        longer secret lines) and sizes/positions itself off `CARD_H` and the footer.
      - **(1.14.61 / .62 / .63)** Size-tiered verdict pools: `RATING_VERDICT_5K`/`_10K`
        (Safe/Questionable/Explicit) + `VERDICT_BALANCED_5K`/`_10K`. `pickFinalVerdict` draws
        **exclusively** from the highest tier the analysed sample qualifies for -
        `total >= 10000` → 10k pool, else `>= 5000` → 5k pool, else the normal 25-line pool
        (falling through only if a tier is empty). `{count}` tokens in any line are replaced with
        the analysed count (`toLocaleString`) at card time. These run long, so the verdict
        renderer switches to a centred / label-less / up-to-5-line layout automatically whenever
        the chosen line wraps past 2 lines (was: only for the balanced pool).
      - Live-tested by the user (confirmed 2026-10-12).

- [x] **Favorites analysis: 30-minute result cache + 30-second start gap** (1.14.64 / .65)
      `state/favoritesAnalysisCache.ts` (own plaintext `favorites-analysis-cache.json`
      tauri-plugin-store file, not in the backup) does two things, both honouring e621's "make as
      few API requests as possible" guidance:
      - **Result cache**: a completed analysis (per site + user, ≤10 entries) is shown from cache
        for **30 minutes** - re-opening the Dashboard renders the cached result instead of
        re-fetching, skipping even the name→id lookup. `FavoritesAnalysisResult` gained
        `cancelled` / `favoriteCount` / `gap` / `includeDeleted` so the cached view reproduces the
        live-run notes. "Analyze again" is available (subject to the gap) - looking at cached
        results doesn't lock you out.
      - **Start gap**: starting *any* analysis (Start / Analyze again, across both the
        "your favorites" and "another user" runners - it's a shared `lastStartedAt`) is gated to
        once per **30 seconds**, with a "wait ~Ns (API courtesy)" note and a 1s ticker that
        re-enables the button. Both the cache timestamp and the last-start time persist across app
        restart.
      - Live-tested by the user (confirmed 2026-10-12).
        (The card dialog's 5 `order:score` artist lookups are still per-open, outside this.)

- [x] **Share card: background images respect the signed-in user's blacklist** (1.14.66) The card's
      faded artist-row and tag-chip backgrounds now skip blacklisted posts.
      - Tag chips: `favoritesAnalysis.ts`'s accumulator only feeds **non-blacklisted** favourites
        into each tag's thumbnail reservoir (`addToFavAccumulator` takes the entries;
        `useFavoritesAnalysis` passes `settingsStore.blacklistEntries`). `Bar` gained
        `imageCandidates` (up to 8 clean URLs); the dialog picks one at random - empty ⇒ plain.
        **Counts/ratings/scores still include everything** - only the images are filtered.
      - Artist rows: the dialog's per-artist `order:score` lookup now fetches the top **5** and
        takes the first that passes the blacklist (`isBlacklisted`), falling back to the
        (already-clean) top favourite, else plain - the "reshuffle up to 5, then fail" the user
        described. Uses the *current* blacklist (effect re-runs if it's edited while the dialog is
        open); tag candidates use the analysis-time blacklist.
      - **(1.14.68)** Tag chips were repeating (the analysis reservoir is only the ~8 most-recent
        favs per tag). Now each chip does a fresh `fav:<user> <tag> order:random` search at card
        time (scoped to that user's favourites, plus the app user's rating filter, first
        blacklist-passing result), falling back to the reservoir then plain. The artist
        `order:score` search (whole-site) also gained the rating filter. Card prep is now ~13
        rate-limited calls (5 artists + 8 tags); `PREP_TIMEOUT_MS` raised to 45s.
      - Live-tested by the user (confirmed 2026-10-12).

- [x] **Favorites analysis: "Recently analyzed" history** (1.14.67) `components/Dashboard/
      RecentAnalyses.tsx` - a list of the fresh (< 30 min) cached analyses under "Analyze another
      user", each row: username · N favs · an `m:ss` countdown to when its cache lapses · an X to
      forget it. Clicking a row re-opens that cached result in the runner with no API calls
      (`OtherUserAnalysis` sets its `target`). `favoritesAnalysisCache.ts` gained `listFreshAnalyses`
      / `removeCachedAnalysis`, and entries are now keyed by the **resolved username**
      (`cacheAnalysis(site, result.name, …)`) so an id-typed lookup that resolves to an already-cached
      user shows the cache too (the runner re-checks after resolving). 1s ticker in the component
      drives the countdown and drops expired rows. Live-tested by the user (confirmed 2026-10-12).

- [x] **Performance pass 2** (1.14.70 - 1.14.73) Static-check only, no behaviour change beyond
      the two noted below. Investigated after a report of app-wide sluggishness on a fast laptop.
      - **(1.14.70) Opaque window.** Dropped `transparent: true` + `window_vibrancy::apply_mica`
        + the 60%-opacity body backgrounds. A translucent window is alpha-composited over the
        desktop every frame, which disables WebView2's GPU compositing fast paths on Windows and
        slows *all* scrolling/animation regardless of what's on screen - the single biggest
        always-on cost. `window-vibrancy` removed as a dependency. **Visible change**: no more
        Mica see-through; the window is a plain solid `rgb(243 243 243)` / `rgb(32 32 32)`.
      - **(1.14.71) No more `backdrop-blur`.** A viewport-sized `backdrop-filter` is one of the
        priciest paints in Chromium and re-runs whenever anything behind it changes. Every
        overlay already sat on a `bg-black/60`-`90` scrim, so it cost a lot and showed little.
        Removed from every overlay/dialog and the grid `SelectionBar`.
      - **(1.14.72) Viewer shows the sample, not the original.** `PostViewer` decoded
        `post.file.url` (full-res original, often multi-thousand-px / many MB, animated GIF/APNG
        at full size) on every open and slideshow advance. Now displays `post.sample.url` (~850px)
        with an **Expand** toolbar button to load the original for the current post (resets on
        nav). Videos unchanged; downloads still fetch the original; note-overlay alignment is
        measured from the rendered box so it's unaffected.
      - **(1.14.73) Lighter grid.** `PostGrid` `overscanBy` 3 → 2; `PostThumbnail`'s hover
        quick-action cluster is mounted only while that cell is hovered instead of permanently
        mounted-but-hidden on every cell.
      - **Deliberately not done this pass** (noted for later): the steady-state 30-60s polls
        (`useUserProfileQuery("me")`, `useApiMetricsFold`, `useHealthCheck`) that re-render App
        while idle; `statsStore.recordPostView` serializing the full snapshot (incl. a 20k-int
        array) through the vault crypto path on every viewed post; `usageSession`'s per-mousemove
        work; `display:none`-ing the grid behind an open overlay (marginal, and risks masonic
        scroll-position drift).
      - Live-tested by the user (confirmed 2026-10-12).

- [x] **Performance pass 3** (1.14.74 - 1.14.76) Static-check only, no behaviour change.
      - **(1.14.74) Credentials decrypted once, not per API call.** `api.rs::request()` - the
        chokepoint every e621/e6AI call goes through - loads the site's credentials to attach
        Basic Auth, and `credentials::read_all()` ran a full PBKDF2-HMAC-SHA256 derivation (210k
        iterations, ~100ms) + AES-GCM decrypt of `credentials.dat` *every time*: every posts
        page, every autocomplete fetch, every vote, the health/profile polls - latency on every
        response, a pinned worker thread. `credentials.rs` now caches the decrypted
        `CredentialsFile` in memory keyed by the secret string it was decrypted under. One writer
        (this process, via `write_all`, which refreshes the cache), so it only needs invalidating
        there; keying on the secret means a vault unlock/enable/disable forces a re-derive on the
        next read for free. `vault::reset_vault` clears it explicitly.
      - **(1.14.75) `usageSession` input handler throttled.** `onInput` (bound to `mousemove`
        among others) re-armed the idle timer + called `document.hasFocus()` on every event -
        dozens/sec - for a 5-minute idle cutoff. Now updates the exact last-input timestamp
        cheaply every event but does the real work at most 1x/sec.
      - **(1.14.76) `statsStore` write churn.** Persist debounce 3s -> 12s (stats are derived
        data; `usageSession` flushes every 15s and `flushStats()` fires on window-hide/unload, so
        nothing meaningful is at risk). `recordPostView`'s `seenPostIds` update was
        `.concat(id).slice(-CAP)` = two full copies of a 20k-element array per new post viewed;
        now one copy, trimmed only when actually over cap.
      - **Still not done** (from pass 2's list): the steady-state 30-60s polls re-rendering App
        while idle (`AppShell` isn't memoised - judged marginal, a ~50-node header reconcile
        every 30-60s, and memoising it properly means stabilising ~25 inline callbacks in
        App.tsx). The rest of pass 2's leftovers were done in pass 4 below.
      - Live-tested by the user (confirmed 2026-10-12).

- [x] **Performance pass 4** (1.14.77 - 1.14.79) Static-check only (`cargo check` + `vite
      build`), no behaviour change.
      - **(1.14.77) `tokio` off `full`.** Nothing in the crate calls `tokio::` directly (the
        runtime is Tauri's; the async is all `.await` on reqwest/governor futures), so `full` was
        pulling `process`/`signal`/`io-std`/etc. into the binary for nothing. Narrowed to
        `rt-multi-thread, sync, time, fs, net, io-util`; feature unification still gives
        tauri/reqwest whatever they enable themselves (`macros` etc. stay, pulled by tauri).
      - **(1.14.78) Compositor-only skeleton shimmer.** `.skeleton-shimmer` animated
        `background-position` on a gradient - a full-box repaint every frame, and a dozen loading
        cells can be onscreen during a fling. Now a `transform: translateX` pseudo-element.
      - **(1.14.79) Lighter `ZoomableImage` pan/zoom.** The box-measuring `useLayoutEffect` (two
        `getBoundingClientRect()`s, keyed on scale + offset) ran every zoom/pan frame for every
        image, but its only consumer is the note overlay, which most posts don't have - now
        skipped unless `notes` is non-empty. Drag-pan did a `setOffset` (full re-render) per
        mousemove event; coalesced to one per `requestAnimationFrame`, final position flushed on
        mouseup so the image doesn't snap back.
      - Live-tested by the user (confirmed 2026-10-12).

- [x] **UI pass** (1.14.80 - 1.14.86) A batch of look-and-feel / usability changes the user
      picked from a brainstorm. Static-check only (`tsc` + `vite build`); live-tested by the user (confirmed 2026-10-12).
      - **(1.14.80) Friendlier empty / error states.** New `components/ui/EmptyState.tsx` (dim
        icon + title + hint + optional action) replaces the bare one-liners. The main grid now
        distinguishes "no posts matched" from "every result is hidden by your blacklist" (each
        with its own fix hint). Also applied to the App error state, Downloads, Forum
        (topics + search), Messages inbox, Collections (list + detail), Saved searches, and
        Reverse image search (no-key / no-match). Small inline notes (comment threads, dropdown
        "no sets yet") left alone.
      - **(1.14.81) Lighter thumbnail info dock + hover polish.** The solid black metadata bar on
        every grid cell is now a soft bottom gradient showing only the colour-coded rating chip
        (and gold star if favourited) at rest; score + filetype fade in on hover. Hover: image
        zoom 1.03->1.02, a small lift, deeper shadow, combined `box-shadow`+`transform` ease-out.
      - **(1.14.82) Capped search-bar chip area.** A long query no longer grows the header
        unboundedly - the chip area maxes at ~2 rows and scrolls, pinned to the bottom (newest
        chips + the input) as tags are added and on focus.
      - **(1.14.83) Resizable post-viewer sidebar.** Drag the divider between the media pane and
        the info/tags sidebar (clamped 260-620px), double-click to reset. New
        `settingsStore.viewerSidebarWidthPx`, persisted and in the backup snapshot; the drag uses
        window listeners with a local width, committing to the store on release.
      - **(1.14.84) Grid keyboard navigation.** The grid container is focusable; arrows / h-j-k-l
        move a focus ring (up/down step by `positioner.columnCount`), Home/End jump to the ends,
        Enter/Space open the focused post (or toggle-select it in multi-select). The ring is a
        single positioned overlay driven by masonic's positioner (no per-cell re-render), with a
        scroll-into-view effect that falls back to a row-height estimate for unmeasured cells.
        Cheatsheet updated.
      - **(1.14.85) Overlay open/close animations.** New `components/ui/Overlay.tsx` - shared
        chrome with enter **and** exit animation (exit plays while still mounted, then fires
        `onClose` after 130ms), Esc handling, and a scrim. Three variants: `full` (Popular, Pool,
        Wiki, Sets, Collections), `sheet` (Settings, Profile, Artist, Saved searches, Forum,
        Messages), `dialog` (Keyboard shortcuts, Downloads). Close buttons / custom Esc drive it
        via a ref (`OverlayHandle.close`); panels with a nested view keep their own Esc (back out
        one level first) + `closeOnEsc={false}`. Scrim-click-to-close stays **off** by default
        (the panels' scrims were inert before); only the two dialogs opt in. The small pop-over
        pickers (`SetPickerDialog`, `CollectionPicker(Dialog)`, `IdListImportDialog`,
        `EasterEggDialog`, `RelatedTagsPanel`, `SearchBuilder`) were **not** converted - a
        follow-up if the inconsistency grates.
      - **(1.14.86) InfoPanel dedupes.** Dropped its private `formatBytes` for
        `lib/formatBytes.ts`; folded three identical accent-pill buttons into one local `InfoChip`.
      - Live-tested by the user (confirmed 2026-10-12).

- [x] **Thumbnail overlay rework** (1.14.87) Iterated live with the user (`PostThumbnail.tsx`).
      The grid at rest is now near-pure imagery.
      - **Top-right, always visible**, right-anchored so the fixed chips never shift: a crisp 15px
        square rating chip (was a rounded blob; "Q" uses a deeper orange, `#E06C0A`, for white-text
        contrast); a media-kind chip - `Clapperboard` for video (runtime shown inline in the chip),
        `ImagePlay` for gif/apng, `Image` for static; and a gold star chip only when favourited.
      - **Bottom scrim, hover-only** (`opacity-0 group-hover:opacity-100`), two rows: an
        `Artist: <names>` line (centred) then a full-width stats bar - `#id · score (ArrowBigUp) ·
        favourites (Heart) · filetype`, spread with a hairline rule centred in each gap. Stats
        fields drop right-to-left on narrow cells (favourites <200px, id <160px); `PostGrid` now
        passes the target column width down as `cellWidthPx`.
      - **`lib/artistTags.ts`** (new) - `isRealArtistTag` / `artistNames` / `formatArtists` strip
        the non-artist tags e621 files under category 1 (`sound_warning`, `conditional_dnp`,
        `epilepsy_warning`, `avoid_posting`, `unknown_artist`, `unknown_artist_signature`,
        `anonymous_artist`, `third-party_edit`, `sound_edit`). `favoritesAnalysis.ts` still has
        its own smaller `EXCLUDED_TAGS` - could switch to this later.
- [x] **New app icon** (1.14.88) A raccoon (papercraft style, e621 bowtie). Source is
      `raccute2.png` (2048² RGBA, already transparent) downscaled to `src-tauri/app-icon.png`
      (1024², kept in-repo for re-runs) and fed to `npm run tauri icon`, which regenerates
      `src-tauri/icons/*` - the window/taskbar/installer icons and the tray (same set). The
      `icons/android` + `icons/ios` sets `tauri icon` also emits were deleted (Windows-only app);
      `icons/64x64.png` added to the bundle manifest. No ImageMagick / sharp / PIL on this box -
      if the art changes, hand over an alpha PNG.
- [x] **Settings > Reset — full factory wipe** (1.14.89) New `ResetSection.tsx`, last section in
      `SettingsPanel`. Type-to-confirm (`ERASE`), then `relaunch()`.
      - **Deferred, not live** — same reason as Cache's clear: WebView2 holds file locks on its
        cache directory (`WebView2/`, which also holds the webview's `localStorage`, i.e. the
        pre-paint theme cache) while the app runs. `paths::request_full_reset` just drops a
        `.full_reset_pending` marker; `lib.rs::run()` calls `paths::apply_full_reset` as its very
        first step on the next (post-relaunch) launch, before `cache::bootstrap` / the store
        plugin / the webview exist.
      - **Both locations, always.** `apply_full_reset` `remove_dir_all`s *every* `candidate_roots()`
        entry — the portable `…\<exe dir>\data` folder **and** `%LOCALAPPDATA%\Monosodium Desktop`
        — regardless of which one is currently active, so the inactive fallback can't leave half
        the config behind. Wipes settings/saved-searches/search-history (+ `.bak`s), collections,
        stats, favorites-analysis cache, `credentials.dat` (both sites' logins + the SauceNAO
        key), `.vault_check` (encryption vault), the cache limit/clear markers, and `WebView2/`.
        Leaves downloaded media files (Pictures/Videos or the custom folder) untouched.
      - **AppData-fallback notice.** `paths::data_location()` (a refactor of `data_root()`) now also
        reports whether the resolved path is the portable one; the new `storage_location` command
        exposes `{ dataDir, portable }`. ResetSection shows the path and, when `!portable`, an
        amber "Program directory not writable — files are stored in AppData." warning.
      - Live-tested by the user (confirmed 2026-10-12).
      - **Also in 1.14.89, found during testing:**
        - **Global-shortcut init no longer fatal.** `Ctrl+Shift+E` was registered eagerly via the
          plugin builder's `.with_shortcuts(...)`, where a failure is a hard `PluginInitialization`
          panic. A stale prior instance (an old installed build sitting in the tray) holding the
          hotkey therefore killed every new launch. Now registered in `setup()` with
          `app.global_shortcut().register(...)`, error logged and swallowed — the app runs without
          the summon hotkey rather than not at all.
        - **Update check: wrong repo + friendlier 404.** `update_check.rs` hardcoded
          `REPO_NAME = "e621-desktop"` (nonexistent); the actual remote is
          `ProcioneDeConti/monosodium-desktop`. Fixed, and a 404 from `/releases/latest` (repo has
          no published release yet, or is still private) now returns `no_releases: true` and a
          neutral "No releases published yet" line instead of a red "GitHub API error 404".

- [x] **Offline WebView2 installer + doc cleanup** (1.14.90) `bundle.windows.webviewInstallMode`
      set to `offlineInstaller` in `tauri.conf.json` — the NSIS/MSI installers now embed a full
      WebView2 Runtime bootstrapper (~130 MB added to the installer) and install it without any
      network access, instead of the default `downloadBootstrapper` that fetches it from Microsoft
      at setup time. The portable exe is unaffected (it never runs the bundler) and still needs the
      runtime already present.
      - **Docs corrected re: Windows version.** README/CLAUDE.md claimed "Windows 11" as a hard
        requirement; the real floor is Windows 10 1809 (Tauri 2's own minimum). README rewritten:
        accurate Requirements section, a new Install section (installer vs portable), a short
        "How it works" section (API through Rust, rate limiter, UA, media direct to CDN, encrypted
        local credential vault), and the feature list brought up to date (saved searches, dmail,
        comments, forum, slideshow, backup/restore, cache management, update check were all
        missing). `scripts/build-portable.mjs` comment reworded the same way.

- [x] **Package author metadata** (1.14.91) `package.json` had no `author`; `Cargo.toml` still
      said `authors = ["you"]` with `description = "A Tauri App"`. Set author to Procione DeConti,
      listed Claude as a contributor (matches the README AI-assistance disclaimer), gave the crate
      a real description. Also added a `.mailmap` mapping the existing `Alpha
      <computergeek7503@gmail.com>` commits to `Procione DeConti` (name only, email unchanged so
      GitHub account attribution is kept) - affects `git shortlog`, `--use-mailmap`, and GitHub's
      contributor sidebar.

- [x] **Online installer variant + `npm run release`** (still 1.14.91 - same compiled binary, no
      app change) Turned out the offline installer is ~250 MB (the embedded Evergreen runtime is
      bigger than expected), so there's now an "online" flavor too for anyone who'd rather take the
      ~5 MB download-at-setup installer.
      - **`src-tauri/tauri.conf.online.json`** - a partial config (just `bundle.windows.
        webviewInstallMode` = `downloadBootstrapper`) merged on top of the base via `tauri bundle
        --config`. `tauri.conf.json` keeps `offlineInstaller` as the default.
      - **`scripts/build-release.mjs`** (`npm run release`) - `tauri build` (offline), copy the
        nsis+msi out to `dist-release/`, then `tauri bundle --config …online.json` (bundler only,
        no recompile) and copy those out as the "online" pair, then the portable exe. Five
        artifacts: `MonosodiumDesktop-<v>-{offline,online}-{setup.exe,.msi}` + `-portable.exe`.
        `--skip-build` reuses an existing `target/release`. `dist-release/` is gitignored.
      - Sizes for 1.14.91: offline setup.exe 254 MB / msi 253 MB, online setup.exe 4 MB / msi
        5.3 MB, portable 12 MB.

- [x] **Deleted-post recovery from sources** (1.14.94) e621 keeps a deleted post's `sources` and
      tags but drops its file (`file.url` is null), so the viewer used to show only "This post has
      been deleted." Now a manual **"Try to load from source"** button (`DeletedPostRecovery.tsx`,
      rendered in place of that message) asks the backend to fetch the image from the post's own
      source URLs. Strictly opt-in - nothing touches a third-party site until clicked.
      - **`src-tauri/src/source_fetch.rs`** (`recover_from_sources`) - tries each `http(s)` source
        in order and returns the first image, as a `data:` URL (so the webview makes no
        hotlink/CORS-sensitive request) plus the URL it came from. Per source: a site-specific
        resolver if the host has one, else the URL itself if it serves `image/*`, else the page's
        `og:image`/`twitter:image`. If every live source fails, falls back to the closest Wayback
        Machine snapshot. Own `reqwest` client (these aren't e621 hosts, so not `request()` / the
        e621 rate limiter) with a descriptive UA and the host's own origin as Referer (Pixiv's CDN
        wants `pixiv.net`). Caps: 40 MB image, 2 MB page.
      - **Site resolvers**, each against a public endpoint, no login: X/Twitter (embed
        "syndication" endpoint, `?name=orig`), Bluesky (public AppView `getPostThread`), Pixiv
        (`ajax/illust/<id>/pages`, non-R18 only), DeviantArt (oEmbed), HentaiVox (reader pages have
        no meta image; the page is the `<img class="js-main-img">`), Fur Affinity (full-size
        `data-fullview-src`, not the 600px `og:image`). These are unofficial endpoints and may
        break; the generic path still runs if one fails.
      - **Login gate:** a logged-out FA request for Mature/Adult work gets a "System Message" page
        whose `og:image` is the FA logo - scraping it would have shown the logo as the "recovered"
        image. The FA resolver detects the gate and stops (`LOGIN_REQUIRED`) instead of falling
        through to the generic scrape.
      - **Settings > Source logins** (`source_login.rs`, `SourceLoginsSection.tsx`) - optional
        sign-in so recovery can reach login-gated pages (FA only so far). "Sign in" opens a
        separate window on the site's own login page: no app IPC (its label isn't in
        `capabilities/default.json`) and its own throwaway WebView2 profile, deleted afterward. The
        window closes itself once a logged-in session is detected (page-load check, verified by a
        request that must show the site's logout link); closing it by hand does one last capture.
        The session cookie is stored encrypted in `credentials.dat` (`source_cookies`, same file
        as the e621/SauceNAO secrets), never sent to the frontend (it only learns signed in or
        not), and attached only to `www.furaffinity.net` requests.
      - **Viewer bug found along the way (`ZoomableImage`):** it reset `loaded` to false in an
        effect on every `src` change and kept the `<img>` at opacity 0 until `onLoad`. A `data:`
        URL decodes fast enough for `onLoad` to fire *before* that effect runs, so the effect then
        hid an already-loaded image forever. The reset now keeps `loaded` true if the image is
        already `complete`. Also added an `onError` prop so an undecodable file shows its type/size
        instead of a silent blank.
      - The Wayback fallback was live-tested by the user (2026-10-12, e621 post 6767682) and works.
        **Not verified live:** the Pixiv/Bluesky/X/DeviantArt resolvers against real deleted posts (X/Bluesky/Pixiv
        endpoint shapes were checked with curl). Download of a recovered image, thumbnails for
        deleted posts, and per-post caching of results are not implemented.
      - **Unrelated `tauri dev` stall (`api.rs`):** during testing, `get_posts` under `tauri dev`
        repeatedly got HTTP/2 headers and then zero body bytes until the 30s timeout; the same URL
        was fine over HTTP/1.1 and in the installed release build. Cause not found. Dev builds
        (`cfg!(debug_assertions)`) now force `http1_only()`; release keeps normal negotiation.
        `get_posts` also reads the body itself so a failure reports the full error chain
        (reqwest's bare "error decoding response body" hid both serde errors and stream errors) and
        how many bytes arrived, with dev-only `[get_posts]` timing lines. `[recover]` trace lines
        likewise print only in dev builds.

- [x] **Install-type detection; MSI dropped** (1.14.95)
      - **Install-type detection** (`src-tauri/src/install_info.rs`, `get_install_info`) - works
        out whether this copy is a setup.exe install, a legacy MSI, or the portable exe from what
        each leaves behind: an `uninstall.exe` beside the exe plus the product's uninstall
        registry entry (NSIS, `HKCU` per-user or `HKLM` all-users), or an uninstall entry with
        `WindowsInstaller = 1` whose install location is this exe's folder (MSI), else portable.
        The registry only counts when it points at *this* exe's folder, so an unrelated copy
        elsewhere isn't mistaken for installed. Debug builds report `dev`. Uses the `winreg` crate.
        Settings > Updates shows the install type and, when an update is available, a hint matched
        to it (setup.exe: run the new installer over the old one, data kept; MSI: the setup.exe
        replaces it; portable: swap the exe). There is still no auto-updater - scoped (Tauri
        updater plugin, signing key, `latest.json` on each release) and deliberately shelved.
      - **MSI installer dropped.** `bundle.targets` is `["nsis"]`; `scripts/build-release.mjs`
        now collects only the NSIS output, so a release is three files: `offline-setup.exe`,
        `online-setup.exe`, `portable.exe`. MSIs were published for 1.14.91-1.14.94 and stay on
        those releases. Why: the app keeps its data next to the exe, which suits per-user and
        portable installs; a machine-wide MSI in Program Files isn't writable, so it fell back to
        the AppData data folder and behaved differently; and installing the setup.exe first and an
        MSI later creates a second, empty install (the MSI doesn't know about the NSIS one). The
        reverse is safe - the NSIS installer uninstalls an existing MSI first - so MSI users
        migrate by running a setup.exe. No enterprise-deployment use case for this app.

- [x] **Deleted-post recovery: fidelity grading + live status** (1.14.96)
      e621 keeps a deleted post's md5, byte size, dimensions and ext (only the URLs are null), so
      `recover_from_sources` now takes those (`post.file`) and grades every downloaded image
      against them instead of returning the first one that decodes.
      - **Grades** (`Grade` in `source_fetch.rs`): `exact` (md5 match - stops the search),
        `same_dimensions`, `rescaled` (aspect within 1.5%, other resolution), `mismatch`. Ranking
        is grade, then format match, then byte-size closeness; best across all sources wins.
        Non-images (HTML served as `image/*`, SVG) are dropped via `imagesize` header parsing.
      - Resolvers now return *every* image of a source (all tweet photos, Pixiv pages, Bluesky
        images; X also tries `format=<ext>&name=orig`), so the right one of a multi-image source
        is picked by grade rather than assuming the first.
      - **Wayback** is tried when no live source reaches `same_dimensions`: raw `<ts>id_/` captures
        of each source plus e621's CDN path for the md5 (`static1.e621.net/data/xx/yy/<md5>.<ext>`).
      - **Status line** while recovering ("Fetching post from...", "Downloading...", "Comparing...",
        "Scored ...") via a Tauri `Channel<RecoverProgress>`; result gets a grade badge + notes.
      - Unit tests for the grading (`cargo test source_fetch`). **Not done:** Bluesky `getBlob` original, per-post disk cache. Not verified live in the app.
- [x] **e621 write throttles: 429 handling, batched set adds, write limiter** (1.14.97)
      A 57-post set add got a 429. That's not the 2 req/s limit (503) - e621ng has per-account
      write throttles: every non-GET draws from `User#token_bucket` (60/min, 90 privileged, 120
      former staff, "Throttled: Too many requests"), and `PostSetsController` additionally caps
      set add/remove/update at 30 requests/min ("You are modifying sets too quickly"). The read
      limiter alone allowed exactly 60/min.
      - `rate_limit.rs`: separate per-site write quota (50/min, burst 5), awaited in `request()`
        for every non-GET/HEAD before the normal limiter.
      - `ensure_success`: 429 gets its own message carrying e621's `message` field.
      - `add_posts_to_set` sends batches of 100 (e621 caps a call at `max_per_page` = 320),
        stops at the first failure and reports "Added X of Y". Batches stay large because the
        set throttle counts requests, not posts. The 30/min set cap isn't enforced client-side.
        Live-tested by the user (2026-10-12): the write throttle works.
- [x] **Review pass: 503 retry, tray-hidden polling pause, unit tests** (1.14.98)
      - `api.rs`: 429 message had a run of spaces from a broken string continuation - fixed.
      - `usePostsQuery`: `PAGE_LIMIT` 50 -> 100, halving round trips per scroll / blacklist hop.
      - `api.rs`: every `request()` call sends via `SendRetry::send_retry` - one automatic retry
        on 503 for GET/HEAD only, after `Retry-After` (clamped 1-5s) and back through the limiter.
      - `lib.rs` emits `main-window-visibility` on tray hide/show (WebView2 doesn't reliably fire
        `visibilitychange` for a hidden window); `App.tsx` maps it onto TanStack's `focusManager`,
        pausing the health/unread-dmail `refetchInterval` polls while hidden, and flushes stats.
      - Vitest (`npm test`): blacklist, DText, and posts pagination/blacklist-hop logic.
        The 503 retry isn't verified live - deliberately left until a real 503 happens (it can't
        easily be triggered on demand).
- [x] **SSRF guard for source recovery; Share to Telegram**
      - `source_fetch.rs`: source URLs are user-edited post data, so the recovery client now refuses
        non-public targets - literal-IP/`localhost` hosts checked in `get()`/`get_json()`, every
        redirect hop checked by a custom `redirect::Policy`, and a `PublicOnlyResolver` DNS resolver
        drops loopback/private/link-local/CGNAT/ULA answers (covers hostnames and DNS rebinding).
        Unit-tested (`cargo test source_fetch`); not live-tested - no practical way to exercise it by
        hand, so the unit tests are the coverage.
      - Viewer toolbar `Send` button shares the post page to Telegram's own chat picker (no
        bot/token). Opens `tg://msg_url?url=...` directly when `install_info::telegram_installed`
        finds the `tg` handler in HKCR (skips the browser hop t.me needed - that felt clunky live);
        otherwise falls back to `https://t.me/share/url?url=...`. `tg:` needed an explicit
        `opener:allow-open-url` scope in `capabilities/default.json` (`opener:default` only covers
        http(s)/mailto/tel). Live-tested by the user (2026-10-12): works.
- [x] **Deleted-post recovery: pick from every candidate** (1.15.0)
      - `recover_from_sources` now returns every usable image it graded (`Vec<RecoveredImage>`,
        best score first, byte-identical repeats dropped) instead of only the best one.
      - `DeletedPostRecovery.tsx`: shows the best match as before; when there's more than one, a
        strip along the bottom lists them all with their grade and dimensions (tooltip: full grade,
        format, host, Wayback, notes) and clicking one swaps the viewer to it.
      - The search's stopping rules are unchanged: an exact md5 match still ends it early, and
        the Wayback Machine is only tried when no live source reached "same dimensions", so the
        list holds what was found up to that point. Live-tested by the user (2026-10-12).
- [x] **Grid & viewer browsing polish** (1.16.0)
      - Hover preview (`PostThumbnail.tsx`): after a 400ms dwell, video/animated thumbnails swap in
        the real file (muted, looping). GIF/APNG use `file.url` - their `sample` is a static jpg.
      - Scroll memory (`PostGrid.tsx`): per-`site:tags` offset in a module-level map, restored on
        remount over a few frames (cells measure lazily). Closing the viewer moves the focus ring
        to the last-viewed post and pulses it. The reveal-into-view effect is one-shot per focus
        change - it used to re-run on every `scrollTop` change, which yanked the viewport back to
        the ring on every user scroll ("vibrating", stuck grid).
      - Page markers: "Page N" pill on each page's first cell (masonry can't take full-width
        dividers), floating "Page N · X posts" indicator + back-to-top button.
      - Viewer filmstrip (`Filmstrip.tsx`): ±30 neighbours, collapsible (session-only), hidden in
        slideshow/fullscreen. Centres via the strip's own `scrollTo` - `scrollIntoView` also
        scrolls ancestors and was implicated in the grid jumping to top.
      - Viewer preloads sample images for index +1/-1/+2 (CDN only, videos skipped).
      - Live-tested by the user (2026-10-12): all working.
- [x] **Favorites card: missing tag backgrounds; image fetch status check** (1.16.1)
      - The card renders up to 12 tag chips but `FavoritesCardDialog` only fetched backgrounds for 8,
        so chips 9-12 were always plain. Both now use `CARD_MAX_TAGS` / `CARD_MAX_ARTISTS` from
        `lib/favoritesCard.ts`.
      - `fetch_image_data_url` (`downloads.rs`) now fails on HTTP errors and non-image content
        types instead of base64'ing an error page as a JPEG (broken image instead of fallback).
      - Live-tested by the user (2026-10-12).
- [x] **Favorites card: 5k-tier verdicts show the real count** (1.16.2)
      - The 5,000+ Final Verdict lines hardcoded "5,000"/"Over 5,000"; they now use `{count}` like
        the 10k tier. Not yet live-tested.
- [x] **Grid layout toggle: Masonry / Uniform** (1.17.0)
      - View menu > Layout. Uniform renders every cell at aspect-ratio 1 (object-cover crop), so
        masonic's shortest-column packing degenerates into plain rows. Persisted as `gridMode`.
      - `gridMode` is in `usePositioner`'s deps so a switch re-packs from scratch instead of
        resize-observing every cell into its old column. Live-tested by the user (2026-10-12).
- [x] **Tagdle: "which tag has more posts?" game** (1.18.0)
      - Menu > Tagdle. Modelled on e621dle (teamstarfall/e621dle, after Rule34dle). Daily: 10
        rounds seeded from `site:UTC-day` (mulberry32 over an FNV hash), once per day, always all
        categories so everyone's daily matches; shareable 🟩🟥 result. Endless: selectable
        categories, until the first wrong pick, best streak per site.
      - Pool: new `get_top_tags` command (`tags.json?search[order]=count`, 2×320 per category,
        general/artist/copyright/character/species), cached weekly in `tagdle.json`
        (`state/tagdleStore.ts`). Pairs are rank-neighbours (±40) with unequal counts; one-tag
        blacklist lines drop that tag from the pool.
      - Optional sample image per tag: top-scored post within the chosen ratings (safe-only while
        adult mode is off), blacklist applied.
      - Reveal: portrait cards; both counters race up one shared eased curve (1.8s fixed, so bigger
        pairs count faster). Result colouring/Next/streak wait for the race. Confetti
        (`Tagdle/Confetti.tsx`, body-level fixed pieces so the scroll container can't clip) on a
        correct pick, rainbow burst on finishing the daily. Known: a half-played daily restarts on
        close (only finished runs persist). Live-tested by the user (2026-10-14).
- [x] **Tagdle: alley makeover + image fixes** (1.19.0)
      - Sample images: most "no image" rounds were a ratings mismatch, not a bug - much of the
        pool (anatomy/act tags, many artists) has no safe posts and safe-only is the default.
        Fetch 20 candidates (was 10), explicit empty states, hint to allow more ratings. The two
        cards never show the same post (prefer posts lacking the opponent tag; right card
        excludes the left's pick).
      - UI: pill mode switch, daily progress bar, streak/best badges, category-coloured cards,
        ✓/✗ badges, shake/pop (`tagdle-shake`/`tagdle-pop`, off under reduced motion), VS badge.
      - Back-alley wall (`.tagdle-alley`, generated SVG brick tile + pitting + soot blotches +
        streetlight pool) with the raccoon (`assets/tagdle-raccoon.png`, painted look via
        hard-light blend + `.tagdle-eroded` noise mask, no shadow).
      - Graffiti (`Tagdle/Graffiti.tsx`): 5-6 random lines per open from the user's pool (30 +
        25 adult-mode-only), random font/colour/tilt, trailing punctuation stripped, measured
        after fonts load then greedily placed to avoid overlap, bottom 55% of the wall only.
        Fonts: Fontsource OFL/Apache graffiti fonts + 6 user-supplied free fonts in
        `assets/fonts/graffiti/`. Bored Schoolboy's broken cmap was repaired with fontTools;
        `MISSING_GLYPHS` keeps fonts off lines they can't render.
      - Live-tested by the user along the way (2026-10-16); final punctuation/raccoon-blend
        tweaks not yet live-tested.
- [x] **Single instance** (1.20.0)
      - `tauri-plugin-single-instance` (registered first in `lib.rs`): a second launch exits and
        re-shows/unminimizes the running window, including from the tray. Not yet live-tested
        (incl. Settings reset / data-move relaunch).
- [x] **Games launcher** (v1.21.0)
      - Menu's "Tagdle" item is now "Games" -> `Games/GamesPanel.tsx`: a launcher grid; the
        chosen game renders in the same sheet (back arrow / Esc returns to the launcher).
        Tagdle became an embeddable `TagdleGame` (alley wall kept).
      - New games: Higher or Lower (score/favs, endless streak), Artist Guesser, Species
        Guesser (blur clears over 10s, speed points), Zoom Reveal (wrong guess = zoom out),
        Rating Judge (needs adult mode + 2 ratings; one deck per rating for balance), Six Degrees
        (hop tag->tag via post tags; daily seeded + endless, endpoints from Tagdle's cached pools).
      - Shared: `lib/games.ts` (pure, tested in `games.test.ts`), `state/gamesStore.ts`
        (`games.json`: bests + Six Degrees dailies), `Games/common.tsx` (`usePostDeck` -
        order:random batches of 75 refilled in the background; `useTaggedPost` with next-round
        prefetch). All requests go through the normal rate-limited `get_posts`.
      - Not yet live-tested.
      - Follow-ups (same release): species list now live (top species pool minus anything another
        species tag implies, via new `get_implications_from`; weekly cache, GAME_SPECIES fallback);
        species rounds solo-only with silent re-pick (5 tries) + next-round prefetch; Whodunnit
        excludes signature/watermark-tagged posts and blurs image edges until answered; Tag Hopper
        got random hop posts, species/copyright-only endpoints, a target info card (wiki summary +
        thumbnails) and an end-of-game exploration map (`lib/sixDegreesMap.ts`); confetti per
        right answer + rainbow on completion everywhere; alley wall + graffiti behind the
        launcher and all games (pinned to dark theme, dark panels for text).
      - Final names (internal ids unchanged): Tagdle, Score Sniffer (higherLower), Whodunnit
        (artist), Who's That ~~Pokémon~~ Floof?! (species), Enhance! (zoom), Horny Jail or Sunday
        School (rating), Tag Hopper (sixDegrees).
      - Whodunnit difficulties by artist rank band (answers + decoys from the same band):
        Belly Rubs (top 100), In Heat (~100-640, Tagdle's artist pool), Fully Knotted (~1,280-1,920,
        tags.json pages 5-6, weekly cache via `loadArtistTier`). Per-round search via the shared
        `useListRound` (generalized from the species hook).
      - "Favorites only" header toggle (persisted in games.json, needs sign-in, not shown for
        Tagdle): games deal from `fav:<user>` decks (`useDeckRound`; `usePostDeck` now reports
        `exhausted`). Tag Hopper favorites = Endless only, endpoints from tags common in a 320-post
        favorites sample (`favoriteEndpoints`). Favorites bests stored under separate keys.
      - Three more games: Sus (`OddOneOut.tsx` - three posts share a tag, spot the impostor),
        Time Machine (`YearGuesser.tsx` - guess the upload year, closer = more points), Tag Bingo
        (`TagBingo.tsx` - claim posts for card squares, first line in fewest posts). Logic +
        tests in `lib/games.ts`/`games.test.ts`.
      - Background music in the games sheet (`GameMusic.tsx`): royalty-free tracks from
        `/bgmusic`, bundled by Vite via `import.meta.glob`; play/pause/skip/volume persisted in
        games.json. Not yet live-tested in a release build.
      - Music revamp: 38 instrumental tracks (Pixabay + CC0 OpenGameArt) in
        `bgmusic/{house,trance,jazz}/Artist - Title.opus`, re-encoded to Opus 112k (237MB ->
        105MB); sources in `bgmusic/CREDITS.md`. Player shows album art (same-named image
        beside the track, else `Mascot mood="listening"` - Gus in headphones), title/artist ·
        genre, and a decorative 4-bar spectrum (`.eq-bar` in index.css) that bounces only
        while audio is actually playing.
        Files are now `Artist - Title.mp3|ogg` (shown as "Title - Artist"); sources and
        licenses are in `bgmusic/CREDITS.md`. Folder is ~153MB (it was 92MB).
- [x] **Visual polish pass + frameless window** (v1.22.0)
      - Frameless window (`decorations: false` - tauri.conf.json + `lib/postWindow.ts`):
        `shell/WindowFrame.tsx` draws a 30px title bar with macOS-style traffic-light buttons
        (same look as the Traveling Raccman Solver app), greyed when unfocused, hidden in F11
        fullscreen. `fixed inset-0` overlays start below it via an index.css rule
        (`top: var(--titlebar-h)`). First attempt used `contain: layout` on a wrapper as the
        overlays' containing block - that made WebView2 black out grid thumbnails in tile-shaped
        strips while scrolling. (That turned out not to be the flicker's cause, but the CSS rule
        is simpler anyway.) The real cause: `.thumb-enter` used `animation-fill-mode: both`, so
        every initially-visible cell held a filled transform = its own GPU layer for its whole
        life; WebView2 ran out of tile memory and blacked out rows on fresh load until those
        cells scrolled away. Now `backwards` + the class is dropped on animationend.
      - Grid ripple-in only plays for cells mounted within 400ms of the grid mounting AND before
        the first scroll event. Any looser and cells masonic mounts mid-scroll sit invisible
        through their stagger delay + fade - seen (from a screen recording) as missing cells /
        partial rows when scrolling right after a load or refresh. That, not GPU layers, was the
        "flicker"; the `backwards` fill change is kept as a harmless improvement.
      - Thumbnail <-> viewer morph via View Transitions (`withViewTransition`/`setMorph` in
        `lib/theme.ts`). The view-transition name is set imperatively only around the
        transition; the viewer's target is ZoomableImage's preview placeholder (sized with
        container-query units to the post's aspect ratio) since the full image isn't loaded yet.
        Images only - videos get a plain crossfade.
      - Viewer ambient glow from the post's dominant colour (`useImageAccentColor`, registered
        `--amb` property so it tweens). Grid ripple-in stagger (`.thumb-enter`, once per post id),
        accent-tinted skeletons and hover glow. Favourite burst + heart pop, vote bounce, score
        count-up (`ui/Burst.tsx`). Shell recedes behind sheets/dialogs/viewer
        (`pushOverlayDepth` -> `.depth-recede`); sheets slide up.
      - Settings > Appearance: Palette (Neutral / e621 navy / OLED / Warm - surfaces are now
        `--lt-*`/`--dk-*` CSS variables), Motion (System / Full / Reduced - `data-motion` collapses
        all animation), ambient title bar, viewer glow. All four included in backups.
      - Raccoon mascot (`ui/Mascot.tsx`, `assets/mascot.png` - 384px downscale of raccute2.png)
        on loading / no-results / error states. Display face for headings, tabular digits
        globally, accent text selection + scrollbar hover, press feedback on buttons/chips.
- [x] **Grid/search focus fixes** (v1.22.1)
      - First viewer close after a search scrolled the grid to the top: the viewer-close effect
        calls `setFocusIndex(prev)` then `container.focus()`, and the grid's `onFocus` (still
        holding the pre-commit `focusIndex == null`) queued `setFocusIndex(0)` on top - the reveal
        effect then scrolled to post 0. `onFocus` now uses a functional update (`f ?? ...`), only
        seeds on `:focus-visible` (keyboard), and seeds the first on-screen cell, not 0.
      - Search box kept focus after submitting, and Escape only closed the dropdown. Submit and
        Escape now blur it and focus the grid (`#post-grid`); a freshly mounted grid also takes
        focus itself when nothing else holds it, so arrows / h-j-k-l work right after a search.
      - Title-bar lights reordered to close / maximize / minimize (on request). Colour and hover
        glyph are per-class (`.light-max`/`.light-min` in index.css), so they moved with the buttons.
- [x] **Seen-post tracking** (unreleased) Every post opened in the main viewer is recorded per
  site in `state/seenStore.ts` (own `seen-posts.json`, capped at 50k ids/site, 2s-debounced
  writes, flushed on hide). New `seenMode` setting (`dim` default / `hide` / `off`) in
  Settings > Seen posts (`SeenPostsSection.tsx`, with a count + clear button), plus a View-menu
  "Hide seen posts" toggle. Dim = desaturated/darkened thumbnail, restored on hover. Hide filters
  App's `gridPosts` (fed to both PostGrid and `visiblePosts()`, so viewer indices still line up)
  against a *snapshot* taken per search/mode change - filtering the live set would yank the
  just-opened post out from under the viewer. A fully-seen page auto-fetches the next one, capped
  at `MAX_SEEN_HOPS` (5) per search, then PostGrid shows a dedicated "already seen all" empty
  state. Pool/Popular nested viewers don't record (same as usage stats). Plaintext, like search
  history - not vault-encrypted.
- [x] **Video memory audit** (unreleased) Unmounted `<video>` elements kept their decoder +
  buffered media until Chromium GC'd them, so stepping through videos in the viewer or sweeping
  across a grid of webms climbed steadily. `lib/useReleaseVideo.ts` pauses, drops `src`, and
  calls `load()` on unmount; used by `VideoPlayer` and the grid's `HoverPreviewVideo`. Hover
  previews also now stream the smallest `sample.alternates.samples` mp4 (480p, ~1/5 the size)
  via `previewVideoUrl()` instead of the original - `PostSample` gained the `alternates` field
  (Rust + TS). Viewer still plays the original. Not live-tested.
- [x] **Smart empty states** (unreleased) "No posts matched" now does one `tags.json` lookup
  (`get_tags_by_names` - `search[name]` takes a comma list, so it's a single rate-limiter token)
  for the query's plain tags, flags ones that don't exist ("isn't a tag - check the spelling") or
  are rare (<100 posts), and offers up to 4 one-click "search without X" buttons, likeliest
  culprit first (`lib/emptyState.ts`, unit-tested; UI in `PostGrid/NoResultsHelp.tsx`).
  "All results hidden by your blacklist" names the lines doing the hiding with per-line counts
  and has a "Show them anyway" button. Metatags/negations/wildcards aren't looked up, just
  offered as droppable. Not live-tested.
- [x] **Fix: Parent chip searched unrelated posts** (unreleased) The viewer's "Parent #X" chip
  ran `~id:X ~parent:X`; e621 drops `~` on id:/parent: metatags, so it matched everything (and
  `parent:X` alone excludes X). Now fetches the parent (one id: lookup) for its children list and
  searches `id:X,child,... order:id`. The "N children" chip likewise includes the current post.
- [x] **Mascot reactions** (unreleased) Settings > Appearance > Mascot: Companion (default) /
  Cameos / Off, plus "Let it talk now and then" (speech bubbles). Off disables reactions only -
  empty/loading screens keep the raccoon. Companion: 56px in a grid corner (default bottom-left;
  bottom-right sits above the back-to-top pills), click = pet, drag = snap to nearest corner
  (persisted `mascotCorner`), right-click = hide until restart, fades near the cursor, hidden in
  multi-select; the viewer/Games/sheets cover it. Cameos: peeks up from the bottom edge per
  reaction; minor reactions skipped, >=60s cooldown per kind. Everything goes through
  `useMascotStore.react(kind)` (`state/mascotStore.ts`); the table, throttling (per-kind cooldown,
  priority interrupts), speech picking (>=3min gap, 50% chance; milestones always talk) and
  milestone maths are pure in `lib/mascot.ts` (unit-tested). Art is the existing mascot.png only:
  whole-image CSS motions (`.mascot-m-*` in index.css) + lucide overlay symbols; a `pose` field is
  reserved for future pose images. Triggers: favorite/vote (usePostMutations), download done
  (downloadsStore), unknown tag / empty search (NoResultsHelp), end of results (PostGrid),
  idle sleep 5min, late-night yawn, wheel-fling dizzy, health-check error / 503 sweat, new dmail,
  favorite milestones (100..50k, via the 60s own-profile poll) - `Mascot/useMascotTriggers.ts`.
  Reduced motion: no movement, symbols shown static. Not live-tested.
  - Follow-ups (same feature): companion sits on a frosted squircle that moves with him
    (`MascotStage backdrop`); right-click hide shows a 6s "Mascot hidden - Undo" pill, and
    Settings > Mascot shows "Mascot hidden - Restore". Reactions now release real emoji in a
    live-stream-style feed (`EmojiFeed`: 2-7 per reaction, staggered, rise with sway, fade) -
    `ReactionDef.emoji` lists, `react(kind, { emoji })` overrides. Games: `<MascotCue kind>` beside
    the existing confetti (Verdict, RunSummary, Higher/Lower, Tag Bingo, Six Degrees, Tagdle) ->
    gameRight / gameWrong (angry) / gameWin (rainbow confetti) / gameLose; a `MascotLayer inOverlay`
    lives inside the Games sheet. More triggers: show blacklisted (queasy 🤮), hide seen (🙈),
    unfavorite (💔), site switch (🤖 / 🦊), order:random (🎲), raccoon search (selfie), thumbnail
    slider at min/max, add-to-blacklist, saved search, launch-day holidays (`holidayFor`).
    Reactions fired while an overlay covers the grid (viewer, Settings, sheets) are held in
    `mascotStore.pending` (best priority wins, no cooldown spent) and play when the last overlay
    closes (MutationObserver on `data-overlay`); wheel-dizzy only counts grid scrolling.
  - Reaction batch 3 (all on request): long scroll (500 posts, 😅), deep search (page 20, 🗺️),
    back-to-top 🚀, 4+ tabs 🤹, refresh 🔄, layout toggle 🧱/📐; species searches (`SPECIES_REACTIONS`:
    raccoon selfie, cat hiss 🙀, dog wag 🐶, dragon cower 🐉), order:score 🏆, order:id 🦖, 8+ terms 🧠,
    exactly one result 🦄, `fav:<you>` 💕 (`queryReaction`); favorites now pick shiny (1/500 ✨) >
    streak (5/min 🔥) > bold (negative score 🤨, upvotes too) > popular (2000+ favs ⭐) > plain
    (`mascotStore.favorited`); 5 downloads in 30s = one 📦 batch; info-panel copy 📋; 2h stretch
    nudge 🧘; launch greetings via `launchGreeting` (holiday/birthday Feb 5 🎂 > missed-you after a
    week > late night > morning ☕ > weekend 🛋️; previous launch in localStorage); perk-up 👀 after
    30min away; update available 🎁 (Settings check); pet combos (5 in 3s flustered 😳, 15 in 10s
    annoyed 😤 + refuses pets 60s); 3 drags in 20s manhandled 🥴; restore 🥺; ambient fidget (look
    around after 20min with no reaction); Konami code on the grid = 5s disco 🪩. New motions: spin,
    disco (hue-cycling bounce), look.
  - Dashboard: a `MascotLayer inOverlay` lives in the Dashboard (click = next remark instead of
    petting, via `onPet`). ~1.2s after opening he comments on your stats (`dashboardRemarks` in
    lib/mascotDashboard.ts - top artist/search/character, hours, longest session, voting habits,
    unfavourites, data used, downloads, e6AI share, slideshow time, active days, rewatching,
    anniversary), snapshotted on open, starting at a random remark. While a favorites analysis
    fetches he's in a "thinking" pose (`mascotStore.thinking`, slow chin-tilt + 🤔💭🧮📊💡 drifting
    up), then remarks on the result (`analysisRemark`: wholesome / very explicit / many deleted /
    top artist / top tag; "you" vs the analyzed user's name). Dashboard lines ignore the speech
    gap (`ignoreGap`) but still respect the speech toggle.
- [x] **Cooter easter egg glow-up** (unreleased) `EasterEggDialog.tsx` rewritten: screen dims, the
  headline types out over a Web Audio drumroll (`lib/eggSound.ts`, synthesised - no files), then
  the card bursts in with a shockwave ring, rainbow confetti and a major-chord sting (mute toggle,
  remembered). The card is a holographic trading card: 3D tilt toward the pointer, colour-dodge
  foil sheen + twinkling sparkles, click to flip to a stats back (rarity, "Trash Panda", summon
  count, title). Summons counted in localStorage (`lib/easterEgg.ts`, deduped for dev double
  renders): the headline escalates ("Again?", ...), golden frame/foil/text from the 10th
  ("Cooter Connoisseur"). Closing spins it away. Mascot: `eggSpotted` (😳🫣 "Hey! That's
  private!") on reveal, `eggClosed` ("We never speak of this.") on close; a MascotLayer lives in
  the dialog. Search box gets a rainbow border shimmer one or two letters out, tease reads
  "👀 keep going…". Dashboard shows a hidden "Magic word" tile once found, plus a remark from 2
  summons. The art is explicit: with adult mode or the Explicit rating off it sits behind a 🙈
  censor panel until clicked. Reduced motion skips typing/tilt/confetti/spin. Not live-tested.
- [x] **Rainbow, dashboard variety, and a name: Gus** (unreleased) The egg card's rainbow
  snapped back mid-cycle (it slid half a period per loop); now diagonal soft-edged candy stripes
  on a tilted oversized `::before` that translates exactly one period (seamless, compositor-only),
  plus a periodic glossy sheen + vignette; golden text uses the seamless shimmer keyframe too.
  Dashboard remarks: a much bigger pool (top 3 artists / 2 searches / 2 characters, busiest day,
  streak, posts today, session averages, favorite rate, vote balance, API calls, site split, a
  few always-on lines about himself), shuffled per open and served without repeats; tag names
  prettified (`prettyTag`: "weskers_(character)" -> "Weskers"). The mascot is named **Gus**
  (monosodium **g**l**u**tamate; `MASCOT_NAME` in lib/mascot.ts): Settings "Mascot (Gus)", the
  hide pill/restore, his tooltip, the egg card back ("Gus a.k.a. the magic word"), a first-ever
  pet introduction ("Hi, I'm Gus!", once - localStorage), and Dashboard lines.
- [x] **Cheeky Gus** (unreleased) `lib/mascotSpicy.ts`: innuendo line pools for ~45 reactions,
  cheeky Dashboard remarks and favorites-analysis takes. Gated by `spicyAllowed` = adult mode +
  Explicit rating + new `mascotSpicy` setting ("Let Gus get cheeky 😏", default on, only shown
  when Explicit is on; in backups). When allowed, a talking reaction uses the spicy pool 70% of
  the time (`SPICY_SHARE`, passed into `pickLine`); the Dashboard mixes both lists into its
  shuffle. Speech-off still silences everything.
- [x] **Spicier Gus + Procione** (unreleased) A hotter tier of cheeky lines appended to every
  spicy pool (originals kept), plus more cheeky Dashboard remarks and a deleted-favorites
  analysis take. The egg card is the owner's own character, **Procione** (not Gus): the card back
  is named Procione (`EGG_CHARACTER`), and Gus's egg lines now react to Procione instead of
  claiming the art is him.
- [x] **Gus talkativeness** (unreleased) The speech checkbox became Settings > Talkativeness:
  Never (reactions only) / Sometimes (the old rate-limited behaviour, default) / Always (every
  reaction that has lines speaks every time - no gap, no 50% roll). `mascotTalk` replaces
  `mascotSpeech`; an old `mascotSpeech: false` (settings file or backup) loads as "never".
- [x] **Gus batch 4 + Chatty** (unreleased) New reactions: searches for kink-ish tags
  (`KINK_REACTIONS`: muscle/thicc/paws/macro/feral/group), rating:e / rating:s, "gus",
  Procione, someone else's `fav:` (snoop), `user:` (uploader), `pool:`, 3+ negations (picky);
  vote streaks (6/min, `mascotStore.voted`), hovering one thumbnail 6s+, 90s+ on one post in the
  viewer (keyed to the post id changing), minimise-and-back within 2-60s (quick hide - visibility
  only, not alt-tab), adult mode on/off, clearing seen history, resetting stats. Frequent
  "minor" reactions now have lines too. Talkativeness gained **Chatty** between Sometimes and
  Always (`TALK_TUNING`: 90s gap, every regular reaction; minor ones 35% with a 20s gap) and
  Always now voices minor reactions every time. Cheeky pools: a third tier on existing kinds,
  cheeky versions of every new reaction and the minor ones, and more cheeky Dashboard remarks.
- [x] **Speech bubble + "getting close"** (unreleased) Gus's speech is now a comic `SpeechBubble`
  (rounded, bold outline, tail pointing at him) beside him at his vertical centre - to his right,
  or left when he's in a right-hand corner - popping out from the tail. Lines can carry a small
  aside after "¦". Typing within two letters of the magic word fires `eggClose`: "Ooh! You're
  getting close!" (cheeky mode always adds the aside "same!").
- [x] **Wrapped card zhuzh** (unreleased) Favorites-analysis share card per the agreed plan:
  personality archetype + Gus pose (`lib/wrappedArchetype.ts`), tilted masonry collage wall with
  frosted panels (`lib/wrappedFrame.ts`), Single (tall / square) vs. multi-slide story mode
  (`lib/wrappedSlides.ts`; PNG exports one file per slide, PDF one page per slide), SFW toggle.
  Pre-release review fixes: SFW also drops the avatar (it's a post image); image aspects measured
  in one batch (was ~90 full rebuilds); collage tiles enlarged (340px, 22px gap) so fewer
  are inlined - a defined-once/`<use>`-per-tile dedupe was tried and dropped (random tiles
  rendered blank in Chromium's SVG-as-image);
  multi-page PNG writes page 1 to the confirmed name and never overwrites for pages 2+
  (`save_export_file_new`).
- [x] **Gus on Popular** (unreleased) Remarks about the ranked list (`lib/mascotPopular.ts`):
  one when a period loads, another per pet; cheeky pool when allowed.
- [x] **Deep links + browser extension** (unreleased) `monosodium://open?url=<e621 URL>`
  (tauri-plugin-deep-link) maps e621/e926/e6AI pages to in-app screens (`lib/deepLink.ts`);
  unrecognised pages go back to the browser. `browser-extension/` hands supported page loads to
  the app (its SUPPORTED list must match `parseSiteUrl`, or links loop). Review fixes: links are
  queued until the stores hydrate (cold start used the default site and overwrote search
  history); post links reopen on repeat clicks and a filtered-out post no longer leaves a stale
  pending id; malformed %-escapes rejected on both sides. Not live-tested.
- [x] **useReleaseVideo StrictMode fix** (unreleased) Re-applies `src` on setup so a dev-mode
  remount doesn't leave the player sourceless. Tauri JS/CLI deps bumped.
- [x] **About page theme + dancing Gus** (unreleased) The About header's ♪ button plays a random
  original chiptune (`lib/chiptune.ts` - Web Audio "tracker", no audio files; 5 songs incl. the
  swung dub "Bin Diving Dub" via per-song swing/stab chords/written bass/soft lead; never the
  same twice running; `chiptune.test.ts` checks every song is well-formed). Gus bounces around
  the panel DVD-style dancing on the beat, spins/twirls every 1-3 bars, and says shuffled
  `ABOUT_QUIPS` in the shared `SpeechBubble` that follows him (silent on Talkativeness: Never).
  Off by default; stops on close. Reduced motion: dances in place, no flourishes. An occasional
  duplicated Gus was reported - moved him via translate3d + will-change as a likely WebView2
  paint fix, not confirmed. Not live-tested beyond the user's first listen.
- [x] **Wrapped collage tiles** (unreleased) Bigger tiles (340px, 22px gap) - fewer to load.
- [x] **Smarter Gus, round 2 + chat redesign** (unreleased) Talk to Gus layers, all pure and
  unit-tested: "why?/really?" after a take gets a reason matching his mood (opinions tagged
  love/meh/dislike/dodge; dodges are coy in clean, winking in cheeky, eager in nasty); stable
  favorites ("what's your favorite color / what music do you like"); real answers about himself
  (who made you, what can you do); recaps ("what did we talk about / what do you know about
  me" from name, likes, facts and this session's topics); filler ("cool", "hmm") makes him
  steer - checking in on things you told him or asking new fact questions that land in memory;
  "i'm Alex" learned as a name (states/known words excluded); "what's my dog called?"; "going
  to bed" = goodnight; his "want to complain?" offers expect venting. Fixed: would-you-rather
  credited the wrong option when both shared a word or one started with "a". Chat UI
  (`GusChat.tsx`): grouped bubbles with his face on the last of a run, softer readable Gus
  bubbles, time dividers after 10min gaps, bouncing typing dots + header status, quick-reply
  chips (`quickReplies()`: starters early on, Truth/Dare, WYR options, joke/vent answers), Up
  recalls your last message, toggles grouped. Not live-tested.
- [x] **Share-with-Gus chatter + Pocket Gus room pass** (unreleased) Shared posts
  (`lib/gusShare.ts`): a "let me look" lead-up (video/comic aware, notices share streaks), ~20
  more headline reactions, ~30 scene remark groups, up to three detail remarks and a follow-up
  question. Foxes (his favorite) get their own path, ahead of the rating check: gushing headline, kind-specific
  lines (fennec/arctic/kitsune/gray/red) or fox facts, and a fox+raccoon combo line. Fixed: a
  share left him "typing" forever under StrictMode (remount cleared the reply timers after the
  post was already taken) - the one-time part now lives in a ref. Pocket Gus: energy rebalanced
  (awake 3/h, play 8, sleep +150/h); Horniness meter + Flirt / "Yiff break" in adult+explicit
  mode only (`horny` optional for old saves); sad Gus is an anime gloom face (blue striped
  overlay masked to his silhouette) instead of semi-transparent; sleep mask in bed. Room:
  lighting overlay `isolate`d (it was dimming Gus twice), real bed, trinket shelf, wall plant,
  floor lamp with a night glow, desk + laptop (real e621 screenshot `assets/laptop-e621.jpg` in
  adult+explicit, a drawn content-free page otherwise), 4:5 portrait with a mountain backdrop,
  header shows status centred + Day N · clock. Easter egg: the neighbour's German Shepherd, a fox
  or (nights only) an owl peeks through the window now and then; clicking one gets a line from
  Gus. Not live-tested.
- [x] **Smarter, more natural Gus** (unreleased) Fuzzy intents (`lib/gusIntents.ts`: example
  phrasings per rule, word + char-trigram cosine, one-letter spell-fix, stray-word penalty; rude
  rules excluded so near-misses never make him sulk) catch what the regexes miss. A small
  sentiment lexicon routes clear moods to the sad/happy rules and judges "how did it go?"
  answers. `lib/gusLife.ts`: episodes ("exam tomorrow" -> asked about after it's due, once, in
  the opener or mid-chat; `ChatMemory.episodes`), his own day (date-seeded, stable all day,
  asked or volunteered once a session), browsing remarks from local stats, catchphrases (Learn
  gate, `ChatMemory.phrases`), idle double-text after 75s, and a well-formedness filter on
  Markov output. Recent lines persist across sessions (`chatRecent`) and he notices when he's out
  of fresh lines. Delivery: read pause, variable typing speed, long replies split into two
  bubbles, rare typo + "*word" correction. Optional "Smart" toggle (`lib/gusSemantic.ts`):
  all-MiniLM-L6-v2 q8 via transformers.js as a lazy chunk; model + ONNX wasm fetched from
  HF/jsDelivr on first use (a Vite plugin drops the bundled 27 MB wasm), used for intent, emotion
  and retrieval of his own lines; 600ms budget per message. Still not an LLM. Not live-tested.
- [x] **Max-out rewards** (unreleased) `lib/gusBond.ts`, state in `ChatMemory.bond`. Five hearts
  (affection >= 90, when the 5th heart lights): one-time confession with hesitant typing
  (`GusReply.hesitate`), a gift for his trinket shelf, a pet name (asked once, used ~40% of the
  time while at five hearts), "missed you" greetings, gold-ringed hearts with "since <date>",
  floating hearts, "online 💕", a doodle of you two on the shelf (your `fursona` fact, else the
  fursona maker's species), and opt-in "thinking about you" notifications (`lib/gusPings.ts`:
  unfocused, 9am-11pm, 3h+ since you talked, 8h+ between pings, always clean). Full fire bar
  (nasty tier): overheat scene, bar flashes and resets to 15, 10 min clingy afterglow, 🔥×N
  tally with milestone lines (1/10/50/100), sometimes an unprompted pic, Pocket Gus `overheat`
  action (horny 0) plus 45 min "Satisfied" badge, rumpled bed and DO NOT DISTURB sign. Both at
  once: Partner stage label, partner greetings/pings, matching collar tags on the shelf. Not
  live-tested.
- [x] **e621 uploader** (unreleased) Account menu > Upload (e621 + signed in only).
  `src-tauri/src/upload.rs`: file inspection (streamed MD5, magic-byte type sniff, image dims),
  direct-URL pre-fetch via `source_fetch::public_client` (SSRF-guarded, 100 MB cap) so URL
  uploads get the same checks, MD5 lookup (`md5:<h> status:any`), IQDB (`search[file]`, v2),
  `tags/preview.json`, DNP (`avoid_postings.json?search[artist_name]`), and multipart
  `uploads.json` (10 min timeout, never retried, 412 bodies parsed into ok/duplicate/invalid).
  Rules are pure in `lib/uploadChecks.ts` (tested): >=10 General-category tags not implied by
  any other entered tag, artist tag required, DNP = hard block, rating required (no default),
  MD5 dup blocks, IQDB/source/upload-slots advisory. Implication closure walks
  `tag_implications.json` to full depth (preview only resolves 2 levels), cached per tag.
  Window drops route to the uploader while it's open. Form draft survives close/reopen for the
  session. IQDB response shape and DNP search semantics not yet live-verified.
- [x] **Favorite -> upvote sync** (unreleased) Settings > Favorites & voting. Favoriting also
  upvotes (skipped if already upvoted, since e621's vote endpoint toggles; a downvote flips).
  One-way: unfavorite and vote never touch favorites. `usePostMutations.favorite`.
- [x] **Help refresh** (unreleased) Section cards, contents rail with scroll-spy, numbered steps
  and tip callouts. New sections: Uploading, Games (how to play each), Gus. Updated for seen
  posts, smart empty states, favorites order, video controls, wrapped card, browser extension,
  fav->upvote setting.
- [x] **"For you" suggestions** (unreleased) Menu > For you (signed in), or "Suggest posts for
  <name>" on any profile. e621's own `posts/{id}/similar/{artist,tags}.json` was evaluated first:
  per-post only, not personalised, and tags mode returned empty in production (Nov 2026), so
  this is our own content-based recommender. `lib/tasteProfile.ts`: tf x idf over
  artist/character/copyright/species/general tags from fav:<name> (Recent 960 or All), plus
  the signed-in user's votedup/voteddown (others' votes aren't public); idf from one batched
  `get_tags_by_names`; downvote-dominated tags become avoid tags. `lib/recommend.ts`: ~6
  candidate searches (artist OR-groups, characters, species+general, last-90-days, seeded
  random discovery), each `-fav:<target>` + rating filter + top avoid tags, numbered pages;
  ranked client-side (weight sum / sqrt(tag count) + small score prior) with an artist
  diversity window. "Suggest more" pages every source, rotating to lower-ranked tag groups when
  dry. Profiles saved 7 days in `taste-profile.json` (`state/tasteProfileStore.ts`, 30s gap
  between builds). The Dashboard's paging loop moved to `lib/favoritePages.ts`, shared by both.
  Loading screen is `ForYou/BrickWall.tsx`: top tags as category-colored bricks that slide in
  (vertical ones drop), bump touching neighbours on landing and stack around the target's
  avatar (skyline packing with a keep-out hole in `lib/brickWall.ts`; static under reduced
  motion). Not live-tested.
- [x] **Rainbow loaders** (unreleased) Matches the Android app's RainbowSpinner /
  RainbowLinearIndicator (`ui/components/RainbowRefreshIndicator.kt`): same seven ROYGBIV
  stripes (`RAINBOW_STRIPES` in `components/ui/RainbowBar.tsx`). `ui/Spinner.tsx` is now a
  spinning, breathing arc of seven solid bands (pure CSS: `@property --rb-sweep` in index.css,
  each band's dash derived from it). `RainbowBar`: indeterminate = 24px bands sliding right
  (transform-only), determinate = fixed red-to-violet meter clipped to the fraction. Used by
  TopProgressBar and the Dashboard analysis bar; the uploader's direct `Loader2`s now use Spinner.
  Not changed: the shell's spinning refresh icon, video playback/buffer bars (not loaders).
- [x] **Gus on For you** (unreleased) `lib/mascotForYou.ts` (tested), same pattern as
  mascotPopular: `forYouFacts` (top artist/character/series/species, themes, fresh artists in the
  suggestions, votes used, avoid tags, rating/animation mix) feeds ~70 lines across building
  (while the wall goes up), results, cheeky (spicyAllowed only), empty/private/no-results and an
  occasional "Suggest more" nod. Separate wording for your own profile ("you") vs someone else's
  (their name / "they" - a test bans gendered pronouns). Reaction kind `forYouComment`. Gus now
  stays visible during the wall; petting him serves the next line.
- [x] **Vote/favorite patches reach every list** (unreleased) `updatePostInCache` only patched
  `["posts"]` infinite queries, so hearts/votes made from For you (local hook state), Popular,
  pools, sets and collections didn't update on screen. Now it walks every cached query and
  patches any post list shape (`Post[]`, `{pages:[{posts}]}`, `{posts}`), and out-of-cache lists
  subscribe via `subscribePostUpdates` (useForYou does). Tested (`queries/postCache.test.ts`).
- [x] **More Gus** (unreleased) Live commentary while the For you wall builds: BrickWall emits
  `WallEvent`s (first brick, big brick, upright, avatar bonked, raccoon tag, progress marks, top
  row) and the panel picks a line (`forYouWallRemarks`), throttled to one per ~4s with per-event
  odds and no repeats; plus phase lines (waiting / now shopping) and a doubled building pool.
  Everywhere else: `lib/mascotExtraLines.ts` adds 3-6 clean lines to nearly every reaction
  (merged at load in lib/mascot.ts) - ~500 regular lines total, up from ~160. Tested.
- [x] **Lots more cheeky Gus** (unreleased) `lib/mascotSpicyExtra.ts` merged into SPICY_LINES at
  load (lib/mascotSpicy.ts): 3-6 more cheeky lines for nearly every reaction, including kinds that
  had no cheeky pool (squint, bigThumbs, homeSite, layouts, peekaboo, gameRight/Wrong...). For you
  gets cheeky building, wall-event and phase pools plus a much bigger results pool; the panel
  serves them ~70% cheeky (SPICY_SHARE) when spicyAllowed. Same rules: innuendo, never explicit;
  tests check placeholders, duplicates and no guessed pronouns for other users.
- [x] **Tag Bingo fairness pass + duplicate-Gus fix** (unreleased) Cards now skip tags that are
  visible but routinely untagged (`teeth`, `claws`, `navel`...), e621 jargon (`felid`, `topwear`),
  judgement calls (`dominant`, `ambiguous_gender`) and anything `young` (`UNFAIR_BINGO_TAG`,
  `YOUNG_TAG`); at most one tag per overlap family (`bingoFamily`: explicit groups + same-colour
  `_body`/`_fur`). A claimed post fills every open square it fits, and the +1 miss penalty only
  applies when it fit none (`bingoMissPenalty`); bests moved to `bingo2:` keys. MascotStage's
  motion wrapper and ConfettiBurst both used `key={active.id}` - duplicate sibling keys left a
  stale second Gus under the companion after a gameWin; keys now prefixed (m/c/b). Tested.
- Dropped three music tracks (glitchart - Night Club Chill Mix, oglsdl - Hyperpulse Generator,
  Alex McCulloch - Chill Jazz) and
  their CREDITS.md rows.

- [x] **Deleted-post recovery: robustness pass (plan phases A+B), Tumblr + SoFurry, grid thumbnails** (9bc07d1)
      - **On-disk cache** (`src-tauri/src/recovered.rs`): candidates are written to
        `data/recovered/<site>/<id>/<md5>.<ext>` + `index.json` (grading metadata, best first, the
        user's pick) instead of travelling as base64 `data:` URLs. Served to the webview by Tauri's
        asset protocol (`protocol-asset` feature, empty static scope, `lib.rs` allows only that
        folder at startup; frontend uses `convertFileSrc`). Cached posts open with no network;
        "Search again" merges new results into the cache by md5. Viewer gains Cancel, Search again,
        Download (`save_recovered_file`, copies into the download folder) and Remove. Settings >
        Cache shows its size; "Clear" deletes it at next launch alongside WebView2's cache (the size
        limit doesn't apply to it).
      - **Grid thumbnails**: a deleted post with a recovered copy shows the picked file (first frame
        for videos) with a faded trash can over it (`state/recoveredStore.ts`, `PostThumbnail`).
      - **Videos** (webm/mp4) are now recoverable: file type comes from sniffing the bytes, not the
        Content-Type; videos are graded by md5 only (`exact` or `rescaled`), a still image of a
        video post grades `mismatch`. X resolver now returns the best mp4 variant for video tweets.
        Cap raised to 100 MB (e621's own).
      - **Speed/limits**: sources on different hosts run in parallel (3 hosts at a time, each host's
        sources in order); per-request timeouts (pages 20s, media 120s, 20s read-idle); 120s budget
        for live sources and another for Wayback, keeping whatever was found; one retry on
        429/502/503/504/timeout (Retry-After, clamped 1-5s). Cancel via `cancel_recovery(token)`
        (aborts the task); leaving the post cancels.
      - **Wayback**: CDX index (`collapse=digest`, 200s only), up to 4 captures spread oldest to
        newest, falling back to the availability API. Archived pages are scraped with the site's own
        parser (FA `data-fullview-src` etc.), not just `og:image`. The md5 CDN path now uses the
        post's own site (`Site::static_host` - was hardcoded to e621 for e6AI posts too).
      - **URL upgrades** before fetching (and on every scraped/resolved URL): Twitter
        `name=orig`, Pixiv master -> `img-original`, Tumblr presets -> `s2048x3072` and legacy
        `_1280`, FA `t.furaffinity.net` thumbnails -> the `/view/<id>/` page, Bluesky CDN ->
        `com.atproto.sync.getBlob` on the author's PDS (the original upload; CDN copy as fallback).
      - **Tumblr** (reported 403): checked live - `<blog>.tumblr.com/post/<id>` answers 403 to any
        non-browser client, so it's rewritten to `www.tumblr.com/<blog>/<id>` (public, has
        `og:image`); Tumblr's media CDN returns an HTML viewer page when `Accept` includes
        `text/html`, so file fetches now send an image/video-only Accept; `.pnj` is a JPEG
        re-encode - the same URL with `.png` is the real PNG.
      - **SoFurry** (reported failing): the new site's `/s/<id>` pages have no `og:image`; the file
        is the `displayUrl` in the embedded route data (`parse_sofurry`), a full-resolution WebP
        (checked live on one post: same dimensions as the original). The 18+ click-through is
        client-side only - the page is served in full. Not done: the site's
        `/api/submission-download/<id>` route (seen in its JS) might give the original file; untested.
      - Entity decoding handles numeric entities (`&#x2F;`). Unit tests added for sniffing, video
        grading, entities, every URL upgrade, SoFurry parsing, CDX selection, host grouping, cache
        file-name validation. **Not live-tested in the app.**

- [x] **Deleted-post recovery Phase C: md5 mirrors, Inkbunny/Itaku/Weasyl, optional API keys; fixes from testing** (9bc07d1)
      - **md5 lookups on other boorus** run alongside the sources (one request each; a hit is a
        byte-identical copy): Danbooru (`tags=md5:`, keyless - was down for everyone when built, so
        **not verified live**), rule34.paheal (Shimmie's Danbooru-compatible XML; works keyless; a
        miss is `count='1'` with no `<post>`), and Gelbooru / Rule34.xxx only with a saved key (both
        refuse anonymous API use - checked live; **key path not verified live**).
      - **New resolvers**: Inkbunny (guest API session with every rating switched on via its own
        `api_userrating.php`; files come with their md5, so the matching file goes first - found an
        exact match live), Itaku (public API, original `image` + `_xl` fallback; checked live),
        Weasyl (API only with a key; its API blocks keyless clients - without a key the page's
        `og:image` preview is used; **key path not verified live**).
      - **Settings > Source logins > API keys**: optional Gelbooru/Rule34.xxx (user id + key) and
        Weasyl (key), stored encrypted in credentials.dat (`source_keys`), never sent back to the
        frontend (only which are set). Lookup errors are stripped of their URL so a key can't leak
        into the UI.
      - **From live testing**: bare front-page sources (`https://forge.sofurry.com/`) are skipped
        instead of fetched + Wayback'd. The FA "Signed in" badge only checked that a cookie was
        stored - it now asks FA (signed in / session expired / couldn't verify / not signed in),
        and recovery says "your saved sign-in has expired" when a saved session hits the login wall.
      - **Gus** reacts to recoveries (recoverStart/Exact/Found/Fail), clean + cheeky "raccoon in the
        trash" lines.
      - **X age-restricted tweets** (post 2643500): X's embed endpoint answers a sensitive tweet
        with a `TweetTombstone` for logged-out clients (checked live, also with the right token).
        The X resolver now falls back to the FxTwitter then vxTwitter APIs, which return its media
        (`pbs.twimg.com` URLs, fetched from X's CDN as before).
      - **From post 1447459** (deleted everywhere - nothing to recover, but the run wasted time):
        artist profile/gallery pages (FA `/user/`, X profile, Bluesky profile, Pixiv `/users/`,
        DeviantArt profile) are now skipped like front pages; FA's "not in our database" is reported
        as "deleted from Fur Affinity"; FA/HentaiVox/SoFurry pages are no longer fetched a second
        time by the generic scraper after their own parser fails; Wayback tries direct file URLs
        before pages; FA's old `d.facdn.net` file URLs also try `d.furaffinity.net` (live + Wayback).
      - Source API keys are checked against the site on save and when Settings opens ("Key works" /
        "Key rejected" / "couldn't verify"); rejection shapes checked live with a bogus key, the
        "works" path is untested.
      - **Searched-but-not-found marker**: a search that ends with nothing records `not_found_at`
        in the post's cache index (`recovered::mark_not_found`; skipped if older copies are cached,
        cleared by any later find). Grid shows a "Not found" tile (faded `SearchX`, date on hover),
        the deleted-post panel says when it was searched and offers "Search again".
      - **Filmstrip** shows recovered copies (faded trash can) and not-found marks for deleted posts.
      - Deleted posts with no sources but an md5 get a "Search for a copy" button (md5 lookups +
        Wayback of e621's own file) instead of "no web sources".
      - **Readable "nothing found" report** (was a wall of red URLs): the command's error is now a
        structured `RecoverFailure { message, cancelled, no_sources, attempts[] }` (each attempt:
        stage source/skipped/mirror/archive/limit, site label, URL, raw reason). `RecoveryReport.tsx`
        groups it (Post's sources / Identical-file search / Wayback Machine / Time limits), one row
        per place with an icon, short clickable path, and plain words from `lib/recoveryReport.ts`
        ("Site down (503)", "Never archived", "Deleted from Fur Affinity", login/key hints); raw
        reason on hover, "Copy details" for bug reports. md5 lookups that found nothing are listed
        too. Unit-tested against reasons seen live.
      - **Report for successful recoveries too**: the latest search's report (`report: {searched_at,
        attempts}`) is cached in the post's index - for finds and misses - so it survives restarts.
        Over a recovered post the card starts closed ("Report" button opens it, × closes it) and lists the found files in their section (green, with grade) ahead of the misses; a
        cached miss shows its card again when the post is reopened.
      - Not done: Newgrounds (every non-member gets "NG Guard", a JS challenge - would need a sign-in
        window like FA); Weasyl's adult click-through without a key (it's a `ro=<id>` cookie).

- [x] **Deleted-post recovery Phase D: bulk un-delete**
      - `state/recoveryQueueStore.ts`: session-only queue, one post at a time through the same
        `recover_from_sources` command (cache, grid tiles, per-post report all apply). Max 15
        queued/running; posts with a recovered copy are skipped, previously not-found ones retried;
        Cancel all / Retry unfinished. Native notification when the batch ends (only if the window
        isn't focused - lib/notifications.ts), Gus `recoverBatch` ("{found} of {total}") or
        `recoverFail` for zero.
      - Entry points: grid multi-select bar "Recover (N)" (disabled above 15), account menu
        "Deleted favorites" (`fav:<you> status:deleted`). Progress card bottom-right
        (`components/Recovery/RecoveryQueuePanel.tsx`).
      - Backend politeness for every recovery: shared per-host limiter in source_fetch.rs (~1 req/s,
        burst 2; all of archive.org one slower allowance, 1 per 1.5s); a 429 from archive.org pauses
        the Wayback steps for 5 minutes ("Skipped - Wayback is rate-limiting" in the report).
      - Live-tested by the user (2026-11-06): works.

- [x] **Deleted-post recovery: Weasyl adult click-through**
      - Weasyl's "I am at least 18 - View anyway" button only sets a `ro=<submission id>` cookie and
        reloads (`/js/rating-override-*.js`); recovery now sends that cookie to Weasyl submission
        pages (`session_cookie_for`). With it the page has the `#detail-art` Download link - the full
        original (`cdn.weasyl.com/~user/submissions/<id>/<hash>/<file>`), checked live - which
        `parse_weasyl` takes first, `og:image` preview after. Works without an API key; with one the
        API is tried first and the page is the fallback. Archived (Wayback) adult pages are still
        gated, so they only give the preview. Live-tested by the user (2026-11-06, post 6361895): works.

- [x] **Recovered-post grid thumbnails (scroll lag)**
      - Grid tiles of recovered posts showed the full recovered file (dev cache: 98 files, median
        870 KB, max 10 MB, often 2-4K px) and recovered videos as a `<video>` per cell, so scrolling
        over many of them lagged decoding full-resolution images.
      - `recovered.rs` now makes a small grid copy of the pick (`<md5>.thumb.jpg`, or `.png` when the
        image has alpha; max 480 px; `image` crate, jpeg/png/gif/webp) - right after a recovery or a
        new pick (`recovered_thumb`), and once per session for posts recovered before this
        (`build_recovered_thumbs`). Grid + filmstrip use it, falling back to the file until it exists.
        Recovered videos get a still placeholder tile instead of a `<video>`. Thumbnails are removed
        with their file (stray cleanup). Unit-tested (sizes, PNG for alpha, none for video).
        Live-tested by the user (2026-11-06): scrolling is smooth again.

- [x] **Recovered posts page**
      - Main menu > "Recovered posts" (`components/Recovery/RecoveredPanel.tsx`, built like
        PopularPanel): every post un-deleted on the current site, most recently recovered first.
        Ids come from the local cache (`list_recovered`, now with `recovered_at` = the finding
        search's time, or the index file's mtime for older caches); the posts are fetched with
        `id:a,b,... status:any` in chunks of 100 (one rate-limited e621 request each; a 100-id list
        checked live). Normal PostGrid/PostViewer, so recovered thumbnails and saved copies show;
        a post removed from the cache drops out immediately. Not-found posts aren't listed.
        Not live-tested yet.


- [x] **Games "sticker pop" overhaul (phases 1-3) + easier Sus**
      - Phase 1 (2ea1e98): shared quiz pieces restyled (thick outlines, hard offset shadows, printed
        photo frames, stamp verdicts, count-up scores) + synthesised SFX (`Games/sfx.ts`, toggle in
        the music player). Phase 2 (a7a5678): launcher hero, arcade tiles, per-game `--game` colour.
      - Phase 3, one signature moment per game (all one-shot, user-triggered, `.game-anim` so
        reduced motion skips them; shared `Stamp` + `GameToggle` in `common.tsx`):
        Score Sniffer slot-reel reveal + growing streak fire and milestone badges (Up/Down keys);
        Whodunnit manila case file with SOLVED / COLD CASE stamps; Floof ray burst + "It's a ...!"
        banner; Enhance! CSI viewfinder (brackets, crosshair, zoom readout, scan sweep per pull-back,
        MATCH FOUND stamp); Horny Jail three themed buttons (1-3 keys) with siren lights / halo /
        probation verdicts and sounds; Tag Hopper winning route replayed along a drawn rope with a
        hopping rabbit; Sus EJECTED! / Sus! / Innocent stamps; Time Machine split-flap year that
        rolls to the real year after lock-in; Tag Bingo printed card, ink-blot dauber, BINGO! stamp
        and a results poster; Tagdle pills/VS/cards on the sticker shadows.
      - Sus was too hard: rounds now only use visual tags (Bingo's fairness filters, shared via
        `isFairVisualTag`, top 40 skipped and capped at 250), the odd post must lack the tag's
        relatives too (`oddRelatedTags`: same Bingo family, e.g. `white_fur`/`white_body`,
        `hat`/`headwear`), and an optional Hint shows the shared tag for half points. Scoring moved
        to points (10, or 5 with the hint), so bests restart under `oddOneOut2:`. Unit-tested.
        Not yet live-tested.

- [x] **Games music overhaul**
      - Every old track removed (house/trance/jazz, Pixabay + OpenGameArt); replaced by 31
        hand-picked Alex Morgan tracks from Pixabay in `bgmusic/{jazz,latin,electronic,upbeat}/`,
        Opus 112k, 78MB (was ~153MB). Credits + Pixabay ids in `bgmusic/CREDITS.md`. Raw
        downloads go in the gitignored `bgmusic-incoming/`. Not yet live-tested.

- [x] **Games review pass (fixes, realignments, extras)**
      - d3e452c: Skip on an unbuildable round now counts as a miss (Whodunnit/Floof/Enhance! -
        results drifted from the round segments and share tiles); Sus and Time Machine got the
        same Skip instead of a dead end (shared `RoundUnavailable`); Tag Hopper's Give up takes a
        second click within 3s; Horny Jail's 30 clue tags are a seeded random pick (were the first
        30 A-Z). Tag Hopper moved onto the sticker style (`GameToggle`, new shared `GamePill`,
        `--game` instead of `--accent`); keyboard parity via shared `useGameKeys` (Sus 1-4 + H,
        Bingo S + 1-9 with the numpad by position, Time Machine arrows); Sus and Time Machine keep
        the run header up while loading; Enhance!'s points pill matches Floof's; Score Sniffer's
        switch is `GameToggle`; Enhance! moved to yellow (shared Pocket Gus's amber).
      - Follow-up: Tag Bingo's daily is in the launcher's "Today's dailies" + tile badge (done =
        a line on today's card, `bingoDailyBest`) and a won card copies a spoiler-free emoji grid
        (`bingoShareText`); Score Sniffer copies its final streak (`streakShareText`); Whodunnit's
        folder names the artist once answered; Time Machine's dial resets to mid each round; Floof
        says "a unicorn" (`indefiniteArticle`). Unit-tested helpers. Not yet live-tested.
- [x] **For you: one artist no longer floods the suggestions** A dominant favourite artist (high
  tf, and a high idf because niche) outscored everything, so ~75% of suggestions were theirs -
  and favouriting more of them made it worse (feedback loop). `diversify` only reordered, never
  dropped. Now `weightMap` caps every tag at the profile's 8th-strongest weight
  (`WEIGHT_CEILING_RANK`), and `rankCandidates` drops any artist's posts past
  `MAX_ARTIST_SHARE` (12%, min `MIN_PER_ARTIST` 4) of the run - tallied across batches via
  `countArtists` / `useForYou`'s `artistCountsRef`. Unit-tested; not yet live-tested.
- [x] **Wallpaper mode** (unreleased) Viewer button sets an image post as the desktop wallpaper;
  Settings > Wallpaper adds fit (Fill/Fit/Stretch/Center/Tile/Span), a timed rotation (15 min to
  daily) from favourites / a saved search / a collection, "Next wallpaper now", and "Restore my
  previous wallpaper". `src-tauri/src/wallpaper.rs`: downloads the CDN file, re-encodes to JPEG
  (GIF/WebP aren't reliable wallpaper inputs; >7680px downscaled) into `<data>/wallpaper/` with a
  fresh name each time, sets WallpaperStyle/TileWallpaper in HKCU and calls
  SystemParametersInfoW (new `windows-sys` dep). The first set snapshots the old wallpaper (path +
  a private copy, since TranscodedWallpaper gets overwritten) for restore. Tray menu gains "Next
  wallpaper" (enabled only while rotating; emits `tray-next-wallpaper`). Frontend:
  `lib/wallpaper.ts` (pure picking/query logic, tested), `lib/wallpaperRotation.ts` (1-minute
  tick that keeps running while hidden to tray; 10-min retry after a failure),
  `state/wallpaperStore.ts` (own `wallpaper.json`, device-local, not in Backup). Rotation is
  Safe-only by default, always applies the real blacklist, skips video/Flash, avoids the last 50
  posts. Not yet live-tested.
- [x] **Year-in-review Wrapped** (unreleased) Favourites analysis gains a Scope: All time / "faved
  in <this year>" / "uploaded in <any year>". e621 has no favourited-at time, but favorites.json
  is ordered by favourite creation (verified in e621ng PostSets::Favorites, `order(created_at:
  :desc)`, numbered pages, `user_id` param - added to `get_favorites`). "Faved" walks that order
  (`fetchFavoritesInFavOrder`) and `FavedYearScanner` counts the prefix up to the
  oldest-favourited post uploaded this year - a guaranteed minimum, current year only; stops after
  960 favourites without a this-year upload. "Uploaded" is `fav:<name> date:Y-01-01..Y-12-31`
  and adds a by-month chart, a "busiest month" header line, and a month-columns slide in
  multi-slide mode (the time dimension skipped from the original zhuzh). Card title becomes
  "2026, wrapped"; uploaded-scope card backgrounds stay inside the year. Year runs aren't put in
  the 30-minute all-time cache. `lib/yearInReview.ts`, tested. Not yet live-tested.
- [x] **Settings overhaul** (v1.28.0) Settings is a two-pane sheet (`max-w-5xl`): a category
  sidebar (Account, Content & filtering, Appearance, Gus, Viewing & downloads, Wallpaper,
  Integrations, Privacy & data, About) with status dots (signed-in, blacklist line count /
  auto-sync state) and a Ctrl+F search that filters every card across all categories by title +
  keywords (`SETTINGS_INDEX` in `SettingsPanel.tsx`). Each card is its own component in
  `SettingsCards.tsx` reading its stores directly; `controls.tsx` holds the card/row/switch/
  segmented primitives. The last page sticks for the session. The inner *Section bodies
  (Wallpaper, Backup, Seen posts, Source logins) weren't restyled and still use checkboxes. Not
  yet live-tested.
- [x] **Blacklist auto-sync** (v1.28.0) Fixes #29: Push overwrote lines added in the Android
  app, and Import dropped desktop-only lines. `lib/blacklistMerge.ts` does a three-way merge
  (remote - local deletions since base + local additions since base; line keys normalised like
  parseBlacklist; no base = union) against `blacklistSyncBase[site]` saved after every sync /
  import / push. `state/blacklistSync.ts` serialises syncs; an edit made while one is in flight is
  rebased onto the merge so the follow-up doesn't read pulled lines as local deletions. With
  "Sync automatically" on (`blacklistAutoSync`, default off), every `addToBlacklist()` (all five
  tag-menu call sites now use it), editor Save and app launch syncs; "Sync now" does it on
  demand. Import/push survive as confirm-gated "overwrite one side" actions. The blacklist is
  one text for both sites; sync uses the active site. Merge unit-tested; not yet live-tested.
- [x] **e621 Post API v2** (v1.28.1) e621 made its new post format the default on 2026-11-13
  (e621ng f3c1163, forum topic 63849; legacy via `v1=true` removed ~May 2027), so every search
  failed with "bad posts JSON: invalid type: map, expected a sequence". `PostsResponse`/`AnyPost`
  in models.rs now accept the bare array (and still the legacy envelope) and convert v2 posts
  (`files.meta/original/preview/sample/video`, `stats`, `has`) into the unchanged legacy-shaped
  `Post`, so the frontend didn't change. v2 tags are a flat list unless `mode=extended`
  (`api::POST_MODE`, sent only on search/favorites/popular, because e621 asks clients to request
  categories only where they're used); the upload MD5 check stays on basic and the health check
  uses `mode=thumbnails`. The new `contributor` tag category (id 2) is kept and shown as a neutral
  "Contributors" section. Found while auditing every endpoint against the live API and e621ng
  source: v2's `files.sample` falls back to the original file when there's no sample (now nulled,
  as legacy did); IQDB matches embed v2 posts, so upload similar-post thumbnails were blank (now
  read `files.preview`); `comments.json` sends `vote`, not `vote_by`, so your own comment votes
  never showed after a reload (aliased); `artists.json` sends `notes: null`, which broke the
  artist card (null-tolerant now). Every other endpoint is unchanged. Unit-tested and parsed
  against live responses; not yet live-tested in the app.
- [x] **WireGuard VPN + Shlink** (v1.29.0) App-only WireGuard (Settings > Privacy & data): the
  bundled wireproxy runs as a job-object child exposing SOCKS5 on loopback; net.rs routes every
  reqwest client and WebView2 through it. Fail-closed, applies per launch, profile kept encrypted
  in credentials.dat. Shlink (Settings > Integrations): "Copy short link" in the viewer, and
  Telegram shares use the short link. See the 493b71e commit message for details. Live-tested by the
  owner (both work).
- [x] **floofgens + blep replace e6AI** (v1.29.0) e6AI shut down in Nov 2026. floofgens.net and
  blep.art run e621ng, so they're new `Site` variants by host (CDNs static1.floofgens.net and
  cdn.blep.art). Each site has its own rate limiter, credentials slot and recovered-posts folder.
  blep still serves the legacy posts JSON, which the `AnyPost` shim parses, so don't drop that
  branch while blep needs it. Saved e6AI state (site, backup site, post-window site, wallpaper
  source, stats, credentials) falls back to e621 or is dropped. Deep links and the browser
  extension (1.0.5) accept the new hosts. Live-tested in the app (both work).
- [x] **Per-site blacklists** (v1.29.0) Fixes #34: the single shared blacklist was merged into
  whichever site's account was active, so e621 lines leaked onto other accounts and back. Now
  `settingsStore.blacklistBySite`, with `blacklist`/`blacklistEntries` mirroring the active site
  (swapped in setSite). Each list syncs only with its own account; sync status is per site; launch
  syncs every signed-in site, and switching sites syncs the new one. Migration: the old list
  becomes e621's, and other sites' sync bases are dropped so their first sync is a pull, not a
  wipe. Backups carry `blacklistBySite`, and old backups restore e621's list only. Unit-tested
  (`blacklistPerSite.test.ts`); live-tested by the owner.
- [x] **Blacklist chips + site switcher** (v1.29.0) Settings > Blacklist has an e621/floofgens/blep
  switcher (it doesn't change the browsing site) and a Chips/Text view. In Chips view, each line
  is a row of category-colored chips (`BlacklistChips.tsx`); categories come from tags.json in
  batches of 100. Metatags and wildcards are dash-outlined, excluded tags are struck through, and
  names the site doesn't know are outlined in red. Not yet live-tested.
- [x] **Profile-menu site list** (v1.29.0) The "Switch to X" items are now a Site section listing
  every site. Each row shows your avatar on that site (looked up when the menu opens), and the
  current site gets an accent ring, a check badge and its reachability. The ring is wrapper padding,
  not `ring-*`, because MenuItem's label span truncates and clipped it.
- [x] **Refresh not picking up new posts; grid moved to TanStack Virtual** (unreleased) Refresh
  sometimes left the old posts on screen until a full restart. Two fixes: the query client now uses
  `networkMode: "always"` (every request goes through Tauri IPC, so WebView2's online/offline
  state is meaningless, and a stuck "offline" parked every fetch as paused), and the grid swapped
  `masonic` for `@tanstack/react-virtual` lanes. masonic cached cell positions per index, which
  went stale when a refresh replaced the list. Cell heights are now computed from aspect ratios,
  never measured, and lanes aren't cached (`gridLayout.test.ts` guards that). Not yet live-tested.

  **Still there in v1.29.2: real cause found** (v1.29.3). Neither of the above was it. `refresh()`
  trims the list to page 1 and refetches; the grid, still scrolled down (or tall enough that page 1
  doesn't fill it), immediately calls `fetchNextPage()`, and TanStack's default
  `cancelRefetch: true` lets that **cancel the in-flight refetch**. Page 2 was then fetched from
  the *old* page 1's cursor, so the spinner stopped with the old posts still showing. Fix:
  `usePostsQuery` wraps `fetchNextPage` with `LOAD_MORE_OPTIONS` (`cancelRefetch: false`), so a
  load-more during a fetch joins it. Regression test in `usePostsQuery.test.ts` runs the race
  against real query-core (and shows the default option reproduces it).
- [x] **Grid jumping to the top after blacklisting a tag** (unreleased) Blacklisting a tag from the
  viewer (or toggling "Show blacklisted posts") often left the grid scrolled to the very top on
  close. `PostGrid` jumped to the top whenever the *filtered* list shrank (meant for a refresh
  replacing the list), and a blacklist edit shrinks it too. The replacement check now looks only at
  the unfiltered `posts` (shorter, or a different first post). A filter-only change (same `posts`,
  new `visible`) instead re-anchors: the topmost on-screen post (or the next still-shown one, if it
  was just hidden) goes back to the same offset from the viewport top, in a layout effect before
  paint. Not yet live-tested.
- [x] **Grid once-over: intermittent resets, stuck highlight, lost place** (unreleased)
  - **Blacklist edits restarted the whole search.** The blacklist was part of the posts query key,
    so any change (a tag blacklisted from the viewer, or auto-sync quietly merging lines from the
    Android app) started a new query. The grid unmounted behind "Loading posts…", the viewer
    closed, and every loaded page was lost. That also made the previous entry's anchoring a no-op
    for blacklist edits. The key no longer includes it: pages keep all raw posts, and the blacklist
    only decides how far a fetch hops. If an edit hides every loaded post, the grid pulls one more
    page before showing the all-hidden help.
  - **A failed load-more replaced the whole grid** with "Couldn't load posts", and its Retry ran a
    refresh back to page 1. The full error screen is now only for "nothing loaded". A failed
    load-more or refresh keeps the grid and shows a small Retry banner.
  - **Stuck pulse after closing the viewer.** The flash timer was cleaned up whenever
    `visible.length` changed, so a page appending within 1.4s left the pulse on. It has its own
    effect now.
  - **Focus ring / flash followed the index, not the post**, so after a blacklist edit they sat on
    whichever post slid into that slot. They're remapped by id now and cleared on a refresh.
  - **Lost place on resize.** Window resize, the thumbnail slider and Masonry/Uniform kept the raw
    scroll offset. The scroll anchor now covers any re-flow except a replaced list. Plain appends
    are skipped so a fling isn't tugged.
  - **Thumbnail stuck on "unavailable"** after one CDN error, even once a recovered copy arrived.
    Loaded/errored state is keyed to the URL. Not yet live-tested.
