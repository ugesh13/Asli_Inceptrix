/** Tier C: a still CSS picture of the wall and lens. No three.js is downloaded. */
export function Poster() {
  return (
    <div className="poster" aria-hidden="true">
      <div className="poster-grid">{Array.from({ length: 63 }, (_, i) => <i key={i} />)}</div>
      <div className="poster-ring" />
      <div className="poster-orb" />
    </div>
  );
}
