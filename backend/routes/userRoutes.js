import express from "express";
import { createUser, getAllUsers, searchUsers, getUserById, loginOrCreateUser } from "../controllers/userController.js";

const router = express.Router();

// POST /api/users - Create a new user
router.post("/", createUser);

// POST /api/users/login - Login or create user
router.post("/login", loginOrCreateUser);

// GET /api/users - Get all users
router.get("/", getAllUsers);

// GET /api/users/search - Search users by username
router.get("/search", searchUsers);

// GET /api/users/:id - Get user by ID
router.get("/:id", getUserById);

export default router;
