const POINTS = 120;
/**
 * One closed line of the rosette. "t" draws a smooth curve from half-way points alone: the point that bends each
 * piece is the last one mirrored. Mirroring from the rounded position keeps rounding errors from adding up.
 */
const ring = (k: number) => {
  const at = (i: number) => {
    const a = (i / POINTS) * Math.PI * 2, r = 340 + k * 90 + Math.sin(a * 12 + k * 0.7) * (50 + k * 11) + Math.sin(a * 7 - k) * 40;
    return [1500 + Math.cos(a) * r, 1500 + Math.sin(a) * r];
  };
  const half = (a: number[], b: number[]) => a.map((v, i) => Math.round((v + b[i]) / 2));
  let bend = at(1).map(Math.round), pen = half(at(0), bend);
  let d = `M${pen.join(" ")}q${bend[0] - pen[0]} ${bend[1] - pen[1]} `;
  for (let i = 1; i <= POINTS; i++) {
    const to = half(bend, at(i + 1));
    d += `${i === 1 ? "" : i === 2 ? "t" : " "}${to[0] - pen[0]} ${to[1] - pen[1]}`;
    bend = [2 * to[0] - bend[0], 2 * to[1] - bend[1]]; pen = to;
  }
  return d + "z";
};

/** Guilloché, the interlaced line-work of banknotes. Drawn once per page; <Rosette /> repeats it. */
export function RosetteArt() {
  return (
    <svg className="rosette-art" aria-hidden="true" width="0" height="0">
      <defs><path id="rosette" vectorEffect="non-scaling-stroke" d={Array.from({ length: 12 }, (_, k) => ring(k)).join("")} /></defs>
    </svg>
  );
}
export const Rosette = ({ className = "" }: { className?: string }) =>
  <svg viewBox="0 0 3000 3000" className={`rosette ${className}`} aria-hidden="true" focusable="false"><use href="#rosette" /></svg>;

/** The glass note as plain HTML. First thing painted, and the whole picture when 3D is off. */
export function Poster({ uv = false }: { uv?: boolean }) {
  return (
    <div className={`poster ${uv ? "uv" : ""}`} aria-hidden="true">
      <Rosette />
      <div className="poster-note" lang="en">
        <small>Forwarded message, sample</small>
        <b>Kiran Mehta Research</b>
        <b>INH990000201</b>
        <span>Buy NSE: SMPLPOWER today.</span>
        <span>Guaranteed 40% returns.</span>
        <b className="hot">Call 98765 43210</b>
        <i className="poster-seal">{uv ? "!" : "?"}</i>
      </div>
    </div>
  );
}
