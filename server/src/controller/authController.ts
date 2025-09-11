import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt, { SignOptions } from "jsonwebtoken";
import { getConnection } from "../database/config";
import sql from "mssql";

// REGISTER
// export const registerUser = async (req: Request, res: Response) => {
//   try {
//     const { email, password, firstName, lastName } = req.body;
//     console.log(req.body,"request body")

//     if (!email || !password || !firstName || !lastName) {
//       return res.status(400).json({ error: "All fields are required" });
//     }

//     if (password.length < 6) {
//       return res.status(400).json({ error: "Password must be at least 6 characters" });
//     }

//     const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
//     if (!emailRegex.test(email)) {
//       return res.status(400).json({ error: "Invalid email format" });
//     }

//     const pool = await getConnection();
//     console.log(pool,"pool data")

//     const existingUser = await pool.request()
//       .input("email", sql.NVarChar, email)
//       .query("SELECT id FROM Users WHERE email = @email");

//     if (existingUser.recordset.length > 0) {
//       return res.status(409).json({ error: "User already exists" });
//     }

//     const passwordHash = await bcrypt.hash(password, 10);

//     const result = await pool.request()
//       .input("email", sql.NVarChar, email)
//       .input("password_hash", sql.NVarChar, passwordHash)
//       .input("first_name", sql.NVarChar, firstName)
//       .input("last_name", sql.NVarChar, lastName)
//       .input("role", sql.NVarChar, "customer")
//       .query(`
//         INSERT INTO Users (email, password_hash, first_name, last_name, role)
//         OUTPUT INSERTED.id, INSERTED.email, INSERTED.first_name, INSERTED.last_name, INSERTED.role
//         VALUES (@email, @password_hash, @first_name, @last_name, @role)
//       `);

//     const user = result.recordset[0];

//     const payload = { userId: user.id, email: user.email, role: user.role };
//     const secret = process.env.JWT_SECRET as string;
//     // const options: SignOptions = { expiresIn: process.env.JWT_EXPIRES_IN as string || "7d" };
//     const options: SignOptions = { 
//   expiresIn: (process.env.JWT_EXPIRES_IN || "7d") as jwt.SignOptions["expiresIn"]
// };


//     const token = jwt.sign(payload, secret, options);

//     return res.status(201).json({
//       message: "User registered successfully",
//       token,
//       user: {
//         id: user.id,
//         email: user.email,
//         firstName: user.first_name,
//         lastName: user.last_name,
//         role: user.role,
//       },
//     });
//   } catch (error) {
//     console.error("Registration error:", error);
//     return res.status(500).json({ error: "Registration failed" });
//   }
// };
// import { PrismaClient } from "@prisma/client";

// const prisma = new PrismaClient();

// export const registerUser = async (req: Request, res: Response) => {
//   try {
//     const { email, password, firstName, lastName } = req.body;

//     // ✅ Basic validations
//     if (!email || !password || !firstName || !lastName) {
//       return res.status(400).json({ error: "All fields are required" });
//     }

//     if (password.length < 6) {
//       return res.status(400).json({ error: "Password must be at least 6 characters" });
//     }

//     const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
//     if (!emailRegex.test(email)) {
//       return res.status(400).json({ error: "Invalid email format" });
//     }

//     // ✅ Check if email exists
//     const existingUser = await prisma.user.findUnique({ where: { email } });
//     if (existingUser) {
//       return res.status(409).json({ error: "User already exists" });
//     }

//     // ✅ Hash password
//     const passwordHash = await bcrypt.hash(password, 10);

//     // ✅ Create new user
//     const user = await prisma.user.create({
//       data: {
//         email,
//         passwordHash,
//         firstName,
//         lastName,
//         role: "customer",
//       },
//     });

//     // ✅ Generate JWT
//     const payload = { userId: user.id, email: user.email, role: user.role };
//     const secret = process.env.JWT_SECRET as string;
//     const options: SignOptions = {
//       expiresIn: (process.env.JWT_EXPIRES_IN || "7d") as jwt.SignOptions["expiresIn"],
//     };

//     const token = jwt.sign(payload, secret, options);

//     return res.status(201).json({
//       message: "User registered successfully",
//       token,
//       user,
//     });
//   } catch (error) {
//     console.error("Registration error:", error);
//     return res.status(500).json({ error: "Registration failed" });
//   }
// };
import prisma from "../prisma";

export const registerUser = async (req: Request, res: Response) => {
  try {
    const { email, password, firstName, lastName, role } = req.body;
    const passwordHash = await bcrypt.hash(password, 10);
    const newUser = await prisma.user.create({
      data: {
        email,
        passwordHash: passwordHash,
        firstName,
        lastName,
        role:"customer"
      },
    });

    res.status(201).json(newUser);
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
};

// LOGIN
export const loginUser = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const pool = await getConnection();
    const result = await pool.request()
      .input("email", sql.NVarChar, email)
      .query(`
        SELECT id, email, password_hash, first_name, last_name, role
        FROM Users WHERE email = @email
      `);

    if (result.recordset.length === 0) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const user = result.recordset[0];
    const isValidPassword = await bcrypt.compare(password, user.password_hash);
    if (!isValidPassword) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const payload = { userId: user.id, email: user.email, role: user.role };
    const secret = process.env.JWT_SECRET as string;
    // const options: SignOptions = { expiresIn: process.env.JWT_EXPIRES_IN as string || "7d" };
    const options: SignOptions = {
      expiresIn: (process.env.JWT_EXPIRES_IN || "7d") as jwt.SignOptions["expiresIn"]
    };


    const token = jwt.sign(payload, secret, options);

    return res.json({
      message: "Login successful",
      token,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    return res.status(500).json({ error: "Login failed" });
  }
};

// PROFILE
export const getProfile = async (req: any, res: Response) => {
  try {
    return res.json({ user: req.user });
  } catch (error) {
    console.error("Profile error:", error);
    return res.status(500).json({ error: "Failed to get profile" });
  }
};

// UPDATE PROFILE
export const updateProfile = async (req: any, res: Response) => {
  try {
    const { firstName, lastName } = req.body;
    const userId = req.user.id;

    if (!firstName || !lastName) {
      return res.status(400).json({ error: "First name and last name are required" });
    }

    const pool = await getConnection();
    await pool.request()
      .input("id", sql.Int, userId)
      .input("first_name", sql.NVarChar, firstName)
      .input("last_name", sql.NVarChar, lastName)
      .query(`
        UPDATE Users 
        SET first_name = @first_name, last_name = @last_name, updated_at = GETDATE()
        WHERE id = @id
      `);

    req.user.firstName = firstName;
    req.user.lastName = lastName;

    return res.json({
      message: "Profile updated successfully",
      user: req.user,
    });
  } catch (error) {
    console.error("Profile update error:", error);
    return res.status(500).json({ error: "Failed to update profile" });
  }
};

// CHANGE PASSWORD
export const changePassword = async (req: any, res: Response) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const userId = req.user.id;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: "Current password and new password are required" });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ error: "New password must be at least 6 characters" });
    }

    const pool = await getConnection();
    const result = await pool.request()
      .input("id", sql.Int, userId)
      .query("SELECT password_hash FROM Users WHERE id = @id");

    if (result.recordset.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }

    const user = result.recordset[0];
    const isValidPassword = await bcrypt.compare(currentPassword, user.password_hash);
    if (!isValidPassword) {
      return res.status(401).json({ error: "Current password is incorrect" });
    }

    const newPasswordHash = await bcrypt.hash(newPassword, 10);
    await pool.request()
      .input("id", sql.Int, userId)
      .input("password_hash", sql.NVarChar, newPasswordHash)
      .query(`
        UPDATE Users 
        SET password_hash = @password_hash, updated_at = GETDATE()
        WHERE id = @id
      `);

    return res.json({ message: "Password changed successfully" });
  } catch (error) {
    console.error("Password change error:", error);
    return res.status(500).json({ error: "Failed to change password" });
  }
};
