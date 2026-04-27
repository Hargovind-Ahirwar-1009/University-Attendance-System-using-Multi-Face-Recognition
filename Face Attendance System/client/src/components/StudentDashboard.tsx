import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaSignOutAlt, FaCheckCircle, FaTimesCircle, FaCalendar } from "react-icons/fa";
import { toast } from "react-toastify";
import { useAuth } from "../contexts/AuthContext";
import axios from "axios";

const API_URL = "/api";

interface AttendanceRecord {
	_id: string;
	subject: {
		name: string;
		code: string;
	};
	session: {
		date: string;
		startTime: string;
	};
	timestamp: string;
	confidence: number;
	status: "present" | "absent";
}

const StudentDashboard: React.FC = () => {
	const { user, logout } = useAuth();
	const navigate = useNavigate();

	const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
	const [loading, setLoading] = useState(true);
	const [stats, setStats] = useState({
		totalClasses: 0,
		attended: 0,
		percentage: 0,
	});

	useEffect(() => {
		fetchAttendance();
	}, []);

	const fetchAttendance = async () => {
		try {
			const token = localStorage.getItem("token");
			if (!token || !user?._id) {
				setLoading(false);
				return;
			}
			const response = await axios.get(`${API_URL}/attendance/student/${user._id}`, {
				headers: { Authorization: `Bearer ${token}` },
			});

			const records = response.data.data;
			setAttendance(records);

			// Calculate stats
			const attended = records.filter((r: AttendanceRecord) => r.status === "present").length;
			const total = records.length;
			const percentage = total > 0 ? Math.round((attended / total) * 100) : 0;

			setStats({
				totalClasses: total,
				attended,
				percentage,
			});
		} catch (error: any) {
			toast.error("Failed to load attendance records");
		} finally {
			setLoading(false);
		}
	};

	const handleLogout = async () => {
		await logout();
		navigate("/");
	};

	if (loading) {
		return (
			<div className="min-h-screen bg-slate-900 flex items-center justify-center">
				<div className="animate-spin rounded-full h-16 w-16 border-b-2 border-purple-500"></div>
			</div>
		);
	}

	return (
		<div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white">
			{/* Header */}
			<div className="bg-slate-800 border-b border-slate-700">
				<div className="container mx-auto px-6 py-4 flex justify-between items-center">
					<div>
						<h1 className="text-2xl font-bold">Student Dashboard</h1>
						<p className="text-slate-400">Welcome back, {user?.name}</p>
						<p className="text-slate-400 text-sm">Roll Number: {user?.rollNumber}</p>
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
								<FaCalendar className="text-blue-400 text-xl" />
							</div>
							<div>
								<p className="text-slate-400 text-sm">Total Classes</p>
								<p className="text-3xl font-bold">{stats.totalClasses}</p>
							</div>
						</div>
					</div>

					<div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
						<div className="flex items-center gap-4">
							<div className="w-12 h-12 bg-green-500/20 rounded-lg flex items-center justify-center">
								<FaCheckCircle className="text-green-400 text-xl" />
							</div>
							<div>
								<p className="text-slate-400 text-sm">Classes Attended</p>
								<p className="text-3xl font-bold">{stats.attended}</p>
							</div>
						</div>
					</div>

					<div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
						<div className="flex items-center gap-4">
							<div className={`w-12 h-12 ${stats.percentage >= 75 ? "bg-green-500/20" : "bg-red-500/20"} rounded-lg flex items-center justify-center`}>
								<span className={`text-xl font-bold ${stats.percentage >= 75 ? "text-green-400" : "text-red-400"}`}>
									{stats.percentage}%
								</span>
							</div>
							<div>
								<p className="text-slate-400 text-sm">Attendance Rate</p>
								<p className={`text-2xl font-bold ${stats.percentage >= 75 ? "text-green-400" : "text-red-400"}`}>
									{stats.percentage >= 75 ? "Good" : "Poor"}
								</p>
							</div>
						</div>
					</div>
				</div>

				{/* Attendance Warning */}
				{stats.percentage < 75 && stats.totalClasses > 0 && (
					<div className="bg-red-500/10 border border-red-500 rounded-xl p-4 mb-8">
						<div className="flex items-center gap-2">
							<FaTimesCircle className="text-red-500" />
							<p className="text-red-300">
								Your attendance is below 75%. Please attend more classes to meet the minimum requirement.
							</p>
						</div>
					</div>
				)}

				{/* Attendance Records */}
				<div className="bg-slate-800 border border-slate-700 rounded-xl p-6">
					<h2 className="text-2xl font-bold mb-6">Attendance History</h2>

					{attendance.length === 0 ? (
						<p className="text-slate-400 text-center py-8">No attendance records found</p>
					) : (
						<div className="overflow-x-auto">
							<table className="w-full">
								<thead>
									<tr className="border-b border-slate-700">
										<th className="text-left py-3 px-4 text-slate-400 font-medium">Date</th>
										<th className="text-left py-3 px-4 text-slate-400 font-medium">Subject</th>
										<th className="text-left py-3 px-4 text-slate-400 font-medium">Time</th>
										<th className="text-left py-3 px-4 text-slate-400 font-medium">Status</th>
										<th className="text-left py-3 px-4 text-slate-400 font-medium">Confidence</th>
									</tr>
								</thead>
								<tbody>
									{attendance.map((record) => (
										<tr key={record._id} className="border-b border-slate-700/50 hover:bg-slate-700/30">
											<td className="py-3 px-4">
												{new Date(record.session.date).toLocaleDateString()}
											</td>
											<td className="py-3 px-4">
												<div>
													<p className="font-medium">{record.subject.name}</p>
													<p className="text-sm text-slate-400">{record.subject.code}</p>
												</div>
											</td>
											<td className="py-3 px-4 text-slate-400">
												{record.session.startTime}
											</td>
											<td className="py-3 px-4">
												<span
													className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm ${
														record.status === "present"
															? "bg-green-500/20 text-green-400"
															: "bg-red-500/20 text-red-400"
													}`}
												>
													{record.status === "present" ? (
														<><FaCheckCircle /> Present</>
													) : (
														<><FaTimesCircle /> Absent</>
													)}
												</span>
											</td>
											<td className="py-3 px-4 text-slate-400">
												{record.confidence ? `${record.confidence.toFixed(1)}%` : "N/A"}
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					)}
				</div>
			</div>
		</div>
	);
};

export default StudentDashboard;
