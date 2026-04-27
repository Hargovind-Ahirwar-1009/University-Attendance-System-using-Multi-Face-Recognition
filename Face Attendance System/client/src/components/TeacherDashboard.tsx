import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaBook, FaCalendar, FaSignOutAlt, FaPlus, FaCamera, FaUsers } from "react-icons/fa";
import { toast } from "react-toastify";
import { useAuth } from "../contexts/AuthContext";
import axios from "axios";

const API_URL = "/api";

interface Subject {
	_id: string;
	name: string;
	code: string;
	credits: number;
}

interface Session {
	_id: string;
	subject: Subject;
	date: string;
	startTime: string;
	endTime?: string;
	status: "scheduled" | "ongoing" | "completed" | "cancelled";
	attendanceMarked: number;
	totalStudents: number;
}

const TeacherDashboard: React.FC = () => {
	const { user, logout } = useAuth();
	const navigate = useNavigate();

	const [subjects, setSubjects] = useState<Subject[]>([]);
	const [sessions, setSessions] = useState<Session[]>([]);
	const [loading, setLoading] = useState(true);
	const [showSubjectModal, setShowSubjectModal] = useState(false);
	const [showSessionModal, setShowSessionModal] = useState(false);

	const [newSubject, setNewSubject] = useState({
		name: "",
		code: "",
		credits: 3,
	});

	const [newSession, setNewSession] = useState({
		subject: "",
		date: new Date().toISOString().split("T")[0],
		startTime: "09:00",
		endTime: "10:00",
	});

	useEffect(() => {
		fetchData();
	}, []);

	const fetchData = async () => {
		try {
			const token = localStorage.getItem("token");
			const headers = token ? { Authorization: `Bearer ${token}` } : {};
			const [subjectsRes, sessionsRes] = await Promise.all([
				axios.get(`${API_URL}/subjects/my-subjects`, { headers }),
				axios.get(`${API_URL}/sessions/my-sessions`, { headers }),
			]);

			setSubjects(subjectsRes.data.data);
			setSessions(sessionsRes.data.data);
		} catch (error: any) {
			toast.error("Failed to load data");
		} finally {
			setLoading(false);
		}
	};

	const handleLogout = async () => {
		await logout();
		navigate("/");
	};

	const handleCreateSubject = async (e: React.FormEvent) => {
		e.preventDefault();
		try {
			const token = localStorage.getItem("token");
			if (!token) {
				toast.error("Please log in again");
				return;
			}
			await axios.post(`${API_URL}/subjects`, {
				...newSubject,
				department: user?.department || "General",
			}, {
				headers: { Authorization: `Bearer ${token}` },
			});
			toast.success("Subject created successfully!");
			setShowSubjectModal(false);
			setNewSubject({ name: "", code: "", credits: 3 });
			fetchData();
		} catch (error: any) {
			toast.error(error.response?.data?.message || "Failed to create subject");
		}
	};

	const handleCreateSession = async (e: React.FormEvent) => {
		e.preventDefault();
		try {
			const token = localStorage.getItem("token");
			if (!token) {
				toast.error("Please log in again");
				return;
			}
			await axios.post(`${API_URL}/sessions`, newSession, {
				headers: { Authorization: `Bearer ${token}` },
			});
			toast.success("Session scheduled successfully!");
			setShowSessionModal(false);
			setNewSession({ subject: "", date: new Date().toISOString().split("T")[0], startTime: "09:00", endTime: "10:00" });
			fetchData();
		} catch (error: any) {
			toast.error(error.response?.data?.message || "Failed to create session");
		}
	};

	const handleStartSession = async (sessionId: string) => {
		try {
			const token = localStorage.getItem("token");
			if (!token) {
				toast.error("Please log in again");
				return;
			}
			await axios.put(`${API_URL}/sessions/${sessionId}/start`, {}, {
				headers: { Authorization: `Bearer ${token}` },
			});
			toast.success("Session started! Redirecting to camera...");
			navigate(`/teacher/session/${sessionId}/attendance`);
		} catch (error: any) {
			toast.error(error.response?.data?.message || "Failed to start session");
		}
	};

	const todaySessions = sessions.filter(
		(s) => s.date === new Date().toISOString().split("T")[0]
	);

	if (loading) {
		return (
			<div className="min-h-screen bg-slate-900 flex items-center justify-center">
				<div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-500"></div>
			</div>
		);
	}

	return (
		<div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white">
			{/* Header */}
			<div className="bg-slate-800 border-b border-slate-700">
				<div className="container mx-auto px-6 py-4 flex justify-between items-center">
					<div>
						<h1 className="text-2xl font-bold">Teacher Dashboard</h1>
						<p className="text-slate-400">Welcome back, {user?.name}</p>
					</div>
					<button
						onClick={handleLogout}
						className="flex items-center gap-2 bg-red-500 hover:bg-red-600 px-4 py-2 rounded-lg transition-colors"
					>
						<FaSignOutAlt />
						Logout
					</button>
				</div>
			</div>

			<div className="container mx-auto px-6 py-8">
				{/* Stats Cards */}
				<div className="grid md:grid-cols-3 gap-6 mb-8">
					<div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
						<div className="flex items-center gap-4">
							<div className="w-12 h-12 bg-blue-500/20 rounded-lg flex items-center justify-center">
								<FaBook className="text-blue-400 text-xl" />
							</div>
							<div>
								<p className="text-slate-400 text-sm">Total Subjects</p>
								<p className="text-3xl font-bold">{subjects.length}</p>
							</div>
						</div>
					</div>

					<div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
						<div className="flex items-center gap-4">
							<div className="w-12 h-12 bg-green-500/20 rounded-lg flex items-center justify-center">
								<FaCalendar className="text-green-400 text-xl" />
							</div>
							<div>
								<p className="text-slate-400 text-sm">Today's Classes</p>
								<p className="text-3xl font-bold">{todaySessions.length}</p>
							</div>
						</div>
					</div>

					<div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
						<div className="flex items-center gap-4">
							<div className="w-12 h-12 bg-purple-500/20 rounded-lg flex items-center justify-center">
								<FaUsers className="text-purple-400 text-xl" />
							</div>
							<div>
								<p className="text-slate-400 text-sm">Total Sessions</p>
								<p className="text-3xl font-bold">{sessions.length}</p>
							</div>
						</div>
					</div>
				</div>

				{/* Today's Sessions */}
				<div className="bg-slate-800 border border-slate-700 rounded-xl p-6 mb-8">
					<div className="flex justify-between items-center mb-6">
						<h2 className="text-2xl font-bold">Today's Sessions</h2>
						<button
							onClick={() => setShowSessionModal(true)}
							className="flex items-center gap-2 bg-blue-500 hover:bg-blue-600 px-4 py-2 rounded-lg transition-colors"
						>
							<FaPlus />
							Schedule Session
						</button>
					</div>

					{todaySessions.length === 0 ? (
						<p className="text-slate-400 text-center py-8">No sessions scheduled for today</p>
					) : (
						<div className="space-y-4">
							{todaySessions.map((session) => (
								<div
									key={session._id}
									className="bg-slate-700 border border-slate-600 rounded-lg p-4 flex justify-between items-center"
								>
									<div>
										<h3 className="text-lg font-semibold">{session.subject.name}</h3>
										<p className="text-slate-400 text-sm">
											{session.startTime} {session.endTime && `- ${session.endTime}`} • {session.status}
										</p>
										<p className="text-slate-400 text-sm">
											Attendance: {session.attendanceMarked} / {session.totalStudents}
										</p>
									</div>
									{session.status === "scheduled" && (
										<button
											onClick={() => handleStartSession(session._id)}
											className="flex items-center gap-2 bg-green-500 hover:bg-green-600 px-4 py-2 rounded-lg transition-colors"
										>
											<FaCamera />
											Mark Attendance
										</button>
									)}
									{session.status === "ongoing" && (
										<button
											onClick={() => navigate(`/teacher/session/${session._id}/attendance`)}
											className="flex items-center gap-2 bg-yellow-500 hover:bg-yellow-600 px-4 py-2 rounded-lg transition-colors"
										>
											<FaCamera />
											Continue
										</button>
									)}
								</div>
							))}
						</div>
					)}
				</div>

				{/* Subjects */}
				<div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
					<div className="flex justify-between items-center mb-6">
						<h2 className="text-2xl font-bold">My Subjects</h2>
						<button
							onClick={() => setShowSubjectModal(true)}
							className="flex items-center gap-2 bg-blue-500 hover:bg-blue-600 px-4 py-2 rounded-lg transition-colors"
						>
							<FaPlus />
							Add Subject
						</button>
					</div>

					{subjects.length === 0 ? (
						<p className="text-slate-400 text-center py-8">No subjects created yet</p>
					) : (
						<div className="grid md:grid-cols-2 gap-4">
							{subjects.map((subject) => (
								<div
									key={subject._id}
									className="bg-slate-700 border border-slate-600 rounded-lg p-4"
								>
									<h3 className="text-lg font-semibold">{subject.name}</h3>
									<p className="text-slate-400 text-sm">
										Code: {subject.code} • Credits: {subject.credits}
									</p>
								</div>
							))}
						</div>
					)}
				</div>
			</div>

			{/* Subject Modal */}
			{showSubjectModal && (
				<div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 px-6">
					<div className="bg-slate-800 border border-slate-700 rounded-xl p-6 max-w-md w-full">
						<h2 className="text-2xl font-bold mb-6">Create New Subject</h2>
						<form onSubmit={handleCreateSubject} className="space-y-4">
							<div>
								<label className="block text-sm font-medium text-slate-300 mb-2">
									Subject Name
								</label>
								<input
									type="text"
									value={newSubject.name}
									onChange={(e) => setNewSubject({ ...newSubject, name: e.target.value })}
									required
									className="w-full bg-slate-700 border border-slate-600 rounded-lg px-4 py-2 text-white"
									placeholder="Data Structures"
								/>
							</div>
							<div>
								<label className="block text-sm font-medium text-slate-300 mb-2">
									Subject Code
								</label>
								<input
									type="text"
									value={newSubject.code}
									onChange={(e) => setNewSubject({ ...newSubject, code: e.target.value })}
									required
									className="w-full bg-slate-700 border border-slate-600 rounded-lg px-4 py-2 text-white"
									placeholder="CS201"
								/>
							</div>
							<div>
								<label className="block text-sm font-medium text-slate-300 mb-2">
									Credits
								</label>
								<input
									type="number"
									value={newSubject.credits}
									onChange={(e) => setNewSubject({ ...newSubject, credits: parseInt(e.target.value) })}
									required
									min="1"
									max="10"
									className="w-full bg-slate-700 border border-slate-600 rounded-lg px-4 py-2 text-white"
								/>
							</div>
							<div className="flex gap-4">
								<button
									type="submit"
									className="flex-1 bg-blue-500 hover:bg-blue-600 py-2 rounded-lg transition-colors"
								>
									Create
								</button>
								<button
									type="button"
									onClick={() => setShowSubjectModal(false)}
									className="flex-1 bg-slate-700 hover:bg-slate-600 py-2 rounded-lg transition-colors"
								>
									Cancel
								</button>
							</div>
						</form>
					</div>
				</div>
			)}

			{/* Session Modal */}
			{showSessionModal && (
				<div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 px-6">
					<div className="bg-slate-800 border border-slate-700 rounded-xl p-6 max-w-md w-full">
						<h2 className="text-2xl font-bold mb-6">Schedule New Session</h2>
						<form onSubmit={handleCreateSession} className="space-y-4">
							<div>
								<label className="block text-sm font-medium text-slate-300 mb-2">
									Subject
								</label>
								<select
									value={newSession.subject}
									onChange={(e) => setNewSession({ ...newSession, subject: e.target.value })}
									required
									className="w-full bg-slate-700 border border-slate-600 rounded-lg px-4 py-2 text-white"
								>
									<option value="">Select Subject</option>
									{subjects.map((subject) => (
										<option key={subject._id} value={subject._id}>
											{subject.name} ({subject.code})
										</option>
									))}
								</select>
							</div>
							<div>
								<label className="block text-sm font-medium text-slate-300 mb-2">
									Date
								</label>
								<input
									type="date"
									value={newSession.date}
									onChange={(e) => setNewSession({ ...newSession, date: e.target.value })}
									required
									className="w-full bg-slate-700 border border-slate-600 rounded-lg px-4 py-2 text-white"
								/>
							</div>
							<div>
								<label className="block text-sm font-medium text-slate-300 mb-2">
									Start Time
								</label>
								<input
									type="time"
									value={newSession.startTime}
									onChange={(e) => setNewSession({ ...newSession, startTime: e.target.value })}
									required
									className="w-full bg-slate-700 border border-slate-600 rounded-lg px-4 py-2 text-white"
								/>
							</div>
							<div>
								<label className="block text-sm font-medium text-slate-300 mb-2">
									End Time
								</label>
								<input
									type="time"
									value={newSession.endTime}
									onChange={(e) => setNewSession({ ...newSession, endTime: e.target.value })}
									required
									className="w-full bg-slate-700 border border-slate-600 rounded-lg px-4 py-2 text-white"
								/>
							</div>
							<div className="flex gap-4">
								<button
									type="submit"
									className="flex-1 bg-blue-500 hover:bg-blue-600 py-2 rounded-lg transition-colors"
								>
									Schedule
								</button>
								<button
									type="button"
									onClick={() => setShowSessionModal(false)}
									className="flex-1 bg-slate-700 hover:bg-slate-600 py-2 rounded-lg transition-colors"
								>
									Cancel
								</button>
							</div>
						</form>
					</div>
				</div>
			)}
		</div>
	);
};

export default TeacherDashboard;
