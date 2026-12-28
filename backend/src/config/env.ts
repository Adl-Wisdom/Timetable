import dotenv from "dotenv";

dotenv.config();

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required env var: ${name}`);
  }
  return value;
}

function optional(name: string): string | undefined {
  const value = process.env[name];
  return value && value.length > 0 ? value : undefined;
}

function optionalNumber(name: string): number | undefined {
  const raw = process.env[name];
  if (!raw) return undefined;
  const n = Number(raw);
  return Number.isFinite(n) ? n : undefined;
}

function optionalBool(name: string): boolean | undefined {
  const raw = process.env[name];
  if (!raw) return undefined;
  const v = raw.trim().toLowerCase();
  if (["1", "true", "yes", "y", "on"].includes(v)) return true;
  if (["0", "false", "no", "n", "off"].includes(v)) return false;
  return undefined;
}

function optionalCsv(name: string): string[] {
  const raw = process.env[name];
  if (!raw) return [];
  return raw
    .split(",")
    .map((item) => item.trim().replace(/\/+$/, ""))
    .filter((item) => item.length > 0);
}

const nodeEnv = process.env.NODE_ENV ?? "development";
const isProduction = nodeEnv === "production";
const jwtSecret = required("JWT_SECRET");

const KNOWN_INSECURE_JWT_SECRETS = new Set([
  "nmhchigyutcvvcgghjkljouoyotytdrtsxgfcghvhjijoyityrdt",
  "changeme",
  "secret",
  "your-jwt-secret",
  "replace-with-a-strong-random-secret",
]);

if (
  isProduction &&
  (jwtSecret.length < 32 || KNOWN_INSECURE_JWT_SECRETS.has(jwtSecret))
) {
  throw new Error(
    "JWT_SECRET must be a strong random string of at least 32 characters in production.",
  );
}

export const env = {
  nodeEnv,
  isProduction,
  port: Number(process.env.PORT ?? 3011),
  host: process.env.HOST ?? "0.0.0.0",
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "7d",

  // CORS (comma-separated list of allowed browser origins, e.g. https://timetable.example.com)
  corsAllowedOrigins: optionalCsv("CORS_ALLOWED_ORIGINS"),

  // Reverse proxy hops (Dokploy / Traefik = 1)
  trustProxy: optionalNumber("TRUST_PROXY") ?? (isProduction ? 1 : 0),

  // Safety guard for destructive bulk purge endpoint (disabled by default in production)
  allowAdminPurge: optionalBool("ALLOW_ADMIN_PURGE") ?? !isProduction,

  // Rate limiting defaults
  rateLimitAuthWindowMs:
    optionalNumber("RATE_LIMIT_AUTH_WINDOW_MS") ?? 15 * 60 * 1000,
  rateLimitAuthMax: optionalNumber("RATE_LIMIT_AUTH_MAX") ?? 30,
  rateLimitApiKeyWindowMs:
    optionalNumber("RATE_LIMIT_API_KEY_WINDOW_MS") ?? 60 * 1000,
  rateLimitApiKeyMax: optionalNumber("RATE_LIMIT_API_KEY_MAX") ?? 120,
  rateLimitAiWindowMs:
    optionalNumber("RATE_LIMIT_AI_WINDOW_MS") ?? 60 * 1000,
  rateLimitAiMax: optionalNumber("RATE_LIMIT_AI_MAX") ?? 20,

  // LLM / Groq (optional unless the unified AI chat endpoint is used)
  groqApiKey: optional("GROQ_API_KEY"),
  groqModel: optional("GROQ_MODEL"),
  groqApiUrl: optional("GROQ_API_URL"),
  aiContextLimit: Number(process.env.AI_CONTEXT_LIMIT ?? 15),
  aiMaxTokens: Number(process.env.AI_MAX_TOKENS ?? 2048),
  // Dev default: capture debug traces unless explicitly disabled.
  // Prod default: disabled unless explicitly enabled.
  aiDebugMode:
    optionalBool("AI_DEBUG_MODE") ??
    (process.env.NODE_ENV ?? "development") === "development",

  // LLM / OpenAI (OpenAI-compatible; optional)
  openaiApiKey: optional("OPENAI_API_KEY"),
  openaiApiUrl: optional("OPENAI_API_URL"),

  // Google Sign-In (ID token verification)
  googleClientId: optional("GOOGLE_CLIENT_ID"),

  // Email (Resend)
  resendApiKey: optional("RESEND_API_KEY"),
  resendFromEmail: optional("RESEND_FROM_EMAIL"),
  userAppUrl: optional("USER_APP_URL"),

  // --- Google Sheets (Students Spreadsheet) ---
  // Service Account credentials (shared across all spreadsheets)
  googleSheetsClientEmail: optional("GOOGLE_SHEETS_CLIENT_EMAIL"),
  // Prefer BASE64 in CI/secrets; fallback supports literal key with \n.
  googleSheetsPrivateKeyBase64: optional("GOOGLE_SHEETS_PRIVATE_KEY_BASE64"),
  googleSheetsPrivateKey: optional("GOOGLE_SHEETS_PRIVATE_KEY"),

  // Students Spreadsheet (tabs = groups)
  studentsSheetsEnabled: false,
  studentsSheetsSpreadsheetId: optional(
    "GOOGLE_SHEETS_STUDENTS_SPREADSHEET_ID",
  ),

  // Teachers Spreadsheet (TeachersWithSubjects; tabs = subjects)
  teachersSheetsEnabled: false,
  teachersSheetsSpreadsheetId: optional(
    "GOOGLE_SHEETS_TEACHERS_SPREADSHEET_ID",
  ),

  // Attendance Spreadsheet (tabs = GROUP_SUBJECT)
  attendanceSheetsEnabled: false,
  attendanceSheetsSpreadsheetId: optional(
    "GOOGLE_SHEETS_ATTENDANCE_SPREADSHEET_ID",
  ),

  // Grades Spreadsheet (Baholash; tabs = GROUP_SUBJECT)
  gradesSheetsEnabled: false,
  gradesSheetsSpreadsheetId: optional("GOOGLE_SHEETS_GRADES_SPREADSHEET_ID"),

  // Grades Worker
  gradesSheetsWorkerEnabled: false,
  gradesSheetsWorkerIntervalMs:
    optionalNumber("GOOGLE_SHEETS_GRADES_WORKER_INTERVAL_MS") ?? 60_000,

  // Teachers Worker
  teachersSheetsWorkerEnabled: false,
  teachersSheetsWorkerIntervalMs:
    optionalNumber("GOOGLE_SHEETS_TEACHERS_WORKER_INTERVAL_MS") ?? 60_000,
  teachersSheetsDbToSheetsEnabled: false,

  // Attendance Worker
  attendanceSheetsWorkerEnabled: false,
  attendanceSheetsWorkerIntervalMs:
    optionalNumber("GOOGLE_SHEETS_ATTENDANCE_WORKER_INTERVAL_MS") ?? 60_000,
  attendanceSheetsDbToSheetsEnabled: false,

  // Optional background sync loop (recommended: run a separate worker in prod)
  studentsSheetsWorkerEnabled: false,
  studentsSheetsWorkerIntervalMs:
    optionalNumber("GOOGLE_SHEETS_STUDENTS_WORKER_INTERVAL_MS") ?? 60_000,

  // Optional webhook trigger (Apps Script onEdit -> POST to backend)
  studentsSheetsWebhookSecret: optional(
    "GOOGLE_SHEETS_STUDENTS_WEBHOOK_SECRET",
  ),

  // Optional webhook trigger (Apps Script onEdit -> POST to backend)
  attendanceSheetsWebhookSecret: optional(
    "GOOGLE_SHEETS_ATTENDANCE_WEBHOOK_SECRET",
  ),

  // Optional behaviors
  studentsSheetsDetectDeletes:
    optionalBool("GOOGLE_SHEETS_STUDENTS_DETECT_DELETES") ?? false,
  studentsSheetsDbToSheetsEnabled: false,

  // Optional tab filtering (treat only matching tabs as "groups")
  // Example allow regex: ^\\d{2,4}.*$  (tabs starting with year)
  studentsSheetsGroupTabsAllowRegex: optional(
    "GOOGLE_SHEETS_STUDENTS_GROUP_TABS_ALLOW_REGEX",
  ),
  // Example deny regex: ^(?:Sheet\\d+|Summary|Config)$
  studentsSheetsGroupTabsDenyRegex: optional(
    "GOOGLE_SHEETS_STUDENTS_GROUP_TABS_DENY_REGEX",
  ),

  // Optional tab filtering for TeachersWithSubjects (treat only matching tabs as subjects)
  teachersSheetsSubjectTabsAllowRegex: optional(
    "GOOGLE_SHEETS_TEACHERS_SUBJECT_TABS_ALLOW_REGEX",
  ),
  teachersSheetsSubjectTabsDenyRegex: optional(
    "GOOGLE_SHEETS_TEACHERS_SUBJECT_TABS_DENY_REGEX",
  ),

  // Optional tab filtering for Attendance spreadsheet (treat only matching tabs as attendance tabs)
  attendanceSheetsTabsAllowRegex: optional(
    "GOOGLE_SHEETS_ATTENDANCE_TABS_ALLOW_REGEX",
  ),
  attendanceSheetsTabsDenyRegex: optional(
    "GOOGLE_SHEETS_ATTENDANCE_TABS_DENY_REGEX",
  ),

  // Optional tab filtering for Grades spreadsheet (treat only matching tabs as grades tabs)
  gradesSheetsTabsAllowRegex: optional("GOOGLE_SHEETS_GRADES_TABS_ALLOW_REGEX"),
  gradesSheetsTabsDenyRegex: optional("GOOGLE_SHEETS_GRADES_TABS_DENY_REGEX"),

  // Date parsing for attendance headers (default: MM/DD)
  attendanceSheetsDateFormat:
    optional("GOOGLE_SHEETS_ATTENDANCE_DATE_FORMAT") ?? "MM/DD",
};
