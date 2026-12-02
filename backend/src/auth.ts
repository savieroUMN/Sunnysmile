import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcrypt";

const ACCESS_SECRET = new TextEncoder().encode(process.env.JWT_ACCESS_SECRET ?? "dev-access-sunnysmile-32chars-minimal!!");
const REFRESH_SECRET = new TextEncoder().encode(process.env.JWT_REFRESH_SECRET ?? "dev-refresh-sunnysmile-32chars-minimal!");

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 10);
}
export async function verifyPassword(pw: string, hash: string) {
  return bcrypt.compare(pw, hash);
}

export async function signAccess(payload: { sub: string; role: string; email: string }) {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(ACCESS_SECRET);
}

export async function signRefresh(payload: { sub: string }) {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(REFRESH_SECRET);
}

export async function verifyAccess(token: string) {
  const { payload } = await jwtVerify(token, ACCESS_SECRET);
  return payload as { sub: string; role: string; email: string };
}

export async function verifyRefresh(token: string) {
  const { payload } = await jwtVerify(token, REFRESH_SECRET);
  return payload as { sub: string };
}

// Auth device ESP32: X-Device-Id + X-Device-Secret per request (tidak pakai Supabase Auth)
export async function verifyDeviceSecret(secret: string, hash: string) {
  return bcrypt.compare(secret, hash);
}
