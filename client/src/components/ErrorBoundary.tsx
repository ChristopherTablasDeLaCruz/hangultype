import React, { Component, ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("Error caught by boundary:", error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false });
    window.location.href = "/lessons";
  };

  render() {
    if (this.state.hasError) {
      return (
        <main className="clearing">
          <div className="paper">
            <h1 role="alert">Let’s try again</h1>
            <p>We couldn’t open this activity.</p>
            <button onClick={this.handleReset} className="btn">
              Back to lessons
            </button>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
