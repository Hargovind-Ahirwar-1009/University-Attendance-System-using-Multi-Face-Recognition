import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { User, login as loginApi, logout as logoutApi, getCurrentUser } from "../utils/authApi";

interface AuthContextType {
	user: User | null;
	loading: boolean;
	login: (email: string, password: string) => Promise<void>;
	logout: () => Promise<void>;
	isAuthenticated: boolean;
	isTeacher: boolean;
	isStudent: boolean;
	isAdmin: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
	const context = useContext(AuthContext);
	if (!context) {
		throw new Error("useAuth must be used within an AuthProvider");
	}
	return context;
};

interface AuthProviderProps {
	children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
	const [user, setUser] = useState<User | null>(null);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		const initAuth = async () => {
			try {
				const token = localStorage.getItem("token");
				if (!token || token === "null" || token === "undefined") {
					setLoading(false);
					return;
				}
				const userData = await getCurrentUser();
				setUser(userData);
			} catch {
				localStorage.removeItem("token");
				setUser(null);
			} finally {
				setLoading(false);
			}
		};
		initAuth();
	}, []);

	const login = async (email: string, password: string) => {
		const response = await loginApi({ email, password });
		localStorage.setItem("token", response.token);
		setUser(response.data);
	};

	const logout = async () => {
		try {
			await logoutApi();
		} catch {
			// ignore
		}
		localStorage.removeItem("token");
		setUser(null);
	};

	return (
		<AuthContext.Provider
			value={{
				user,
				loading,
				login,
				logout,
				isAuthenticated: !!user,
				isTeacher: user?.role === "teacher",
				isStudent: user?.role === "student",
				isAdmin: user?.role === "admin",
			}}
		>
			{children}
		</AuthContext.Provider>
	);
};
