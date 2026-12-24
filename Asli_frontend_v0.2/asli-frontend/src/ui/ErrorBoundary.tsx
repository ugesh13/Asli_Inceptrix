import { Component, type ReactNode } from "react";
import { useText } from "../env";

function Crash() {
  const { S } = useText();
  return (
    <section className="page wrap" role="alert">
      <div className="sheet page-note">
        <h1>{S.crashTitle}</h1>
        <p>{S.crashBody}</p>
        <button type="button" className="btn btn-primary" onClick={() => location.reload()}>{S.crashBtn}</button>
      </div>
    </section>
  );
}

/** If a page fails to draw, people get a way out instead of a blank screen. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  render() { return this.state.broken ? <Crash /> : this.props.children; }
}
