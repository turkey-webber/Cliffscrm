import { Component, type ErrorInfo, type ReactNode } from "react";
import { STORAGE_KEY } from "./persist";

type State = { error: Error | null };

/** Last-resort screen so a crash never leaves a blank page — and the book can still be saved. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("CliffsCRM crashed", error, info.componentStack);
  }

  private downloadBook = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || "{}";
      const url = URL.createObjectURL(new Blob([raw], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "cliffscrm-book-backup.json";
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      /* nothing else to try */
    }
  };

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div style={{ padding: "2rem 1rem", maxWidth: 520, margin: "0 auto", fontFamily: "system-ui, sans-serif" }}>
        <h1 style={{ fontSize: 24 }}>Something broke</h1>
        <p>Your book is still saved on this device. Reload to try again, or download a backup first.</p>
        <p style={{ color: "#888", fontSize: 14 }}>{this.state.error.message}</p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="btn btn-primary" onClick={() => window.location.reload()}>
            Reload
          </button>
          <button className="btn btn-ghost" onClick={this.downloadBook}>
            Download book backup
          </button>
        </div>
      </div>
    );
  }
}
