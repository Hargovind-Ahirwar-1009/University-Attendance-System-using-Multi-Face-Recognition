import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
	FaCamera,
	FaChartBar,
	FaClock,
	FaShieldAlt,
	FaUsers,
	FaGraduationCap,
	FaUserTie,
	FaUserCog,
	FaCheck,
	FaArrowRight,
	FaBars,
	FaTimes,
	FaBrain,
	FaMobileAlt,
	FaDatabase,
	FaLock,
} from "react-icons/fa";

const LandingPage: React.FC = () => {
	const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

	const features = [
		{
			icon: <FaBrain className="text-3xl text-blue-400" />,
			bg: "bg-blue-500/10 border-blue-500/20",
			title: "AI Face Recognition",
			desc: "State-of-the-art face detection powered by TensorFlow.js running entirely in the browser — no data sent to external servers.",
		},
		{
			icon: <FaShieldAlt className="text-3xl text-green-400" />,
			bg: "bg-green-500/10 border-green-500/20",
			title: "Liveness Detection",
			desc: "Blink-based liveness verification prevents photo spoofing attacks, ensuring only physically present students are marked.",
		},
		{
			icon: <FaClock className="text-3xl text-yellow-400" />,
			bg: "bg-yellow-500/10 border-yellow-500/20",
			title: "Real-time Processing",
			desc: "Mark attendance for an entire class in seconds. Live camera feed detects and identifies multiple students simultaneously.",
		},
		{
			icon: <FaChartBar className="text-3xl text-purple-400" />,
			bg: "bg-purple-500/10 border-purple-500/20",
			title: "Analytics & Reports",
			desc: "Comprehensive dashboards with attendance trends, subject-wise breakdowns, and exportable reports for educators and students.",
		},
		{
			icon: <FaMobileAlt className="text-3xl text-pink-400" />,
			bg: "bg-pink-500/10 border-pink-500/20",
			title: "Responsive Design",
			desc: "Fully optimized for desktops, tablets, and mobile devices. Works seamlessly across all modern browsers.",
		},
		{
			icon: <FaDatabase className="text-3xl text-cyan-400" />,
			bg: "bg-cyan-500/10 border-cyan-500/20",
			title: "Secure Data Storage",
			desc: "All attendance records and face descriptors are encrypted and securely stored in a cloud database with role-based access control.",
		},
	];

	const howItWorks = [
		{
			step: "01",
			color: "text-blue-400",
			border: "border-blue-500/30",
			title: "Admin Registers Students",
			desc: "The administrator creates student accounts and captures their face data using the built-in camera enrollment system.",
		},
		{
			step: "02",
			color: "text-purple-400",
			border: "border-purple-500/30",
			title: "Teacher Schedules a Session",
			desc: "Teachers create class sessions for their subjects, specifying the date, start and end time.",
		},
		{
			step: "03",
			color: "text-green-400",
			border: "border-green-500/30",
			title: "AI Scans the Classroom",
			desc: "The teacher activates the attendance scanner. The AI camera detects faces in real time and verifies liveness via blink detection.",
		},
		{
			step: "04",
			color: "text-yellow-400",
			border: "border-yellow-500/30",
			title: "Attendance is Recorded",
			desc: "Matched students are instantly marked present with a confidence score. Reports are available immediately for all stakeholders.",
		},
	];

	const roles = [
		{
			icon: <FaUserCog className="text-4xl text-orange-400" />,
			bg: "bg-orange-500/10",
			border: "border-orange-500/30 hover:border-orange-400",
			shadow: "hover:shadow-orange-500/10",
			label: "Admin",
			desc: "Full control over the platform. Manage students, teachers, register face IDs, view all reports and system settings.",
			perks: ["Manage students & teachers", "Enroll student face IDs", "View all attendance reports", "System configuration"],
			dotColor: "bg-orange-400",
		},
		{
			icon: <FaUserTie className="text-4xl text-blue-400" />,
			bg: "bg-blue-500/10",
			border: "border-blue-500/30 hover:border-blue-400",
			shadow: "hover:shadow-blue-500/10",
			label: "Teacher",
			desc: "Schedule classes, manage subjects, and run the face recognition scanner to mark attendance for students.",
			perks: ["Create and manage subjects", "Schedule class sessions", "Run attendance scanner", "View class reports"],
			dotColor: "bg-blue-400",
		},
		{
			icon: <FaGraduationCap className="text-4xl text-purple-400" />,
			bg: "bg-purple-500/10",
			border: "border-purple-500/30 hover:border-purple-400",
			shadow: "hover:shadow-purple-500/10",
			label: "Student",
			desc: "Track your personal attendance records, view subject-wise analytics, and stay informed about your class schedule.",
			perks: ["View attendance records", "Track attendance percentage", "Subject-wise analytics", "Class schedule overview"],
			dotColor: "bg-purple-400",
		},
	];

	const stats = [
		{ value: "99.2%", label: "Face Recognition Accuracy" },
		{ value: "< 2s", label: "Average Scan Time Per Student" },
		{ value: "128-D", label: "Face Descriptor Dimensions" },
		{ value: "100%", label: "Browser-Based (No App Install)" },
	];

	return (
		<div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-white">

			{/* Navbar */}
			<nav className="sticky top-0 z-50 bg-slate-900/80 backdrop-blur-md border-b border-slate-800">
				<div className="container mx-auto px-6 py-4 flex justify-between items-center">
					<div className="flex items-center gap-3">
						<div className="w-9 h-9 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
							<FaCamera className="text-white text-sm" />
						</div>
						<span className="text-xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
							FaceAttend
						</span>
					</div>

					{/* Desktop Nav */}
					<div className="hidden md:flex items-center gap-8">
						<a href="#features" className="text-slate-400 hover:text-white transition-colors text-sm">Features</a>
						<a href="#how-it-works" className="text-slate-400 hover:text-white transition-colors text-sm">How It Works</a>
						<a href="#roles" className="text-slate-400 hover:text-white transition-colors text-sm">Roles</a>
					</div>

					<div className="hidden md:flex items-center gap-3">
						<Link to="/login" className="text-slate-300 hover:text-white px-4 py-2 text-sm transition-colors">
							Login
						</Link>
						<Link
							to="/signup"
							className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-all"
						>
							Get Started
						</Link>
					</div>

					{/* Mobile menu button */}
					<button
						className="md:hidden text-slate-400 hover:text-white"
						onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
					>
						{mobileMenuOpen ? <FaTimes size={20} /> : <FaBars size={20} />}
					</button>
				</div>

				{/* Mobile menu */}
				{mobileMenuOpen && (
					<div className="md:hidden bg-slate-900 border-t border-slate-800 px-6 py-4 space-y-3">
						<a href="#features" className="block text-slate-400 hover:text-white py-2 text-sm">Features</a>
						<a href="#how-it-works" className="block text-slate-400 hover:text-white py-2 text-sm">How It Works</a>
						<a href="#roles" className="block text-slate-400 hover:text-white py-2 text-sm">Roles</a>
						<div className="flex gap-3 pt-2">
							<Link to="/login" className="flex-1 text-center border border-slate-600 text-slate-300 py-2 rounded-lg text-sm">Login</Link>
							<Link to="/signup" className="flex-1 text-center bg-blue-500 text-white py-2 rounded-lg text-sm font-medium">Sign Up</Link>
						</div>
					</div>
				)}
			</nav>

			{/* Hero Section */}
			<section className="container mx-auto px-6 pt-20 pb-24 text-center">
				<div className="inline-flex items-center gap-2 bg-blue-500/10 border border-blue-500/20 rounded-full px-4 py-2 mb-8 text-blue-400 text-sm">
					<FaShieldAlt className="text-xs" />
					AI-Powered • Browser-Based • Zero Installation
				</div>

				<h1 className="text-5xl md:text-7xl font-extrabold mb-6 leading-tight">
					Attendance{" "}
					<span className="bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
						Reimagined
					</span>
					<br />
					with Face AI
				</h1>

				<p className="text-xl text-slate-400 mb-10 max-w-2xl mx-auto leading-relaxed">
					FaceAttend eliminates manual roll calls. Mark attendance for your entire class in seconds
					using AI face recognition — directly in the browser, with liveness detection built in.
				</p>

				<div className="flex flex-col sm:flex-row gap-4 justify-center">
					<Link
						to="/signup"
						className="flex items-center justify-center gap-2 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white px-8 py-4 rounded-xl font-semibold text-lg transition-all shadow-lg shadow-blue-500/20"
					>
						Get Started Free <FaArrowRight />
					</Link>
					<Link
						to="/login"
						className="flex items-center justify-center gap-2 border border-slate-600 hover:border-slate-400 text-slate-300 hover:text-white px-8 py-4 rounded-xl font-semibold text-lg transition-all"
					>
						Sign In
					</Link>
				</div>

				{/* Stats Bar */}
				<div className="mt-20 grid grid-cols-2 md:grid-cols-4 gap-6 max-w-4xl mx-auto">
					{stats.map((stat) => (
						<div key={stat.label} className="bg-slate-800/50 border border-slate-700 rounded-xl p-5">
							<div className="text-3xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
								{stat.value}
							</div>
							<div className="text-slate-400 text-sm mt-1">{stat.label}</div>
						</div>
					))}
				</div>
			</section>

			{/* Features Section */}
			<section id="features" className="container mx-auto px-6 py-20 border-t border-slate-800">
				<div className="text-center mb-16">
					<h2 className="text-4xl md:text-5xl font-bold mb-4">
						Everything You Need
					</h2>
					<p className="text-slate-400 text-lg max-w-xl mx-auto">
						A complete attendance management platform built for modern educational institutions.
					</p>
				</div>

				<div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
					{features.map((f) => (
						<div
							key={f.title}
							className={`${f.bg} border ${f.bg.includes('blue') ? 'border-blue-500/20' : f.bg.includes('green') ? 'border-green-500/20' : f.bg.includes('yellow') ? 'border-yellow-500/20' : f.bg.includes('purple') ? 'border-purple-500/20' : f.bg.includes('pink') ? 'border-pink-500/20' : 'border-cyan-500/20'} rounded-2xl p-6 hover:scale-[1.02] transition-transform`}
						>
							<div className="w-14 h-14 bg-slate-800 rounded-xl flex items-center justify-center mb-4">
								{f.icon}
							</div>
							<h3 className="text-xl font-semibold mb-2">{f.title}</h3>
							<p className="text-slate-400 text-sm leading-relaxed">{f.desc}</p>
						</div>
					))}
				</div>
			</section>

			{/* How It Works */}
			<section id="how-it-works" className="container mx-auto px-6 py-20 border-t border-slate-800">
				<div className="text-center mb-16">
					<h2 className="text-4xl md:text-5xl font-bold mb-4">How It Works</h2>
					<p className="text-slate-400 text-lg max-w-xl mx-auto">
						From student enrollment to daily attendance — four simple steps.
					</p>
				</div>

				<div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
					{howItWorks.map((step, i) => (
						<div key={step.step} className="relative">
							{i < howItWorks.length - 1 && (
								<div className="hidden lg:block absolute top-8 left-full w-full h-px bg-gradient-to-r from-slate-600 to-transparent z-0" />
							)}
							<div className={`bg-slate-800/60 border ${step.border} rounded-2xl p-6 relative z-10`}>
								<div className={`text-5xl font-black ${step.color} opacity-20 mb-2`}>{step.step}</div>
								<h3 className="text-lg font-semibold mb-2">{step.title}</h3>
								<p className="text-slate-400 text-sm leading-relaxed">{step.desc}</p>
							</div>
						</div>
					))}
				</div>
			</section>

			{/* Roles Section */}
			<section id="roles" className="container mx-auto px-6 py-20 border-t border-slate-800">
				<div className="text-center mb-16">
					<h2 className="text-4xl md:text-5xl font-bold mb-4">Built for Every Role</h2>
					<p className="text-slate-400 text-lg max-w-xl mx-auto">
						One platform, three tailored experiences.
					</p>
				</div>

				<div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
					{roles.map((r) => (
						<div
							key={r.label}
							className={`bg-slate-800/50 border ${r.border} rounded-2xl p-8 hover:shadow-xl ${r.shadow} transition-all duration-300`}
						>
							<div className={`w-16 h-16 ${r.bg} rounded-2xl flex items-center justify-center mb-5`}>
								{r.icon}
							</div>
							<h3 className="text-2xl font-bold mb-3">{r.label}</h3>
							<p className="text-slate-400 text-sm mb-5 leading-relaxed">{r.desc}</p>
							<ul className="space-y-2 mb-6">
								{r.perks.map((p) => (
									<li key={p} className="flex items-center gap-2 text-sm text-slate-300">
										<FaCheck className={`text-xs ${r.dotColor.replace('bg-', 'text-')}`} />
										{p}
									</li>
								))}
							</ul>
							<Link
								to="/login"
								className={`block text-center border ${r.border.split(' ')[0]} hover:bg-white/5 text-slate-300 hover:text-white py-2.5 rounded-lg text-sm font-medium transition-all`}
							>
								Sign in as {r.label}
							</Link>
						</div>
					))}
				</div>
			</section>

			{/* CTA Section */}
			<section className="container mx-auto px-6 py-20 border-t border-slate-800">
				<div className="bg-gradient-to-r from-blue-600/20 via-purple-600/20 to-pink-600/20 border border-blue-500/20 rounded-3xl p-12 text-center">
					<FaUsers className="text-5xl text-blue-400 mx-auto mb-5" />
					<h2 className="text-4xl font-bold mb-4">Ready to Transform Attendance?</h2>
					<p className="text-slate-400 text-lg mb-8 max-w-lg mx-auto">
						Join institutions already using FaceAttend to save time, eliminate fraud, and modernize classroom management.
					</p>
					<div className="flex flex-col sm:flex-row gap-4 justify-center">
						<Link
							to="/signup"
							className="flex items-center justify-center gap-2 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white px-8 py-4 rounded-xl font-semibold transition-all shadow-lg"
						>
							Create Free Account <FaArrowRight />
						</Link>
						<Link
							to="/login"
							className="flex items-center justify-center border border-slate-600 hover:border-slate-400 text-slate-300 hover:text-white px-8 py-4 rounded-xl font-semibold transition-all"
						>
							<FaLock className="mr-2 text-sm" /> Sign In
						</Link>
					</div>
				</div>
			</section>

			{/* Footer */}
			<footer className="border-t border-slate-800 py-10">
				<div className="container mx-auto px-6 flex flex-col md:flex-row justify-between items-center gap-4">
					<div className="flex items-center gap-3">
						<div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
							<FaCamera className="text-white text-xs" />
						</div>
						<span className="font-bold text-slate-300">FaceAttend</span>
					</div>
					<p className="text-slate-500 text-sm">
						© {new Date().getFullYear()} FaceAttend. AI-powered attendance management.
					</p>
					<div className="flex gap-4 text-sm text-slate-500">
						<Link to="/login" className="hover:text-slate-300 transition-colors">Login</Link>
						<Link to="/signup" className="hover:text-slate-300 transition-colors">Register</Link>
					</div>
				</div>
			</footer>
		</div>
	);
};

export default LandingPage;
