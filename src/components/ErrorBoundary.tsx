import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Something went wrong.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App error boundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 flex items-center justify-center bg-[#D48F44] px-4">
          <div className="flex w-full max-w-md flex-col items-center gap-4 rounded-2xl bg-[#FFF6DF] p-6 text-center cartoon-box">
            <h2 className="font-display text-3xl font-bold text-[#E22B2B]">OOPS!</h2>
            <p className="text-sm font-bold text-[#141414]">
              A connection error interrupted the game.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="font-display rounded-xl bg-[#FFE066] px-6 py-2.5 text-lg font-bold text-[#141414] cartoon-btn hover:bg-[#FFD43B] cursor-pointer"
            >
              RELOAD GAME
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
