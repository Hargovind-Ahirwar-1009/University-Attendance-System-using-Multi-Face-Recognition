import React, { useState, useMemo } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
	FaEnvelope,
	FaLock,
	FaUser,
	FaPhone,
	FaIdCard,
	FaBuilding,
	FaExclamationCircle,
	FaCheck,
	FaEye,
	FaEyeSlash,
} from "react-icons/fa";
import { toast } from "react-toastify";
import { registerTeacher, registerStudent } from "../utils/authApi";
import { useAuth } from "../contexts/AuthContext";
import AuthLayout from "./AuthLayout";

type Role = "teacher" | "student";

const PASSWORD_MIN_LENGTH = 6;

function getPasswordStrength(pwd: string): { score: number; label: string; color: string } {
	if (!pwd.length) return { score: 0, label: "", color: "bg-slate-600" };
	let score = 0;
	if (pwd.length >= PASSWORD_MIN_LENGTH) score++;
	if (pwd.length >= 10) score++;
	if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score++;
	if (/\d/.test(pwd)) score++;
	if (/[^A-Za-z0-9]/.test(pwd)) score++;
	const levels = [
		{ label: "Weak", color: "bg-red-500" },
		{ label: "Fair", color: "bg-amber-500" },
		{ label: "Good", color: "bg-lime-500" },
		{ label: "Strong", color: "bg-emerald-500" },
		{ label: "Very strong", color: "bg-emerald-400" },
	];
	const i = Math.min(score - 1, 4);
	return { score, ...levels[Math.max(0, i)], color: levels[Math.max(0, i)].color };
}

const SignupPage: React.FC = () => {
	const navigate = useNavigate();
	const { login } = useAuth();

	const [role, setRole] = useState<Role>("student");
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [showPassword, setShowPassword] = useState(false);
	const [showConfirmPassword, setShowConfirmPassword] = useState(false);
	const [formData, setFormData] = useState({
		name: "",
		email: "",
		password: "",
		confirmPassword: "",
		department: "",
		rollNumber: "",
		phone: "",
		semester: "1",
		enrollmentYear: new Date().getFullYear().toString(),
	});

	const passwordStrength = useMemo(() => getPasswordStrength(formData.password), [formData.password]);
	const passwordsMatch = formData.confirmPassword === formData.password && formData.password.length > 0;
	const passwordValid = formData.password.length >= PASSWORD_MIN_LENGTH;

	const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
		const { name, value } = e.target;
		setFormData((p) => ({ ...p, [name]: value }));
		setError(null);
	};

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setError(null);

		if (formData.password !== formData.confirmPassword) {
			setError("Passwords do not match.");
			return;
		}
		if (formData.password.length < PASSWORD_MIN_LENGTH) {
			setError(`Password must be at least ${PASSWORD_MIN_LENGTH} characters.`);
			return;
		}

		setLoading(true);
		try {
			if (role === "teacher") {
				await registerTeacher({
					name: formData.name,
					email: formData.email,
					password: formData.password,
					department: formData.department,
					phone: formData.phone,
				});
			} else {
				await registerStudent({
					name: formData.name,
					email: formData.email,
					password: formData.password,
					rollNumber: formData.rollNumber,
					phone: formData.phone,
					semester: parseInt(formData.semester, 10),
					enrollmentYear: parseInt(formData.enrollmentYear, 10),
				});
			}
			toast.success("Account created. Signing you in...");
			await login(formData.email, formData.password);
			navigate("/dashboard");
		} catch (err: unknown) {
			const message = err instanceof Error ? err.message : "Registration failed. Please try again.";
			setError(message);
		} finally {
			setLoading(false);
		}
	};

	const inputBase =
		"w-full bg-slate-800/80 border border-slate-600 rounded-xl pl-11 pr-4 py-3 text-white placeholder-slate-500 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none transition-all disabled:opacity-50 disabled:cursor-not-allowed";
	const inputIcon = "absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none text-sm";
	const labelClass = "block text-sm font-medium text-slate-300 mb-1.5";

	return (
		<AuthLayout
			title="Create your account"
			subtitle="Get started with FaceAttend in a few steps."
			footer={
				<p className="text-slate-500 text-sm text-center">
					Already have an account?{" "}
					<Link to="/login" className="text-blue-400 hover:text-blue-300 font-medium focus:outline-none focus:underline focus:underline-offset-2 rounded">
						Sign in
					</Link>
				</p>
			}
		>
			<form onSubmit={handleSubmit} className="space-y-5" noValidate>
				{error && (
					<div
						role="alert"
						className="flex items-start gap-3 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm"
					>
						<FaExclamationCircle className="flex-shrink-0 mt-0.5" />
						<span>{error}</span>
					</div>
				)}

				{/* Role */}
				<div>
					<label className={labelClass}>I am a</label>
					<div className="grid grid-cols-2 gap-2">
						{(["student", "teacher"] as Role[]).map((r) => (
							<button
								key={r}
								type="button"
								onClick={() => setRole(r)}
								className={`py-3 px-4 rounded-xl text-sm font-medium border transition-all capitalize ${
									role === r
										? "bg-slate-700 border-blue-500 text-white shadow-sm"
										: "bg-slate-800/50 border-slate-600 text-slate-400 hover:border-slate-500 hover:text-slate-300"
								}`}
							>
								{r === "teacher" ? "Teacher" : "Student"}
							</button>
						))}
					</div>
				</div>

				<div>
					<label htmlFor="signup-name" className={labelClass}>Full name</label>
					<div className="relative">
						<span className={inputIcon}><FaUser aria-hidden /></span>
						<input
							id="signup-name"
							type="text"
							name="name"
							autoComplete="name"
							value={formData.name}
							onChange={handleChange}
							required
							disabled={loading}
							className={inputBase}
							placeholder="Jane Doe"
						/>
					</div>
				</div>

				<div>
					<label htmlFor="signup-email" className={labelClass}>Work or school email</label>
					<div className="relative">
						<span className={inputIcon}><FaEnvelope aria-hidden /></span>
						<input
							id="signup-email"
							type="email"
							name="email"
							autoComplete="email"
							value={formData.email}
							onChange={handleChange}
							required
							disabled={loading}
							className={inputBase}
							placeholder="jane@organization.com"
						/>
					</div>
				</div>

				<div>
					<label htmlFor="signup-phone" className={labelClass}>Phone number <span className="text-slate-500 font-normal">(optional)</span></label>
					<div className="relative">
						<span className={inputIcon}><FaPhone aria-hidden /></span>
						<input
							id="signup-phone"
							type="tel"
							name="phone"
							autoComplete="tel"
							value={formData.phone}
							onChange={handleChange}
							disabled={loading}
							className={inputBase}
							placeholder="+1 (555) 000-0000"
						/>
					</div>
				</div>

				{role === "teacher" ? (
					<div>
						<label htmlFor="signup-department" className={labelClass}>Department</label>
						<div className="relative">
							<span className={inputIcon}><FaBuilding aria-hidden /></span>
							<input
								id="signup-department"
								type="text"
								name="department"
								value={formData.department}
								onChange={handleChange}
								required
								disabled={loading}
								className={inputBase}
								placeholder="e.g. Computer Science"
							/>
						</div>
					</div>
				) : (
					<>
						<div>
							<label htmlFor="signup-roll" className={labelClass}>Roll / ID number</label>
							<div className="relative">
								<span className={inputIcon}><FaIdCard aria-hidden /></span>
								<input
									id="signup-roll"
									type="text"
									name="rollNumber"
									value={formData.rollNumber}
									onChange={handleChange}
									required
									disabled={loading}
									className={inputBase}
									placeholder="e.g. CS2024001"
								/>
							</div>
						</div>
						<div className="grid grid-cols-2 gap-3">
							<div>
								<label htmlFor="signup-semester" className={labelClass}>Semester</label>
								<input
									id="signup-semester"
									type="number"
									name="semester"
									min={1}
									max={12}
									value={formData.semester}
									onChange={handleChange}
									required
									disabled={loading}
									className={inputBase + " pl-4"}
								/>
							</div>
							<div>
								<label htmlFor="signup-year" className={labelClass}>Enrollment year</label>
								<input
									id="signup-year"
									type="number"
									name="enrollmentYear"
									min={2000}
									max={2100}
									value={formData.enrollmentYear}
									onChange={handleChange}
									required
									disabled={loading}
									className={inputBase + " pl-4"}
								/>
							</div>
						</div>
					</>
				)}

				<div>
					<label htmlFor="signup-password" className={labelClass}>Password</label>
					<div className="relative">
						<span className={inputIcon}><FaLock aria-hidden /></span>
						<input
							id="signup-password"
							type={showPassword ? "text" : "password"}
							name="password"
							autoComplete="new-password"
							value={formData.password}
							onChange={handleChange}
							required
							minLength={PASSWORD_MIN_LENGTH}
							disabled={loading}
							className={inputBase + " pr-12"}
							placeholder="At least 6 characters"
						/>
						<button
							type="button"
							onClick={() => setShowPassword((p) => !p)}
							className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 rounded p-1 transition-colors"
							aria-label={showPassword ? "Hide password" : "Show password"}
							tabIndex={-1}
						>
							{showPassword ? <FaEyeSlash className="text-sm" /> : <FaEye className="text-sm" />}
						</button>
					</div>
					{formData.password.length > 0 && (
						<div className="mt-2">
							<div className="flex gap-1 mb-1.5">
								{[1, 2, 3, 4, 5].map((i) => (
									<div
										key={i}
										className={`h-1 flex-1 rounded-full transition-colors ${
											i <= passwordStrength.score ? passwordStrength.color : "bg-slate-700"
										}`}
									/>
								))}
							</div>
							<p className="text-xs text-slate-500">{passwordStrength.label}</p>
							<ul className="mt-1.5 text-xs text-slate-500 space-y-0.5">
								<li className={formData.password.length >= PASSWORD_MIN_LENGTH ? "text-emerald-500/80" : ""}>
									{formData.password.length >= PASSWORD_MIN_LENGTH ? <FaCheck className="inline mr-1.5 text-[10px]" /> : <span className="inline-block w-3 mr-1.5" />}
									At least {PASSWORD_MIN_LENGTH} characters
								</li>
							</ul>
						</div>
					)}
				</div>

				<div>
					<label htmlFor="signup-confirm" className={labelClass}>Confirm password</label>
					<div className="relative">
						<span className={inputIcon}><FaLock aria-hidden /></span>
						<input
							id="signup-confirm"
							type={showConfirmPassword ? "text" : "password"}
							name="confirmPassword"
							autoComplete="new-password"
							value={formData.confirmPassword}
							onChange={handleChange}
							required
							minLength={PASSWORD_MIN_LENGTH}
							disabled={loading}
							className={`${inputBase} pr-12 ${formData.confirmPassword.length > 0 && !passwordsMatch ? "border-red-500/50 focus:border-red-500 focus:ring-red-500/20" : ""}`}
							placeholder="Re-enter password"
						/>
						<button
							type="button"
							onClick={() => setShowConfirmPassword((p) => !p)}
							className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 rounded p-1 transition-colors"
							aria-label={showConfirmPassword ? "Hide password" : "Show password"}
							tabIndex={-1}
						>
							{showConfirmPassword ? <FaEyeSlash className="text-sm" /> : <FaEye className="text-sm" />}
						</button>
					</div>
					{formData.confirmPassword.length > 0 && (
						<p className={`mt-1 text-xs ${passwordsMatch ? "text-emerald-500/80" : "text-red-400/90"}`}>
							{passwordsMatch ? (
								<><FaCheck className="inline mr-1 text-[10px]" /> Passwords match</>
							) : (
								"Passwords do not match"
							)}
						</p>
					)}
				</div>

				<button
					type="submit"
					disabled={loading || !passwordValid || !passwordsMatch}
					className="w-full py-3.5 px-4 rounded-xl font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-slate-950 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-blue-500/25 transition-all duration-200"
				>
					{loading ? (
						<span className="flex items-center justify-center gap-2">
							<svg className="animate-spin h-5 w-5 text-white" viewBox="0 0 24 24" aria-hidden>
								<circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
								<path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
							</svg>
							Creating account...
						</span>
					) : (
						`Create ${role === "teacher" ? "Teacher" : "Student"} account`
					)}
				</button>
			</form>

			<p className="mt-6 text-xs text-slate-600 text-center">
				By creating an account, you agree to our Terms of Service and Privacy Policy.
			</p>
		</AuthLayout>
	);
};

export default SignupPage;
