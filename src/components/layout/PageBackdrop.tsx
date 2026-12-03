import { lazy, Suspense } from "react";
import { useLocation } from "react-router-dom";
import { v3ConfigForPath } from "@/lib/v3Backgrounds";
import { useReducedMotion } from "@/hooks/useReducedMotion";

// Per-route V3 canvas scene — lazy so it never blocks first paint.
const V3Backdrop = lazy(() => import("@/components/effects/V3Backdrop"));

/**
 * Fixed wallpaper behind all page content (z above body bg, below chrome).
 *
 * V3 refresh (Boss order 2026-12-03): every route now gets its OWN
 * background — a unique palette, display font (set in Layout via the
 * route config) and procedural Canvas 2D scene from
 * `v3ConfigForPath()`. No shared house look and no art reused across
 * routes: the previous one-film-for-every-page stack (the Boss-supplied
 * alley film, 2026-11-07) now lives ONLY on the home page, where it
 * sits under the home stage-beam scene; the film file itself is
 * untouched. The full-page LiquidWater layer came off with the V3
 * refresh — it was the same surface on every page.
 *
 * Layer order inside this fixed stack: per-route CSS gradient fallback
 * (paints before JS) → home-only alley film → V3 canvas scene →
 * legibility scrim (keeps body text ≥4.5:1 over the art) → grain.
 */
export default function PageBackdrop() {
  const { pathname } = useLocation();
  const config = v3ConfigForPath(pathname);
  const reduced = useReducedMotion();
  const isHome = pathname.replace(/\/+$/, "") === "";

  return (
    <div
      className="pointer-events-none fixed inset-0 z-[2] overflow-hidden"
      aria-hidden
      data-v3-backdrop={config.id}
    >
      {/* Per-route CSS gradient fallback — first paint, no-JS, pre-hydration */}
      <div className="absolute inset-0" style={{ zIndex: 0, background: config.base }} />
      {/* The alley wallpaper film (Boss-supplied, 2026-11-07) — home only under V3 */}
      {isHome &&
        (reduced ? (
          <img
            src="/wallpaper/tmack48-alley.jpg"
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
            style={{ zIndex: 1, objectPosition: "62% 50%", filter: "brightness(0.55)" }}
          />
        ) : (
          <video
            src="/wallpaper/tmack48-alley.mp4"
            poster="/wallpaper/tmack48-alley.jpg"
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            className="absolute inset-0 h-full w-full object-cover"
            style={{ zIndex: 1, objectPosition: "62% 50%", filter: "brightness(0.55)" }}
          />
        ))}
      {/* Per-route V3 procedural scene */}
      <div className="absolute inset-0" style={{ zIndex: 2 }}>
        <Suspense fallback={null}>
          <V3Backdrop key={config.id + config.mode} config={config} />
        </Suspense>
      </div>
      {/* Legibility scrim — surface separation so text stays ≥4.5:1 */}
      <div
        className="absolute inset-0"
        style={{
          zIndex: 3,
          background:
            "linear-gradient(180deg, rgba(2,2,3,0.58) 0%, rgba(2,2,3,0.34) 24%, rgba(2,2,3,0.30) 55%, rgba(2,2,3,0.58) 100%)",
        }}
      />
      <div className="noise-overlay absolute inset-0 opacity-[0.04]" style={{ zIndex: 4, pointerEvents: "none" }} />
    </div>
  );
}
