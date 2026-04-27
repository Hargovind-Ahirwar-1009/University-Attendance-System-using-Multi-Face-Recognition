import React from "react";
import { Link } from "react-router-dom";
import { FaCamera, FaShieldAlt, FaLock } from "react-icons/fa";

interface AuthLayoutProps {
	children: React.ReactNode;
	title: string;
	subtitle: string;
	footer?: React.ReactNode;
}

export const AuthLayout: React.FC<AuthLayoutProps> = ({ children, title, subtitle, footer }) => {
	return (
		<div className="min-h-screen flex">
			{/* Left panel — branding & trust (hidden on small screens) */}
			<div className="hidden lg:flex lg:w-[44%] xl:w-[48%] bg-slate-900/95 border-r border-slate-800 flex-col justify-between p-12 xl:p-16">
				<Link to="/" className="inline-flex items-center gap-3 group">
					<div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/20 group-hover:shadow-blue-500/30 transition-shadow">
						<FaCamera className="text-white text-lg" />
					</div>
					<span className="text-xl font-bold text-white tracking-tight">FaceAttend</span>
				</Link>

				<div>
					<div className="flex items-center gap-2 text-slate-400 text-sm mb-6">
						<FaShieldAlt className="text-emerald-500/80" />
						<span>Enterprise-grade attendance with AI face recognition</span>
					</div>
					<h2 className="text-2xl xl:text-3xl font-semibold text-white leading-tight max-w-sm mb-4">
						Secure, fast, and built for scale.
					</h2>
					<p className="text-slate-400 text-base leading-relaxed max-w-md">
						Join institutions that trust FaceAttend for automated attendance, liveness detection, and detailed reporting — all in the browser.
					</p>

					<div className="mt-10 flex flex-col gap-4">
						{[
							{ icon: FaLock, text: "Encrypted credentials & face data" },
							{ icon: FaShieldAlt, text: "Role-based access control" },
						].map(({ icon: Icon, text }) => (
							<div key={text} className="flex items-center gap-3 text-slate-400 text-sm">
								<div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center flex-shrink-0">
									<Icon className="text-slate-500 text-xs" />
								</div>
								{text}
							</div>
						))}
					</div>
				</div>

				<p className="text-slate-600 text-xs">
					© {new Date().getFullYear()} FaceAttend. All rights reserved.
				</p>
			</div>

			{/* Right panel — form */}
			<div className="flex-1 flex flex-col justify-center px-6 py-12 sm:px-10 lg:px-14 bg-slate-950">
				<div className="w-full max-w-[420px] mx-auto">
					{/* Mobile logo */}
					<div className="lg:hidden text-center mb-8">
						<Link to="/" className="inline-flex items-center gap-2">
							<div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center">
								<FaCamera className="text-white" />
							</div>
							<span className="text-xl font-bold text-white">FaceAttend</span>
						</Link>
					</div>

					<div className="animate-auth-in">
						<h1 className="text-2xl font-semibold text-white tracking-tight">{title}</h1>
						<p className="text-slate-500 text-sm mt-1.5">{subtitle}</p>

						<div className="mt-8">
							{children}
						</div>

						{footer && <div className="mt-8">{footer}</div>}

						<div className="mt-8 text-center">
							<Link to="/" className="text-slate-500 hover:text-slate-300 text-sm transition-colors inline-flex items-center gap-1.5">
								<span aria-hidden>←</span> Back to home
							</Link>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
};

export default AuthLayout;
