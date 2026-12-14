// Speclet v16 section 4: the heart marker for our next stop. A drawn pink heart (never an emoji) with a thin white
// outline and a small white shine, three thin "+" glints and two small dots around it that twinkle on staggered
// timings (still with reduced motion). One shape for the globe, the shared post and the small icons beside text.
export const HEART_PINK = '#FF2E7E';
export const GLINT = '#FFD1E3';
/** The glints twinkle about once every 2 seconds (the post's glow pulses on the same beat). */
export const TWINKLE_S = 2;

/** The heart's outline as an SVG path, centred on (x, y), r wide either side of the middle. Works for Path2D too. */
export function heartPath(x: number, y: number, r: number): string {
  const P = (a: number, b: number) => `${(x + a * r).toFixed(2)},${(y + b * r).toFixed(2)}`;
  return `M${P(0, 0.92)} C${P(-0.18, 0.76)} ${P(-1, 0.22)} ${P(-1, -0.3)} C${P(-1, -0.74)} ${P(-0.68, -0.98)} ${P(-0.4, -0.98)} `
    + `C${P(-0.18, -0.98)} ${P(-0.04, -0.86)} ${P(0, -0.66)} C${P(0.04, -0.86)} ${P(0.18, -0.98)} ${P(0.4, -0.98)} `
    + `C${P(0.68, -0.98)} ${P(1, -0.74)} ${P(1, -0.3)} C${P(1, 0.22)} ${P(0.18, 0.76)} ${P(0, 0.92)} Z`;
}

/** Where the sparkle sits, in units of the heart's size: three "+" glints and two dots, each on its own beat. */
export const GLINTS: { kind: 'plus' | 'dot'; x: number; y: number; s: number; phase: number }[] = [
  { kind: 'plus', x: 1.55, y: -1.25, s: 0.5, phase: 0 },
  { kind: 'plus', x: -1.65, y: -0.85, s: 0.36, phase: 0.38 },
  { kind: 'plus', x: 1.45, y: 1.05, s: 0.3, phase: 0.7 },
  { kind: 'dot', x: -1.3, y: 1.15, s: 0.11, phase: 0.22 },
  { kind: 'dot', x: 0.35, y: -1.85, s: 0.09, phase: 0.55 },
];

/** A glint's brightness at time t (seconds); still (and fairly bright) with reduced motion. */
export const glintAlpha = (phase: number, t: number, still = false) =>
  still ? 0.8 : 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(2 * Math.PI * (t / TWINKLE_S + phase)));

/** The shine: a small white highlight on the upper left of the heart. */
const shine = (x: number, y: number, r: number) => ({ cx: x - r * 0.45, cy: y - r * 0.45, rx: r * 0.2, ry: r * 0.13 });

/** The heart on a canvas, with its sparkle. `beat` (0..1) is the one heartbeat pulse when the globe lands. */
export function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, t: number, o: { still?: boolean; beat?: number; alpha?: number; sparkle?: boolean } = {}) {
  const a0 = ctx.globalAlpha, a = o.alpha ?? 1;
  const b = o.beat !== undefined && o.beat < 1 ? 1 + 0.28 * Math.sin(Math.PI * o.beat) : 1;
  const R = r * b;
  ctx.globalAlpha = a0 * a;
  const path = new Path2D(heartPath(x, y, R));
  ctx.fillStyle = HEART_PINK; ctx.fill(path);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1, R * 0.12); ctx.lineJoin = 'round'; ctx.stroke(path);
  const s = shine(x, y, R);
  ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.ellipse(s.cx, s.cy, s.rx, s.ry, -0.6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = GLINT; ctx.fillStyle = GLINT; ctx.lineCap = 'round';
  if (o.sparkle !== false) for (const g of GLINTS) {
    ctx.globalAlpha = a0 * a * glintAlpha(g.phase, t, o.still);
    const gx = x + g.x * r, gy = y + g.y * r, gs = g.s * r;
    if (g.kind === 'dot') { ctx.beginPath(); ctx.arc(gx, gy, Math.max(1, gs), 0, Math.PI * 2); ctx.fill(); continue; }
    ctx.lineWidth = Math.max(1, r * 0.09);
    ctx.beginPath(); ctx.moveTo(gx - gs, gy); ctx.lineTo(gx + gs, gy); ctx.moveTo(gx, gy - gs); ctx.lineTo(gx, gy + gs); ctx.stroke();
  }
  ctx.globalAlpha = a0;
}

/** The same heart as SVG, for the post's text layer and the icons beside "OUR NEXT STOP" (sparkle drawn still). */
export function heartSvg(x: number, y: number, r: number, sparkle = true): string {
  const s = shine(x, y, r);
  let out = `<path d="${heartPath(x, y, r)}" fill="${HEART_PINK}" stroke="#fff" stroke-width="${Math.max(1, r * 0.12).toFixed(2)}" stroke-linejoin="round"/>`;
  out += `<ellipse cx="${s.cx.toFixed(2)}" cy="${s.cy.toFixed(2)}" rx="${s.rx.toFixed(2)}" ry="${s.ry.toFixed(2)}" transform="rotate(-34 ${s.cx.toFixed(2)} ${s.cy.toFixed(2)})" fill="#fff" fill-opacity=".85"/>`;
  if (sparkle) for (const g of GLINTS) {
    const gx = x + g.x * r, gy = y + g.y * r, gs = g.s * r, op = (0.55 + 0.45 * Math.cos(g.phase * 5)).toFixed(2);
    out += g.kind === 'dot'
      ? `<circle cx="${gx.toFixed(2)}" cy="${gy.toFixed(2)}" r="${Math.max(0.8, gs).toFixed(2)}" fill="${GLINT}" fill-opacity="${op}"/>`
      : `<path d="M${(gx - gs).toFixed(2)},${gy.toFixed(2)}h${(2 * gs).toFixed(2)}M${gx.toFixed(2)},${(gy - gs).toFixed(2)}v${(2 * gs).toFixed(2)}" stroke="${GLINT}" stroke-width="${Math.max(0.8, r * 0.09).toFixed(2)}" stroke-linecap="round" stroke-opacity="${op}"/>`;
  }
  return out;
}
