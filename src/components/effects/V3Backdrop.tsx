import { useEffect, useRef } from "react";
import type { V3Config } from "@/lib/v3Backgrounds";
import { useReducedMotion } from "@/hooks/useReducedMotion";

/**
 * V3 per-route background engine (2026-12-03).
 *
 * One shared Canvas 2D engine; the scene, palette and motion come from
 * the route's V3Config, so every page renders DIFFERENT art that answers
 * to its subject. Pointer movement bends beams, lifts EQ bars, swells
 * the VU glow, etc. depending on the scene. Guards: DPR capped at 1.5,
 * IntersectionObserver pauses off-screen, document.hidden pauses,
 * prefers-reduced-motion renders a single static frame.
 */

function hexRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgba(hex: string, a: number): string {
  const [r, g, b] = hexRgb(hex);
  return `rgba(${r},${g},${b},${a.toFixed(3)})`;
}
/** Deterministic seeded RNG so a slug page always paints its own scene. */
function rng(seed: number) {
  let s = seed * 2654435761 + 97;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export default function V3Backdrop({ config }: { config: V3Config }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const [C1, C2, C3] = config.colors;
    const rand = rng(config.seed || 7);
    let raf = 0;
    let running = true;
    let visible = true;
    let W = 0;
    let H = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      W = Math.max(1, window.innerWidth);
      H = Math.max(1, window.innerHeight);
      canvas.width = Math.floor(W * dpr);
      canvas.height = Math.floor(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const ptr = { x: -9999, y: -9999, tx: -9999, ty: -9999, e: 0 };
    const onPointer = (e: PointerEvent) => {
      ptr.tx = e.clientX;
      ptr.ty = e.clientY;
      if (ptr.x < -1000) { ptr.x = e.clientX; ptr.y = e.clientY; }
      ptr.e = Math.min(1.4, ptr.e + 0.15);
    };
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("pointerdown", onPointer, { passive: true });

    const io = new IntersectionObserver(
      (en) => { visible = en[0]?.isIntersecting ?? true; },
      { threshold: 0.02 }
    );
    io.observe(canvas);

    // Pre-seeded scene particles (positions differ per slug seed)
    const parts = Array.from({ length: 42 }, () => ({
      x: rand(), y: rand(), s: 0.4 + rand() * 1.6, v: 0.2 + rand() * 0.8, p: rand() * Math.PI * 2,
    }));
    const flashes = Array.from({ length: 5 }, () => ({ x: rand(), y: rand() * 0.7, at: rand() * 6 }));

    const BPM = 116;
    const draw = (now: number) => {
      if (!running) return;
      raf = requestAnimationFrame(draw);
      if (document.hidden || !visible) return;
      const t = now / 1000;
      const beat = (t * BPM) / 60;
      const bass = Math.pow(1 - (beat - Math.floor(beat)), 2.4);
      ptr.x += (ptr.tx - ptr.x) * 0.06;
      ptr.y += (ptr.ty - ptr.y) * 0.06;
      ptr.e *= 0.95;
      const hasPtr = ptr.x > -1000 && !reduced;
      const px = hasPtr ? ptr.x : W / 2;

      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = "screen";
      const mode = config.mode;

      if (mode === "stage") {
        // 5 beams bending to the pointer + a waveform ribbon along the floor
        for (let i = 0; i < 5; i++) {
          const ax = (0.08 + i * 0.21) * W;
          const sway = Math.sin(t * 0.35 + i * 1.9) * W * 0.13;
          let foot = ax + sway;
          if (hasPtr) foot += (px - foot) * Math.max(0, 1 - Math.abs(px - ax) / (W * 0.6)) * 0.5;
          const col = [C1, C2, C3, C1, C2][i];
          const hw = (90 + bass * 60) * (W < 640 ? 0.7 : 1);
          const g = ctx.createLinearGradient(ax, -20, foot, H);
          g.addColorStop(0, rgba(col, 0.20 + bass * 0.10));
          g.addColorStop(1, rgba(col, 0));
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(ax - 6, -20); ctx.lineTo(ax + 6, -20);
          ctx.lineTo(foot + hw, H); ctx.lineTo(foot - hw, H);
          ctx.closePath(); ctx.fill();
        }
        ctx.beginPath();
        for (let x = 0; x <= W; x += 6) {
          const y = H * 0.82 + Math.sin(x * 0.02 + t * 3) * (10 + bass * 22) * Math.sin(x * 0.003 + t) + (hasPtr ? Math.sin((x - px) * 0.05) * ptr.e * 8 : 0);
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = rgba(C1, 0.5); ctx.lineWidth = 2; ctx.stroke();
      } else if (mode === "eq") {
        const bars = Math.max(18, Math.floor(W / 34));
        const bw = W / bars;
        for (let i = 0; i < bars; i++) {
          const n = Math.sin(t * 1.7 + i * 0.55 + Math.sin(i * 1.3 + config.seed)) * 0.5 + 0.5;
          const lift = hasPtr ? Math.max(0, 1 - Math.abs(ptr.x - (i + 0.5) * bw) / (W * 0.22)) * (0.25 + ptr.e * 0.3) : 0;
          const h = H * (0.08 + n * 0.34 * (0.5 + bass * 0.7) + lift);
          const col = i % 3 === 0 ? C1 : i % 3 === 1 ? C2 : C3;
          const g = ctx.createLinearGradient(0, H - h, 0, H);
          g.addColorStop(0, rgba(col, 0.34)); g.addColorStop(1, rgba(col, 0.03));
          ctx.fillStyle = g;
          ctx.fillRect(i * bw + 2, H - h, bw - 4, h);
          ctx.fillStyle = rgba(col, 0.55);
          ctx.fillRect(i * bw + 2, H - h - 4, bw - 4, 3);
        }
      } else if (mode === "film" || mode === "streak") {
        const vertical = mode === "streak";
        for (let i = 0; i < 7; i++) {
          const p = parts[i];
          const off = ((t * p.v * (vertical ? 0.12 : 0.05) + p.y) % 1.2) - 0.1;
          const pos = vertical ? off * H : p.x * W + Math.sin(t * 0.2 + p.p) * 30;
          const col = [C1, C2, C3][i % 3];
          const g = vertical
            ? ctx.createLinearGradient(p.x * W, pos - 160, p.x * W, pos + 160)
            : ctx.createLinearGradient(pos - 220, 0, pos + 220, 0);
          g.addColorStop(0, rgba(col, 0)); g.addColorStop(0.5, rgba(col, 0.13 + bass * 0.05)); g.addColorStop(1, rgba(col, 0));
          ctx.fillStyle = g;
          if (vertical) ctx.fillRect(p.x * W - 3, pos - 160, 6, 320);
          else ctx.fillRect(pos - 220, p.y * H * 0.8, 440, 3);
        }
        // film grain
        for (let i = 0; i < 26; i++) {
          const gx = rand() * W, gy = rand() * H;
          ctx.fillStyle = `rgba(255,255,255,${(0.02 + rand() * 0.04).toFixed(3)})`;
          ctx.fillRect(gx, gy, 1.4, 1.4);
        }
        if (hasPtr) {
          const g = ctx.createRadialGradient(ptr.x, ptr.y, 0, ptr.x, ptr.y, 190);
          g.addColorStop(0, rgba(C2, 0.12)); g.addColorStop(1, rgba(C2, 0));
          ctx.fillStyle = g; ctx.fillRect(ptr.x - 190, ptr.y - 190, 380, 380);
        }
      } else if (mode === "cones" || mode === "spot") {
        const n = mode === "spot" ? 1 : 4;
        for (let i = 0; i < n; i++) {
          const ax = mode === "spot" ? W * (0.5 + Math.sin(t * 0.16) * 0.08) : (0.14 + i * 0.24) * W;
          let foot = ax + Math.sin(t * 0.22 + i * 2.2) * W * 0.05;
          if (hasPtr && mode === "spot") foot += (px - foot) * 0.25;
          const col = [C1, C2, C3, C1][i];
          const hw = mode === "spot" ? W * 0.16 : W * 0.075;
          const g = ctx.createLinearGradient(ax, -20, foot, H * 0.96);
          g.addColorStop(0, rgba(col, mode === "spot" ? 0.26 : 0.15));
          g.addColorStop(1, rgba(col, 0));
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(ax - 5, -20); ctx.lineTo(ax + 5, -20);
          ctx.lineTo(foot + hw, H * 0.96); ctx.lineTo(foot - hw, H * 0.96);
          ctx.closePath(); ctx.fill();
          const pool = ctx.createRadialGradient(foot, H * 0.94, 4, foot, H * 0.94, hw * 1.2);
          pool.addColorStop(0, rgba(col, 0.16)); pool.addColorStop(1, rgba(col, 0));
          ctx.fillStyle = pool;
          ctx.beginPath(); ctx.ellipse(foot, H * 0.94, hw * 1.2, H * 0.05, 0, 0, Math.PI * 2); ctx.fill();
        }
        // dust motes drifting in the light
        parts.slice(0, 18).forEach((p) => {
          const y = ((p.y - t * 0.008 * p.v) % 1 + 1) % 1;
          ctx.fillStyle = rgba(C3, 0.20);
          ctx.beginPath(); ctx.arc(p.x * W, y * H, p.s, 0, Math.PI * 2); ctx.fill();
        });
      } else if (mode === "bands") {
        ctx.save();
        ctx.translate(W / 2, H / 2); ctx.rotate(-0.32); ctx.translate(-W / 2, -H / 2);
        for (let i = 0; i < 6; i++) {
          const y = ((i / 6) * H * 1.6 + t * 9 * (i % 2 ? 1 : -1) + config.seed * 13) % (H * 1.7);
          const col = [C1, C2, C3][i % 3];
          const g = ctx.createLinearGradient(0, y - 46, 0, y + 46);
          g.addColorStop(0, rgba(col, 0)); g.addColorStop(0.5, rgba(col, 0.10 + bass * 0.04)); g.addColorStop(1, rgba(col, 0));
          ctx.fillStyle = g; ctx.fillRect(-W * 0.3, y - 46, W * 1.6, 92);
        }
        ctx.restore();
      } else if (mode === "marquee") {
        const gap = 46;
        const rows = [26, H - 26];
        rows.forEach((y, r) => {
          for (let x = gap / 2; x < W; x += gap) {
            const on = Math.floor(t * 3 + x / gap + r) % 2 === 0;
            const d = hasPtr ? Math.max(0, 1 - Math.abs(ptr.x - x) / 160) : 0;
            const col = on ? C1 : C2;
            const g = ctx.createRadialGradient(x, y, 0, x, y, 16 + d * 10);
            g.addColorStop(0, rgba(col, on ? 0.5 + d * 0.3 : 0.16));
            g.addColorStop(1, rgba(col, 0));
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(x, y, 16 + d * 10, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = rgba(on ? C3 : C2, on ? 0.9 : 0.35);
            ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill();
          }
        });
      } else if (mode === "wave") {
        for (let line = 0; line < 3; line++) {
          ctx.beginPath();
          const baseY = H * (0.42 + line * 0.1);
          for (let x = 0; x <= W; x += 5) {
            const env = Math.exp(-Math.pow((x - px) / (W * 0.16), 2));
            const amp = 6 + bass * 16 + (hasPtr ? env * (26 + ptr.e * 22) : 8);
            const y = baseY + Math.sin(x * 0.03 + t * (2 + line) + line * 2) * amp * Math.sin(x * 0.004 + t * 0.7);
            if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = rgba([C1, C2, C3][line], 0.42 - line * 0.1);
          ctx.lineWidth = 2.2 - line * 0.5; ctx.stroke();
        }
      } else if (mode === "flash") {
        flashes.forEach((f) => {
          const cyc = (t + f.at) % 6;
          if (cyc < 0.28) {
            const a = Math.sin((cyc / 0.28) * Math.PI) * 0.30;
            const g = ctx.createRadialGradient(f.x * W, f.y * H, 0, f.x * W, f.y * H, 150);
            g.addColorStop(0, rgba(C3, a)); g.addColorStop(1, rgba(C3, 0));
            ctx.fillStyle = g; ctx.fillRect(f.x * W - 150, f.y * H - 150, 300, 300);
          }
        });
        parts.slice(0, 10).forEach((p) => {
          ctx.fillStyle = rgba(C2, 0.10);
          ctx.fillRect(p.x * W, 0, 1, H);
        });
      } else if (mode === "ember" || mode === "orbs") {
        parts.forEach((p) => {
          const y = ((p.y - t * 0.02 * p.v) % 1 + 1) % 1;
          const x = p.x * W + Math.sin(t * 0.8 + p.p) * 18 + (hasPtr ? (ptr.x - p.x * W) * 0.012 : 0);
          const col = [C1, C2, C3][Math.floor(p.p) % 3];
          const r = mode === "ember" ? p.s * 1.6 : p.s * 5;
          const g = ctx.createRadialGradient(x, y * H, 0, x, y * H, r * 3);
          g.addColorStop(0, rgba(col, mode === "ember" ? 0.5 : 0.20));
          g.addColorStop(1, rgba(col, 0));
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(x, y * H, r * 3, 0, Math.PI * 2); ctx.fill();
        });
      } else if (mode === "vinyl") {
        const cx = W * 0.78, cy = H * 0.30, R = Math.min(W, H) * 0.34;
        for (let i = 0; i < 3; i++) {
          const a0 = t * (0.25 + i * 0.07) + i * 2.1 + (hasPtr ? ptr.e * 0.6 : 0);
          ctx.beginPath();
          ctx.arc(cx, cy, R * (0.55 + i * 0.2), a0, a0 + 1.15);
          ctx.strokeStyle = rgba([C1, C2, C3][i], 0.30);
          ctx.lineWidth = 12 - i * 3; ctx.stroke();
        }
        ctx.beginPath(); ctx.arc(cx, cy, R * 0.30, 0, Math.PI * 2);
        ctx.strokeStyle = rgba(C2, 0.18); ctx.lineWidth = 1.5; ctx.stroke();
        const sheen = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
        sheen.addColorStop(0, rgba(C1, 0.05)); sheen.addColorStop(1, rgba(C1, 0));
        ctx.fillStyle = sheen; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
      } else if (mode === "vu") {
        // two VU arcs whose needles ride the beat + pointer height
        [-1, 1].forEach((side, k) => {
          const cx = W / 2 + side * W * 0.16, cy = H * 0.88, R = Math.min(W, H) * 0.30;
          const arcG = ctx.createRadialGradient(cx, cy, R * 0.4, cx, cy, R);
          arcG.addColorStop(0, rgba(k ? C2 : C1, 0.10 + bass * 0.05)); arcG.addColorStop(1, rgba(k ? C2 : C1, 0));
          ctx.fillStyle = arcG;
          ctx.beginPath(); ctx.arc(cx, cy, R, Math.PI, Math.PI * 2); ctx.fill();
          const level = 0.35 + bass * 0.3 + (hasPtr ? Math.max(0, 1 - ptr.y / H) * 0.25 : 0.08);
          const ang = Math.PI + level * Math.PI;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(ang) * R * 0.92, cy + Math.sin(ang) * R * 0.92);
          ctx.strokeStyle = rgba(k ? C2 : C1, 0.65); ctx.lineWidth = 2.5; ctx.stroke();
        });
      } else if (mode === "pulse") {
        const breathe = 0.5 + 0.5 * Math.sin(t * 0.7);
        const cx = hasPtr ? ptr.x : W * 0.5, cy = hasPtr ? ptr.y : H * 0.4;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 320 + breathe * 90);
        g.addColorStop(0, rgba(C1, 0.10 + breathe * 0.05 + ptr.e * 0.05));
        g.addColorStop(1, rgba(C1, 0));
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        const g2 = ctx.createRadialGradient(W * 0.85, H * 0.9, 0, W * 0.85, H * 0.9, 300);
        g2.addColorStop(0, rgba(C3, 0.08)); g2.addColorStop(1, rgba(C3, 0));
        ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H);
      } else if (mode === "rings") {
        const cx = W * 0.82, cy = H * 0.24;
        for (let i = 0; i < 4; i++) {
          const r = ((t * 34 + i * 62) % 260);
          ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.strokeStyle = rgba([C1, C2, C3, C1][i], 0.28 * (1 - r / 260));
          ctx.lineWidth = 2; ctx.stroke();
        }
        if (hasPtr) {
          const g = ctx.createRadialGradient(ptr.x, ptr.y, 0, ptr.x, ptr.y, 150);
          g.addColorStop(0, rgba(C1, 0.12)); g.addColorStop(1, rgba(C1, 0));
          ctx.fillStyle = g; ctx.fillRect(ptr.x - 150, ptr.y - 150, 300, 300);
        }
      } else if (mode === "lines") {
        for (let i = 0; i < 9; i++) {
          const y = (i / 9) * H + 30;
          ctx.fillStyle = rgba(i % 2 ? C2 : C1, 0.05 + (hasPtr ? Math.max(0, 1 - Math.abs(ptr.y - y) / 130) * 0.08 : 0));
          ctx.fillRect(W * 0.06, y, W * 0.88, 1);
        }
      } else {
        // grid — console scan
        ctx.strokeStyle = rgba(C1, 0.05); ctx.lineWidth = 1;
        for (let x = 0; x < W; x += 44) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
        for (let y = 0; y < H; y += 44) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
        const sy = ((t * 60) % (H + 120)) - 60;
        const g = ctx.createLinearGradient(0, sy - 50, 0, sy + 50);
        g.addColorStop(0, rgba(C2, 0)); g.addColorStop(0.5, rgba(C2, 0.09)); g.addColorStop(1, rgba(C2, 0));
        ctx.fillStyle = g; ctx.fillRect(0, sy - 50, W, 100);
      }

      ctx.globalCompositeOperation = "source-over";
      if (reduced) running = false; // one static frame
    };
    raf = requestAnimationFrame(draw);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, [config, reduced]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      data-v3-bg={config.id}
      data-v3-mode={config.mode}
      className="absolute inset-0 h-full w-full"
    />
  );
}
