import React from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

import { AuthProvider } from "./contexts/AuthContext";
import ErrorBoundary from "./components/ErrorBoundary";
import LandingPage from "./components/LandingPage";
import LoginPage from "./components/LoginPage";
import SignupPage from "./components/SignupPage";
import Dashboard from "./components/Dashboard";
import AttendanceScanner from "./components/AttendanceScanner";
import ProtectedRoute from "./components/ProtectedRoute";

const App: React.FC = () => {
	return (
		<ErrorBoundary>
			<Router future={{ v7_relativeSplatPath: true }}>
				<AuthProvider>
					<div className="dark">
						<Routes>
							{/* Public Routes */}
							<Route path="/" element={<LandingPage />} />
							<Route path="/login" element={<LoginPage />} />
							<Route path="/signup" element={<SignupPage />} />

							{/* Legacy role-based login URLs — redirect to unified login */}
							<Route path="/login/:role" element={<Navigate to="/login" replace />} />
							<Route path="/signup/:role" element={<Navigate to="/signup" replace />} />

							{/* Unified Dashboard */}
							<Route
								path="/dashboard"
								element={
									<ProtectedRoute>
										<Dashboard />
									</ProtectedRoute>
								}
							/>

							{/* Attendance Scanner */}
							<Route
								path="/attendance/:sessionId"
								element={
									<ProtectedRoute requiredRole="teacher">
										<AttendanceScanner />
									</ProtectedRoute>
								}
							/>

							{/* Legacy dashboard redirects */}
							<Route path="/teacher/dashboard" element={<Navigate to="/dashboard" replace />} />
							<Route path="/student/dashboard" element={<Navigate to="/dashboard" replace />} />
							<Route path="/teacher/session/:sessionId/attendance" element={<Navigate to="/dashboard" replace />} />

							{/* Fallback */}
							<Route path="*" element={<Navigate to="/" replace />} />
						</Routes>

						<ToastContainer
							position="top-right"
							autoClose={3000}
							hideProgressBar={false}
							newestOnTop
							closeOnClick
							pauseOnFocusLoss
							draggable
							pauseOnHover
							theme="dark"
						/>
					</div>
				</AuthProvider>
			</Router>
		</ErrorBoundary>
	);
};

export default App;
