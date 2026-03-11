import { Component, ReactNode } from "react";

interface Props { children: ReactNode; }
interface State { error: Error | null; }

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: { componentStack: string }) {
    console.error("[APP ERROR]", error.message, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div style={{
          minHeight: "100vh", display: "flex", alignItems: "center",
          justifyContent: "center", background: "#FEF2F2", padding: 24
        }}>
          <div style={{ background: "white", borderRadius: 16, padding: 32, maxWidth: 480, boxShadow: "0 4px 24px #0001" }}>
            <h2 style={{ fontSize: 18, fontWeight: 700, color: "#991B1B", marginBottom: 8 }}>
              Ошибка приложения
            </h2>
            <pre style={{
              background: "#FEF2F2", borderRadius: 8, padding: 12,
              fontSize: 12, color: "#7F1D1D", whiteSpace: "pre-wrap",
              wordBreak: "break-all", maxHeight: 200, overflow: "auto"
            }}>
              {this.state.error.message}
            </pre>
            <button
              onClick={() => window.location.reload()}
              style={{
                marginTop: 16, padding: "8px 20px", background: "#DC2626",
                color: "white", border: "none", borderRadius: 10,
                fontSize: 14, cursor: "pointer", fontWeight: 600
              }}
            >
              Перезагрузить
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
