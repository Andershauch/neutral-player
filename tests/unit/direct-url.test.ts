import { describe, expect, it } from "vitest";
import { detectDirectVideoFormat, getVariantVideoSource, parseSourceUrl } from "@/lib/video/direct-url";

describe("parseSourceUrl", () => {
  it("accepts MP4 and HLS links", () => {
    expect(parseSourceUrl(" https://video.example.dk/film.mp4 ")).toEqual({
      ok: true,
      url: "https://video.example.dk/film.mp4",
      format: "file",
    });
    expect(parseSourceUrl("http://intranet.local/stream/master.m3u8?token=abc")).toEqual({
      ok: true,
      url: "http://intranet.local/stream/master.m3u8?token=abc",
      format: "hls",
    });
  });

  it("rejects empty, malformed and non-http links", () => {
    expect(parseSourceUrl("").ok).toBe(false);
    expect(parseSourceUrl(undefined).ok).toBe(false);
    expect(parseSourceUrl("not a url").ok).toBe(false);
    expect(parseSourceUrl("javascript:alert(1)//.mp4").ok).toBe(false);
    expect(parseSourceUrl("ftp://example.dk/film.mp4").ok).toBe(false);
  });

  it("rejects links with credentials", () => {
    expect(parseSourceUrl("https://user:pass@example.dk/film.mp4").ok).toBe(false);
  });

  it("rejects links that are not a video file or playlist", () => {
    const result = parseSourceUrl("https://www.youtube.com/watch?v=abc");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain(".m3u8");
  });

  it("rejects overly long links", () => {
    expect(parseSourceUrl(`https://example.dk/${"a".repeat(2000)}.mp4`).ok).toBe(false);
  });
});

describe("detectDirectVideoFormat", () => {
  it("looks at the path, not the query string", () => {
    expect(detectDirectVideoFormat("https://example.dk/watch?file=film.mp4")).toBeNull();
    expect(detectDirectVideoFormat("https://example.dk/FILM.WEBM")).toBe("file");
  });
});

describe("getVariantVideoSource", () => {
  it("prefers a Mux playback id, then a direct link", () => {
    expect(getVariantVideoSource({ muxPlaybackId: "p1", sourceUrl: "https://x.dk/a.mp4" })).toEqual({
      kind: "mux",
      playbackId: "p1",
    });
    expect(getVariantVideoSource({ muxPlaybackId: null, sourceUrl: "https://x.dk/a.mp4" })).toEqual({
      kind: "url",
      url: "https://x.dk/a.mp4",
    });
    expect(getVariantVideoSource({ muxPlaybackId: null, sourceUrl: null })).toBeNull();
  });
});
