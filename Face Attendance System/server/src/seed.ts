import mongoose from "mongoose";
import dotenv from "dotenv";
import User from "./models/User";

dotenv.config();

const generateMockDescriptor = (): number[] => {
	return Array.from({ length: 128 }, () => Math.random() * 2 - 1);
};

const DEFAULT_PASSWORD = "password123";

const sampleStudents = [
	{ rollNumber: "STU001", name: "John Doe", email: "john.doe@university.edu", department: "Computer Science", faceDescriptor: generateMockDescriptor() },
	{ rollNumber: "STU002", name: "Jane Smith", email: "jane.smith@university.edu", department: "Information Technology", faceDescriptor: generateMockDescriptor() },
	{ rollNumber: "STU003", name: "Michael Johnson", email: "michael.johnson@university.edu", department: "Software Engineering", faceDescriptor: generateMockDescriptor() },
	{ rollNumber: "STU004", name: "Emily Davis", email: "emily.davis@university.edu", department: "Computer Science", faceDescriptor: generateMockDescriptor() },
	{ rollNumber: "STU005", name: "David Wilson", email: "david.wilson@university.edu", department: "Data Science", faceDescriptor: generateMockDescriptor() },
];

const seedDatabase = async (): Promise<void> => {
	try {
		const MONGODB_URI = process.env.MONGODB_URI || "mongodb://localhost:27017/attendance_system";

		console.log("Connecting to MongoDB...");
		await mongoose.connect(MONGODB_URI);
		console.log("✅ Connected to MongoDB");

		console.log("Clearing existing seed students...");
		await User.deleteMany({ role: "student", email: { $in: sampleStudents.map((s) => s.email) } });
		console.log("✅ Cleared");

		console.log("Inserting sample students...");
		for (const s of sampleStudents) {
			await User.create({
				...s,
				password: DEFAULT_PASSWORD,
				role: "student",
				semester: 1,
				enrollmentYear: new Date().getFullYear(),
			});
		}
		console.log(`✅ ${sampleStudents.length} students inserted (password: ${DEFAULT_PASSWORD})`);

		const students = await User.find({ role: "student" }).select("name rollNumber email department");
		console.log("\n📚 Registered Students:");
		students.forEach((student, index) => {
			console.log(`${index + 1}. ${student.name} (${student.rollNumber}) - ${student.department}`);
		});

		console.log("\n✨ Database seeded successfully!");
		process.exit(0);
	} catch (error) {
		console.error("❌ Error seeding database:", error);
		process.exit(1);
	}
};

seedDatabase();
