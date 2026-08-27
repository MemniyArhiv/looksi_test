export const STUDIO_STOPS = {
  top: "#f7f3ec",
  mid: "#efe8de",
  floor: "#d6cdc1",
} as const;

export function fillStudioBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
) {
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, STUDIO_STOPS.top);
  gradient.addColorStop(0.58, STUDIO_STOPS.mid);
  gradient.addColorStop(1, STUDIO_STOPS.floor);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
}

export function studioSvg(width: number, height: number) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${STUDIO_STOPS.top}"/>
      <stop offset="58%" stop-color="${STUDIO_STOPS.mid}"/>
      <stop offset="100%" stop-color="${STUDIO_STOPS.floor}"/>
    </linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#g)"/>
</svg>`;
}
