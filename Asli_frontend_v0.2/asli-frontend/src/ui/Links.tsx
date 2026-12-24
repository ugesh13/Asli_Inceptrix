import { useText } from "../env";
import { Icon } from "./Icon";

/** A link out of the site. Phone numbers open the dialler; web pages open in a new tab, and say so. */
export function Ext({ href, className, children }: { href: string; className?: string; children: string }) {
  const { S } = useText();
  if (href.startsWith("tel:")) return <a href={href} className={className}><Icon name="phone" size={18} />{children}</a>;
  const cut = children.lastIndexOf(" ") + 1; // the icon stays with the last word, never alone on a line
  return <a href={href} className={className} target="_blank" rel="noreferrer"><span>{children.slice(0, cut)}<span className="nowrap">{children.slice(cut)}<Icon name="external" size={16} /></span></span><span className="sr-only"> ({S.newTab})</span></a>;
}
