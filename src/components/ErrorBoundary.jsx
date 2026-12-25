import { Component } from 'react';
import ErrorState from './ErrorState';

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
        <div className="min-h-dvh w-full flex items-center justify-center bg-[#121212] text-white p-6">
          <ErrorState
            variant="card"
            title="Something went wrong"
            message="A part of the app failed to load. Reloading usually fixes this."
            retryLabel="Reload app"
            onRetry={() => {
              this.setState({ error: null });
              window.location.reload();
            }}
            className="max-w-md w-full"
          />
        </div>
      );
    }
    return this.props.children;
  }
}
