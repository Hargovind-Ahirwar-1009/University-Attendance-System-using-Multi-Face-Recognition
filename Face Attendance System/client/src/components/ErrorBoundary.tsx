import { Component, ErrorInfo, ReactNode } from "react";

interface Props {
	children: ReactNode;
	fallback?: ReactNode;
}

interface State {
	hasError: boolean;
	error: Error | null;
	errorInfo: ErrorInfo | null;
}

/**
 * Error Boundary Component for catching and handling React errors
 * Particularly useful for model loading and face detection errors
 */
class ErrorBoundary extends Component<Props, State> {
	constructor(props: Props) {
		super(props);
		this.state = {
			hasError: false,
			error: null,
			errorInfo: null,
		};
	}

	static getDerivedStateFromError(_error: Error): Partial<State> {
		return { hasError: true };
	}

	componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
		console.error("ErrorBoundary caught an error:", error, errorInfo);
		this.setState({
			error,
			errorInfo,
		});
	}

	handleReset = (): void => {
		this.setState({
			hasError: false,
			error: null,
			errorInfo: null,
		});
		window.location.reload();
	};

	render(): ReactNode {
		if (this.state.hasError) {
			if (this.props.fallback) {
				return this.props.fallback;
			}

			return (
				<div className="min-h-screen bg-dark-bg flex items-center justify-center p-4">
					<div className="bg-dark-card border border-red-500/30 rounded-xl p-8 max-w-2xl w-full">
						<div className="flex items-center gap-3 mb-4">
							<div className="w-12 h-12 rounded-full bg-red-500/20 flex items-center justify-center">
								<svg
									className="w-6 h-6 text-red-500"
									fill="none"
									strokeLinecap="round"
									strokeLinejoin="round"
									strokeWidth="2"
									viewBox="0 0 24 24"
									stroke="currentColor"
								>
									<path d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
								</svg>
							</div>
							<h2 className="text-2xl font-bold text-red-400">
								Something went wrong
							</h2>
						</div>

						<div className="bg-dark-bg rounded-lg p-4 mb-4">
							<p className="text-red-300 font-semibold mb-2">
								Error Details:
							</p>
							<p className="text-gray-300 text-sm mb-2">
								{this.state.error?.message ||
									"Unknown error occurred"}
							</p>
							{this.state.error?.stack && (
								<details className="mt-3">
									<summary className="text-gray-400 text-xs cursor-pointer hover:text-gray-300">
										Stack Trace
									</summary>
									<pre className="text-xs text-gray-500 mt-2 overflow-x-auto whitespace-pre-wrap">
										{this.state.error.stack}
									</pre>
								</details>
							)}
						</div>

						<div className="flex gap-3">
							<button
								onClick={this.handleReset}
								className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-medium py-3 px-6 rounded-lg transition-colors"
							>
								Reload Application
							</button>
							<button
								onClick={() => window.history.back()}
								className="flex-1 bg-dark-border hover:bg-gray-600 text-white font-medium py-3 px-6 rounded-lg transition-colors"
							>
								Go Back
							</button>
						</div>

						<p className="text-gray-400 text-sm mt-4 text-center">
							If the problem persists, please contact support
						</p>
					</div>
				</div>
			);
		}

		return this.props.children;
	}
}

export default ErrorBoundary;
