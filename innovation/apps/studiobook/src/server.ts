import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { createServer, IncomingMessage, ServerResponse } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { closePool, getPool, loadEnv, oracledb, rowsAsObjects, withConnection, withTransaction } from "./db";
import { parseLocalDateTime, parseMoney, splitName } from "./domain";

type JsonObject = Record<string, any>;

const ROOT = resolve(__dirname, "..");
const STATIC = resolve(ROOT, "static");
const CLIENT = resolve(ROOT, "dist", "client.js");
const COOKIE_NAME = "studiobook_admin_session";
const SESSION_TTL_SECONDS = 30 * 60;
const LOGIN_WINDOW_SECONDS = 15 * 60;
const LOGIN_MAX_ATTEMPTS = 5;
const MAX_PROOF_BYTES = 5 * 1024 * 1024;
const MAX_BOOKING_BODY_BYTES = 7_500_000;
const sessions = new Map<string, number>();
const failedLogins = new Map<string, { attempts: number; expiresAt: number; lockedUntil: number }>();

oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;
oracledb.fetchAsBuffer = [oracledb.BLOB];

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function sendJson(res: ServerResponse, status: number, payload: unknown, extraHeaders: Record<string, string> = {}): void {
  const body = Buffer.from(JSON.stringify(payload) ?? "null");
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": body.length,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    ...extraHeaders,
  });
  res.end(body);
}

async function readJson(req: IncomingMessage, maxBytes = 16_384): Promise<JsonObject> {
  const contentType = req.headers["content-type"] || "";
  if (!contentType.toLowerCase().includes("application/json")) {
    throw new HttpError(400, "Send the request as JSON.");
  }
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > maxBytes) throw new HttpError(413, "The request is too large.");
    chunks.push(buffer);
  }
  if (size === 0) throw new HttpError(400, "The request body is empty.");
  let value: unknown;
  try {
    value = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new HttpError(400, "The request body is not valid JSON.");
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new HttpError(400, "The request body must be a JSON object.");
  }
  return value as JsonObject;
}

function cookieValue(req: IncomingMessage, key: string): string | undefined {
  for (const part of (req.headers.cookie || "").split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0) continue;
    if (part.slice(0, separator).trim() === key) {
      try {
        return decodeURIComponent(part.slice(separator + 1).trim());
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function sessionRemaining(req: IncomingMessage): number {
  const token = cookieValue(req, COOKIE_NAME);
  if (!token) return 0;
  const key = hashToken(token);
  const expiresAt = sessions.get(key);
  if (!expiresAt || expiresAt <= Date.now()) {
    sessions.delete(key);
    return 0;
  }
  return Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
}

function adminCookie(token: string, maxAge: number): string {
  const secure = ["1", "true", "yes"].includes((process.env.STUDIOBOOK_COOKIE_SECURE || "false").toLowerCase());
  return [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    `Max-Age=${maxAge}`,
    ...(secure ? ["Secure"] : []),
  ].join("; ");
}

function ensureAdmin(req: IncomingMessage): void {
  if (sessionRemaining(req) <= 0) throw new HttpError(401, "Admin sign-in required.");
}

function clientAddress(req: IncomingMessage): string {
  return req.socket.remoteAddress || "unknown";
}

function loginWaitSeconds(address: string): number {
  const state = failedLogins.get(address);
  if (!state) return 0;
  if (state.expiresAt <= Date.now()) {
    failedLogins.delete(address);
    return 0;
  }
  return Math.max(0, Math.ceil((state.lockedUntil - Date.now()) / 1000));
}

function recordFailedLogin(address: string): number {
  const now = Date.now();
  const old = failedLogins.get(address);
  const state = !old || old.expiresAt <= now
    ? { attempts: 0, expiresAt: now + LOGIN_WINDOW_SECONDS * 1000, lockedUntil: 0 }
    : old;
  state.attempts += 1;
  if (state.attempts >= LOGIN_MAX_ATTEMPTS) state.lockedUntil = now + LOGIN_WINDOW_SECONDS * 1000;
  failedLogins.set(address, state);
  return loginWaitSeconds(address);
}

function comparePasswords(supplied: string, configured: string): boolean {
  const suppliedHash = createHash("sha256").update(supplied).digest();
  const configuredHash = createHash("sha256").update(configured).digest();
  return timingSafeEqual(suppliedHash, configuredHash);
}

function readErrorMessage(error: unknown): string {
  if (error instanceof HttpError) return error.message;
  if (error instanceof Error) {
    const match = /ORA-\d+:\s*([^\r\n]+)/.exec(error.message);
    if (match) return match[1];
  }
  return "The request could not be completed.";
}

function errorStatus(error: unknown): number {
  if (error instanceof HttpError) return error.status;
  const errorNum = Number((error as { errorNum?: number })?.errorNum);
  if (errorNum === 20_001) return 400;
  if (errorNum === 20_002 || errorNum === 1) return 409;
  if (errorNum === 20_003) return 404;
  if (errorNum === 22_290 || errorNum === 22_291) return 400;
  return 503;
}

function errorPayload(error: unknown): { error: string } {
  const status = errorStatus(error);
  if (error instanceof HttpError) return { error: error.message };
  if (error instanceof Error) {
    const missingConfig = /^Missing database configuration: (.+)$/.exec(error.message);
    if (missingConfig) {
      return { error: `Add ${missingConfig[1]} to innovation/apps/studiobook/.env, then restart the app.` };
    }
  }
  if (Number((error as { errorNum?: number })?.errorNum) === 1) {
    return { error: "A record with these details already exists." };
  }
  if (status === 503) return { error: "Database request failed. Check the Oracle connection and server log." };
  return { error: readErrorMessage(error) };
}

function parseRequestMoney(value: unknown, allowZero = false): number {
  try {
    return parseMoney(value, allowZero);
  } catch (error) {
    throw new HttpError(400, error instanceof Error ? error.message : "Enter a valid amount.");
  }
}

function parseRequestTime(value: unknown): string {
  try {
    parseLocalDateTime(value);
    return String(value);
  } catch (error) {
    throw new HttpError(400, error instanceof Error ? error.message : "Choose a valid booking time.");
  }
}

function parseRequestName(value: unknown): { firstName: string; lastName: string } {
  try {
    return splitName(value);
  } catch (error) {
    throw new HttpError(400, error instanceof Error ? error.message : "Enter your full name.");
  }
}

async function queryRows(sql: string, binds: JsonObject = {}): Promise<Array<Record<string, unknown>>> {
  return withConnection(async (connection) => {
    const result = await connection.execute(sql, binds, { outFormat: oracledb.OUT_FORMAT_OBJECT });
    return rowsAsObjects(result.rows);
  });
}

async function queryMonthlyIncome(monthCount = 6): Promise<Array<Record<string, unknown>>> {
  return withConnection(async (connection) => {
    const result = await connection.execute(
      `BEGIN pkg_reports.open_monthly_income(:month_count, :income_rows); END;`,
      {
        month_count: monthCount,
        income_rows: { dir: oracledb.BIND_OUT, type: oracledb.CURSOR },
      },
    );
    const output = result.outBinds as { income_rows: oracledb.ResultSet };
    const cursor = output.income_rows;
    try {
      return rowsAsObjects(await cursor.getRows(20));
    } finally {
      await cursor.close();
    }
  });
}

async function serveFile(res: ServerResponse, filePath: string, contentType: string): Promise<void> {
  try {
    const body = await readFile(filePath);
    res.writeHead(200, {
      "Content-Type": contentType,
      "Content-Length": body.length,
      "Cache-Control": "no-cache",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(body);
  } catch {
    sendJson(res, 404, { error: "File not found." });
  }
}

function parseProof(upload: unknown): { buffer: Buffer; mimeType: string } {
  if (!upload || typeof upload !== "object") throw new HttpError(400, "Upload a screenshot of the 50% deposit payment.");
  const dataUrl = (upload as { data_url?: unknown }).data_url;
  if (typeof dataUrl !== "string" || dataUrl.length > MAX_BOOKING_BODY_BYTES) {
    throw new HttpError(400, "The payment screenshot is invalid or too large.");
  }
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  if (!match) throw new HttpError(400, "Upload a valid JPG, PNG, or WEBP screenshot.");
  const mimeType = match[1];
  const buffer = Buffer.from(match[2], "base64");
  if (buffer.toString("base64").replace(/=+$/, "") !== match[2].replace(/=+$/, "")) {
    throw new HttpError(400, "Upload a valid base64 image screenshot.");
  }
  if (buffer.length === 0 || buffer.length > MAX_PROOF_BYTES) {
    throw new HttpError(400, "The screenshot must be smaller than 5 MB.");
  }
  const validImage = mimeType === "image/jpeg"
    ? buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))
    : mimeType === "image/png"
      ? buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
      : buffer.length >= 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
  if (!validImage) throw new HttpError(400, "The screenshot contents do not match the selected image type.");
  return { buffer, mimeType };
}

function parsePositiveId(value: unknown, message: string): number {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0) throw new HttpError(400, message);
  return id;
}

function normalizePaymentMethod(value: unknown): string {
  const method = String(value || "").toUpperCase();
  if (!["CASH", "CARD", "MOBILE_MONEY", "BANK_TRANSFER", "OTHER"].includes(method)) {
    throw new HttpError(400, "Choose a supported payment method.");
  }
  return method;
}

async function routeGet(req: IncomingMessage, res: ServerResponse, url: URL): Promise<void> {
  const path = url.pathname;
  if (path === "/") return serveFile(res, resolve(STATIC, "index.html"), "text/html; charset=utf-8");
  if (path === "/styles.css") return serveFile(res, resolve(STATIC, "styles.css"), "text/css; charset=utf-8");
  if (path === "/app.js") return serveFile(res, CLIENT, "text/javascript; charset=utf-8");

  if (path === "/api/health") {
    const rows = await queryRows(
      "SELECT SYS_CONTEXT('USERENV','CON_NAME') AS container, SYS_CONTEXT('USERENV','SERVICE_NAME') AS service FROM dual",
    );
    return sendJson(res, 200, { ok: true, mode: "oracle", ...rows[0] });
  }

  if (path === "/api/admin/session") {
    const expiresIn = sessionRemaining(req);
    return sendJson(res, 200, { authenticated: expiresIn > 0, expires_in: expiresIn });
  }

  if (path === "/api/options") {
    const packages = await queryRows(
      `SELECT package_id AS id, package_name AS label, description,
              duration_minutes, price
         FROM service_package
        WHERE is_active = 'Y'
        ORDER BY duration_minutes, package_name`,
    );
    return sendJson(res, 200, {
      packages,
      payment_instructions: {
        recipient_name: process.env.STUDIOBOOK_MOMO_NAME?.trim() || "Benx Artistic",
        momo_number: process.env.STUDIOBOOK_MOMO_NUMBER?.trim() || "",
        merchant_code: process.env.STUDIOBOOK_MOMO_CODE?.trim() || "",
      },
    });
  }

  if (path === "/api/availability") {
    const day = url.searchParams.get("date") || "";
    const duration = Number(url.searchParams.get("duration_minutes"));
    const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
    const dateParts = dateMatch?.slice(1).map(Number);
    const dateObject = dateParts ? new Date(dateParts[0], dateParts[1] - 1, dateParts[2]) : null;
    const validDate = Boolean(dateParts && dateObject
      && dateObject.getFullYear() === dateParts[0]
      && dateObject.getMonth() === dateParts[1] - 1
      && dateObject.getDate() === dateParts[2]);
    if (!validDate || !Number.isInteger(duration) || duration < 1 || duration > 480) {
      throw new HttpError(400, "Choose a valid date and package.");
    }
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    if (day < today) throw new HttpError(400, "Choose today or a future date.");
    const rows = await queryRows(
      `WITH slots AS (
           SELECT TO_TIMESTAMP(
                      :booking_date || ' ' ||
                      LPAD(TO_CHAR(TRUNC((540 + (LEVEL - 1) * 30) / 60)), 2, '0') || ':' ||
                      LPAD(TO_CHAR(MOD(540 + (LEVEL - 1) * 30, 60)), 2, '0'),
                      'YYYY-MM-DD HH24:MI'
                  ) AS start_at,
                  TO_TIMESTAMP(
                      :booking_date || ' ' ||
                      LPAD(TO_CHAR(TRUNC((540 + (LEVEL - 1) * 30) / 60)), 2, '0') || ':' ||
                      LPAD(TO_CHAR(MOD(540 + (LEVEL - 1) * 30, 60)), 2, '0'),
                      'YYYY-MM-DD HH24:MI'
                  ) + NUMTODSINTERVAL(:duration_minutes, 'MINUTE') AS end_at
             FROM dual
          CONNECT BY LEVEL <= 19
       )
       SELECT TO_CHAR(s.start_at, 'HH24:MI') AS available_time
         FROM slots s
        WHERE s.start_at > LOCALTIMESTAMP
          AND s.end_at <= CAST(TRUNC(s.start_at) AS TIMESTAMP) + NUMTODSINTERVAL(18, 'HOUR')
          AND NOT EXISTS (
              SELECT 1
                FROM booking b
               WHERE b.status <> 'CANCELLED'
                 AND b.start_at < s.end_at
                 AND b.end_at > s.start_at
          )
        ORDER BY s.start_at`,
      { booking_date: day, duration_minutes: duration },
    );
    return sendJson(res, 200, { available_times: rows.map((row) => row.available_time) });
  }

  if (path === "/api/bookings") {
    ensureAdmin(req);
    const bookings = await queryRows(
      `SELECT b.booking_id, b.booking_type,
              CASE WHEN c.client_id IS NOT NULL
                   THEN c.first_name || ' ' || c.last_name
                   ELSE p.first_name || ' ' || p.last_name END AS customer_name,
              COALESCE(c.email, p.email) AS customer_email,
              COALESCE(c.phone, p.phone) AS customer_phone,
              sp.package_id, COALESCE(sp.package_name, 'Studio rental') AS package_name,
              b.customer_notes, b.package_price, CEIL(b.package_price / 2) AS deposit_amount,
              CASE WHEN b.payment_proof IS NULL THEN 'N' ELSE 'Y' END AS has_payment_proof,
              COALESCE(pay.total_paid, 0) AS total_paid,
              b.package_price - COALESCE(pay.total_paid, 0) AS balance_due,
              TO_CHAR(b.start_at, 'YYYY-MM-DD"T"HH24:MI') AS start_at,
              TO_CHAR(b.end_at, 'YYYY-MM-DD"T"HH24:MI') AS end_at,
              b.status
         FROM booking b
         LEFT JOIN client c ON c.client_id = b.client_id
         LEFT JOIN photographer p ON p.photographer_id = b.photographer_id
         LEFT JOIN service_package sp ON sp.package_id = b.package_id
         LEFT JOIN (
             SELECT booking_id, SUM(amount) AS total_paid
               FROM booking_payment GROUP BY booking_id
         ) pay ON pay.booking_id = b.booking_id
        ORDER BY b.start_at DESC
        FETCH FIRST 100 ROWS ONLY`,
    );
    const counts = await queryRows("SELECT COUNT(*) AS total_count FROM booking");
    for (const booking of bookings) booking.has_payment_proof = booking.has_payment_proof === "Y";
    return sendJson(res, 200, { bookings, total_count: Number(counts[0]?.total_count || 0) });
  }

  if (path === "/api/admin/payment-proof") {
    ensureAdmin(req);
    const bookingId = parsePositiveId(url.searchParams.get("booking_id"), "Choose a valid booking.");
    const proof = await withConnection(async (connection) => {
      const result = await connection.execute(
        `SELECT payment_proof, payment_proof_mime_type
           FROM booking WHERE booking_id = :booking_id`,
        { booking_id: bookingId },
        { outFormat: oracledb.OUT_FORMAT_OBJECT },
      );
      const rows = rowsAsObjects(result.rows);
      return rows[0];
    });
    if (!proof) throw new HttpError(404, "Payment screenshot not found.");
    const proofBytes = proof.payment_proof;
    if (!Buffer.isBuffer(proofBytes)) throw new HttpError(404, "Payment screenshot not found.");
    res.writeHead(200, {
      "Content-Type": String(proof.payment_proof_mime_type || "application/octet-stream"),
      "Content-Length": proofBytes.length,
      "Content-Disposition": "inline",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(proofBytes);
    return;
  }

  if (path === "/api/clients") {
    ensureAdmin(req);
    const clients = await queryRows(
      `SELECT client_id AS id, first_name || ' ' || last_name AS label, email, phone
         FROM client ORDER BY first_name, last_name, client_id`,
    );
    return sendJson(res, 200, { clients });
  }

  if (path === "/api/financials") {
    ensureAdmin(req);
    const [monthRows, outstandingRows, monthlyIncome, recentPayments] = await Promise.all([
      queryRows(
        `SELECT COALESCE(SUM(amount), 0) AS month_income
           FROM booking_payment
          WHERE paid_at >= TRUNC(SYSDATE, 'MM')
            AND paid_at < ADD_MONTHS(TRUNC(SYSDATE, 'MM'), 1)`,
      ),
      queryRows("SELECT COALESCE(SUM(balance_due), 0) AS outstanding FROM v_booking_balance"),
      queryMonthlyIncome(6),
      queryRows(
        `SELECT p.payment_id, p.booking_id,
                CASE WHEN c.client_id IS NOT NULL
                     THEN c.first_name || ' ' || c.last_name
                     ELSE f.first_name || ' ' || f.last_name END AS client_name,
                p.amount, p.payment_method,
                TO_CHAR(p.paid_at, 'YYYY-MM-DD"T"HH24:MI') AS paid_at, p.notes
           FROM booking_payment p
           JOIN booking b ON b.booking_id = p.booking_id
           LEFT JOIN client c ON c.client_id = b.client_id
           LEFT JOIN photographer f ON f.photographer_id = b.photographer_id
          ORDER BY p.paid_at DESC FETCH FIRST 20 ROWS ONLY`,
      ),
    ]);
    return sendJson(res, 200, {
      month_income: Number(monthRows[0]?.month_income || 0),
      outstanding: Number(outstandingRows[0]?.outstanding || 0),
      monthly_income: monthlyIncome,
      recent_payments: recentPayments,
    });
  }

  throw new HttpError(404, "Not found.");
}

async function routePost(req: IncomingMessage, res: ServerResponse, url: URL): Promise<void> {
  const path = url.pathname;
  if (path === "/api/admin/login") {
    const data = await readJson(req);
    const configuredPassword = process.env.STUDIOBOOK_ADMIN_PASSWORD || "";
    if (configuredPassword.length < 4) throw new HttpError(503, "Admin sign-in is not configured on the server.");
    const address = clientAddress(req);
    const waiting = loginWaitSeconds(address);
    if (waiting > 0) {
      return sendJson(res, 429, { error: "Too many sign-in attempts. Try again later." }, { "Retry-After": String(waiting) });
    }
    const password = typeof data.password === "string" ? data.password : "";
    if (password.length > 1024 || !comparePasswords(password, configuredPassword)) {
      const retryAfter = recordFailedLogin(address);
      if (retryAfter > 0) {
        return sendJson(res, 429, { error: "Too many sign-in attempts. Try again later." }, { "Retry-After": String(retryAfter) });
      }
      throw new HttpError(401, "The admin password is incorrect.");
    }
    failedLogins.delete(address);
    const token = randomBytes(32).toString("base64url");
    const key = hashToken(token);
    const now = Date.now();
    for (const [sessionKey, expiry] of sessions) if (expiry <= now) sessions.delete(sessionKey);
    sessions.set(key, now + SESSION_TTL_SECONDS * 1000);
    return sendJson(res, 200, { authenticated: true }, {
      "Set-Cookie": adminCookie(token, SESSION_TTL_SECONDS),
    });
  }

  if (path === "/api/admin/logout") {
    const token = cookieValue(req, COOKIE_NAME);
    if (token) sessions.delete(hashToken(token));
    return sendJson(res, 200, { authenticated: false }, { "Set-Cookie": adminCookie("", 0) });
  }

  if (path === "/api/bookings") {
    const data = await readJson(req, MAX_BOOKING_BODY_BYTES);
    return createBooking(data, res);
  }

  ensureAdmin(req);
  const data = await readJson(req);
  if (path === "/api/admin/bookings/approve") return approveBooking(data, res);
  if (path === "/api/admin/bookings/complete") return updateBooking(data, "COMPLETE", false, res);
  if (path === "/api/admin/bookings/cancel") return updateBooking(data, "CANCEL", Boolean(data.refund_deposit), res);
  if (path === "/api/clients") return createClient(data, res);
  if (path === "/api/packages") return createPackage(data, res);
  if (path === "/api/payments") return recordPayment(data, res);
  throw new HttpError(404, "Not found.");
}

async function createBooking(data: JsonObject, res: ServerResponse): Promise<void> {
  const bookingType = String(data.booking_type || "").toUpperCase();
  if (!["PHOTO_SESSION", "STUDIO_RENTAL"].includes(bookingType)) throw new HttpError(400, "Choose a booking type.");
  const packageId = parsePositiveId(data.package_id, "Choose a valid package.");
  const startAt = String(data.start_at || "");
  parseRequestTime(startAt);
  const { firstName, lastName } = parseRequestName(data.name);
  const email = String(data.email || "").trim();
  const phone = String(data.phone || "").trim();
  const notes = String(data.notes || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    throw new HttpError(400, "Enter a valid email address.");
  }
  if (!phone || phone.length > 32) throw new HttpError(400, "Enter a valid phone number.");
  if (notes.length > 500) throw new HttpError(400, "Session details must be 500 characters or fewer.");
  const proof = parseProof(data.payment_proof);

  const result = await withTransaction(async (connection) => connection.execute(
    `BEGIN
       pkg_studiobook.create_booking(
         :booking_type, :package_id, :start_at, :first_name, :last_name,
         :email, :phone, :customer_notes, :payment_proof, :proof_mime_type,
         :booking_id, :package_price, :deposit_amount
       );
     END;`,
    {
      booking_type: bookingType,
      package_id: packageId,
      start_at: startAt,
      first_name: firstName,
      last_name: lastName,
      email,
      phone,
      customer_notes: { val: notes || null, type: oracledb.STRING, dir: oracledb.BIND_IN },
      payment_proof: { val: proof.buffer, type: oracledb.BUFFER, dir: oracledb.BIND_IN },
      proof_mime_type: proof.mimeType,
      booking_id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
      package_price: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
      deposit_amount: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
    },
  ));
  const out = result.outBinds as Record<string, number>;
  const price = Number(out.package_price);
  const deposit = Number(out.deposit_amount);
  return sendJson(res, 201, {
    booking_id: Number(out.booking_id),
    status: "PENDING_APPROVAL",
    deposit_amount: deposit,
    balance_due_at_studio: price - deposit,
    message: "Booking submitted. The studio will review your 50% deposit screenshot.",
  });
}

async function approveBooking(data: JsonObject, res: ServerResponse): Promise<void> {
  const bookingId = parsePositiveId(data.booking_id, "Choose a valid booking.");
  const result = await withTransaction(async (connection) => connection.execute(
    `BEGIN
       pkg_studiobook.approve_deposit(:booking_id, :deposit_amount, :balance_due);
     END;`,
    {
      booking_id: bookingId,
      deposit_amount: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
      balance_due: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
    },
  ));
  const out = result.outBinds as Record<string, number>;
  return sendJson(res, 200, {
    booking_id: bookingId,
    status: "CONFIRMED",
    deposit_amount: Number(out.deposit_amount),
    balance_due_at_studio: Number(out.balance_due),
  });
}

async function updateBooking(data: JsonObject, action: "COMPLETE" | "CANCEL", refund: boolean, res: ServerResponse): Promise<void> {
  const bookingId = parsePositiveId(data.booking_id, "Choose a valid booking.");
  const result = await withTransaction(async (connection) => connection.execute(
    `BEGIN
       pkg_studiobook.update_booking_status(
         :booking_id, :action, :refund, :refunded_amount, :retained_amount
       );
     END;`,
    {
      booking_id: bookingId,
      action,
      refund: refund ? "Y" : "N",
      refunded_amount: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
      retained_amount: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
    },
  ));
  const out = result.outBinds as Record<string, number>;
  if (action === "COMPLETE") return sendJson(res, 200, { booking_id: bookingId, status: "COMPLETED" });
  return sendJson(res, 200, {
    booking_id: bookingId,
    status: "CANCELLED",
    refunded_amount: Number(out.refunded_amount || 0),
    retained_amount: Number(out.retained_amount || 0),
  });
}

async function createClient(data: JsonObject, res: ServerResponse): Promise<void> {
  const firstName = String(data.first_name || "").trim();
  const lastName = String(data.last_name || "").trim();
  const email = String(data.email || "").trim();
  const phone = String(data.phone || "").trim();
  if (!firstName || firstName.length > 80 || !lastName || lastName.length > 80
      || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || phone.length > 32) {
    throw new HttpError(400, "Enter valid client names, email, and phone details.");
  }
  const result = await withTransaction(async (connection) => connection.execute(
    `BEGIN
       pkg_studiobook.create_catalog_record(
         'CLIENT', :first_name, :last_name, :email, :phone,
         NULL, NULL, NULL, NULL, :record_id
       );
     END;`,
    {
      first_name: firstName,
      last_name: lastName,
      email,
      phone: { val: phone || null, type: oracledb.STRING, dir: oracledb.BIND_IN },
      record_id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
    },
  ));
  const out = result.outBinds as Record<string, number>;
  return sendJson(res, 201, { client_id: Number(out.record_id) });
}

async function createPackage(data: JsonObject, res: ServerResponse): Promise<void> {
  const name = String(data.package_name || "").trim();
  const description = String(data.description || "").trim();
  const duration = Number(data.duration_minutes);
  const price = parseRequestMoney(data.price, true);
  if (!name || name.length > 100 || !Number.isSafeInteger(duration) || duration < 1 || duration > 99_999) {
    throw new HttpError(400, "Enter a package name and positive duration.");
  }
  if (description.length > 500) throw new HttpError(400, "Package description must be 500 characters or fewer.");
  const result = await withTransaction(async (connection) => connection.execute(
    `BEGIN
       pkg_studiobook.create_catalog_record(
         'PACKAGE', NULL, NULL, NULL, NULL,
         :package_name, :description, :duration_minutes, :price, :record_id
       );
     END;`,
    {
      package_name: name,
      description: { val: description || null, type: oracledb.STRING, dir: oracledb.BIND_IN },
      duration_minutes: duration,
      price,
      record_id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
    },
  ));
  const out = result.outBinds as Record<string, number>;
  return sendJson(res, 201, { package_id: Number(out.record_id) });
}

async function recordPayment(data: JsonObject, res: ServerResponse): Promise<void> {
  const bookingId = parsePositiveId(data.booking_id, "Choose a valid booking.");
  const amount = parseRequestMoney(data.amount);
  const method = normalizePaymentMethod(data.payment_method);
  const notes = String(data.notes || "").trim();
  if (notes.length > 500) throw new HttpError(400, "Payment notes must be 500 characters or fewer.");
  const result = await withTransaction(async (connection) => connection.execute(
    `BEGIN
       pkg_studiobook.record_payment(
         :booking_id, :amount, :payment_method, :notes, :payment_id
       );
     END;`,
    {
      booking_id: bookingId,
      amount,
      payment_method: method,
      notes: { val: notes || null, type: oracledb.STRING, dir: oracledb.BIND_IN },
      payment_id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
    },
  ));
  const out = result.outBinds as Record<string, number>;
  return sendJson(res, 201, { payment_id: Number(out.payment_id) });
}

async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  try {
    if (req.method === "GET") return await routeGet(req, res, url);
    if (req.method === "POST") return await routePost(req, res, url);
    res.setHeader("Allow", "GET, POST");
    throw new HttpError(405, "Method not allowed.");
  } catch (error) {
    const status = errorStatus(error);
    if (status === 503) console.error("Request failed:", error);
    if (!res.headersSent) sendJson(res, status, errorPayload(error));
    else res.end();
  }
}

loadEnv();
const host = process.env.HOST || "0.0.0.0";
const port = Number(process.env.PORT || 8000);
const server = createServer((req, res) => {
  void handle(req, res);
});

server.listen(port, host, () => {
  console.log(`StudioBook listening on http://${host}:${port}`);
});

async function shutdown(): Promise<void> {
  server.close();
  await closePool();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());
