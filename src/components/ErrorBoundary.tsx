import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected application error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#06070a] text-slate-100 flex items-center justify-center p-6">
          <div className="studio-panel max-w-lg w-full rounded-2xl p-6 space-y-4 border border-red-500/35">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-500/15 border border-red-500/35 flex items-center justify-center text-red-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-white">Studio Runtime Recovery</h2>
                <p className="text-xs text-slate-400">
                  MotionVerse AI caught a workspace exception safely.
                </p>
              </div>
            </div>

            <pre className="p-3 rounded-xl bg-black/70 border border-white/10 text-[11px] font-mono text-red-200 overflow-x-auto whitespace-pre-wrap break-words max-h-48">
              {this.state.errorMessage}
            </pre>

            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-2.5 px-4 text-xs font-bold text-white bg-gradient-to-r from-violet-600 to-blue-600 rounded-xl flex items-center justify-center gap-2 min-h-[44px]"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Reload MotionVerse Studio</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
