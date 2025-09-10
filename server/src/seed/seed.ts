import bcrypt from "bcryptjs";
import { getConnection } from "../database/config";
import sql from "mssql";

async function seed() {
  const pool = await getConnection();

  const email = "admin@example.com";
  const passwordHash = await bcrypt.hash("Admin@123", 10);

  await pool.request()
    .input("email", sql.NVarChar, email)
    .input("password", sql.NVarChar, passwordHash)
    .query(`
      IF NOT EXISTS (SELECT 1 FROM Users WHERE email = @email)
      INSERT INTO Users (email, password_hash, first_name, last_name, role)
      VALUES (@email, @password, 'Admin', 'User', 'admin')
    `);

  console.log("✅ Admin user created (email: admin@example.com, pass: Admin@123)");
  process.exit(0);
}

seed();
