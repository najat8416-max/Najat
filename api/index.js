import express from "express";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import pg from "pg";
import argon2 from "argon2";
import { SignJWT, jwtVerify } from "jose";

const { Pool } = pg;
const app = express();
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "20kb" }));
app.use(cookieParser());

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL ? { rejectUnauthorized: false } : undefined,
  max: 5,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 10000,
});

function getJwtSecret() {
  const value = process.env.JWT_SECRET;
  if (!value || value.length < 32) {
    throw new Error("Server configuration is incomplete: JWT_SECRET must contain at least 32 characters.");
  }
  return new TextEncoder().encode(value);
}

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

async function createToken(user) {
  return new SignJWT({ studentId: user.student_id, email: user.email })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecret());
}

async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.study_session;
    if (!token) return res.status(401).json({ message: "Please log in to continue." });
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (!payload.sub || !payload.studentId) {
      return res.status(401).json({ message: "Your session is invalid. Please log in again." });
    }
    req.user = { id: payload.sub, studentId: payload.studentId, email: payload.email };
    next();
  } catch {
    res.clearCookie("study_session", { ...cookieOptions, maxAge: undefined });
    return res.status(401).json({ message: "Your session has expired. Please log in again." });
  }
}

const router = express.Router();

router.get("/health", (_req, res) => res.json({ status: "ok" }));

router.post("/auth/register", async (req, res, next) => {
  const { full_name, email, password, available_hours_per_day } = req.body || {};
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const hours = Number(available_hours_per_day);
  if (!full_name || String(full_name).trim().length < 2) {
    return res.status(400).json({ message: "Please enter your full name." });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return res.status(400).json({ message: "Please enter a valid email address." });
  }
  if (typeof password !== "string" || password.length < 10) {
    return res.status(400).json({ message: "Your password must contain at least 10 characters." });
  }
  if (!Number.isInteger(hours) || hours < 1 || hours > 24) {
    return res.status(400).json({ message: "Available study hours must be between 1 and 24." });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    const userResult = await client.query(
      "INSERT INTO users (email, password_hash, role) VALUES ($1, $2, 'student') RETURNING id, email",
      [normalizedEmail, passwordHash]
    );
    const user = userResult.rows[0];
    const studentResult = await client.query(
      "INSERT INTO students (full_name, email, available_hours_per_day, user_id) VALUES ($1, $2, $3, $4) RETURNING id, full_name, email",
      [String(full_name).trim(), normalizedEmail, hours, user.id]
    );
    await client.query("COMMIT");
    const student = studentResult.rows[0];
    const token = await createToken({ ...user, student_id: student.id });
    res.cookie("study_session", token, cookieOptions);
    return res.status(201).json({ user: student });
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.code === "23505") return res.status(409).json({ message: "An account with this email already exists." });
    return next(error);
  } finally {
    client.release();
  }
});

router.post("/auth/login", async (req, res, next) => {
  const normalizedEmail = String(req.body?.email || "").trim().toLowerCase();
  const password = req.body?.password;
  if (!normalizedEmail || typeof password !== "string") {
    return res.status(400).json({ message: "Enter your email and password." });
  }
  try {
    const result = await pool.query(
      "SELECT u.id, u.email, u.password_hash, s.id AS student_id, s.full_name FROM users u JOIN students s ON s.user_id = u.id WHERE u.email = $1 AND u.role = 'student' LIMIT 1",
      [normalizedEmail]
    );
    const account = result.rows[0];
    if (!account || !(await argon2.verify(account.password_hash, password))) {
      return res.status(401).json({ message: "The email or password is incorrect." });
    }
    const token = await createToken(account);
    res.cookie("study_session", token, cookieOptions);
    return res.json({ user: { id: account.student_id, full_name: account.full_name, email: account.email } });
  } catch (error) {
    return next(error);
  }
});

router.post("/auth/logout", (_req, res) => {
  res.clearCookie("study_session", { ...cookieOptions, maxAge: undefined });
  res.json({ message: "Logged out successfully." });
});

router.get("/auth/me", requireAuth, async (req, res, next) => {
  try {
    const result = await pool.query(
      "SELECT id, full_name, email, available_hours_per_day FROM students WHERE id = $1",
      [req.user.studentId]
    );
    if (!result.rows[0]) return res.status(401).json({ message: "Please log in again." });
    return res.json({ user: result.rows[0] });
  } catch (error) {
    return next(error);
  }
});

router.get("/subjects", requireAuth, async (req, res, next) => {
  try {
    const result = await pool.query(
      "SELECT id, name, difficulty_level FROM subjects WHERE student_id = $1 ORDER BY created_at DESC",
      [req.user.studentId]
    );
    res.json({ subjects: result.rows });
  } catch (error) { next(error); }
});

router.post("/subjects", requireAuth, async (req, res, next) => {
  const name = String(req.body?.name || "").trim();
  const difficulty = req.body?.difficulty_level;
  if (!name) return res.status(400).json({ message: "Enter a subject name." });
  if (!["easy", "medium", "hard"].includes(difficulty)) return res.status(400).json({ message: "Choose a valid difficulty level." });
  try {
    const result = await pool.query(
      "INSERT INTO subjects (student_id, name, difficulty_level) VALUES ($1, $2, $3) RETURNING id, name, difficulty_level",
      [req.user.studentId, name, difficulty]
    );
    res.status(201).json({ subject: result.rows[0] });
  } catch (error) { next(error); }
});

router.get("/plans", requireAuth, async (req, res, next) => {
  try {
    const result = await pool.query(
      "SELECT id, title, start_date, end_date FROM study_plans WHERE student_id = $1 ORDER BY start_date DESC",
      [req.user.studentId]
    );
    res.json({ plans: result.rows });
  } catch (error) { next(error); }
});

router.post("/plans", requireAuth, async (req, res, next) => {
  const { title, start_date, end_date } = req.body || {};
  if (!String(title || "").trim() || !start_date || !end_date || end_date < start_date) {
    return res.status(400).json({ message: "Enter a title and a valid start and end date." });
  }
  try {
    const result = await pool.query(
      "INSERT INTO study_plans (student_id, title, start_date, end_date) VALUES ($1, $2, $3, $4) RETURNING id, title, start_date, end_date",
      [req.user.studentId, String(title).trim(), start_date, end_date]
    );
    res.status(201).json({ plan: result.rows[0] });
  } catch (error) { next(error); }
});

router.get("/tasks", requireAuth, async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT t.id, t.study_plan_id, t.subject_id, t.topic, t.task_date,
              t.duration_hours, t.status, s.name AS subject_name
       FROM study_tasks t
       JOIN subjects s ON s.id = t.subject_id
       JOIN study_plans p ON p.id = t.study_plan_id
       WHERE p.student_id = $1
       ORDER BY t.task_date ASC, t.created_at DESC`,
      [req.user.studentId]
    );
    res.json({ tasks: result.rows });
  } catch (error) { next(error); }
});

router.post("/tasks", requireAuth, async (req, res, next) => {
  const { study_plan_id, subject_id, topic, task_date, duration_hours, status } = req.body || {};
  const duration = Number(duration_hours);
  const taskStatus = status || "not started";
  if (!study_plan_id || !subject_id || !String(topic || "").trim() || !task_date) {
    return res.status(400).json({ message: "Complete all task details." });
  }
  if (!Number.isFinite(duration) || duration <= 0 || duration > 24) {
    return res.status(400).json({ message: "Task duration must be greater than 0 and no more than 24 hours." });
  }
  if (!["not started", "in progress", "completed"].includes(taskStatus)) {
    return res.status(400).json({ message: "Choose a valid task status." });
  }
  try {
    const result = await pool.query(
      `INSERT INTO study_tasks (study_plan_id, subject_id, topic, task_date, duration_hours, status)
       SELECT p.id, s.id, $3, $4, $5, $6
       FROM study_plans p JOIN subjects s ON s.student_id = p.student_id
       WHERE p.id = $1 AND s.id = $2 AND p.student_id = $7
       RETURNING id, study_plan_id, subject_id, topic, task_date, duration_hours, status`,
      [study_plan_id, subject_id, String(topic).trim(), task_date, duration, taskStatus, req.user.studentId]
    );
    if (!result.rows[0]) return res.status(400).json({ message: "Choose a study plan and subject that belong to your account." });
    res.status(201).json({ task: result.rows[0] });
  } catch (error) { next(error); }
});

router.patch("/tasks/:id", requireAuth, async (req, res, next) => {
  const status = req.body?.status;
  if (!["not started", "in progress", "completed"].includes(status)) {
    return res.status(400).json({ message: "Choose a valid task status." });
  }
  try {
    const result = await pool.query(
      `UPDATE study_tasks t SET status = $1
       FROM study_plans p
       WHERE t.id = $2 AND t.study_plan_id = p.id AND p.student_id = $3
       RETURNING t.id, t.status`,
      [status, req.params.id, req.user.studentId]
    );
    if (!result.rows[0]) return res.status(404).json({ message: "Task not found." });
    res.json({ task: result.rows[0] });
  } catch (error) { next(error); }
});

router.delete("/tasks/:id", requireAuth, async (req, res, next) => {
  try {
    const result = await pool.query(
      `DELETE FROM study_tasks t USING study_plans p
       WHERE t.id = $1 AND t.study_plan_id = p.id AND p.student_id = $2
       RETURNING t.id`,
      [req.params.id, req.user.studentId]
    );
    if (!result.rows[0]) return res.status(404).json({ message: "Task not found." });
    res.json({ message: "Task deleted." });
  } catch (error) { next(error); }
});

app.use("/api", router);
app.use("/", router);
app.use((err, _req, res, _next) => {
  console.error("API error:", err.message);
  res.status(500).json({ message: "Something went wrong. Please try again." });
});

export default app;
