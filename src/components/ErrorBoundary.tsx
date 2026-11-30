import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'कोई तकनीकी त्रुटि आई है।',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAFAF8] text-[#141413] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-black/[0.08] rounded-2xl p-6 text-center">
            <h1 className="text-lg font-bold">ऐप लोड करने में समस्या आई</h1>
            <p className="mt-2 text-sm text-[#5C5B57] break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#141413] text-white text-sm font-semibold"
            >
              पेज रीलोड करें
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
