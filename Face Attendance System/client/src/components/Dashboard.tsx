import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
	ResponsiveContainer,
	BarChart,
	Bar,
	XAxis,
	YAxis,
	Tooltip,
	CartesianGrid,
	PieChart,
	Pie,
	Cell,
	Legend,
	AreaChart,
	Area,
	LineChart,
	Line,
} from "recharts";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { toast } from "react-toastify";
import { useAuth } from "../contexts/AuthContext";
import FaceEnrollment from "./FaceEnrollment";
import IdentifyStudent from "./IdentifyStudent";
import {
	FaHome,
	FaUsers,
	FaUserTie,
	FaBook,
	FaCalendarAlt,
	FaCamera,
	FaChartBar,
	FaSignOutAlt,
	FaBars,
	FaTimes,
	FaPlus,
	FaTrash,
	FaCheckCircle,
	FaTimesCircle,
	FaGraduationCap,
	FaEye,
	FaUserCheck,
	FaDownload,
	FaSearch,
	FaClipboardList,
	FaLayerGroup,
	FaChartLine,
	FaPercentage,
} from "react-icons/fa";

const API = "/api";

const CHART_COLORS = ["#818cf8", "#60a5fa", "#34d399", "#fbbf24", "#f472b6", "#a78bfa", "#94a3b8"];

const chartTooltipStyle = {
	background: "rgba(15, 23, 42, 0.95)",
	border: "1px solid rgba(71, 85, 105, 0.8)",
	borderRadius: "12px",
	boxShadow: "0 12px 40px rgba(0,0,0,0.35)",
};

/** Shared tooltip for recharts */
function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ name?: string; value?: number; color?: string }>; label?: string }) {
	if (!active || !payload?.length) return null;
	return (
		<div className="rounded-xl border border-slate-600/80 bg-slate-950/95 px-3 py-2.5 text-xs shadow-2xl backdrop-blur-sm">
			<p className="mb-1.5 font-semibold text-slate-100">{label}</p>
			{payload.map((p) => (
				<p key={String(p.name)} className="flex items-center gap-2 text-slate-300">
					<span className="inline-block h-2 w-2 rounded-full" style={{ background: p.color ?? "#94a3b8" }} />
					{p.name}: <span className="font-semibold text-white">{p.value}</span>
				</p>
			))}
		</div>
	);
}

function ChartPanel({
	title,
	subtitle,
	icon,
	children,
	className = "",
}: {
	title: string;
	subtitle?: string;
	icon?: React.ReactNode;
	children: React.ReactNode;
	className?: string;
}) {
	return (
		<div
			className={`relative overflow-hidden rounded-2xl border border-slate-700/60 bg-gradient-to-br from-slate-800/90 via-slate-800/80 to-slate-900/90 p-5 shadow-lg shadow-black/25 ${className}`}
		>
			<div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(99,102,241,0.08),transparent_50%)]" />
			<div className="relative mb-4 flex items-start justify-between gap-3">
				<div>
					<h3 className="text-sm font-semibold tracking-tight text-white">{title}</h3>
					{subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
				</div>
				{icon && (
					<div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-300 ring-1 ring-indigo-500/25">
						{icon}
					</div>
				)}
			</div>
			{children}
		</div>
	);
}

// ─── helpers ────────────────────────────────────────────────────────────────
function authHeader() {
	const t = localStorage.getItem("token");
	return t ? { Authorization: `Bearer ${t}` } : {};
}

// ─── shared types ────────────────────────────────────────────────────────────
interface Student {
	_id: string;
	name: string;
	email: string;
	rollNumber: string;
	department?: string;
	semester?: number;
	enrollmentYear?: number;
	phone?: string;
	faceDescriptor?: number[];
	/** Profile / enrollment photo (data URL) */
	photo?: string | null;
}
interface Teacher {
	_id: string;
	name: string;
	email: string;
	teacherId?: string;
	department: string;
}
interface Subject {
	_id: string;
	name: string;
	code: string;
	credits: number;
	department?: string;
	students?: Array<{ _id: string; name?: string; rollNumber?: string }>;
}
interface Session {
	_id: string;
	subject: Subject;
	date: string;
	startTime: string;
	endTime?: string;
	status: "scheduled" | "ongoing" | "completed" | "cancelled";
	sessionType?: "timetable" | "extra";
	presentStudents?: number;
}
interface TimetableSlot {
	_id: string;
	subject: { name: string; code: string };
	dayOfWeek: number;
	startTime: string;
	endTime: string;
	room?: string;
}
interface AttendanceRecord {
	_id: string;
	subject?: { name: string; code: string };
	session?: { date: string; startTime: string };
	timestamp: string;
	confidence: number;
	status: "present" | "absent";
}

// ─── sidebar nav items ───────────────────────────────────────────────────────
type Section =
	| "overview"
	| "students"
	| "teachers"
	| "face-enrollment"
	| "identify-student"
	| "subjects"
	| "sessions"
	| "timetable"
	| "mark-attendance"
	| "my-attendance"
	| "reports"
	| "student-attendance";

interface NavItem {
	id: Section;
	label: string;
	icon: React.ReactNode;
	roles: ("admin" | "teacher" | "student")[];
}

const NAV_ITEMS: NavItem[] = [
	{ id: "overview", label: "Overview", icon: <FaHome />, roles: ["admin", "teacher", "student"] },
	{ id: "students", label: "Students", icon: <FaGraduationCap />, roles: ["admin"] },
	{ id: "teachers", label: "Teachers", icon: <FaUserTie />, roles: ["admin"] },
	{ id: "face-enrollment", label: "Face Enrollment", icon: <FaCamera />, roles: ["admin"] },
	{ id: "identify-student", label: "Identify Student", icon: <FaUserCheck />, roles: ["admin", "teacher"] },
	{ id: "subjects", label: "Subjects", icon: <FaBook />, roles: ["teacher"] },
	{ id: "sessions", label: "Sessions", icon: <FaCalendarAlt />, roles: ["teacher"] },
	{ id: "timetable", label: "Timetable", icon: <FaCalendarAlt />, roles: ["teacher", "student"] },
	{ id: "mark-attendance", label: "Mark Attendance", icon: <FaCheckCircle />, roles: ["teacher"] },
	{ id: "my-attendance", label: "My Attendance", icon: <FaChartBar />, roles: ["student"] },
	{ id: "reports", label: "Reports", icon: <FaChartBar />, roles: ["admin", "teacher"] },
	{ id: "student-attendance", label: "Student Attendance", icon: <FaClipboardList />, roles: ["teacher", "admin"] },
];

// ─── section components ──────────────────────────────────────────────────────

/** OVERVIEW */
const OverviewSection: React.FC<{ role: string; user: any }> = ({ role, user }) => {
	const [stats, setStats] = useState<any>(null);
	const [subjects, setSubjects] = useState<Subject[]>([]);
	const [sessions, setSessions] = useState<Session[]>([]);
	const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);

	useEffect(() => {
		const h = authHeader();
		if (role === "admin") {
			axios.get(`${API}/admin/stats`, { headers: h }).then((r) => setStats(r.data.data)).catch(() => {});
		} else if (role === "teacher") {
			Promise.all([
				axios.get(`${API}/subjects/my-subjects`, { headers: h }),
				axios.get(`${API}/sessions/my-sessions`, { headers: h }),
			]).then(([s, ss]) => {
				setSubjects(s.data.data || []);
				setSessions(ss.data.data || []);
			}).catch(() => {});
		} else if (role === "student" && user?._id) {
			axios.get(`${API}/attendance/student/${user._id}`, { headers: h }).then((r) => setAttendance(r.data.data || [])).catch(() => {});
		}
	}, [role, user?._id]);

	const sessionDateKey = (s: Session) => {
		const raw = s.date as unknown as string | Date | undefined;
		if (!raw) return "";
		if (typeof raw === "string") return raw.slice(0, 10);
		return new Date(raw).toISOString().slice(0, 10);
	};

	const teacherSessionStatusPie = useMemo(() => {
		if (role !== "teacher") return [] as { name: string; value: number }[];
		const acc: Record<string, number> = { scheduled: 0, ongoing: 0, completed: 0, cancelled: 0 };
		sessions.forEach((s) => {
			if (acc[s.status] !== undefined) acc[s.status] += 1;
		});
		return Object.entries(acc)
			.filter(([, v]) => v > 0)
			.map(([k, v]) => ({ name: k.charAt(0).toUpperCase() + k.slice(1), value: v }));
	}, [role, sessions]);

	const teacherWeekTrend = useMemo(() => {
		if (role !== "teacher") return [] as { label: string; sessions: number; key: string }[];
		const out: { label: string; sessions: number; key: string }[] = [];
		for (let i = 6; i >= 0; i--) {
			const d = new Date();
			d.setDate(d.getDate() - i);
			const key = d.toISOString().slice(0, 10);
			const n = sessions.filter((s) => sessionDateKey(s) === key).length;
			out.push({
				key,
				sessions: n,
				label: d.toLocaleDateString(undefined, { weekday: "short", day: "numeric" }),
			});
		}
		return out;
	}, [role, sessions]);

	const studentDayTrend = useMemo(() => {
		if (role !== "student") return [] as { label: string; count: number }[];
		const dayMap = new Map<string, number>();
		attendance.forEach((a) => {
			if (!a.timestamp) return;
			const key = new Date(a.timestamp).toISOString().slice(0, 10);
			dayMap.set(key, (dayMap.get(key) || 0) + 1);
		});
		const out: { label: string; count: number }[] = [];
		for (let i = 13; i >= 0; i--) {
			const d = new Date();
			d.setUTCDate(d.getUTCDate() - i);
			const key = d.toISOString().slice(0, 10);
			out.push({
				label: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
				count: dayMap.get(key) || 0,
			});
		}
		return out;
	}, [role, attendance]);

	const studentMonthlyBars = useMemo(() => {
		if (role !== "student") return [] as { month: string; present: number; absent: number }[];
		const m = new Map<string, { month: string; present: number; absent: number }>();
		attendance.forEach((a) => {
			if (!a.timestamp) return;
			const t = new Date(a.timestamp);
			const key = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}`;
			if (!m.has(key)) {
				m.set(key, {
					month: t.toLocaleDateString("en-US", { month: "short", year: "2-digit" }),
					present: 0,
					absent: 0,
				});
			}
			const row = m.get(key)!;
			if (a.status === "present") row.present += 1;
			else row.absent += 1;
		});
		return [...m.values()].sort((a, b) => a.month.localeCompare(b.month)).slice(-8);
	}, [role, attendance]);

	if (role === "admin") {
		const ts = Number(stats?.totalStudents) || 0;
		const ef = Number(stats?.enrolledFaces) || 0;
		const notEnrolled = Math.max(0, ts - ef);
		const cards = [
			{ label: "Students", value: stats?.totalStudents ?? "—", color: "text-violet-300", ring: "ring-violet-500/30", icon: <FaGraduationCap className="text-violet-400/90" /> },
			{ label: "Teachers", value: stats?.totalTeachers ?? "—", color: "text-sky-300", ring: "ring-sky-500/30", icon: <FaUserTie className="text-sky-400/90" /> },
			{ label: "Sessions", value: stats?.totalSessions ?? "—", color: "text-emerald-300", ring: "ring-emerald-500/30", icon: <FaCalendarAlt className="text-emerald-400/90" /> },
			{ label: "Subjects", value: stats?.totalSubjects ?? "—", color: "text-amber-300", ring: "ring-amber-500/30", icon: <FaBook className="text-amber-400/90" /> },
			{ label: "Face enrolled", value: stats?.enrolledFaces ?? "—", color: "text-orange-300", ring: "ring-orange-500/30", icon: <FaCamera className="text-orange-400/90" /> },
		];
		const barData = [
			{ name: "Students", value: Number(stats?.totalStudents) || 0 },
			{ name: "Teachers", value: Number(stats?.totalTeachers) || 0 },
			{ name: "Sessions", value: Number(stats?.totalSessions) || 0 },
			{ name: "Subjects", value: Number(stats?.totalSubjects) || 0 },
			{ name: "Attendance", value: Number(stats?.totalAttendance) || 0 },
			{ name: "Faces", value: Number(stats?.enrolledFaces) || 0 },
		];
		const pieData = [
			{ name: "Students", value: Number(stats?.totalStudents) || 0 },
			{ name: "Teachers", value: Number(stats?.totalTeachers) || 0 },
			{ name: "Sessions", value: Number(stats?.totalSessions) || 0 },
		].filter((d) => d.value > 0);
		const trend = (stats?.attendanceTrend as { label: string; count: number }[] | undefined) || [];
		const deptData = (stats?.studentsByDepartment as { name: string; count: number }[] | undefined) || [];
		const sessStatus = stats?.sessionsByStatus as Record<string, number> | undefined;
		const sessionPie =
			sessStatus &&
			Object.entries(sessStatus)
				.filter(([, v]) => v > 0)
				.map(([name, value]) => ({
					name: name.charAt(0).toUpperCase() + name.slice(1),
					value,
				}));
		const faceEnrollmentPie =
			ts > 0
				? [
						{ name: "Face enrolled", value: ef },
						{ name: "Pending", value: notEnrolled },
				  ].filter((d) => d.value > 0)
				: [];
		return (
			<div className="space-y-8">
				<div>
					<h2 className="text-2xl font-bold tracking-tight text-white">Admin overview</h2>
					<p className="mt-1 text-sm text-slate-500">Live snapshot of your institution and activity.</p>
				</div>
				<div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
					{cards.map((c) => (
						<div
							key={c.label}
							className={`relative overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-900/40 p-4 ring-1 ${c.ring} backdrop-blur-sm transition hover:border-slate-600`}
						>
							<div className="mb-3 flex items-center justify-between">
								<span className="text-xs font-medium uppercase tracking-wide text-slate-500">{c.label}</span>
								<span className="opacity-80">{c.icon}</span>
							</div>
							<p className={`text-3xl font-bold tabular-nums ${c.color}`}>{c.value}</p>
						</div>
					))}
				</div>
				<div className="grid gap-6 lg:grid-cols-3">
					<ChartPanel
						className="lg:col-span-2"
						title="Attendance activity"
						subtitle="Marks recorded per day · last 14 days"
						icon={<FaChartLine className="text-lg" />}
					>
						<div className="h-[280px] w-full">
							<ResponsiveContainer width="100%" height="100%">
								<AreaChart data={trend} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
									<defs>
										<linearGradient id="adminAreaGrad" x1="0" y1="0" x2="0" y2="1">
											<stop offset="0%" stopColor="#818cf8" stopOpacity={0.45} />
											<stop offset="100%" stopColor="#818cf8" stopOpacity={0} />
										</linearGradient>
									</defs>
									<CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
									<XAxis dataKey="label" tick={{ fill: "#94a3b8", fontSize: 10 }} tickLine={false} axisLine={{ stroke: "#475569" }} />
									<YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} allowDecimals={false} tickLine={false} axisLine={false} />
									<Tooltip content={<ChartTooltip />} contentStyle={chartTooltipStyle} />
									<Area type="monotone" dataKey="count" name="Records" stroke="#a5b4fc" strokeWidth={2} fill="url(#adminAreaGrad)" />
								</AreaChart>
							</ResponsiveContainer>
						</div>
					</ChartPanel>
					<ChartPanel title="Sessions by status" subtitle="Across all classes" icon={<FaLayerGroup className="text-lg" />}>
						<div className="h-[280px] w-full">
							{sessionPie && sessionPie.length > 0 ? (
								<ResponsiveContainer width="100%" height="100%">
									<PieChart>
										<Pie
											data={sessionPie}
											dataKey="value"
											nameKey="name"
											cx="50%"
											cy="50%"
											innerRadius={54}
											outerRadius={86}
											paddingAngle={3}
											stroke="rgba(15,23,42,0.9)"
											strokeWidth={2}
										>
											{sessionPie.map((_, i) => (
												<Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
											))}
										</Pie>
										<Tooltip content={<ChartTooltip />} contentStyle={chartTooltipStyle} />
										<Legend wrapperStyle={{ fontSize: "11px" }} />
									</PieChart>
								</ResponsiveContainer>
							) : (
								<div className="flex h-full items-center justify-center text-sm text-slate-500">No sessions yet</div>
							)}
						</div>
					</ChartPanel>
				</div>
				<div className="grid gap-6 lg:grid-cols-2">
					<ChartPanel title="Students by department" subtitle="Top groups by headcount" icon={<FaGraduationCap className="text-lg" />}>
						<div className="h-[280px] w-full">
							{deptData.length > 0 ? (
								<ResponsiveContainer width="100%" height="100%">
									<BarChart data={deptData} layout="vertical" margin={{ top: 4, right: 12, left: 4, bottom: 4 }}>
										<CartesianGrid strokeDasharray="3 3" stroke="#334155" horizontal={false} />
										<XAxis type="number" tick={{ fill: "#94a3b8", fontSize: 11 }} allowDecimals={false} />
										<YAxis type="category" dataKey="name" width={100} tick={{ fill: "#94a3b8", fontSize: 10 }} />
										<Tooltip content={<ChartTooltip />} contentStyle={chartTooltipStyle} />
										<Bar dataKey="count" name="Students" fill="#34d399" radius={[0, 8, 8, 0]} />
									</BarChart>
								</ResponsiveContainer>
							) : (
								<div className="flex h-full items-center justify-center text-sm text-slate-500">No department data</div>
							)}
						</div>
					</ChartPanel>
					<ChartPanel title="Core metrics" subtitle="Quick comparison" icon={<FaChartBar className="text-lg" />}>
						<div className="h-[280px] w-full">
							<ResponsiveContainer width="100%" height="100%">
								<BarChart data={barData} margin={{ top: 8, right: 8, left: 0, bottom: 32 }}>
									<CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
									<XAxis dataKey="name" tick={{ fill: "#94a3b8", fontSize: 10 }} interval={0} angle={-20} textAnchor="end" height={56} />
									<YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} allowDecimals={false} />
									<Tooltip content={<ChartTooltip />} contentStyle={chartTooltipStyle} />
									<Bar dataKey="value" name="Count" radius={[6, 6, 0, 0]}>
										{barData.map((_, i) => (
											<Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
										))}
									</Bar>
								</BarChart>
							</ResponsiveContainer>
						</div>
					</ChartPanel>
				</div>
				<div className="grid gap-6 lg:grid-cols-2">
					{pieData.length > 0 && (
						<ChartPanel title="Community mix" subtitle="Students, teachers & sessions" icon={<FaUsers className="text-lg" />}>
							<div className="h-[280px] w-full">
								<ResponsiveContainer width="100%" height="100%">
									<PieChart>
										<Pie
											data={pieData}
											dataKey="value"
											nameKey="name"
											cx="50%"
											cy="50%"
											outerRadius={100}
											paddingAngle={2}
											stroke="rgba(15,23,42,0.95)"
											strokeWidth={2}
											label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
										>
											{pieData.map((_, i) => (
												<Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
											))}
										</Pie>
										<Tooltip content={<ChartTooltip />} contentStyle={chartTooltipStyle} />
										<Legend />
									</PieChart>
								</ResponsiveContainer>
							</div>
						</ChartPanel>
					)}
					{faceEnrollmentPie.length > 0 && (
						<ChartPanel title="Face enrollment" subtitle="Students with a registered face" icon={<FaPercentage className="text-lg" />}>
							<div className="h-[280px] w-full">
								<ResponsiveContainer width="100%" height="100%">
									<PieChart>
										<Pie
											data={faceEnrollmentPie}
											dataKey="value"
											nameKey="name"
											cx="50%"
											cy="50%"
											innerRadius={68}
											outerRadius={96}
											paddingAngle={2}
											stroke="rgba(15,23,42,0.95)"
											strokeWidth={2}
											label
										>
											<Cell fill="#34d399" />
											<Cell fill="#64748b" />
										</Pie>
										<Tooltip content={<ChartTooltip />} contentStyle={chartTooltipStyle} />
										<Legend />
									</PieChart>
								</ResponsiveContainer>
							</div>
						</ChartPanel>
					)}
				</div>
			</div>
		);
	}

	if (role === "teacher") {
		const today = new Date().toISOString().split("T")[0];
		const todaySessions = sessions.filter((s) => sessionDateKey(s) === today);
		const teacherBar = [
			{ name: "Subjects", value: subjects.length },
			{ name: "Today", value: todaySessions.length },
			{ name: "All sessions", value: sessions.length },
		];
		return (
			<div className="space-y-8">
				<div>
					<h2 className="text-2xl font-bold tracking-tight text-white">Teacher overview</h2>
					<p className="mt-1 text-sm text-slate-500">Your teaching load and session pipeline.</p>
				</div>
				<div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
					<div className="rounded-2xl border border-slate-700/80 bg-slate-900/40 p-4 ring-1 ring-sky-500/25 backdrop-blur-sm">
						<div className="mb-2 flex items-center justify-between text-xs font-medium uppercase tracking-wide text-slate-500">
							Subjects
							<FaBook className="text-sky-400/90" />
						</div>
						<p className="text-3xl font-bold tabular-nums text-sky-300">{subjects.length}</p>
					</div>
					<div className="rounded-2xl border border-slate-700/80 bg-slate-900/40 p-4 ring-1 ring-emerald-500/25 backdrop-blur-sm">
						<div className="mb-2 flex items-center justify-between text-xs font-medium uppercase tracking-wide text-slate-500">
							Today
							<FaCalendarAlt className="text-emerald-400/90" />
						</div>
						<p className="text-3xl font-bold tabular-nums text-emerald-300">{todaySessions.length}</p>
					</div>
					<div className="col-span-2 rounded-2xl border border-slate-700/80 bg-slate-900/40 p-4 ring-1 ring-violet-500/25 backdrop-blur-sm lg:col-span-1">
						<div className="mb-2 flex items-center justify-between text-xs font-medium uppercase tracking-wide text-slate-500">
							Total sessions
							<FaChartBar className="text-violet-400/90" />
						</div>
						<p className="text-3xl font-bold tabular-nums text-violet-300">{sessions.length}</p>
					</div>
				</div>
				<div className="grid gap-6 lg:grid-cols-3">
					<ChartPanel
						className="lg:col-span-2"
						title="Sessions this week"
						subtitle="Count of your sessions per day"
						icon={<FaChartLine className="text-lg" />}
					>
						<div className="h-[260px] w-full">
							<ResponsiveContainer width="100%" height="100%">
								<LineChart data={teacherWeekTrend} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
									<CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
									<XAxis dataKey="label" tick={{ fill: "#94a3b8", fontSize: 10 }} tickLine={false} axisLine={{ stroke: "#475569" }} />
									<YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} allowDecimals={false} tickLine={false} axisLine={false} />
									<Tooltip content={<ChartTooltip />} contentStyle={chartTooltipStyle} />
									<Line type="monotone" dataKey="sessions" name="Sessions" stroke="#38bdf8" strokeWidth={2.5} dot={{ r: 3, fill: "#0ea5e9" }} activeDot={{ r: 5 }} />
								</LineChart>
							</ResponsiveContainer>
						</div>
					</ChartPanel>
					<ChartPanel title="Session status" subtitle="Your classes" icon={<FaLayerGroup className="text-lg" />}>
						<div className="h-[260px] w-full">
							{teacherSessionStatusPie.length > 0 ? (
								<ResponsiveContainer width="100%" height="100%">
									<PieChart>
										<Pie
											data={teacherSessionStatusPie}
											dataKey="value"
											nameKey="name"
											cx="50%"
											cy="50%"
											innerRadius={48}
											outerRadius={82}
											paddingAngle={3}
											stroke="rgba(15,23,42,0.9)"
											strokeWidth={2}
										>
											{teacherSessionStatusPie.map((_, i) => (
												<Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
											))}
										</Pie>
										<Tooltip content={<ChartTooltip />} contentStyle={chartTooltipStyle} />
										<Legend wrapperStyle={{ fontSize: "11px" }} />
									</PieChart>
								</ResponsiveContainer>
							) : (
								<div className="flex h-full items-center justify-center text-sm text-slate-500">No sessions yet</div>
							)}
						</div>
					</ChartPanel>
				</div>
				<ChartPanel title="At a glance" subtitle="Subjects vs today vs total" icon={<FaChartBar className="text-lg" />}>
					<div className="h-[220px] w-full">
						<ResponsiveContainer width="100%" height="100%">
							<BarChart data={teacherBar} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
								<CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
								<XAxis dataKey="name" tick={{ fill: "#94a3b8", fontSize: 11 }} />
								<YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} allowDecimals={false} />
								<Tooltip content={<ChartTooltip />} contentStyle={chartTooltipStyle} />
								<Bar dataKey="value" name="Count" fill="#60a5fa" radius={[8, 8, 0, 0]} />
							</BarChart>
						</ResponsiveContainer>
					</div>
				</ChartPanel>
				{todaySessions.length > 0 && (
					<div className="rounded-2xl border border-slate-700/80 bg-slate-900/30 p-5 backdrop-blur-sm">
						<h3 className="mb-4 font-semibold text-white">Today&apos;s schedule</h3>
						<div className="divide-y divide-slate-700/80">
							{todaySessions.map((s) => (
								<div key={s._id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
									<span className="font-medium text-slate-200">{s.subject?.name}</span>
									<span className="text-sm text-slate-400">
										{s.startTime} — {s.endTime}
									</span>
									<span
										className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
											s.status === "ongoing" ? "bg-emerald-500/20 text-emerald-300" : "bg-slate-700 text-slate-400"
										}`}
									>
										{s.status}
									</span>
								</div>
							))}
						</div>
					</div>
				)}
			</div>
		);
	}

	// student
	const attended = attendance.filter((a) => a.status === "present").length;
	const pct = attendance.length ? Math.round((attended / attendance.length) * 100) : 0;
	const absent = Math.max(0, attendance.length - attended);
	const studentPie = [
		{ name: "Present", value: attended },
		{ name: "Absent / other", value: absent },
	].filter((d) => d.value > 0);
	return (
		<div className="space-y-8">
			<div>
				<h2 className="text-2xl font-bold tracking-tight text-white">My overview</h2>
				<p className="mt-1 text-sm text-slate-500">Your attendance history and trends.</p>
			</div>
			<div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
				<div className="rounded-2xl border border-slate-700/80 bg-slate-900/40 p-4 ring-1 ring-violet-500/25 backdrop-blur-sm">
					<div className="mb-2 flex items-center justify-between text-xs font-medium uppercase tracking-wide text-slate-500">
						Records
						<FaClipboardList className="text-violet-400/90" />
					</div>
					<p className="text-3xl font-bold tabular-nums text-violet-300">{attendance.length}</p>
				</div>
				<div className="rounded-2xl border border-slate-700/80 bg-slate-900/40 p-4 ring-1 ring-emerald-500/25 backdrop-blur-sm">
					<div className="mb-2 flex items-center justify-between text-xs font-medium uppercase tracking-wide text-slate-500">
						Present
						<FaCheckCircle className="text-emerald-400/90" />
					</div>
					<p className="text-3xl font-bold tabular-nums text-emerald-300">{attended}</p>
				</div>
				<div className="col-span-2 rounded-2xl border border-slate-700/80 bg-slate-900/40 p-4 ring-1 ring-sky-500/25 backdrop-blur-sm lg:col-span-1">
					<div className="mb-2 flex items-center justify-between text-xs font-medium uppercase tracking-wide text-slate-500">
						Rate
						<FaPercentage className="text-sky-400/90" />
					</div>
					<p className={`text-3xl font-bold tabular-nums ${pct >= 75 ? "text-emerald-300" : "text-rose-300"}`}>{pct}%</p>
				</div>
			</div>
			<div className="grid gap-6 lg:grid-cols-3">
				<ChartPanel
					className="lg:col-span-2"
					title="Activity (14 days)"
					subtitle="Attendance records per day"
					icon={<FaChartLine className="text-lg" />}
				>
					<div className="h-[260px] w-full">
						{studentDayTrend.some((d) => d.count > 0) ? (
							<ResponsiveContainer width="100%" height="100%">
								<AreaChart data={studentDayTrend} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
									<defs>
										<linearGradient id="studentAreaGrad" x1="0" y1="0" x2="0" y2="1">
											<stop offset="0%" stopColor="#34d399" stopOpacity={0.4} />
											<stop offset="100%" stopColor="#34d399" stopOpacity={0} />
										</linearGradient>
									</defs>
									<CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
									<XAxis dataKey="label" tick={{ fill: "#94a3b8", fontSize: 10 }} tickLine={false} axisLine={{ stroke: "#475569" }} />
									<YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} allowDecimals={false} tickLine={false} axisLine={false} />
									<Tooltip content={<ChartTooltip />} contentStyle={chartTooltipStyle} />
									<Area type="monotone" dataKey="count" name="Records" stroke="#6ee7b7" strokeWidth={2} fill="url(#studentAreaGrad)" />
								</AreaChart>
							</ResponsiveContainer>
						) : (
							<div className="flex h-full items-center justify-center text-sm text-slate-500">No recent activity</div>
						)}
					</div>
				</ChartPanel>
				{studentPie.length > 0 && (
					<ChartPanel title="Present vs absent" subtitle="All loaded records" icon={<FaChartBar className="text-lg" />}>
						<div className="h-[260px] w-full">
							<ResponsiveContainer width="100%" height="100%">
								<PieChart>
									<Pie
										data={studentPie}
										dataKey="value"
										nameKey="name"
										cx="50%"
										cy="50%"
										innerRadius={56}
										outerRadius={92}
										paddingAngle={3}
										stroke="rgba(15,23,42,0.95)"
										strokeWidth={2}
										label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
									>
										<Cell fill="#34d399" />
										<Cell fill="#64748b" />
									</Pie>
									<Tooltip content={<ChartTooltip />} contentStyle={chartTooltipStyle} />
									<Legend wrapperStyle={{ fontSize: "11px" }} />
								</PieChart>
							</ResponsiveContainer>
						</div>
					</ChartPanel>
				)}
			</div>
			{studentMonthlyBars.length > 0 && (
				<ChartPanel title="By month" subtitle="Present and absent counts" icon={<FaCalendarAlt className="text-lg" />}>
					<div className="h-[280px] w-full">
						<ResponsiveContainer width="100%" height="100%">
							<BarChart data={studentMonthlyBars} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
								<CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
								<XAxis dataKey="month" tick={{ fill: "#94a3b8", fontSize: 10 }} />
								<YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} allowDecimals={false} />
								<Tooltip content={<ChartTooltip />} contentStyle={chartTooltipStyle} />
								<Legend wrapperStyle={{ fontSize: "11px" }} />
								<Bar dataKey="present" name="Present" stackId="a" fill="#34d399" radius={[0, 0, 0, 0]} />
								<Bar dataKey="absent" name="Absent" stackId="a" fill="#f472b6" radius={[6, 6, 0, 0]} />
							</BarChart>
						</ResponsiveContainer>
					</div>
				</ChartPanel>
			)}
		</div>
	);
};

/** STUDENTS (admin) */
const StudentsSection: React.FC = () => {
	const [students, setStudents] = useState<Student[]>([]);
	const [loading, setLoading] = useState(true);
	const [showModal, setShowModal] = useState(false);
	const [checkModalStudent, setCheckModalStudent] = useState<Student | null>(null);
	const [checkingId, setCheckingId] = useState<string | null>(null);
	const [form, setForm] = useState({ name: "", email: "", password: "", rollNumber: "", phone: "", semester: "1", enrollmentYear: new Date().getFullYear().toString() });
	const [studentSearch, setStudentSearch] = useState("");
	const [studentRegFilter, setStudentRegFilter] = useState<"all" | "full" | "incomplete">("all");
	const [studentPage, setStudentPage] = useState(1);
	const studentPageSize = 10;

	const load = useCallback(async () => {
		try {
			const r = await axios.get(`${API}/students`, { headers: authHeader() });
			setStudents(r.data.data || []);
		} catch { toast.error("Failed to load students"); }
		finally { setLoading(false); }
	}, []);

	useEffect(() => { load(); }, [load]);

	const handleCheckRegistration = async (id: string) => {
		setCheckingId(id);
		try {
			const r = await axios.get(`${API}/students/${id}`, { headers: authHeader() });
			setCheckModalStudent(r.data.data || null);
		} catch {
			toast.error("Failed to load student details");
			setCheckModalStudent(null);
		} finally {
			setCheckingId(null);
		}
	};

	const handleCreate = async (e: React.FormEvent) => {
		e.preventDefault();
		try {
			await axios.post(`${API}/auth/register/student`, {
				...form,
				semester: parseInt(form.semester),
				enrollmentYear: parseInt(form.enrollmentYear),
			}, { headers: authHeader() });
			toast.success("Student created!");
			setShowModal(false);
			setForm({ name: "", email: "", password: "", rollNumber: "", phone: "", semester: "1", enrollmentYear: new Date().getFullYear().toString() });
			load();
		} catch (e: any) { toast.error(e.response?.data?.message || "Failed to create student"); }
	};

	const handleDelete = async (id: string) => {
		if (!confirm("Delete this student?")) return;
		try {
			await axios.delete(`${API}/students/${id}`, { headers: authHeader() });
			toast.success("Student deleted");
			setStudents((p) => p.filter((s) => s._id !== id));
		} catch { toast.error("Failed to delete"); }
	};

	const filteredStudents = useMemo(() => {
		const q = studentSearch.trim().toLowerCase();
		return students.filter((s) => {
			if (q) {
				const blob = `${s.name} ${s.rollNumber ?? ""} ${s.email ?? ""} ${s.department ?? ""}`.toLowerCase();
				if (!blob.includes(q)) return false;
			}
			const full = !!(s.faceDescriptor && s.faceDescriptor.length === 128);
			if (studentRegFilter === "full" && !full) return false;
			if (studentRegFilter === "incomplete" && full) return false;
			return true;
		});
	}, [students, studentSearch, studentRegFilter]);

	const studentTotalPages = Math.max(1, Math.ceil(filteredStudents.length / studentPageSize));
	const paginatedStudents = useMemo(() => {
		const start = (studentPage - 1) * studentPageSize;
		return filteredStudents.slice(start, start + studentPageSize);
	}, [filteredStudents, studentPage, studentPageSize]);

	useEffect(() => {
		setStudentPage(1);
	}, [studentSearch, studentRegFilter, students.length]);

	useEffect(() => {
		if (studentPage > studentTotalPages) setStudentPage(studentTotalPages);
	}, [studentPage, studentTotalPages]);

	if (loading) return <div className="text-slate-400 text-center py-10">Loading students...</div>;

	return (
		<div>
			<div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
				<h2 className="text-2xl font-bold">Students ({filteredStudents.length}{filteredStudents.length !== students.length ? ` / ${students.length}` : ""})</h2>
				<button onClick={() => setShowModal(true)} className="flex items-center gap-2 bg-blue-500 hover:bg-blue-600 px-4 py-2 rounded-lg text-sm font-medium transition-colors">
					<FaPlus /> Add Student
				</button>
			</div>

			<div className="flex flex-col lg:flex-row gap-3 mb-4">
				<div className="relative flex-1">
					<FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm" />
					<input
						type="search"
						placeholder="Search name, roll, email, department..."
						value={studentSearch}
						onChange={(e) => setStudentSearch(e.target.value)}
						className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-white text-sm focus:border-blue-500 focus:outline-none"
					/>
				</div>
				<select
					value={studentRegFilter}
					onChange={(e) => setStudentRegFilter(e.target.value as "all" | "full" | "incomplete")}
					className="bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-white text-sm focus:border-blue-500 focus:outline-none lg:w-48"
				>
					<option value="all">All registration</option>
					<option value="full">Fully registered</option>
					<option value="incomplete">Incomplete</option>
				</select>
			</div>

			<div className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
				<table className="w-full text-sm">
					<thead className="bg-slate-700/50">
						<tr>
							<th className="text-left py-3 px-4 text-slate-300 font-medium w-14">Photo</th>
							<th className="text-left py-3 px-4 text-slate-300 font-medium">Name</th>
							<th className="text-left py-3 px-4 text-slate-300 font-medium hidden md:table-cell">Roll No.</th>
							<th className="text-left py-3 px-4 text-slate-300 font-medium hidden lg:table-cell">Email</th>
							<th className="text-left py-3 px-4 text-slate-300 font-medium hidden lg:table-cell">Semester</th>
							<th className="text-center py-3 px-4 text-slate-300 font-medium">Status</th>
							<th className="text-center py-3 px-4 text-slate-300 font-medium">Face</th>
							<th className="text-right py-3 px-4 text-slate-300 font-medium">Actions</th>
						</tr>
					</thead>
					<tbody>
						{paginatedStudents.map((s) => {
							const fullyRegistered = !!(s.faceDescriptor && s.faceDescriptor.length === 128);
							return (
							<tr key={s._id} className="border-t border-slate-700/50 hover:bg-slate-700/20">
								<td className="py-3 px-4">
									<div className="w-9 h-9 rounded-full bg-slate-700 overflow-hidden flex items-center justify-center">
										{s.photo ? (
											<img src={s.photo} alt="" className="w-full h-full object-cover" />
										) : (
											<span className="text-slate-500 text-xs">—</span>
										)}
									</div>
								</td>
								<td className="py-3 px-4 font-medium">{s.name}</td>
								<td className="py-3 px-4 text-slate-400 hidden md:table-cell">{s.rollNumber}</td>
								<td className="py-3 px-4 text-slate-400 hidden lg:table-cell">{s.email}</td>
								<td className="py-3 px-4 text-slate-400 hidden lg:table-cell">{s.semester}</td>
								<td className="py-3 px-4 text-center">
									<span className={`inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full ${fullyRegistered ? "bg-green-500/20 text-green-400" : "bg-amber-500/20 text-amber-400"}`}>
										{fullyRegistered ? <><FaCheckCircle /> Fully registered</> : <><FaTimesCircle /> Incomplete</>}
									</span>
								</td>
								<td className="py-3 px-4 text-center">
									{s.faceDescriptor && s.faceDescriptor.length === 128 ? (
										<FaCheckCircle className="text-green-400 mx-auto" title="Face enrolled" />
									) : (
										<FaTimesCircle className="text-red-400 mx-auto" title="Face not enrolled" />
									)}
								</td>
								<td className="py-3 px-4 text-right flex items-center justify-end gap-2">
									<button
										onClick={() => handleCheckRegistration(s._id)}
										disabled={checkingId === s._id}
										className="text-blue-400 hover:text-blue-300 transition-colors disabled:opacity-50"
										title="Check registration"
									>
										{checkingId === s._id ? <span className="inline-block w-4 h-4 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" /> : <FaEye />}
									</button>
									<button onClick={() => handleDelete(s._id)} className="text-red-400 hover:text-red-300 transition-colors" title="Delete">
										<FaTrash />
									</button>
								</td>
							</tr>
						);
						})}
						{filteredStudents.length === 0 && (
							<tr><td colSpan={8} className="text-center text-slate-500 py-8">{students.length === 0 ? "No students registered yet." : "No students match your filters."}</td></tr>
						)}
					</tbody>
				</table>
			</div>

			{filteredStudents.length > 0 && (
				<div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-4 text-sm text-slate-400">
					<p>
						Showing {(studentPage - 1) * studentPageSize + 1}–{Math.min(studentPage * studentPageSize, filteredStudents.length)} of {filteredStudents.length}
					</p>
					<div className="flex items-center gap-2">
						<button
							type="button"
							disabled={studentPage <= 1}
							onClick={() => setStudentPage((p) => Math.max(1, p - 1))}
							className="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 disabled:opacity-40 disabled:cursor-not-allowed"
						>
							Previous
						</button>
						<span className="text-slate-300">
							Page {studentPage} / {studentTotalPages}
						</span>
						<button
							type="button"
							disabled={studentPage >= studentTotalPages}
							onClick={() => setStudentPage((p) => Math.min(studentTotalPages, p + 1))}
							className="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 disabled:opacity-40 disabled:cursor-not-allowed"
						>
							Next
						</button>
					</div>
				</div>
			)}

			{/* Create Modal */}
			{showModal && (
				<div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 px-4">
					<div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-md shadow-2xl">
						<div className="flex justify-between items-center mb-5">
							<h3 className="text-xl font-bold">Add New Student</h3>
							<button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white"><FaTimes /></button>
						</div>
						<form onSubmit={handleCreate} className="space-y-3">
							{[
								{ name: "name", label: "Full Name", type: "text", placeholder: "John Doe" },
								{ name: "email", label: "Email", type: "email", placeholder: "john@example.com" },
								{ name: "rollNumber", label: "Roll Number", type: "text", placeholder: "CS2024001" },
								{ name: "phone", label: "Phone", type: "tel", placeholder: "+1234567890" },
								{ name: "password", label: "Password", type: "password", placeholder: "Min 6 characters" },
							].map((f) => (
								<div key={f.name}>
									<label className="text-sm text-slate-300 mb-1 block">{f.label}</label>
									<input
										type={f.type}
										value={(form as any)[f.name]}
										onChange={(e) => setForm({ ...form, [f.name]: e.target.value })}
										required
										placeholder={f.placeholder}
										className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm focus:border-blue-500 focus:outline-none"
									/>
								</div>
							))}
							<div className="grid grid-cols-2 gap-3">
								<div>
									<label className="text-sm text-slate-300 mb-1 block">Semester</label>
									<input type="number" value={form.semester} onChange={(e) => setForm({ ...form, semester: e.target.value })} required min="1" max="12" className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm focus:border-blue-500 focus:outline-none" />
								</div>
								<div>
									<label className="text-sm text-slate-300 mb-1 block">Enroll Year</label>
									<input type="number" value={form.enrollmentYear} onChange={(e) => setForm({ ...form, enrollmentYear: e.target.value })} required min="2000" max="2100" className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm focus:border-blue-500 focus:outline-none" />
								</div>
							</div>
							<div className="flex gap-3 pt-2">
								<button type="submit" className="flex-1 bg-blue-500 hover:bg-blue-600 py-2 rounded-lg font-medium text-sm transition-colors">Create Student</button>
								<button type="button" onClick={() => setShowModal(false)} className="flex-1 bg-slate-700 hover:bg-slate-600 py-2 rounded-lg text-sm transition-colors">Cancel</button>
							</div>
						</form>
					</div>
				</div>
			)}

			{/* Check registration modal */}
			{checkModalStudent && (
				<div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 px-4" onClick={() => setCheckModalStudent(null)}>
					<div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-md shadow-2xl" onClick={(e) => e.stopPropagation()}>
						<div className="flex justify-between items-center mb-5">
							<h3 className="text-xl font-bold">Registration status</h3>
							<button onClick={() => setCheckModalStudent(null)} className="text-slate-400 hover:text-white"><FaTimes /></button>
						</div>
						<div className="space-y-3 text-sm">
							{checkModalStudent.photo && (
								<div className="flex justify-center mb-4">
									<img
										src={checkModalStudent.photo}
										alt=""
										className="w-28 h-28 rounded-xl object-cover border border-slate-600 shadow-lg"
									/>
								</div>
							)}
							<div className="flex justify-between">
								<span className="text-slate-400">Name</span>
								<span className="font-medium">{checkModalStudent.name}</span>
							</div>
							<div className="flex justify-between">
								<span className="text-slate-400">Roll number</span>
								<span>{checkModalStudent.rollNumber || "—"}</span>
							</div>
							<div className="flex justify-between">
								<span className="text-slate-400">Email</span>
								<span className="truncate max-w-[180px]" title={checkModalStudent.email}>{checkModalStudent.email || "—"}</span>
							</div>
							<div className="flex justify-between items-center">
								<span className="text-slate-400">Account</span>
								<span className="text-green-400 flex items-center gap-1"><FaCheckCircle /> OK</span>
							</div>
							<div className="flex justify-between items-center">
								<span className="text-slate-400">Face enrolled</span>
								{checkModalStudent.faceDescriptor && checkModalStudent.faceDescriptor.length === 128 ? (
									<span className="text-green-400 flex items-center gap-1"><FaCheckCircle /> Yes (128D)</span>
								) : (
									<span className="text-amber-400 flex items-center gap-1"><FaTimesCircle /> No</span>
								)}
							</div>
						</div>
						<div className={`mt-5 p-3 rounded-xl ${checkModalStudent.faceDescriptor && checkModalStudent.faceDescriptor.length === 128 ? "bg-green-500/10 border border-green-500/20" : "bg-amber-500/10 border border-amber-500/20"}`}>
							<p className={`text-sm font-medium ${checkModalStudent.faceDescriptor && checkModalStudent.faceDescriptor.length === 128 ? "text-green-400" : "text-amber-400"}`}>
								{checkModalStudent.faceDescriptor && checkModalStudent.faceDescriptor.length === 128
									? "Student is registered properly and can be recognized for attendance."
									: "Incomplete: Enroll face in the Face Enrollment section to complete registration."}
							</p>
						</div>
						<div className="mt-4 flex justify-end">
							<button onClick={() => setCheckModalStudent(null)} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-sm">Close</button>
						</div>
					</div>
				</div>
			)}
		</div>
	);
};

/** TEACHERS (admin) */
const TeachersSection: React.FC = () => {
	const [teachers, setTeachers] = useState<Teacher[]>([]);
	const [loading, setLoading] = useState(true);
	const [teacherSearch, setTeacherSearch] = useState("");
	const [teacherPage, setTeacherPage] = useState(1);
	const teacherPageSize = 10;

	useEffect(() => {
		axios.get(`${API}/admin/teachers`, { headers: authHeader() })
			.then((r) => setTeachers(r.data.data || []))
			.catch(() => toast.error("Failed to load teachers"))
			.finally(() => setLoading(false));
	}, []);

	const filteredTeachers = useMemo(() => {
		const q = teacherSearch.trim().toLowerCase();
		if (!q) return teachers;
		return teachers.filter((t) =>
			`${t.name} ${t.email} ${t.department ?? ""} ${t.teacherId ?? ""}`.toLowerCase().includes(q),
		);
	}, [teachers, teacherSearch]);

	const teacherTotalPages = Math.max(1, Math.ceil(filteredTeachers.length / teacherPageSize));
	const paginatedTeachers = useMemo(() => {
		const start = (teacherPage - 1) * teacherPageSize;
		return filteredTeachers.slice(start, start + teacherPageSize);
	}, [filteredTeachers, teacherPage, teacherPageSize]);

	useEffect(() => {
		setTeacherPage(1);
	}, [teacherSearch, teachers.length]);

	useEffect(() => {
		if (teacherPage > teacherTotalPages) setTeacherPage(teacherTotalPages);
	}, [teacherPage, teacherTotalPages]);

	const handleDelete = async (id: string) => {
		if (!confirm("Delete this teacher?")) return;
		try {
			await axios.delete(`${API}/admin/teachers/${id}`, { headers: authHeader() });
			toast.success("Teacher deleted");
			setTeachers((p) => p.filter((t) => t._id !== id));
		} catch { toast.error("Failed to delete"); }
	};

	if (loading) return <div className="text-slate-400 text-center py-10">Loading teachers...</div>;

	return (
		<div>
			<div className="flex justify-between items-center mb-6">
				<h2 className="text-2xl font-bold">Teachers ({filteredTeachers.length}{filteredTeachers.length !== teachers.length ? ` / ${teachers.length}` : ""})</h2>
			</div>
			<div className="relative mb-4">
				<FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm" />
				<input
					type="search"
					placeholder="Search name, email, department..."
					value={teacherSearch}
					onChange={(e) => setTeacherSearch(e.target.value)}
					className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-white text-sm focus:border-blue-500 focus:outline-none"
				/>
			</div>
			<div className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
				<table className="w-full text-sm">
					<thead className="bg-slate-700/50">
						<tr>
							<th className="text-left py-3 px-4 text-slate-300 font-medium">Name</th>
							<th className="text-left py-3 px-4 text-slate-300 font-medium hidden md:table-cell">Department</th>
							<th className="text-left py-3 px-4 text-slate-300 font-medium hidden lg:table-cell">Email</th>
							<th className="text-right py-3 px-4 text-slate-300 font-medium">Actions</th>
						</tr>
					</thead>
					<tbody>
						{paginatedTeachers.map((t) => (
							<tr key={t._id} className="border-t border-slate-700/50 hover:bg-slate-700/20">
								<td className="py-3 px-4 font-medium">{t.name}</td>
								<td className="py-3 px-4 text-slate-400 hidden md:table-cell">{t.department}</td>
								<td className="py-3 px-4 text-slate-400 hidden lg:table-cell">{t.email}</td>
								<td className="py-3 px-4 text-right">
									<button onClick={() => handleDelete(t._id)} className="text-red-400 hover:text-red-300" title="Delete"><FaTrash /></button>
								</td>
							</tr>
						))}
						{filteredTeachers.length === 0 && (
							<tr><td colSpan={4} className="text-center text-slate-500 py-8">{teachers.length === 0 ? "No teachers found." : "No teachers match your search."}</td></tr>
						)}
					</tbody>
				</table>
			</div>
			{filteredTeachers.length > 0 && (
				<div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-4 text-sm text-slate-400">
					<p>
						Showing {(teacherPage - 1) * teacherPageSize + 1}–{Math.min(teacherPage * teacherPageSize, filteredTeachers.length)} of {filteredTeachers.length}
					</p>
					<div className="flex items-center gap-2">
						<button
							type="button"
							disabled={teacherPage <= 1}
							onClick={() => setTeacherPage((p) => Math.max(1, p - 1))}
							className="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 disabled:opacity-40 disabled:cursor-not-allowed"
						>
							Previous
						</button>
						<span className="text-slate-300">
							Page {teacherPage} / {teacherTotalPages}
						</span>
						<button
							type="button"
							disabled={teacherPage >= teacherTotalPages}
							onClick={() => setTeacherPage((p) => Math.min(teacherTotalPages, p + 1))}
							className="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 disabled:opacity-40 disabled:cursor-not-allowed"
						>
							Next
						</button>
					</div>
				</div>
			)}
		</div>
	);
};

/** SUBJECTS (teacher) */
const SubjectsSection: React.FC<{ user: any }> = ({ user }) => {
	const [subjects, setSubjects] = useState<Subject[]>([]);
	const [loading, setLoading] = useState(true);
	const [showModal, setShowModal] = useState(false);
	const [form, setForm] = useState({ name: "", code: "", credits: "3" });
	const [manageSubjectId, setManageSubjectId] = useState<string | null>(null);
	const [subjectDetail, setSubjectDetail] = useState<Subject | null>(null);
	const [allStudents, setAllStudents] = useState<Array<{ _id: string; name: string; rollNumber?: string }>>([]);
	const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
	const [studentsLoading, setStudentsLoading] = useState(false);

	const load = useCallback(async () => {
		try {
			const r = await axios.get(`${API}/subjects/my-subjects`, { headers: authHeader() });
			setSubjects(r.data.data || []);
		} catch { toast.error("Failed to load subjects"); }
		finally { setLoading(false); }
	}, []);

	useEffect(() => { load(); }, [load]);

	useEffect(() => {
		if (!manageSubjectId) return;
		setStudentsLoading(true);
		Promise.all([
			axios.get(`${API}/subjects/${manageSubjectId}`, { headers: authHeader() }),
			axios.get(`${API}/students`, { headers: authHeader() }),
		])
			.then(([sub, st]) => {
				setSubjectDetail(sub.data.data);
				setAllStudents(st.data.data || []);
				const enrolledIds = (sub.data.data?.students || []).map((s: any) => s._id);
				setSelectedStudentIds(enrolledIds);
			})
			.catch(() => toast.error("Failed to load"))
			.finally(() => setStudentsLoading(false));
	}, [manageSubjectId]);

	const handleCreate = async (e: React.FormEvent) => {
		e.preventDefault();
		try {
			await axios.post(`${API}/subjects`, {
				...form,
				credits: parseInt(form.credits),
				department: user.department || "General",
			}, { headers: authHeader() });
			toast.success("Subject created!");
			setShowModal(false);
			setForm({ name: "", code: "", credits: "3" });
			load();
		} catch (e: any) { toast.error(e.response?.data?.message || "Failed to create subject"); }
	};

	const handleDelete = async (id: string) => {
		if (!confirm("Delete this subject?")) return;
		try {
			await axios.delete(`${API}/subjects/${id}`, { headers: authHeader() });
			toast.success("Subject deleted");
			setSubjects((p) => p.filter((s) => s._id !== id));
		} catch { toast.error("Failed to delete"); }
	};

	const handleSaveStudents = async () => {
		if (!manageSubjectId) return;
		try {
			await axios.put(`${API}/subjects/${manageSubjectId}/students`, { studentIds: selectedStudentIds }, { headers: authHeader() });
			toast.success("Students updated");
			setManageSubjectId(null);
			load();
		} catch (e: any) { toast.error(e.response?.data?.message || "Failed to update"); }
	};

	const toggleStudent = (id: string) => {
		setSelectedStudentIds((p) => p.includes(id) ? p.filter((x) => x !== id) : [...p, id]);
	};

	if (loading) return <div className="text-slate-400 text-center py-10">Loading subjects...</div>;

	return (
		<div>
			<div className="flex justify-between items-center mb-6">
				<h2 className="text-2xl font-bold">My Subjects</h2>
				<button onClick={() => setShowModal(true)} className="flex items-center gap-2 bg-blue-500 hover:bg-blue-600 px-4 py-2 rounded-lg text-sm font-medium transition-colors">
					<FaPlus /> Add Subject
				</button>
			</div>
			<div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
				{subjects.map((s) => (
					<div key={s._id} className="bg-slate-800 border border-slate-700 rounded-xl p-5 flex justify-between items-start gap-2">
						<div className="min-w-0">
							<h3 className="font-semibold text-lg">{s.name}</h3>
							<p className="text-slate-400 text-sm">Code: {s.code}</p>
							<p className="text-slate-400 text-sm">Credits: {s.credits} • Enrolled: {(s as any).students?.length ?? 0}</p>
						</div>
						<div className="flex items-center gap-2 flex-shrink-0">
							<button onClick={() => setManageSubjectId(s._id)} className="text-blue-400 hover:text-blue-300 text-sm font-medium" title="Add students to this subject">Add students</button>
							<button onClick={() => handleDelete(s._id)} className="text-red-400 hover:text-red-300"><FaTrash /></button>
						</div>
					</div>
				))}
				{subjects.length === 0 && <p className="text-slate-500 col-span-3 text-center py-8">No subjects yet. Create one to get started.</p>}
			</div>

			{showModal && (
				<div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 px-4">
					<div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-sm shadow-2xl">
						<div className="flex justify-between items-center mb-5">
							<h3 className="text-xl font-bold">New Subject</h3>
							<button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white"><FaTimes /></button>
						</div>
						<form onSubmit={handleCreate} className="space-y-3">
							{[{ name: "name", label: "Subject Name", placeholder: "Data Structures" }, { name: "code", label: "Code", placeholder: "CS201" }].map((f) => (
								<div key={f.name}>
									<label className="text-sm text-slate-300 mb-1 block">{f.label}</label>
									<input value={(form as any)[f.name]} onChange={(e) => setForm({ ...form, [f.name]: e.target.value })} required placeholder={f.placeholder} className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm focus:border-blue-500 focus:outline-none" />
								</div>
							))}
							<div>
								<label className="text-sm text-slate-300 mb-1 block">Credits</label>
								<input type="number" value={form.credits} onChange={(e) => setForm({ ...form, credits: e.target.value })} required min="1" max="10" className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm focus:border-blue-500 focus:outline-none" />
							</div>
							<div className="flex gap-3 pt-2">
								<button type="submit" className="flex-1 bg-blue-500 hover:bg-blue-600 py-2 rounded-lg text-sm font-medium">Create</button>
								<button type="button" onClick={() => setShowModal(false)} className="flex-1 bg-slate-700 hover:bg-slate-600 py-2 rounded-lg text-sm">Cancel</button>
							</div>
						</form>
					</div>
				</div>
			)}

			{/* Manage students modal */}
			{manageSubjectId && (
				<div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 px-4">
					<div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-md max-h-[85vh] flex flex-col shadow-2xl">
						<div className="flex justify-between items-center mb-4">
							<h3 className="text-xl font-bold">Add students — {subjectDetail?.name ?? "Subject"}</h3>
							<button onClick={() => setManageSubjectId(null)} className="text-slate-400 hover:text-white"><FaTimes /></button>
						</div>
						<p className="text-slate-400 text-sm mb-3">Only enrolled students can mark attendance for this subject. Select students to add.</p>
						{studentsLoading ? (
							<p className="text-slate-400 py-4">Loading...</p>
						) : (
							<ul className="space-y-2 overflow-y-auto flex-1 min-h-0 mb-4">
								{allStudents.map((st) => (
									<li key={st._id} className="flex items-center gap-3 p-2 rounded-lg bg-slate-700/50">
										<input type="checkbox" checked={selectedStudentIds.includes(st._id)} onChange={() => toggleStudent(st._id)} className="rounded" />
										<span className="text-white">{st.name}</span>
										<span className="text-slate-400 text-sm">{st.rollNumber}</span>
									</li>
								))}
								{allStudents.length === 0 && (
									<li className="text-slate-500 text-sm p-3 bg-slate-700/30 rounded-lg">
										No students in the list. Students in the system will appear here. If you have no students yet, an admin can add them from the <strong>Students</strong> menu.
									</li>
								)}
							</ul>
						)}
						<div className="flex gap-3 pt-2">
							<button onClick={handleSaveStudents} className="flex-1 bg-blue-500 hover:bg-blue-600 py-2 rounded-lg text-sm font-medium">Save</button>
							<button onClick={() => setManageSubjectId(null)} className="flex-1 bg-slate-700 hover:bg-slate-600 py-2 rounded-lg text-sm">Cancel</button>
						</div>
					</div>
				</div>
			)}
		</div>
	);
};

/** TIMETABLE (teacher: create slots; student: view) */
const TimetableSection: React.FC<{ user: any }> = ({ user }) => {
	const [slots, setSlots] = useState<any[]>([]);
	const [loading, setLoading] = useState(true);
	const [showModal, setShowModal] = useState(false);
	const [subjects, setSubjects] = useState<Subject[]>([]);
	const [form, setForm] = useState({ subject: "", dayOfWeek: "1", startTime: "09:00", endTime: "10:00", room: "" });

	const load = useCallback(async () => {
		const h = authHeader();
		const endpoint = user.role === "student" ? `${API}/timetable/student` : `${API}/timetable/my`;
		try {
			const r = await axios.get(endpoint, { headers: h });
			setSlots(r.data.data || []);
		} catch { toast.error("Failed to load timetable"); }
		finally { setLoading(false); }
	}, [user.role]);

	useEffect(() => { load(); }, [load]);

	useEffect(() => {
		if (user.role !== "teacher" && user.role !== "admin") return;
		axios.get(`${API}/subjects/my-subjects`, { headers: authHeader() }).then((r) => setSubjects(r.data.data || [])).catch(() => {});
	}, [user.role]);

	const handleCreate = async (e: React.FormEvent) => {
		e.preventDefault();
		try {
			await axios.post(`${API}/timetable`, {
				subject: form.subject,
				dayOfWeek: parseInt(form.dayOfWeek),
				startTime: form.startTime,
				endTime: form.endTime,
				room: form.room || undefined,
			}, { headers: authHeader() });
			toast.success("Slot added");
			setShowModal(false);
			setForm({ subject: "", dayOfWeek: "1", startTime: "09:00", endTime: "10:00", room: "" });
			load();
		} catch (e: any) { toast.error(e.response?.data?.message || "Failed"); }
	};

	const handleDeleteSlot = async (id: string) => {
		if (!confirm("Remove this slot?")) return;
		try {
			await axios.delete(`${API}/timetable/${id}`, { headers: authHeader() });
			toast.success("Removed");
			load();
		} catch { toast.error("Failed"); }
	};

	const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
	if (loading) return <div className="text-slate-400 text-center py-10">Loading timetable...</div>;

	return (
		<div>
			<div className="flex justify-between items-center mb-6">
				<h2 className="text-2xl font-bold">{user.role === "student" ? "Class Timetable" : "Timetable"}</h2>
				{(user.role === "teacher" || user.role === "admin") && (
					<button onClick={() => setShowModal(true)} className="flex items-center gap-2 bg-blue-500 hover:bg-blue-600 px-4 py-2 rounded-lg text-sm font-medium">
						<FaPlus /> Add slot
					</button>
				)}
			</div>
			<div className="space-y-3">
				{slots.length === 0 && <p className="text-slate-500 text-center py-8">No slots. {user.role === "student" ? "Your teacher will add the timetable." : "Add a slot to create the class timetable."}</p>}
				{slots.map((slot) => (
					<div key={slot._id} className="bg-slate-800 border border-slate-700 rounded-xl p-4 flex justify-between items-center">
						<div>
							<p className="font-semibold">{slot.subject?.name ?? "—"}</p>
							<p className="text-slate-400 text-sm">{days[slot.dayOfWeek]} {slot.startTime} – {slot.endTime}{slot.room ? ` • ${slot.room}` : ""}</p>
							{slot.teacher?.name && <p className="text-slate-500 text-xs">Teacher: {slot.teacher.name}</p>}
						</div>
						{(user.role === "teacher" || user.role === "admin") && (
							<button onClick={() => handleDeleteSlot(slot._id)} className="text-red-400 hover:text-red-300 text-sm">Remove</button>
						)}
					</div>
				))}
			</div>
			{showModal && (user.role === "teacher" || user.role === "admin") && (
				<div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 px-4">
					<div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-sm shadow-2xl">
						<div className="flex justify-between items-center mb-4">
							<h3 className="text-xl font-bold">Add timetable slot</h3>
							<button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white"><FaTimes /></button>
						</div>
						<form onSubmit={handleCreate} className="space-y-3">
							<div>
								<label className="text-sm text-slate-300 mb-1 block">Subject</label>
								<select value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} required className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm">
									<option value="">Select</option>
									{subjects.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
								</select>
							</div>
							<div>
								<label className="text-sm text-slate-300 mb-1 block">Day</label>
								<select value={form.dayOfWeek} onChange={(e) => setForm({ ...form, dayOfWeek: e.target.value })} className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm">
									{days.map((d, i) => <option key={i} value={i}>{d}</option>)}
								</select>
							</div>
							<div className="grid grid-cols-2 gap-3">
								<div>
									<label className="text-sm text-slate-300 mb-1 block">Start</label>
									<input type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm" />
								</div>
								<div>
									<label className="text-sm text-slate-300 mb-1 block">End</label>
									<input type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm" />
								</div>
							</div>
							<div>
								<label className="text-sm text-slate-300 mb-1 block">Room (optional)</label>
								<input value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value })} placeholder="Room" className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm" />
							</div>
							<div className="flex gap-3 pt-2">
								<button type="submit" className="flex-1 bg-blue-500 hover:bg-blue-600 py-2 rounded-lg text-sm font-medium">Add</button>
								<button type="button" onClick={() => setShowModal(false)} className="flex-1 bg-slate-700 hover:bg-slate-600 py-2 rounded-lg text-sm">Cancel</button>
							</div>
						</form>
					</div>
				</div>
			)}
		</div>
	);
};

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** SESSIONS (teacher/admin) */
const SessionsSection: React.FC<{ user: any }> = ({ user }) => {
	const navigate = useNavigate();
	const [sessions, setSessions] = useState<Session[]>([]);
	const [subjects, setSubjects] = useState<Subject[]>([]);
	const [timetableSlots, setTimetableSlots] = useState<TimetableSlot[]>([]);
	const [loading, setLoading] = useState(true);
	const [showModal, setShowModal] = useState(false);
	const [sessionModalMode, setSessionModalMode] = useState<"timetable" | "extra">("timetable");
	const [form, setForm] = useState({ subject: "", date: new Date().toISOString().split("T")[0], startTime: "09:00", endTime: "10:00", room: "" });
	const [timetableDate, setTimetableDate] = useState(new Date().toISOString().split("T")[0]);
	const [selectedSlotId, setSelectedSlotId] = useState<string>("");

	const load = useCallback(async () => {
		const h = authHeader();
		try {
			const endpoint = user.role === "admin" ? `${API}/sessions/today` : `${API}/sessions/my-sessions`;
			const [sessRes, subRes] = await Promise.all([
				axios.get(endpoint, { headers: h }),
				user.role === "teacher" ? axios.get(`${API}/subjects/my-subjects`, { headers: h }) : Promise.resolve({ data: { data: [] } }),
			]);
			setSessions(sessRes.data.data || []);
			setSubjects(subRes.data.data || []);
		} catch { toast.error("Failed to load sessions"); }
		finally { setLoading(false); }
	}, [user.role]);

	useEffect(() => { load(); }, [load]);

	useEffect(() => {
		if (showModal && user.role === "teacher") {
			axios.get(`${API}/timetable/my`, { headers: authHeader() })
				.then((r) => setTimetableSlots(r.data.data || []))
				.catch(() => setTimetableSlots([]));
		}
	}, [showModal, user.role]);

	const handleCreateFromTimetable = async (e: React.FormEvent) => {
		e.preventDefault();
		const slot = timetableSlots.find((t) => t._id === selectedSlotId);
		if (!slot || !slot.subject) {
			toast.error("Select a timetable slot");
			return;
		}
		const subjectId = (slot.subject as { _id?: string })._id;
		if (!subjectId) {
			toast.error("Invalid slot");
			return;
		}
		try {
			await axios.post(`${API}/sessions`, {
				subject: subjectId,
				date: timetableDate,
				startTime: slot.startTime,
				endTime: slot.endTime,
				room: slot.room || undefined,
				sessionType: "timetable",
			}, { headers: authHeader() });
			toast.success("Session scheduled from timetable!");
			setShowModal(false);
			setSelectedSlotId("");
			load();
		} catch (e: any) { toast.error(e.response?.data?.message || "Failed to create session"); }
	};

	const handleCreateExtra = async (e: React.FormEvent) => {
		e.preventDefault();
		try {
			await axios.post(`${API}/sessions`, {
				...form,
				room: form.room || undefined,
				sessionType: "extra",
			}, { headers: authHeader() });
			toast.success("Extra / adjustment session scheduled!");
			setShowModal(false);
			setForm({ subject: "", date: new Date().toISOString().split("T")[0], startTime: "09:00", endTime: "10:00", room: "" });
			load();
		} catch (e: any) { toast.error(e.response?.data?.message || "Failed to create session"); }
	};

	const handleStart = async (id: string) => {
		try {
			await axios.put(`${API}/sessions/${id}/start`, {}, { headers: authHeader() });
			navigate(`/attendance/${id}`);
		} catch (e: any) { toast.error(e.response?.data?.message || "Failed to start session"); }
	};

	const handleEnd = async (id: string) => {
		try {
			await axios.put(`${API}/sessions/${id}/end`, {}, { headers: authHeader() });
			toast.success("Session closed.");
			load();
		} catch (e: any) { toast.error(e.response?.data?.message || "Failed to close session"); }
	};

	if (loading) return <div className="text-slate-400 text-center py-10">Loading sessions...</div>;

	return (
		<div>
			<div className="flex justify-between items-center mb-6">
				<h2 className="text-2xl font-bold">Sessions</h2>
				{user.role === "teacher" && (
					<button onClick={() => setShowModal(true)} className="flex items-center gap-2 bg-blue-500 hover:bg-blue-600 px-4 py-2 rounded-lg text-sm font-medium">
						<FaPlus /> Schedule
					</button>
				)}
			</div>

			<div className="space-y-3">
				{sessions.map((s) => (
					<div key={s._id} className="bg-slate-800 border border-slate-700 rounded-xl p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
						<div>
							<h3 className="font-semibold">{s.subject?.name ?? "—"}</h3>
							<p className="text-slate-400 text-sm">{s.date?.split("T")[0]} • {s.startTime} – {s.endTime}</p>
						</div>
						<div className="flex items-center gap-3 flex-wrap">
							{s.sessionType && (
								<span className={`text-xs px-2 py-1 rounded font-medium ${s.sessionType === "timetable" ? "bg-blue-500/20 text-blue-400" : "bg-amber-500/20 text-amber-400"}`}>
									{s.sessionType === "timetable" ? "Timetable" : "Extra"}
								</span>
							)}
							<span className={`text-xs px-3 py-1 rounded-full font-medium ${s.status === "ongoing" ? "bg-green-500/20 text-green-400" : s.status === "completed" ? "bg-slate-600 text-slate-400" : "bg-blue-500/20 text-blue-400"}`}>{s.status}</span>
							{s.status === "scheduled" && user.role === "teacher" && (
								<button onClick={() => handleStart(s._id)} className="text-sm bg-green-500 hover:bg-green-600 px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-medium">
									<FaCamera className="text-xs" /> Start
								</button>
							)}
							{s.status === "ongoing" && user.role === "teacher" && (
								<>
									<button onClick={() => navigate(`/attendance/${s._id}`)} className="text-sm bg-yellow-500 hover:bg-yellow-600 px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-medium">
										<FaCamera className="text-xs" /> Continue
									</button>
									<button onClick={() => handleEnd(s._id)} className="text-sm bg-slate-600 hover:bg-slate-500 px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-medium">
										<FaTimesCircle className="text-xs" /> Close session
									</button>
								</>
							)}
						</div>
					</div>
				))}
				{sessions.length === 0 && <p className="text-slate-500 text-center py-8">No sessions found.</p>}
			</div>

			{showModal && (
				<div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 px-4">
					<div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-md shadow-2xl max-h-[90vh] overflow-y-auto">
						<div className="flex justify-between items-center mb-5">
							<h3 className="text-xl font-bold">Schedule Session</h3>
							<button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-white"><FaTimes /></button>
						</div>
						{/* Mode: From timetable vs Extra / Adjustment */}
						<div className="flex gap-2 mb-5 p-1 bg-slate-700/50 rounded-lg">
							<button
								type="button"
								onClick={() => setSessionModalMode("timetable")}
								className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${sessionModalMode === "timetable" ? "bg-blue-500 text-white" : "text-slate-400 hover:text-white"}`}
							>
								From timetable
							</button>
							<button
								type="button"
								onClick={() => setSessionModalMode("extra")}
								className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${sessionModalMode === "extra" ? "bg-amber-500 text-white" : "text-slate-400 hover:text-white"}`}
							>
								Extra / Adjustment
							</button>
						</div>

						{sessionModalMode === "timetable" ? (
							<form onSubmit={handleCreateFromTimetable} className="space-y-3">
								<div>
									<label className="text-sm text-slate-300 mb-1 block">Timetable slot</label>
									<div className="space-y-2 max-h-48 overflow-y-auto border border-slate-600 rounded-lg p-2 bg-slate-900/50">
										{timetableSlots.length === 0 ? (
											<p className="text-slate-500 text-sm py-2 text-center">No timetable slots. Add slots in the Timetable section first.</p>
										) : (
											timetableSlots.map((slot) => {
												const sub = slot.subject as { name?: string; code?: string };
												const dayName = DAY_NAMES[slot.dayOfWeek] ?? "";
												const isSelected = selectedSlotId === slot._id;
												return (
													<button
														key={slot._id}
														type="button"
														onClick={() => setSelectedSlotId(slot._id)}
														className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors ${isSelected ? "bg-blue-500/30 border border-blue-500" : "bg-slate-700/50 border border-transparent hover:bg-slate-700"}`}
													>
														<span className="font-medium">{sub?.name ?? ""} ({sub?.code ?? ""})</span>
														<span className="text-slate-400 block text-xs">{dayName} • {slot.startTime} – {slot.endTime}{slot.room ? ` • ${slot.room}` : ""}</span>
													</button>
												);
											})
										)}
									</div>
								</div>
								<div>
									<label className="text-sm text-slate-300 mb-1 block">Date for this session</label>
									<input type="date" value={timetableDate} onChange={(e) => setTimetableDate(e.target.value)} required className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm focus:border-blue-500 focus:outline-none" />
								</div>
								<div className="flex gap-3 pt-2">
									<button type="submit" disabled={!selectedSlotId || timetableSlots.length === 0} className="flex-1 bg-blue-500 hover:bg-blue-600 disabled:opacity-50 py-2 rounded-lg text-sm font-medium">Schedule</button>
									<button type="button" onClick={() => setShowModal(false)} className="flex-1 bg-slate-700 hover:bg-slate-600 py-2 rounded-lg text-sm">Cancel</button>
								</div>
							</form>
						) : (
							<form onSubmit={handleCreateExtra} className="space-y-3">
								<div>
									<label className="text-sm text-slate-300 mb-1 block">Subject</label>
									<select value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} required className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm focus:border-blue-500 focus:outline-none">
										<option value="">Select subject</option>
										{subjects.map((s) => <option key={s._id} value={s._id}>{s.name} ({s.code})</option>)}
									</select>
								</div>
								<div>
									<label className="text-sm text-slate-300 mb-1 block">Date</label>
									<input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm focus:border-blue-500 focus:outline-none" />
								</div>
								<div className="grid grid-cols-2 gap-3">
									<div>
										<label className="text-sm text-slate-300 mb-1 block">Start</label>
										<input type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} required className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm focus:border-blue-500 focus:outline-none" />
									</div>
									<div>
										<label className="text-sm text-slate-300 mb-1 block">End</label>
										<input type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} required className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm focus:border-blue-500 focus:outline-none" />
									</div>
								</div>
								<div>
									<label className="text-sm text-slate-300 mb-1 block">Room (optional)</label>
									<input type="text" value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value })} placeholder="e.g. Room 101" className="w-full bg-slate-700 border border-slate-600 rounded-lg px-3 py-2 text-white text-sm focus:border-blue-500 focus:outline-none" />
								</div>
								<div className="flex gap-3 pt-2">
									<button type="submit" className="flex-1 bg-amber-500 hover:bg-amber-600 py-2 rounded-lg text-sm font-medium">Schedule extra</button>
									<button type="button" onClick={() => setShowModal(false)} className="flex-1 bg-slate-700 hover:bg-slate-600 py-2 rounded-lg text-sm">Cancel</button>
								</div>
							</form>
						)}
					</div>
				</div>
			)}
		</div>
	);
};

/** STUDENT ATTENDANCE (teacher / admin): search students, view attendance course-wise */
interface StudentAttendanceRecord {
	_id: string;
	subject?: { _id?: string; name: string; code?: string };
	session?: { date?: string; startTime?: string };
	timestamp: string;
	confidence?: number;
	status?: string;
}
const StudentAttendanceSection: React.FC = () => {
	const [students, setStudents] = useState<Student[]>([]);
	const [searchQuery, setSearchQuery] = useState("");
	const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
	const [attendance, setAttendance] = useState<StudentAttendanceRecord[]>([]);
	const [loadingStudents, setLoadingStudents] = useState(true);
	const [loadingAttendance, setLoadingAttendance] = useState(false);

	useEffect(() => {
		axios.get(`${API}/students`, { headers: authHeader() })
			.then((r) => setStudents(r.data.data || []))
			.catch(() => toast.error("Failed to load students"))
			.finally(() => setLoadingStudents(false));
	}, []);

	useEffect(() => {
		if (!selectedStudent?._id) {
			setAttendance([]);
			return;
		}
		setLoadingAttendance(true);
		axios.get(`${API}/attendance/student/${selectedStudent._id}`, { headers: authHeader() })
			.then((r) => setAttendance(r.data.data || []))
			.catch(() => {
				toast.error("Failed to load attendance");
				setAttendance([]);
			})
			.finally(() => setLoadingAttendance(false));
	}, [selectedStudent?._id]);

	const filteredStudents = students.filter((s) => {
		const q = searchQuery.trim().toLowerCase();
		if (!q) return true;
		return (s.name?.toLowerCase() || "").includes(q) || (s.rollNumber?.toLowerCase() || "").includes(q) || (s.email?.toLowerCase() || "").includes(q);
	});

	// Group attendance by subject (course-wise)
	const bySubject = attendance.reduce<Record<string, StudentAttendanceRecord[]>>((acc, r) => {
		const key = r.subject?._id ?? r.subject?.name ?? "_none_";
		if (!acc[key]) acc[key] = [];
		acc[key].push(r);
		return acc;
	}, {});
	const subjectNames = Object.keys(bySubject);
	// Sort records within each subject by timestamp desc
	subjectNames.forEach((k) => bySubject[k].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()));

	return (
		<div>
			<h2 className="text-2xl font-bold mb-6">Student Attendance</h2>
			<p className="text-slate-400 text-sm mb-6">Search for a student and view their attendance course-wise (for courses they are enrolled in).</p>

			<div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
				{/* Left: student list with search */}
				<div className="lg:col-span-1 bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
					<div className="p-3 border-b border-slate-700">
						<div className="relative">
							<FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm" />
							<input
								type="text"
								placeholder="Search by name, roll no, email..."
								value={searchQuery}
								onChange={(e) => setSearchQuery(e.target.value)}
								className="w-full bg-slate-900 border border-slate-600 rounded-lg pl-9 pr-3 py-2 text-white text-sm focus:border-blue-500 focus:outline-none"
							/>
						</div>
					</div>
					<div className="max-h-[400px] overflow-y-auto">
						{loadingStudents ? (
							<p className="text-slate-500 text-center py-6 text-sm">Loading students...</p>
						) : filteredStudents.length === 0 ? (
							<p className="text-slate-500 text-center py-6 text-sm">No students match your search.</p>
						) : (
							filteredStudents.map((s) => (
								<button
									key={s._id}
									type="button"
									onClick={() =>
										setSelectedStudent((cur) => (cur?._id === s._id ? null : s))
									}
									className={`w-full text-left px-4 py-3 border-b border-slate-700/50 hover:bg-slate-700/50 transition-colors flex items-center gap-3 ${selectedStudent?._id === s._id ? "bg-blue-500/20 border-l-4 border-l-blue-500" : ""}`}
								>
									<div className="w-10 h-10 rounded-full bg-slate-700 overflow-hidden shrink-0 flex items-center justify-center">
										{s.photo ? (
											<img src={s.photo} alt="" className="w-full h-full object-cover" />
										) : (
											<span className="text-slate-500 text-xs">—</span>
										)}
									</div>
									<div className="min-w-0 flex-1">
										<p className="font-medium text-white truncate">{s.name}</p>
										<p className="text-slate-400 text-xs">Roll: {s.rollNumber || "—"} {s.email ? ` • ${s.email}` : ""}</p>
									</div>
								</button>
							))
						)}
					</div>
				</div>

				{/* Right: attendance by course */}
				<div className="lg:col-span-2 bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
					{!selectedStudent ? (
						<div className="p-12 text-center text-slate-500">
							<FaClipboardList className="mx-auto text-4xl mb-3 opacity-50" />
							<p>Select a student from the list to view their attendance by course.</p>
						</div>
					) : loadingAttendance ? (
						<div className="p-12 text-center text-slate-400">Loading attendance...</div>
					) : (
						<div className="p-4">
							<div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between mb-6">
								<div className="flex flex-col sm:flex-row sm:items-center gap-4">
									{selectedStudent.photo ? (
										<img
											src={selectedStudent.photo}
											alt=""
											className="w-20 h-20 rounded-xl object-cover border border-slate-600 shrink-0"
										/>
									) : null}
									<div>
										<h3 className="font-semibold text-lg mb-1">{selectedStudent.name}</h3>
										<p className="text-slate-400 text-sm">Roll: {selectedStudent.rollNumber || "—"}</p>
									</div>
								</div>
								<button
									type="button"
									onClick={() => setSelectedStudent(null)}
									className="inline-flex items-center justify-center gap-2 self-start rounded-lg border border-slate-600 bg-slate-700/50 px-3 py-2 text-sm text-slate-200 hover:bg-slate-600 hover:text-white transition-colors"
								>
									<FaTimes /> Clear selection
								</button>
							</div>
							{subjectNames.length === 0 ? (
								<p className="text-slate-500 text-sm">No attendance records yet for this student.</p>
							) : (
								<div className="space-y-6">
									{subjectNames.map((key) => {
										const records = bySubject[key];
										const subName = (key === "_none_" ? "Other" : records[0]?.subject?.name) ?? "Other";
										const subCode = records[0]?.subject?.code;
										return (
											<div key={key} className="border border-slate-700 rounded-lg overflow-hidden">
												<div className="bg-slate-700/50 px-4 py-2 flex justify-between items-center">
													<span className="font-medium">{subName} {subCode ? `(${subCode})` : ""}</span>
													<span className="text-slate-400 text-sm">{records.length} session{records.length !== 1 ? "s" : ""} attended</span>
												</div>
												<ul className="divide-y divide-slate-700/50">
													{records.map((r) => (
														<li key={r._id} className="px-4 py-2 flex justify-between items-center text-sm">
															<span className="text-slate-300">
																{r.session?.date ? new Date(r.session.date).toLocaleDateString() : r.timestamp ? new Date(r.timestamp).toLocaleDateString() : "—"}
																{r.session?.startTime ? ` • ${r.session.startTime}` : ""}
															</span>
															{r.confidence != null && <span className="text-slate-500">{r.confidence <= 1 ? Math.round(r.confidence * 100) : Math.round(r.confidence)}%</span>}
														</li>
													))}
												</ul>
											</div>
										);
									})}
								</div>
							)}
						</div>
					)}
				</div>
			</div>
		</div>
	);
};

/** REPORTS (teacher / admin) */
interface ReportRecord {
	_id: string;
	student?: { name?: string; rollNumber?: string; email?: string };
	name?: string;
	studentId?: string;
	subject?: { name: string; code: string };
	session?: { date?: string; startTime?: string; endTime?: string };
	timestamp: string;
	confidence: number;
}
const ReportsSection: React.FC = () => {
	const [subjects, setSubjects] = useState<Subject[]>([]);
	const [startDate, setStartDate] = useState(() => {
		const d = new Date();
		d.setDate(d.getDate() - 30);
		return d.toISOString().slice(0, 10);
	});
	const [endDate, setEndDate] = useState(() => new Date().toISOString().slice(0, 10));
	const [subjectId, setSubjectId] = useState<string>("");
	const [report, setReport] = useState<{ list: ReportRecord[]; summary: { totalRecords: number; uniqueStudents: number } } | null>(null);
	const [loading, setLoading] = useState(false);
	const [reportSearch, setReportSearch] = useState("");
	const [reportPage, setReportPage] = useState(1);
	const reportPageSize = 15;

	useEffect(() => {
		axios.get(`${API}/subjects/my-subjects`, { headers: authHeader() })
			.then((r) => setSubjects(r.data.data || []))
			.catch(() => {});
	}, []);

	const loadReport = useCallback(() => {
		setLoading(true);
		const params = new URLSearchParams({ startDate, endDate });
		if (subjectId) params.set("subjectId", subjectId);
		axios.get(`${API}/attendance/report?${params}`, { headers: authHeader() })
			.then((r) => setReport(r.data.data || { list: [], summary: { totalRecords: 0, uniqueStudents: 0 } }))
			.catch(() => toast.error("Failed to load report"))
			.finally(() => setLoading(false));
	}, [startDate, endDate, subjectId]);

	const reportChartData = useMemo(() => {
		if (!report?.list?.length) return [];
		const m = new Map<string, number>();
		for (const r of report.list) {
			const k = r.subject?.name ?? "Unknown";
			m.set(k, (m.get(k) || 0) + 1);
		}
		return [...m.entries()]
			.map(([name, count]) => ({ name: name.length > 24 ? `${name.slice(0, 22)}…` : name, count }))
			.sort((a, b) => b.count - a.count)
			.slice(0, 16);
	}, [report]);

	const reportDailyTrend = useMemo(() => {
		if (!report?.list?.length) return [] as { label: string; count: number; date: string }[];
		const m = new Map<string, number>();
		for (const r of report.list) {
			if (!r.timestamp) continue;
			const k = new Date(r.timestamp).toISOString().slice(0, 10);
			m.set(k, (m.get(k) || 0) + 1);
		}
		return [...m.entries()]
			.sort((a, b) => a[0].localeCompare(b[0]))
			.map(([date, count]) => ({
				date,
				count,
				label: new Date(`${date}T12:00:00.000Z`).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
			}));
	}, [report]);

	const reportConfidenceBuckets = useMemo(() => {
		if (!report?.list?.length) return [] as { range: string; count: number }[];
		let b0 = 0;
		let b1 = 0;
		let b2 = 0;
		let b3 = 0;
		for (const r of report.list) {
			const raw = r.confidence;
			if (raw == null) continue;
			const c = Number(raw) <= 1 ? Number(raw) * 100 : Number(raw);
			if (c < 50) b0 += 1;
			else if (c < 70) b1 += 1;
			else if (c < 90) b2 += 1;
			else b3 += 1;
		}
		return [
			{ range: "< 50%", count: b0 },
			{ range: "50–70%", count: b1 },
			{ range: "70–90%", count: b2 },
			{ range: "≥ 90%", count: b3 },
		];
	}, [report]);

	const reportSubjectPie = useMemo(() => {
		if (!reportChartData.length) return [] as { name: string; value: number }[];
		return reportChartData.slice(0, 8).map((d) => ({ name: d.name, value: d.count }));
	}, [reportChartData]);

	const filteredReportRows = useMemo(() => {
		if (!report?.list) return [];
		const q = reportSearch.trim().toLowerCase();
		if (!q) return report.list;
		return report.list.filter((r) => {
			const studentName = (r.student as any)?.name ?? r.name ?? "";
			const rollNo = String((r.student as any)?.rollNumber ?? r.studentId ?? "");
			const sub = r.subject?.name ?? "";
			return `${studentName} ${rollNo} ${sub}`.toLowerCase().includes(q);
		});
	}, [report, reportSearch]);

	const reportTotalPages = Math.max(1, Math.ceil(filteredReportRows.length / reportPageSize));
	const paginatedReportRows = useMemo(() => {
		const start = (reportPage - 1) * reportPageSize;
		return filteredReportRows.slice(start, start + reportPageSize);
	}, [filteredReportRows, reportPage, reportPageSize]);

	useEffect(() => {
		setReportPage(1);
	}, [reportSearch, report?.list?.length, startDate, endDate, subjectId]);

	useEffect(() => {
		if (reportPage > reportTotalPages) setReportPage(reportTotalPages);
	}, [reportPage, reportTotalPages]);

	const exportCsv = () => {
		if (!report?.list?.length) {
			toast.info("No data to export");
			return;
		}
		const headers = ["Date", "Time", "Student", "Roll No", "Subject", "Session", "Confidence %"];
		const rows = report.list.map((r) => {
			const d = r.timestamp ? new Date(r.timestamp) : null;
			const studentName = (r.student as any)?.name ?? r.name ?? "—";
			const rollNo = (r.student as any)?.rollNumber ?? r.studentId ?? "—";
			const sub = r.subject?.name ?? "—";
			const sessionStr = r.session ? `${r.session.date ?? ""} ${r.session.startTime ?? ""}`.trim() || "—" : "—";
			const conf = r.confidence != null ? Math.round(Number(r.confidence) * 100) : "—";
			return [
				d ? d.toLocaleDateString() : "—",
				d ? d.toLocaleTimeString() : "—",
				studentName,
				rollNo,
				sub,
				sessionStr,
				conf,
			];
		});
		const csv = [headers.join(","), ...rows.map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))].join("\n");
		const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = `attendance-report-${startDate}-to-${endDate}.csv`;
		a.click();
		URL.revokeObjectURL(url);
		toast.success("Report exported");
	};

	return (
		<div className="space-y-6">
			<div>
				<h2 className="text-2xl font-bold tracking-tight text-white">Reports</h2>
				<p className="mt-1 text-sm text-slate-500">Visual summaries and detailed rows for the selected range.</p>
			</div>
			<div className="rounded-2xl border border-slate-700/80 bg-slate-900/30 p-5 backdrop-blur-sm">
				<p className="mb-4 text-sm text-slate-400">View attendance records by date range and optionally by subject.</p>
				<div className="flex flex-wrap items-end gap-4">
					<div>
						<label className="block text-slate-400 text-xs mb-1">From</label>
						<input
							type="date"
							value={startDate}
							onChange={(e) => setStartDate(e.target.value)}
							className="bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-white"
						/>
					</div>
					<div>
						<label className="block text-slate-400 text-xs mb-1">To</label>
						<input
							type="date"
							value={endDate}
							onChange={(e) => setEndDate(e.target.value)}
							className="bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-white"
						/>
					</div>
					<div className="min-w-[200px]">
						<label className="block text-slate-400 text-xs mb-1">Subject (optional)</label>
						<select
							value={subjectId}
							onChange={(e) => setSubjectId(e.target.value)}
							className="w-full bg-slate-900 border border-slate-600 rounded-lg px-3 py-2 text-white"
						>
							<option value="">All subjects</option>
							{subjects.map((s) => (
								<option key={s._id} value={s._id}>{s.name} ({s.code})</option>
							))}
						</select>
					</div>
					<button
						onClick={loadReport}
						disabled={loading}
						className="bg-blue-500 hover:bg-blue-600 disabled:opacity-50 px-4 py-2 rounded-lg font-medium flex items-center gap-2"
					>
						{loading ? "Loading…" : "Generate report"}
					</button>
				</div>
			</div>

			{report && (
				<>
					<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
						<div className="rounded-2xl border border-slate-700/80 bg-slate-900/40 p-4 ring-1 ring-sky-500/20">
							<p className="text-xs font-medium uppercase tracking-wide text-slate-500">Total records</p>
							<p className="mt-1 text-2xl font-bold tabular-nums text-sky-300">{report.summary?.totalRecords ?? report.list?.length ?? 0}</p>
						</div>
						<div className="rounded-2xl border border-slate-700/80 bg-slate-900/40 p-4 ring-1 ring-emerald-500/20">
							<p className="text-xs font-medium uppercase tracking-wide text-slate-500">Unique students</p>
							<p className="mt-1 text-2xl font-bold tabular-nums text-emerald-300">{report.summary?.uniqueStudents ?? 0}</p>
						</div>
						<div className="rounded-2xl border border-slate-700/80 bg-slate-900/40 p-4 ring-1 ring-violet-500/20">
							<p className="text-xs font-medium uppercase tracking-wide text-slate-500">Subjects (chart)</p>
							<p className="mt-1 text-2xl font-bold tabular-nums text-violet-300">{reportChartData.length}</p>
						</div>
						<div className="rounded-2xl border border-slate-700/80 bg-slate-900/40 p-4 ring-1 ring-amber-500/20">
							<p className="text-xs font-medium uppercase tracking-wide text-slate-500">Days in range</p>
							<p className="mt-1 text-2xl font-bold tabular-nums text-amber-300">{reportDailyTrend.length}</p>
						</div>
					</div>
					<div className="grid gap-6 lg:grid-cols-2">
						{reportDailyTrend.length > 0 && (
							<ChartPanel
								title="Records per day"
								subtitle="Attendance marks across the selected period"
								icon={<FaChartLine className="text-lg" />}
							>
								<div className="h-[260px] w-full">
									<ResponsiveContainer width="100%" height="100%">
										<LineChart data={reportDailyTrend} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
											<CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
											<XAxis dataKey="label" tick={{ fill: "#94a3b8", fontSize: 10 }} tickLine={false} axisLine={{ stroke: "#475569" }} />
											<YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} allowDecimals={false} tickLine={false} axisLine={false} />
											<Tooltip content={<ChartTooltip />} contentStyle={chartTooltipStyle} />
											<Line
												type="monotone"
												dataKey="count"
												name="Records"
												stroke="#38bdf8"
												strokeWidth={2.5}
												dot={{ r: 3, fill: "#0ea5e9" }}
												activeDot={{ r: 5 }}
											/>
										</LineChart>
									</ResponsiveContainer>
								</div>
							</ChartPanel>
						)}
						{reportConfidenceBuckets.some((b) => b.count > 0) && (
							<ChartPanel
								title="Match confidence"
								subtitle="Face match strength distribution"
								icon={<FaPercentage className="text-lg" />}
							>
								<div className="h-[260px] w-full">
									<ResponsiveContainer width="100%" height="100%">
										<BarChart data={reportConfidenceBuckets} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
											<CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
											<XAxis dataKey="range" tick={{ fill: "#94a3b8", fontSize: 11 }} />
											<YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} allowDecimals={false} />
											<Tooltip content={<ChartTooltip />} contentStyle={chartTooltipStyle} />
											<Bar dataKey="count" name="Records" fill="#a78bfa" radius={[8, 8, 0, 0]} />
										</BarChart>
									</ResponsiveContainer>
								</div>
							</ChartPanel>
						)}
					</div>
					<div className="grid gap-6 lg:grid-cols-2">
						{reportChartData.length > 0 && (
							<ChartPanel title="Records by subject" subtitle="Top subjects in this report" icon={<FaChartBar className="text-lg" />}>
								<div className="h-[300px] w-full">
									<ResponsiveContainer width="100%" height="100%">
										<BarChart data={reportChartData} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 8 }}>
											<CartesianGrid strokeDasharray="3 3" stroke="#334155" horizontal={false} />
											<XAxis type="number" tick={{ fill: "#94a3b8", fontSize: 11 }} allowDecimals={false} />
											<YAxis type="category" dataKey="name" width={118} tick={{ fill: "#94a3b8", fontSize: 10 }} />
											<Tooltip content={<ChartTooltip />} contentStyle={chartTooltipStyle} />
											<Bar dataKey="count" name="Records" fill="#34d399" radius={[0, 6, 6, 0]} />
										</BarChart>
									</ResponsiveContainer>
								</div>
							</ChartPanel>
						)}
						{reportSubjectPie.length > 0 && (
							<ChartPanel title="Subject mix" subtitle="Share of records (top subjects)" icon={<FaLayerGroup className="text-lg" />}>
								<div className="h-[300px] w-full">
									<ResponsiveContainer width="100%" height="100%">
										<PieChart>
											<Pie
												data={reportSubjectPie}
												dataKey="value"
												nameKey="name"
												cx="50%"
												cy="50%"
												innerRadius={58}
												outerRadius={96}
												paddingAngle={2}
												stroke="rgba(15,23,42,0.95)"
												strokeWidth={2}
												label={({ name, percent }) => `${name.length > 14 ? `${name.slice(0, 12)}…` : name} ${(percent * 100).toFixed(0)}%`}
											>
												{reportSubjectPie.map((_, i) => (
													<Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
												))}
											</Pie>
											<Tooltip content={<ChartTooltip />} contentStyle={chartTooltipStyle} />
											<Legend wrapperStyle={{ fontSize: "10px" }} />
										</PieChart>
									</ResponsiveContainer>
								</div>
							</ChartPanel>
						)}
					</div>
					<div className="flex flex-col sm:flex-row justify-between gap-3 mb-3">
						<div className="relative flex-1 max-w-md">
							<FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm" />
							<input
								type="search"
								placeholder="Filter table by student, roll, subject..."
								value={reportSearch}
								onChange={(e) => setReportSearch(e.target.value)}
								className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-10 pr-4 py-2 text-white text-sm focus:border-blue-500 focus:outline-none"
							/>
						</div>
						<button
							onClick={exportCsv}
							className="flex items-center justify-center gap-2 bg-slate-700 hover:bg-slate-600 px-4 py-2 rounded-lg text-sm font-medium"
						>
							<FaDownload /> Export CSV
						</button>
					</div>
					<div className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
						<div className="overflow-x-auto max-h-[60vh] overflow-y-auto">
							<table className="w-full text-sm">
								<thead className="bg-slate-700/50 sticky top-0">
									<tr>
										<th className="text-left py-3 px-4 text-slate-300 font-medium">Date</th>
										<th className="text-left py-3 px-4 text-slate-300 font-medium">Time</th>
										<th className="text-left py-3 px-4 text-slate-300 font-medium">Student</th>
										<th className="text-left py-3 px-4 text-slate-300 font-medium">Roll No</th>
										<th className="text-left py-3 px-4 text-slate-300 font-medium">Subject</th>
										<th className="text-left py-3 px-4 text-slate-300 font-medium">Session</th>
										<th className="text-right py-3 px-4 text-slate-300 font-medium">Confidence</th>
									</tr>
								</thead>
								<tbody>
									{paginatedReportRows.map((r) => {
										const d = r.timestamp ? new Date(r.timestamp) : null;
										const studentName = (r.student as any)?.name ?? r.name ?? "—";
										const rollNo = (r.student as any)?.rollNumber ?? r.studentId ?? "—";
										const sub = r.subject?.name ?? "—";
										const sessionStr = r.session ? `${r.session.date ?? ""} ${r.session.startTime ?? ""}`.trim() || "—" : "—";
										const conf = r.confidence != null ? `${Math.round(Number(r.confidence) * 100)}%` : "—";
										return (
											<tr key={r._id} className="border-t border-slate-700/50">
												<td className="py-3 px-4 text-slate-300">{d ? d.toLocaleDateString() : "—"}</td>
												<td className="py-3 px-4 text-slate-300">{d ? d.toLocaleTimeString() : "—"}</td>
												<td className="py-3 px-4">{studentName}</td>
												<td className="py-3 px-4 text-slate-400">{rollNo}</td>
												<td className="py-3 px-4 text-slate-400">{sub}</td>
												<td className="py-3 px-4 text-slate-400">{sessionStr}</td>
												<td className="py-3 px-4 text-right text-slate-400">{conf}</td>
											</tr>
										);
									})}
									{filteredReportRows.length === 0 && (
										<tr><td colSpan={7} className="text-center text-slate-500 py-8">{!report.list?.length ? "No records in this range." : "No rows match your filter."}</td></tr>
									)}
								</tbody>
							</table>
						</div>
					</div>
					{filteredReportRows.length > 0 && (
						<div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-4 text-sm text-slate-400">
							<p>
								Showing {(reportPage - 1) * reportPageSize + 1}–{Math.min(reportPage * reportPageSize, filteredReportRows.length)} of {filteredReportRows.length}
								{filteredReportRows.length !== (report.list?.length ?? 0) && ` (filtered from ${report.list?.length ?? 0})`}
							</p>
							<div className="flex items-center gap-2">
								<button
									type="button"
									disabled={reportPage <= 1}
									onClick={() => setReportPage((p) => Math.max(1, p - 1))}
									className="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 disabled:opacity-40 disabled:cursor-not-allowed"
								>
									Previous
								</button>
								<span className="text-slate-300">
									Page {reportPage} / {reportTotalPages}
								</span>
								<button
									type="button"
									disabled={reportPage >= reportTotalPages}
									onClick={() => setReportPage((p) => Math.min(reportTotalPages, p + 1))}
									className="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 disabled:opacity-40 disabled:cursor-not-allowed"
								>
									Next
								</button>
							</div>
						</div>
					)}
				</>
			)}
		</div>
	);
};

/** MY ATTENDANCE (student) */
const MyAttendanceSection: React.FC<{ user: any }> = ({ user }) => {
	const [records, setRecords] = useState<AttendanceRecord[]>([]);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		if (!user?._id) {
			setLoading(false);
			return;
		}
		axios.get(`${API}/attendance/student/${user._id}`, { headers: authHeader() })
			.then((r) => setRecords(r.data.data || []))
			.catch(() => toast.error("Failed to load attendance"))
			.finally(() => setLoading(false));
	}, [user?._id]);

	const attended = records.filter((r) => r.status === "present").length;
	const pct = records.length ? Math.round((attended / records.length) * 100) : 0;

	if (loading) return <div className="text-slate-400 text-center py-10">Loading attendance...</div>;

	return (
		<div>
			<h2 className="text-2xl font-bold mb-6">My Attendance</h2>
			<div className="grid grid-cols-3 gap-4 mb-6">
				<div className="bg-slate-800 border border-slate-700 rounded-xl p-4 text-center">
					<p className="text-slate-400 text-xs mb-1">Total</p>
					<p className="text-3xl font-bold">{records.length}</p>
				</div>
				<div className="bg-green-500/10 border border-slate-700 rounded-xl p-4 text-center">
					<p className="text-slate-400 text-xs mb-1">Present</p>
					<p className="text-3xl font-bold text-green-400">{attended}</p>
				</div>
				<div className={`${pct >= 75 ? "bg-green-500/10" : "bg-red-500/10"} border border-slate-700 rounded-xl p-4 text-center`}>
					<p className="text-slate-400 text-xs mb-1">Percentage</p>
					<p className={`text-3xl font-bold ${pct >= 75 ? "text-green-400" : "text-red-400"}`}>{pct}%</p>
				</div>
			</div>
			<div className="bg-slate-800 border border-slate-700 rounded-xl overflow-hidden">
				<table className="w-full text-sm">
					<thead className="bg-slate-700/50">
						<tr>
							<th className="text-left py-3 px-4 text-slate-300 font-medium">Subject</th>
							<th className="text-left py-3 px-4 text-slate-300 font-medium hidden md:table-cell">Date</th>
							<th className="text-center py-3 px-4 text-slate-300 font-medium">Status</th>
							<th className="text-center py-3 px-4 text-slate-300 font-medium hidden lg:table-cell">Confidence</th>
						</tr>
					</thead>
					<tbody>
						{records.map((r) => {
							const dateStr = r.session?.date ? new Date(r.session.date).toLocaleDateString() : (r.timestamp ? new Date(r.timestamp).toLocaleDateString() : "—");
							const conf = r.confidence != null ? (r.confidence <= 1 ? Math.round(r.confidence * 100) : Math.round(r.confidence)) : null;
							return (
								<tr key={r._id} className="border-t border-slate-700/50">
									<td className="py-3 px-4">{r.subject?.name ?? "—"}</td>
									<td className="py-3 px-4 text-slate-400 hidden md:table-cell">{dateStr}</td>
									<td className="py-3 px-4 text-center">
										<FaCheckCircle className="text-green-400 mx-auto" title="Present" />
									</td>
									<td className="py-3 px-4 text-center text-slate-400 hidden lg:table-cell">
										{conf != null ? `${conf}%` : "—"}
									</td>
								</tr>
							);
						})}
						{records.length === 0 && <tr><td colSpan={4} className="text-center text-slate-500 py-8">No attendance records yet.</td></tr>}
					</tbody>
				</table>
			</div>
		</div>
	);
};

// ─── main Dashboard ──────────────────────────────────────────────────────────
const Dashboard: React.FC = () => {
	const { user, logout, isAdmin, isTeacher } = useAuth();
	const navigate = useNavigate();
	const [activeSection, setActiveSection] = useState<Section>("overview");
	const [sidebarOpen, setSidebarOpen] = useState(false);

	const role = user?.role ?? "student";
	const visibleNav = NAV_ITEMS.filter((n) => n.roles.includes(role as any));

	const handleLogout = async () => {
		await logout();
		navigate("/");
	};

	const handleNavClick = (id: Section) => {
		setActiveSection(id);
		setSidebarOpen(false);
	};

	const renderContent = () => {
		switch (activeSection) {
			case "overview": return <OverviewSection role={role} user={user} />;
			case "students": return <StudentsSection />;
			case "teachers": return <TeachersSection />;
			case "face-enrollment": return <FaceEnrollment />;
			case "identify-student": return <IdentifyStudent />;
			case "subjects": return <SubjectsSection user={user} />;
			case "sessions": return <SessionsSection user={user} />;
			case "timetable": return <TimetableSection user={user} />;
			case "mark-attendance": return (
				<div>
					<h2 className="text-2xl font-bold mb-6">Mark Attendance</h2>
					<p className="text-slate-400 mb-4">Go to the Sessions tab, start a session, and the attendance scanner will open automatically.</p>
					<button onClick={() => setActiveSection("sessions")} className="bg-blue-500 hover:bg-blue-600 px-6 py-3 rounded-xl font-medium transition-colors">
						Go to Sessions
					</button>
				</div>
			);
			case "my-attendance": return <MyAttendanceSection user={user} />;
			case "reports": return <ReportsSection />;
			case "student-attendance": return <StudentAttendanceSection />;
			default: return null;
		}
	};

	const roleColor = isAdmin ? "text-orange-400" : isTeacher ? "text-blue-400" : "text-purple-400";
	const roleBg = isAdmin ? "bg-orange-500/10" : isTeacher ? "bg-blue-500/10" : "bg-purple-500/10";
	const roleLabel = isAdmin ? "Administrator" : isTeacher ? "Teacher" : "Student";

	return (
		<div className="min-h-screen bg-slate-950 text-white flex">
			{/* Sidebar */}
			<aside className={`fixed inset-y-0 left-0 z-40 w-64 bg-slate-900 border-r border-slate-800 flex flex-col transition-transform duration-200 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"} lg:translate-x-0`}>
				{/* Logo */}
				<div className="p-5 border-b border-slate-800">
					<div className="flex items-center gap-3">
						<div className="w-9 h-9 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
							<FaCamera className="text-white text-sm" />
						</div>
						<span className="font-bold text-lg bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">FaceAttend</span>
					</div>
				</div>

				{/* Nav */}
				<nav className="flex-1 p-3 overflow-y-auto">
					{visibleNav.map((item) => (
						<button
							key={item.id}
							onClick={() => handleNavClick(item.id)}
							className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium mb-1 transition-all ${
								activeSection === item.id
									? "bg-blue-500/20 text-blue-400 border border-blue-500/30"
									: "text-slate-400 hover:text-white hover:bg-slate-800"
							}`}
						>
							<span className="text-base">{item.icon}</span>
							{item.label}
						</button>
					))}
				</nav>

				{/* User + Logout */}
				<div className="p-4 border-t border-slate-800">
					<div className={`${roleBg} rounded-xl p-3 mb-3`}>
						<p className="text-white font-medium text-sm truncate">{user?.name}</p>
						<p className={`text-xs ${roleColor}`}>{roleLabel}</p>
					</div>
					<button
						onClick={handleLogout}
						className="w-full flex items-center justify-center gap-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 py-2.5 rounded-xl text-sm font-medium transition-colors"
					>
						<FaSignOutAlt /> Sign Out
					</button>
				</div>
			</aside>

			{/* Overlay (mobile) */}
			{sidebarOpen && (
				<div className="fixed inset-0 bg-black/50 z-30 lg:hidden" onClick={() => setSidebarOpen(false)} />
			)}

			{/* Main */}
			<div className="flex-1 lg:ml-64 flex flex-col min-h-screen">
				{/* Topbar */}
				<header className="bg-slate-900/80 border-b border-slate-800 px-6 py-4 flex items-center justify-between sticky top-0 z-20 backdrop-blur">
					<div className="flex items-center gap-3">
						<button onClick={() => setSidebarOpen(true)} className="lg:hidden text-slate-400 hover:text-white">
							<FaBars size={20} />
						</button>
						<div>
							<h1 className="font-bold text-lg capitalize">{activeSection.replace("-", " ")}</h1>
							<p className="text-slate-500 text-xs hidden sm:block">Welcome, {user?.name}</p>
						</div>
					</div>
					<span className={`text-xs px-3 py-1 rounded-full font-medium ${roleBg} ${roleColor} border border-current/20`}>
						{roleLabel}
					</span>
				</header>

				{/* Content */}
				<main className="flex-1 p-6">{renderContent()}</main>
			</div>
		</div>
	);
};

export default Dashboard;
