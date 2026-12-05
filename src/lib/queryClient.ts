import { QueryClient } from "@tanstack/react-query";

// Every request this app makes is a Tauri command (Rust does the actual HTTP), so the webview's
// own `navigator.onLine` / `online` / `offline` events say nothing about whether a fetch can
// succeed. TanStack's default `networkMode: "online"` gates on exactly those: if WebView2 ever
// reports offline (sleep/resume, a network blip, a VPN or adapter change) and never fires
// `online` again, every query and mutation is parked as "paused" for good - Refresh silently does
// nothing (no spinner either, a paused query isn't "fetching") until the app is restarted.
// "always" just runs the queryFn and lets a real network failure surface as a normal error.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      networkMode: "always",
      retry: 1,
      refetchOnWindowFocus: false,
      // The webview process has no real "reconnect" event worth refetching on, and a silent
      // refetch storm on every network blip just burns rate-limit slots and memory.
      refetchOnReconnect: false,
      // Drop an inactive query's cached data (a previous search's accumulated infinite-scroll
      // pages, an old profile, stale autocomplete results) a couple of minutes after nothing is
      // observing it, instead of the 5-minute default - the posts pages in particular are the
      // heaviest thing this app keeps in memory.
      gcTime: 2 * 60_000,
    },
    mutations: {
      networkMode: "always",
    },
  },
});
