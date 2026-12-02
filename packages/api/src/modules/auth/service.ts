import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { pool } from "../../db.js";
import { config } from "../../config.js";
import { AppError } from "../../middleware/errors.js";
import type { JwtPayload } from "../../middleware/auth.js";

interface RegisterInput {
  email: string;
  password: string;
  name: string;
  workspaceName: string;
}

interface LoginInput {
  email: string;
  password: string;
}

function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn as jwt.SignOptions["expiresIn"],
  });
}

export async function register(input: RegisterInput) {
  const passwordHash = await bcrypt.hash(input.password, 10);
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const wsResult = await client.query<{ id: string }>(
      "INSERT INTO workspaces (name) VALUES ($1) RETURNING id",
      [input.workspaceName]
    );
    const workspaceId = wsResult.rows[0].id;

    const userResult = await client.query<{ id: string }>(
      `INSERT INTO users (workspace_id, email, name, password_hash, role)
       VALUES ($1, $2, $3, $4, 'owner')
       RETURNING id`,
      [workspaceId, input.email, input.name, passwordHash]
    );
    const userId = userResult.rows[0].id;

    await client.query("COMMIT");

    const token = signToken({ userId, workspaceId, role: "owner" });
    return { token, userId, workspaceId };
  } catch (err: any) {
    await client.query("ROLLBACK");
    if (err.constraint === "users_email_key") {
      throw new AppError(409, "EMAIL_EXISTS", "email already registered");
    }
    throw err;
  } finally {
    client.release();
  }
}

export async function login(input: LoginInput) {
  const { rows } = await pool.query<{
    id: string;
    workspace_id: string;
    password_hash: string;
    role: string;
  }>(
    "SELECT id, workspace_id, password_hash, role FROM users WHERE email = $1",
    [input.email]
  );

  if (rows.length === 0) {
    throw new AppError(401, "INVALID_CREDENTIALS", "invalid email or password");
  }

  const user = rows[0];
  const valid = await bcrypt.compare(input.password, user.password_hash);
  if (!valid) {
    throw new AppError(401, "INVALID_CREDENTIALS", "invalid email or password");
  }

  const token = signToken({
    userId: user.id,
    workspaceId: user.workspace_id,
    role: user.role,
  });

  return { token, userId: user.id, workspaceId: user.workspace_id };
}
