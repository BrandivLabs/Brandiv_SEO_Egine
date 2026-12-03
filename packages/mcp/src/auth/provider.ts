import { randomBytes, randomUUID } from "node:crypto";
import type {
  OAuthClientInformationFull,
  OAuthTokens,
  OAuthTokenRevocationRequest,
} from "@modelcontextprotocol/sdk/shared/auth.js";
import type {
  OAuthServerProvider,
  AuthorizationParams,
} from "@modelcontextprotocol/sdk/server/auth/provider.js";
import type { AuthInfo } from "@modelcontextprotocol/sdk/server/auth/types.js";
import { clientsStore } from "./clients-store.js";
import { pool } from "../db.js";
import bcrypt from "bcrypt";

interface PendingAuth {
  clientId: string;
  codeChallenge: string;
  redirectUri: string;
  state?: string;
  scopes?: string[];
  userId?: string;
  workspaceId?: string;
}

interface StoredToken {
  clientId: string;
  userId: string;
  workspaceId: string;
  scopes: string[];
  expiresAt: number;
}

const pendingAuths = new Map<string, PendingAuth>();
const authCodes = new Map<string, PendingAuth & { userId: string; workspaceId: string }>();
const accessTokens = new Map<string, StoredToken>();
const refreshTokens = new Map<string, StoredToken>();

const TOKEN_LIFETIME = 3600; // 1 hour
const REFRESH_LIFETIME = 86400 * 30; // 30 days

function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

export const oauthProvider: OAuthServerProvider = {
  get clientsStore() {
    return clientsStore;
  },

  async authorize(
    client: OAuthClientInformationFull,
    params: AuthorizationParams,
    res: any
  ): Promise<void> {
    const pendingId = randomUUID();
    pendingAuths.set(pendingId, {
      clientId: client.client_id,
      codeChallenge: params.codeChallenge,
      redirectUri: params.redirectUri,
      state: params.state,
      scopes: params.scopes,
    });

    // Serve a login form
    res.setHeader("Content-Type", "text/html");
    res.end(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Brandiv SEO Engine — Sign In</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: system-ui, sans-serif; background: #0f172a; color: #e2e8f0;
           display: flex; align-items: center; justify-content: center; min-height: 100vh; }
    .card { background: #1e293b; padding: 2rem; border-radius: 12px; width: 100%; max-width: 400px;
            box-shadow: 0 4px 24px rgba(0,0,0,0.3); }
    h1 { font-size: 1.5rem; margin-bottom: 0.25rem; }
    .sub { color: #94a3b8; font-size: 0.875rem; margin-bottom: 1.5rem; }
    label { display: block; font-size: 0.875rem; color: #94a3b8; margin-bottom: 0.25rem; }
    input { width: 100%; padding: 0.625rem 0.75rem; background: #0f172a; border: 1px solid #334155;
            border-radius: 6px; color: #e2e8f0; font-size: 1rem; margin-bottom: 1rem; }
    input:focus { outline: none; border-color: #3b82f6; }
    button { width: 100%; padding: 0.75rem; background: #3b82f6; color: #fff; border: none;
             border-radius: 6px; font-size: 1rem; cursor: pointer; font-weight: 500; }
    button:hover { background: #2563eb; }
    .error { color: #f87171; font-size: 0.875rem; margin-bottom: 1rem; display: none; }
    .brand { color: #3b82f6; }
  </style>
</head>
<body>
  <div class="card">
    <h1><span class="brand">Brandiv</span> SEO Engine</h1>
    <p class="sub">Sign in to connect Claude to your workspace</p>
    <div class="error" id="err"></div>
    <form method="POST" action="/auth/callback">
      <input type="hidden" name="pending_id" value="${pendingId}">
      <label for="email">Email</label>
      <input type="email" id="email" name="email" required autofocus>
      <label for="password">Password</label>
      <input type="password" id="password" name="password" required>
      <button type="submit">Sign In</button>
    </form>
  </div>
</body>
</html>`);
  },

  async challengeForAuthorizationCode(
    _client: OAuthClientInformationFull,
    authorizationCode: string
  ): Promise<string> {
    const auth = authCodes.get(authorizationCode);
    if (!auth) throw new Error("Unknown authorization code");
    return auth.codeChallenge;
  },

  async exchangeAuthorizationCode(
    _client: OAuthClientInformationFull,
    authorizationCode: string
  ): Promise<OAuthTokens> {
    const auth = authCodes.get(authorizationCode);
    if (!auth) throw new Error("Unknown authorization code");
    authCodes.delete(authorizationCode);

    const accessToken = generateToken();
    const refreshToken = generateToken();
    const now = Math.floor(Date.now() / 1000);

    accessTokens.set(accessToken, {
      clientId: auth.clientId,
      userId: auth.userId,
      workspaceId: auth.workspaceId,
      scopes: auth.scopes ?? [],
      expiresAt: now + TOKEN_LIFETIME,
    });

    refreshTokens.set(refreshToken, {
      clientId: auth.clientId,
      userId: auth.userId,
      workspaceId: auth.workspaceId,
      scopes: auth.scopes ?? [],
      expiresAt: now + REFRESH_LIFETIME,
    });

    return {
      access_token: accessToken,
      token_type: "Bearer",
      expires_in: TOKEN_LIFETIME,
      refresh_token: refreshToken,
    };
  },

  async exchangeRefreshToken(
    _client: OAuthClientInformationFull,
    refreshToken: string,
    scopes?: string[]
  ): Promise<OAuthTokens> {
    const stored = refreshTokens.get(refreshToken);
    if (!stored) throw new Error("Unknown refresh token");

    const now = Math.floor(Date.now() / 1000);
    if (stored.expiresAt < now) {
      refreshTokens.delete(refreshToken);
      throw new Error("Refresh token expired");
    }

    const newAccessToken = generateToken();
    const newRefreshToken = generateToken();

    accessTokens.set(newAccessToken, {
      clientId: stored.clientId,
      userId: stored.userId,
      workspaceId: stored.workspaceId,
      scopes: scopes ?? stored.scopes,
      expiresAt: now + TOKEN_LIFETIME,
    });

    refreshTokens.delete(refreshToken);
    refreshTokens.set(newRefreshToken, {
      ...stored,
      scopes: scopes ?? stored.scopes,
      expiresAt: now + REFRESH_LIFETIME,
    });

    return {
      access_token: newAccessToken,
      token_type: "Bearer",
      expires_in: TOKEN_LIFETIME,
      refresh_token: newRefreshToken,
    };
  },

  async verifyAccessToken(token: string): Promise<AuthInfo> {
    const stored = accessTokens.get(token);
    if (!stored) throw new Error("Invalid access token");

    const now = Math.floor(Date.now() / 1000);
    if (stored.expiresAt < now) {
      accessTokens.delete(token);
      throw new Error("Access token expired");
    }

    return {
      token,
      clientId: stored.clientId,
      scopes: stored.scopes,
      expiresAt: stored.expiresAt,
      extra: {
        userId: stored.userId,
        workspaceId: stored.workspaceId,
      },
    };
  },

  async revokeToken(
    _client: OAuthClientInformationFull,
    request: OAuthTokenRevocationRequest
  ): Promise<void> {
    accessTokens.delete(request.token);
    refreshTokens.delete(request.token);
  },
};

/**
 * Validates user credentials and completes the authorization flow.
 * Called from the POST /auth/callback route.
 */
export async function handleAuthCallback(
  pendingId: string,
  email: string,
  password: string
): Promise<{ redirectUri: string } | { error: string }> {
  const pending = pendingAuths.get(pendingId);
  if (!pending) return { error: "Session expired. Please try again." };

  // Look up user in Postgres
  const { rows } = await pool.query(
    "SELECT id, workspace_id, password_hash FROM users WHERE email = $1",
    [email]
  );

  if (rows.length === 0) return { error: "Invalid email or password." };

  const user = rows[0];
  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) return { error: "Invalid email or password." };

  // Issue authorization code
  const code = randomBytes(24).toString("base64url");
  authCodes.set(code, {
    ...pending,
    userId: user.id,
    workspaceId: user.workspace_id,
  });
  pendingAuths.delete(pendingId);

  const url = new URL(pending.redirectUri);
  url.searchParams.set("code", code);
  if (pending.state) url.searchParams.set("state", pending.state);

  return { redirectUri: url.toString() };
}
