import { Component, type ErrorInfo, type ReactNode } from "react";

/**
 * Catches render errors anywhere below it and shows a branded recovery screen
 * instead of a blank page. A stale lazy-loaded chunk after a deployment is the
 * most common cause, so "Reload" is the primary action.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("PLU Mobi crashed:", error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <main role="alert" className="min-h-screen flex items-center justify-center bg-plu-ink text-white p-6">
        <div className="max-w-sm text-center space-y-4">
          <img src="/icons/pwa-192x192.png" alt="Patriotic League of Uganda logo" className="w-20 h-20 mx-auto rounded-2xl" />
          <h1 className="text-2xl font-black">Something went wrong</h1>
          <p className="text-white/80 text-sm">
            This screen failed to load. Your data is safe. Reloading usually fixes it.
          </p>
          <div className="flex gap-3 justify-center">
            <button onClick={() => window.location.reload()} className="px-5 py-3 min-h-[44px] rounded-xl bg-plu-yellow text-black font-black focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-plu-ink">
              Reload
            </button>
            <a href="/dashboard" className="px-5 py-3 min-h-[44px] rounded-xl border border-white/30 font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-plu-yellow">
              Go home
            </a>
          </div>
        </div>
      </main>
    );
  }
}

export default ErrorBoundary;
