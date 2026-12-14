/*
 * Builds Venture's Content-Security-Policy header: the browser rule list of
 * where pages may load scripts, data, images and frames from. Pure helper
 * (used by next.config.ts and tests).
 *
 * - Scripts: only Venture's own files. 'unsafe-inline' stays because Next.js
 *   and the theme setup in app/layout.tsx use inline scripts; removing it
 *   needs per-request nonces, which would stop pages being cached.
 * - Data (connect-src): Venture, Supabase and the map provider only.
 * - Images: any https address, because listing and newsletter photos can
 *   come from venue sites.
 */

export type ContentSecurityPolicyOptions = {
  supabaseUrl?: string;
  mapStyleUrl?: string;
  development?: boolean;
  vercelPreview?: boolean;
};

const MAP_HOSTS = [
  "https://tiles.openfreemap.org",
  "https://api.maptiler.com"
];

function originOf(value: string | undefined): string | null {
  if (!value?.trim()) {
    return null;
  }

  try {
    const url = new URL(value.trim());

    return url.protocol === "https:" || url.protocol === "http:"
      ? url.origin
      : null;
  } catch {
    return null;
  }
}

export function buildContentSecurityPolicy(
  options: ContentSecurityPolicyOptions = {}
): string {
  const supabase = originOf(options.supabaseUrl);
  const mapStyle = originOf(options.mapStyleUrl);

  const connect = ["'self'", ...MAP_HOSTS];

  if (supabase) {
    connect.push(supabase, supabase.replace(/^http/, "ws"));
  }

  if (mapStyle && !connect.includes(mapStyle)) {
    connect.push(mapStyle);
  }

  const scripts = ["'self'", "'unsafe-inline'"];
  const styles = ["'self'", "'unsafe-inline'"];
  const fonts = ["'self'", "data:"];
  const frames = ["'self'"];

  if (options.development) {
    // Next.js dev mode evaluates code and talks to its reload server.
    scripts.push("'unsafe-eval'");
    connect.push("ws:");
  }

  if (options.vercelPreview) {
    // Vercel's comment toolbar on preview deploys only.
    scripts.push("https://vercel.live");
    connect.push("https://vercel.live", "wss://ws-us3.pusher.com");
    styles.push("https://vercel.live");
    fonts.push("https://vercel.live", "https://assets.vercel.com");
    frames.push("https://vercel.live");
  }

  const directives = [
    "default-src 'self'",
    `script-src ${scripts.join(" ")}`,
    `style-src ${styles.join(" ")}`,
    "img-src 'self' data: blob: https:",
    `font-src ${fonts.join(" ")}`,
    `connect-src ${connect.join(" ")}`,
    "worker-src 'self' blob:",
    "child-src 'self' blob:",
    `frame-src ${frames.join(" ")}`,
    "manifest-src 'self'",
    "media-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'"
  ];

  if (!options.development) {
    directives.push("upgrade-insecure-requests");
  }

  return directives.join("; ");
}
