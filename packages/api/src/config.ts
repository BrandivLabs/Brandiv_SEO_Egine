function env(key: string, fallback?: string): string {
  const val = process.env[key] ?? fallback;
  if (val === undefined) throw new Error(`missing env var: ${key}`);
  return val;
}

export const config = {
  port: parseInt(env("PORT", "3001"), 10),
  databaseUrl: env(
    "DATABASE_URL",
    "postgres://brandiv_api:brandiv_api@localhost:5432/brandiv_seo"
  ),
  jwtSecret: env("JWT_SECRET", "change-me-in-production"),
  jwtExpiresIn: env("JWT_EXPIRES_IN", "24h"),
  secretsEncryptionKey: env("SECRETS_ENCRYPTION_KEY", "dev-only-key-change-me"),
} as const;
