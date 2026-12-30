import { escapeRegex } from "./errors.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export function isValidEmail(email) {
  return typeof email === "string" && email.length >= 5 && email.length <= 254 && EMAIL_RE.test(email);
}

// BUG-14: Check email uniqueness across customers, decorators, and admins
export async function isEmailTaken(db, email, excludeId = "") {
  const normalized = normalizeEmail(email);
  if (!normalized) return false;
  const emailRx = new RegExp(`^${escapeRegex(normalized)}$`, "i");
  const filter = excludeId ? { email: emailRx, id: { $ne: excludeId } } : { email: emailRx };

  const [cust, dec, admin] = await Promise.all([
    db.collection("customers").findOne(filter, { projection: { _id: 1 } }),
    db.collection("decorators").findOne(filter, { projection: { _id: 1 } }),
    db.collection("admins").findOne(filter, { projection: { _id: 1 } }),
  ]);

  return Boolean(cust || dec || admin);
}

// BUG-15: Password strength policy (8-128 chars, at least 1 letter and 1 number)
// Used ONLY for registration and password changes — never on login.
export function validatePasswordStrength(password) {
  if (typeof password !== "string" || !password) {
    return "Password is required.";
  }
  if (password.length < 8) {
    return "Password must be at least 8 characters long.";
  }
  if (password.length > 128) {
    return "Password must not exceed 128 characters.";
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return "Password must include at least one letter and one number.";
  }
  return "";
}
