import { Icon, type IconName } from "./Icon";

export interface Row { icon?: IconName; cells: readonly string[] }

/** A printed register: three columns with hairlines. On a phone each row stacks and names its own cells. */
export function Rows({ labelledBy, head, rows }: { labelledBy: string; head: readonly string[]; rows: Row[] }) {
  return (
    <div className="sheet rows" role="table" aria-labelledby={labelledBy}>
      <div className="row row-head" role="row">{head.map((h) => <span key={h} role="columnheader">{h}</span>)}</div>
      {rows.map(({ icon, cells: [first, ...rest] }) => (
        <div key={first} className="row" role="row">
          <strong role="rowheader">{icon && <Icon name={icon} size={26} />}{first}</strong>
          {rest.map((cell, i) => <span key={i} role="cell"><span className="cell-name">{head[i + 1]}</span>{cell}</span>)}
        </div>
      ))}
    </div>
  );
}
