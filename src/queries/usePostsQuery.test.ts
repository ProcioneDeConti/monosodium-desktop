import { beforeEach, describe, expect, it, vi } from "vitest";
import { InfiniteQueryObserver, QueryClient } from "@tanstack/react-query";
import { makePost } from "../test/makePost";
import { parseBlacklist } from "../lib/blacklist";
import type { Post } from "../models/post";

const getPosts = vi.fn();
vi.mock("../api/client", () => ({ e621Api: { getPosts: (...args: unknown[]) => getPosts(...args) } }));

const { fetchLogicalPage, ownFavoritesRatings, paginationMode, LOAD_MORE_OPTIONS } = await import("./usePostsQuery");

/** `n` posts with descending ids starting at `fromId`, all tagged `tag`. */
function posts(n: number, fromId: number, tag = "ok"): Post[] {
  return Array.from({ length: n }, (_, i) => makePost(fromId - i, { tags: { general: [tag] } }));
}

beforeEach(() => getPosts.mockReset());

describe("ownFavoritesRatings", () => {
  it("routes only a plain own-favorites view (plus rating filter) to favorites.json", () => {
    expect(ownFavoritesRatings("fav:Alpha", "alpha")).toBeNull();
    expect(ownFavoritesRatings("fav:me rating:safe", "alpha")).toEqual(["s"]);
    expect(ownFavoritesRatings("fav:alpha ~rating:safe ~rating:questionable", "Alpha")).toEqual(["s", "q"]);
    expect(ownFavoritesRatings("fav:alpha cat", "alpha")).toBeUndefined();
    expect(ownFavoritesRatings("fav:bob", "alpha")).toBeUndefined();
    expect(ownFavoritesRatings("fav:alpha", null)).toBeUndefined();
  });
});

describe("paginationMode", () => {
  it("uses keyset cursors only for the default id order", () => {
    expect(paginationMode("cat")).toBe("keyset");
    expect(paginationMode("cat order:id")).toBe("keyset");
    expect(paginationMode("cat order:id_desc")).toBe("keyset");
  });

  it("uses numbered pages for every other order (regression: order:score paging)", () => {
    expect(paginationMode("cat order:score")).toBe("numbered");
    expect(paginationMode("order:favcount cat")).toBe("numbered");
    expect(paginationMode("cat ORDER:Random")).toBe("numbered");
  });
});

describe("fetchLogicalPage", () => {
  it("keyset: next cursor is b<last id>", async () => {
    getPosts.mockResolvedValueOnce({ posts: posts(100, 500) });
    const page = await fetchLogicalPage("e621", "cat", undefined, [], "keyset");
    expect(page.nextCursor).toBe("b401");
    expect(page.posts).toHaveLength(100);
  });

  it("numbered: advances the page number and stops on a short page", async () => {
    getPosts.mockResolvedValueOnce({ posts: posts(100, 500) });
    expect((await fetchLogicalPage("e621", "order:score", "3", [], "numbered")).nextCursor).toBe("4");

    getPosts.mockResolvedValueOnce({ posts: posts(7, 500) });
    expect((await fetchLogicalPage("e621", "order:score", "4", [], "numbered")).nextCursor).toBeNull();
  });

  it("numbered: stops at e621's page-750 cap", async () => {
    getPosts.mockResolvedValueOnce({ posts: posts(100, 500) });
    expect((await fetchLogicalPage("e621", "order:score", "750", [], "numbered")).nextCursor).toBeNull();
  });

  it("an empty response ends pagination", async () => {
    getPosts.mockResolvedValueOnce({ posts: [] });
    expect(await fetchLogicalPage("e621", "cat", "b10", [], "keyset")).toEqual({
      posts: [],
      nextCursor: null,
    });
  });

  it("hops past fully-blacklisted pages, keeping the hidden posts", async () => {
    getPosts
      .mockResolvedValueOnce({ posts: posts(100, 500, "hidden") })
      .mockResolvedValueOnce({ posts: posts(100, 400, "ok") });
    const page = await fetchLogicalPage("e621", "cat", undefined, parseBlacklist("hidden"), "keyset");
    expect(getPosts).toHaveBeenCalledTimes(2);
    expect(getPosts.mock.calls[1][3]).toBe("b401");
    expect(page.posts).toHaveLength(200);
    expect(page.nextCursor).toBe("b301");
  });

  it("gives up after a bounded number of hops", async () => {
    let id = 100_000;
    getPosts.mockImplementation(async () => {
      id -= 100;
      return { posts: posts(100, id, "hidden") };
    });
    const page = await fetchLogicalPage("e621", "cat", undefined, parseBlacklist("hidden"), "keyset");
    expect(getPosts.mock.calls.length).toBeLessThanOrEqual(20);
    expect(page.nextCursor).not.toBeNull();
  });
});

describe("refresh vs. load-more (regression: refresh left the old posts on screen)", () => {
  type Page = { ids: number[]; next: string };

  async function run(loadMoreOpts: { cancelRefetch: boolean }) {
    let newest = 100;
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, networkMode: "always" } } });
    const observer = new InfiniteQueryObserver<Page, Error, { pages: Page[] }, string[], string | undefined>(client, {
      queryKey: ["posts"],
      initialPageParam: undefined,
      getNextPageParam: (last) => last.next,
      // Page 1 is "the newest post and the two before it"; slow enough to overlap a load-more.
      queryFn: async ({ pageParam }) => {
        const top = pageParam ? Number(pageParam.slice(1)) - 1 : newest;
        await new Promise((r) => setTimeout(r, pageParam ? 5 : 20));
        return { ids: [top, top - 1, top - 2], next: `b${top - 2}` };
      },
    });
    const unsubscribe = observer.subscribe(() => {});
    await observer.refetch();
    await observer.fetchNextPage();

    newest = 200; // new uploads land
    // What refresh() does: trim to page 1, then refetch...
    client.setQueryData<{ pages: Page[]; pageParams: unknown[] }>(["posts"], (d) =>
      d && { pages: d.pages.slice(0, 1), pageParams: d.pageParams.slice(0, 1) },
    );
    const refreshed = observer.refetch();
    // ...and the grid, now near the end of a shorter list, asks for more while it's in flight.
    void observer.fetchNextPage(loadMoreOpts);
    await refreshed;
    await new Promise((r) => setTimeout(r, 40));
    unsubscribe();
    return observer.getCurrentResult().data!.pages[0].ids[0];
  }

  it("a load-more during a refresh no longer cancels it", async () => {
    expect(await run(LOAD_MORE_OPTIONS)).toBe(200);
  });

  it("(TanStack's default cancelRefetch reproduces the bug)", async () => {
    expect(await run({ cancelRefetch: true })).toBe(100);
  });
});
