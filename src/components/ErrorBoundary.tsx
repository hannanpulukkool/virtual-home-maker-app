import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-screen w-screen flex-col items-center justify-center bg-[#10161d] p-6 text-center text-slate-100">
          <div className="max-w-md space-y-4 rounded-xl border border-white/15 bg-[#151d27] p-6 shadow-2xl">
            <h1
              className="text-xl font-semibold text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Something went wrong
            </h1>
            <p className="text-xs leading-relaxed text-slate-300">
              Virtual Home Maker 3D hit an unexpected issue while rendering or syncing your save. Reload the page to continue.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400"
            >
              Reload Game
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
