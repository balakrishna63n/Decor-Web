import { Request, Response } from "express";
import { getDb } from "./mongodb";

export type AdminRole = "operations_admin" | "super_admin";

export type AdminPermission =
  | "dashboard"
  | "decorator_kyc"
  | "category_management"
  | "portfolio_verification"
  | "sla_monitoring"
  | "commission_control"
  | "dispute_settlement"
  | "escrow_override"
  | "policy_exceptions"
  | "account_settings";

export const ROLE_PERMISSIONS: Record<AdminRole, AdminPermission[]> = {
  operations_admin: [
    "dashboard",
    "decorator_kyc",
    "category_management",
    "portfolio_verification",
    "sla_monitoring",
    "account_settings",
  ],
  super_admin: [
    "dashboard",
    "decorator_kyc",
    "category_management",
    "portfolio_verification",
    "sla_monitoring",
    "commission_control",
    "dispute_settlement",
    "escrow_override",
    "policy_exceptions",
    "account_settings",
  ],
};

export interface VerifiedAdmin {
  id: string;
  name: string;
  email: string;
  adminRole: AdminRole;
  permissions: AdminPermission[];
}

export async function resolveAdminFromRequest(req: Request): Promise<VerifiedAdmin | null> {
  const headerId = typeof req.headers["x-admin-id"] === "string" ? req.headers["x-admin-id"].trim() : "";
  const headerEmail =
    typeof req.headers["x-admin-email"] === "string" ? req.headers["x-admin-email"].trim() : "";
  const queryId = typeof req.query.adminId === "string" ? req.query.adminId.trim() : "";
  const bodyId = typeof req.body?.adminId === "string" ? req.body.adminId.trim() : "";

  const adminId = headerId || queryId || bodyId;
  if (!adminId && !headerEmail) return null;

  const db = await getDb();
  const adminDoc = adminId
    ? await db.collection("admins").findOne({ id: adminId }, { projection: { _id: 0, password: 0 } })
    : await db
        .collection("admins")
        .findOne(
          { email: new RegExp(`^${headerEmail.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") },
          { projection: { _id: 0, password: 0 } }
        );

  if (!adminDoc) return null;

  const adminRole: AdminRole =
    adminDoc.adminRole === "operations_admin" ? "operations_admin" : "super_admin";

  return {
    id: String(adminDoc.id),
    name: String(adminDoc.name || "Admin"),
    email: String(adminDoc.email || ""),
    adminRole,
    permissions: ROLE_PERMISSIONS[adminRole],
  };
}

export async function requireAdminPermission(
  req: Request,
  res: Response,
  permission: AdminPermission
): Promise<VerifiedAdmin | null> {
  const admin = await resolveAdminFromRequest(req);
  if (!admin) {
    res.status(401).json({
      ok: false,
      error: "Admin authentication required.",
    });
    return null;
  }
  if (!admin.permissions.includes(permission)) {
    res.status(403).json({
      ok: false,
      error: `Forbidden: ${admin.adminRole === "operations_admin" ? "Operations Admin" : "Your role"} does not have '${permission}' permission. Super Admin access required.`,
    });
    return null;
  }
  return admin;
}
