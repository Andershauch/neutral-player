/// Decides whether an embed may be shown, based on where the iframe is loaded
/// from (Origin/Referer) and the project's allowed domains.
///
/// Public projects keep the old, lenient rules: "*" allows everything, and a
/// request without a source header is let through when the browser reports it
/// as same-site or direct. Internal projects are strict: they need an explicit
/// domain list ("*" never counts), and a request without a source header is only
/// allowed from our own pages (the admin preview). This is not real access
/// control (headers can be forged outside a browser); it keeps a casual copy of
/// the embed code from working elsewhere. The playback links themselves are
/// short-lived and signed, see lib/video/playback-tokens.ts.

export interface SourceHost {
  hostname: string;
  port: string | null;
}

export interface EmbedAccessInput {
  allowedDomains: string | null;
  isInternal: boolean;
  headers: Headers;
}

export interface EmbedAccessResult {
  allowed: boolean;
  source: SourceHost | null;
}

export function evaluateEmbedAccess({ allowedDomains, isInternal, headers }: EmbedAccessInput): EmbedAccessResult {
  const source = getSourceHost(headers);
  const ownHosts = getOwnHosts(headers);
  const rules = parseAllowedRules(allowedDomains);

  if (isOwnDomainSource(source, ownHosts)) return { allowed: true, source };

  if (isInternal) {
    const explicitRules = rules.filter((rule) => rule !== "*");
    if (source) return { allowed: matchesAllowedRules(source, explicitRules), source };
    const fetchSite = (headers.get("sec-fetch-site") || "").toLowerCase();
    return { allowed: fetchSite === "same-origin", source };
  }

  const allowed = rules.includes("*") || matchesAllowedRules(source, rules) || allowMissingSource(headers, source);
  return { allowed, source };
}

/// The domain rules that count for an internal project: everything except "*".
export function explicitDomainRules(allowedDomains: string | null): string[] {
  return parseAllowedRules(allowedDomains).filter((rule) => rule !== "*");
}

export function formatSourceHost(source: SourceHost | null): string {
  return source ? `${source.hostname}${source.port ? `:${source.port}` : ""}` : "unknown-source";
}

function getSourceHost(headers: Headers): SourceHost | null {
  return parseHeaderUrl(headers.get("origin")) ?? parseHeaderUrl(headers.get("referer"));
}

function parseHeaderUrl(value: string | null): SourceHost | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return { hostname: url.hostname.toLowerCase(), port: url.port || null };
  } catch {
    return null;
  }
}

function getOwnHosts(headers: Headers): SourceHost[] {
  const values = [headers.get("x-forwarded-host"), headers.get("host")]
    .filter(Boolean)
    .flatMap((v) => String(v).split(",").map((x) => x.trim()))
    .filter(Boolean);

  const hosts: SourceHost[] = [];
  for (const value of values) {
    const parsed = parseHostLike(value);
    if (parsed) hosts.push(parsed);
  }
  return hosts;
}

function parseHostLike(value: string): SourceHost | null {
  const clean = value.trim().toLowerCase();
  if (!clean) return null;
  const [hostname, port] = clean.split(":");
  if (!hostname) return null;
  return { hostname, port: port || null };
}

function parseAllowedRules(allowedDomains: string | null): string[] {
  if (!allowedDomains || !allowedDomains.trim()) return ["*"];
  return allowedDomains
    .split(",")
    .map((r) => r.trim().toLowerCase())
    .filter(Boolean);
}

function isOwnDomainSource(source: SourceHost | null, ownHosts: SourceHost[]): boolean {
  if (!source) return false;
  return ownHosts.some((own) => hostMatches(source, own.hostname, own.port));
}

function matchesAllowedRules(source: SourceHost | null, rules: string[]): boolean {
  if (!source) return false;
  return rules.some((rule) => matchesRule(source, rule));
}

function matchesRule(source: SourceHost, rule: string): boolean {
  if (rule === "*") return true;

  const wildcard = rule.startsWith("*.");
  const normalized = wildcard ? rule.slice(2) : rule;
  const [ruleHost, rulePort] = normalized.split(":");
  if (!ruleHost) return false;

  if (wildcard) {
    if (!source.hostname.endsWith(`.${ruleHost}`)) return false;
  } else if (source.hostname !== ruleHost) {
    return false;
  }

  if (rulePort) {
    return source.port === rulePort;
  }
  return true;
}

function hostMatches(source: SourceHost, host: string, port: string | null): boolean {
  if (source.hostname !== host) return false;
  if (!port) return true;
  return source.port === port;
}

function allowMissingSource(headers: Headers, source: SourceHost | null): boolean {
  if (source) return false;
  const fetchSite = (headers.get("sec-fetch-site") || "").toLowerCase();
  return fetchSite === "" || fetchSite === "same-origin" || fetchSite === "same-site" || fetchSite === "none";
}
