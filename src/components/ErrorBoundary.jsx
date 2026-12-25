import { Component } from 'react';
import { RotateCcw } from 'lucide-react';

// Top-level boundary: catches render-time errors (including a failed lazy
// chunk load from React.lazy) and degrades to a recovery screen instead of
// unmounting the whole root. Keeps the app usable when a code split 404s.
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Render error caught at top-level boundary:', error, info?.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-dvh w-full flex flex-col items-center justify-center gap-5 bg-[#121212] text-white p-6 text-center">
          <div className="text-5xl" aria-hidden="true">
            <RotateCcw className="w-12 h-12 text-[#1ED760]" />
          </div>
          <div className="max-w-sm">
            <h1 className="text-xl font-bold mb-1">Something went wrong</h1>
            <p className="text-sm text-[#B3B3B3]">
              A part of the app failed to load. Reloading usually fixes this.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              this.setState({ error: null });
              window.location.reload();
            }}
            className="inline-flex items-center gap-2 rounded-full bg-[#1ED760] text-black font-bold px-5 py-2.5 text-sm cursor-pointer btn-lift btn-press btn-focus"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reload app</span>
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
