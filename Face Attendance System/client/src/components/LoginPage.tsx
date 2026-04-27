import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { FaEnvelope, FaLock, FaEye, FaEyeSlash, FaExclamationCircle } from "react-icons/fa";
import { toast } from "react-toastify";
import { useAuth } from "../contexts/AuthContext";
import AuthLayout from "./AuthLayout";

const LoginPage: React.FC = () => {
	const navigate = useNavigate();
	const { login } = useAuth();

	const [formData, setFormData] = useState({ email: "", password: "" });
	const [rememberMe, setRememberMe] = useState(false);
	const [loading, setLoading] = useState(false);
	const [showPassword, setShowPassword] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [touched, setTouched] = useState<Record<string, boolean>>({});

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setError(null);
		setLoading(true);
		try {
			await login(formData.email, formData.password);
			toast.success("Welcome back!");
			navigate("/dashboard");
		} catch (err: unknown) {
			const message = err instanceof Error ? err.message : "Sign-in failed. Please check your credentials and try again.";
			setError(message);
		} finally {
			setLoading(false);
		}
	};

	const handleBlur = (field: string) => () => setTouched((p) => ({ ...p, [field]: true }));

	return (
		<AuthLayout
			title="Sign in to your account"
			subtitle="Enter your credentials to access the dashboard."
			footer={
				<p className="text-slate-500 text-sm text-center">
					Don't have an account?{" "}
					<Link to="/signup" className="text-blue-400 hover:text-blue-300 font-medium focus:outline-none focus:underline focus:underline-offset-2 rounded">
						Create account
					</Link>
				</p>
			}
		>
			<form onSubmit={handleSubmit} className="space-y-5" noValidate>
				{error && (
					<div
						id="login-error"
						role="alert"
						className="flex items-start gap-3 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm"
					>
						<FaExclamationCircle className="flex-shrink-0 mt-0.5" />
						<span>{error}</span>
					</div>
				)}

				<div>
					<label htmlFor="login-email" className="block text-sm font-medium text-slate-300 mb-1.5">
						Email address
					</label>
					<div className="relative">
						<span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none">
							<FaEnvelope className="text-sm" aria-hidden />
						</span>
						<input
							id="login-email"
							type="email"
							autoComplete="email"
							value={formData.email}
							onChange={(e) => {
								setFormData((p) => ({ ...p, email: e.target.value }));
								setError(null);
							}}
							onBlur={handleBlur("email")}
							required
							disabled={loading}
							className="w-full bg-slate-800/80 border border-slate-600 rounded-xl pl-11 pr-4 py-3 text-white placeholder-slate-500 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none transition-all disabled:opacity-50 disabled:cursor-not-allowed"
							placeholder="name@organization.com"
							aria-invalid={touched.email && !formData.email}
							aria-describedby={error ? "login-error" : undefined}
						/>
					</div>
				</div>

				<div>
					<div className="flex items-center justify-between mb-1.5">
						<label htmlFor="login-password" className="block text-sm font-medium text-slate-300">
							Password
						</label>
						<Link
							to="#"
							className="text-sm text-slate-500 hover:text-blue-400 focus:outline-none focus:underline rounded transition-colors"
							onClick={(e) => e.preventDefault()}
						>
							Forgot password?
						</Link>
					</div>
					<div className="relative">
						<span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none">
							<FaLock className="text-sm" aria-hidden />
						</span>
						<input
							id="login-password"
							type={showPassword ? "text" : "password"}
							autoComplete={rememberMe ? "current-password" : "one-time-code"}
							value={formData.password}
							onChange={(e) => {
								setFormData((p) => ({ ...p, password: e.target.value }));
								setError(null);
							}}
							onBlur={handleBlur("password")}
							required
							disabled={loading}
							className="w-full bg-slate-800/80 border border-slate-600 rounded-xl pl-11 pr-12 py-3 text-white placeholder-slate-500 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none transition-all disabled:opacity-50 disabled:cursor-not-allowed"
							placeholder="••••••••"
							aria-invalid={touched.password && !formData.password}
						/>
						<button
							type="button"
							onClick={() => setShowPassword((p) => !p)}
							className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 focus:outline-none focus:text-slate-300 rounded p-1 transition-colors"
							aria-label={showPassword ? "Hide password" : "Show password"}
							tabIndex={-1}
						>
							{showPassword ? <FaEyeSlash className="text-sm" /> : <FaEye className="text-sm" />}
						</button>
					</div>
				</div>

				<div className="flex items-center">
					<input
						id="login-remember"
						type="checkbox"
						checked={rememberMe}
						onChange={(e) => setRememberMe(e.target.checked)}
						disabled={loading}
						className="h-4 w-4 rounded border-slate-600 bg-slate-800 text-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:ring-offset-0 focus:ring-offset-slate-900"
					/>
					<label htmlFor="login-remember" className="ml-3 text-sm text-slate-400 cursor-pointer select-none">
						Keep me signed in
					</label>
				</div>

				<button
					type="submit"
					disabled={loading}
					className="w-full py-3.5 px-4 rounded-xl font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-slate-950 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-blue-500/25 transition-all duration-200"
				>
					{loading ? (
						<span className="flex items-center justify-center gap-2">
							<svg className="animate-spin h-5 w-5 text-white" viewBox="0 0 24 24" aria-hidden>
								<circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
								<path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
							</svg>
							Signing in...
						</span>
					) : (
						"Sign in"
					)}
				</button>
			</form>

			<p className="mt-6 text-xs text-slate-600 text-center">
				Your connection is secure. We do not share your credentials.
			</p>
		</AuthLayout>
	);
};

export default LoginPage;
