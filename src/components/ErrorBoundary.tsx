import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Der opstod en uventet fejl i afspilleren.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application ErrorBoundary:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#09090B] text-zinc-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#121215] border border-zinc-800 rounded-2xl p-6 text-center space-y-4">
            <p className="text-xs font-medium text-[#E11D48] uppercase tracking-wider">
              Jacobi Music TV
            </p>
            <h1 className="font-display text-xl font-bold text-white">
              Noget gik galt med forbindelsen
            </h1>
            <p className="text-sm text-zinc-400 leading-relaxed">
              Prøv at genindlæse siden for at genoprette forbindelsen til udsendelsen og hitlisten.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#E11D48] hover:bg-[#BE123C] rounded-xl transition-colors cursor-pointer"
            >
              Genindlæs stationen
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
