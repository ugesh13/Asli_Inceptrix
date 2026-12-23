const ring = (k: number) => {
  let d = "";
  for (let i = 0; i <= 120; i++) {
    const a = (i / 120) * Math.PI * 2, r = 34 + k * 9 + Math.sin(a * 12 + k * 0.7) * (5 + k * 1.1) + Math.sin(a * 7 - k) * 4;
    d += `${i ? "L" : "M"}${(150 + Math.cos(a) * r).toFixed(1)} ${(150 + Math.sin(a) * r).toFixed(1)}`;
  }
  return d + "Z";
};
const RINGS = Array.from({ length: 12 }, (_, k) => ring(k));

/** The glass note as plain HTML. First thing painted, and the whole picture when 3D is off. */
export function Poster({ uv = false }: { uv?: boolean }) {
  return (
    <div className={`poster ${uv ? "uv" : ""}`} aria-hidden="true">
      <svg viewBox="0 0 300 300" className="poster-rosette">{RINGS.map((d, i) => <path key={i} d={d} />)}</svg>
      <div className="poster-note">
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
