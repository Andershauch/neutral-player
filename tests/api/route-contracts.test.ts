import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

function read(relativePath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relativePath), "utf8");
}

describe("API route contracts", () => {
  it("enforces tenant scoping in key write routes", () => {
    const scopedRoutes = [
      "app/api/embeds/route.ts",
      "app/api/embeds/[id]/route.ts",
      "app/api/embeds/[id]/transcript/route.ts",
      "app/api/variants/route.ts",
      "app/api/variants/[id]/route.ts",
      "app/api/users/[id]/route.ts",
      "app/api/users/invite/route.ts",
    ];

    for (const route of scopedRoutes) {
      const source = read(route);
      expect(source).toContain("organizationId");
    }
  });

  it("uses explicit org-context RBAC helpers for protected write flows", () => {
    const expectations: Array<{ file: string; guard: string }> = [
      { file: "app/api/embeds/route.ts", guard: "getOrgContextForContentEdit" },
      { file: "app/api/embeds/[id]/route.ts", guard: "getOrgContextForContentEdit" },
      { file: "app/api/embeds/[id]/transcript/route.ts", guard: "getOrgContextForContentEdit" },
      { file: "app/api/variants/route.ts", guard: "getOrgContextForContentEdit" },
      { file: "app/api/variants/[id]/route.ts", guard: "getOrgContextForContentEdit" },
      { file: "app/api/users/[id]/route.ts", guard: "getOrgContextForMemberManagement" },
      { file: "app/api/users/invite/route.ts", guard: "getOrgContextForMemberManagement" },
    ];

    for (const item of expectations) {
      const source = read(item.file);
      expect(source).toContain(item.guard);
    }
  });

  it("talks to the video provider only through lib/video", () => {
    const routeFiles: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(path.join(process.cwd(), dir), { withFileTypes: true })) {
        const rel = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(rel);
        else if (/\.(ts|tsx)$/.test(entry.name)) routeFiles.push(rel);
      }
    };
    walk("app");

    for (const file of routeFiles) {
      const source = read(file);
      expect(source, file).not.toContain("@mux/mux-node");
      expect(source, file).not.toContain("process.env.MUX_");
    }
  });

  it("sends mail only through lib/mail", () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(path.join(process.cwd(), dir), { withFileTypes: true })) {
        const rel = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(rel);
        else if (/\.(ts|tsx)$/.test(entry.name)) files.push(rel);
      }
    };
    walk("app");
    walk("lib");

    for (const file of files) {
      if (file.split(path.sep).join("/").startsWith("lib/mail/")) continue;
      const source = read(file);
      expect(source, file).not.toContain("api.resend.com");
      expect(source, file).not.toContain("RESEND_API_KEY");
      expect(source, file).not.toMatch(/from "nodemailer"/);
    }
  });
});
