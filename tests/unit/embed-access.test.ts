import { describe, expect, it } from "vitest";
import { evaluateEmbedAccess, explicitDomainRules } from "@/lib/embed-access";

function headersFrom(values: Record<string, string>): Headers {
  return new Headers({ host: "video.kommune.dk", ...values });
}

describe("evaluateEmbedAccess: public projects", () => {
  it("allows any site with *", () => {
    const result = evaluateEmbedAccess({
      allowedDomains: "*",
      isInternal: false,
      headers: headersFrom({ referer: "https://anywhere.example/" }),
    });
    expect(result.allowed).toBe(true);
  });

  it("allows a missing referer when the browser says it is a direct load", () => {
    const result = evaluateEmbedAccess({
      allowedDomains: "intranet.kommune.dk",
      isInternal: false,
      headers: headersFrom({ "sec-fetch-site": "none" }),
    });
    expect(result.allowed).toBe(true);
  });
});

describe("evaluateEmbedAccess: internal projects", () => {
  it("ignores * and blocks other sites", () => {
    const result = evaluateEmbedAccess({
      allowedDomains: "*",
      isInternal: true,
      headers: headersFrom({ referer: "https://anywhere.example/" }),
    });
    expect(result.allowed).toBe(false);
    expect(result.source).toEqual({ hostname: "anywhere.example", port: null });
  });

  it("allows the listed domains, including wildcard subdomains", () => {
    for (const referer of ["https://intranet.kommune.dk/side", "https://skole.intra.kommune.dk/"]) {
      const result = evaluateEmbedAccess({
        allowedDomains: "intranet.kommune.dk,*.intra.kommune.dk",
        isInternal: true,
        headers: headersFrom({ referer }),
      });
      expect(result.allowed).toBe(true);
    }
  });

  it("blocks a missing referer unless the request comes from our own pages", () => {
    const cross = evaluateEmbedAccess({
      allowedDomains: "intranet.kommune.dk",
      isInternal: true,
      headers: headersFrom({ "sec-fetch-site": "none" }),
    });
    expect(cross.allowed).toBe(false);

    const sameOrigin = evaluateEmbedAccess({
      allowedDomains: "intranet.kommune.dk",
      isInternal: true,
      headers: headersFrom({ "sec-fetch-site": "same-origin" }),
    });
    expect(sameOrigin.allowed).toBe(true);
  });

  it("allows the admin preview on our own host", () => {
    const result = evaluateEmbedAccess({
      allowedDomains: "intranet.kommune.dk",
      isInternal: true,
      headers: headersFrom({ referer: "https://video.kommune.dk/admin/embed/x" }),
    });
    expect(result.allowed).toBe(true);
  });
});

describe("explicitDomainRules", () => {
  it("drops * and empty values", () => {
    expect(explicitDomainRules("*")).toEqual([]);
    expect(explicitDomainRules(null)).toEqual([]);
    expect(explicitDomainRules("a.dk, *, b.dk")).toEqual(["a.dk", "b.dk"]);
  });
});
