import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RotateCcw, Home } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Unexpected rendering error' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('OopsMath ErrorBoundary:', error, info);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-[100dvh] flex items-center justify-center p-6 bg-[var(--nr-bg)] text-fg">
        <div className="glass-panel rounded-[26px] p-6 max-w-sm w-full text-center space-y-4">
          <h2 className="text-xl font-black text-fg">Something slipped</h2>
          <p className="text-xs text-muted leading-relaxed">{this.state.message}</p>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.href = '/';
              }}
              className="btn-secondary h-11 rounded-full text-xs flex items-center justify-center gap-1.5"
            >
              <Home className="w-4 h-4" />
              Home
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn-ink h-11 rounded-full text-xs flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" />
              Reload
            </button>
          </div>
        </div>
      </div>
    );
  }
}
