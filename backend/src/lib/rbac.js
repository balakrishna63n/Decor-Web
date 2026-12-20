export const ADMIN_ROLES = ["operations_admin", "super_admin"];

export const ROLE_PERMISSIONS = {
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

export function normalizeAdminRole(role) {
  return role === "operations_admin" ? "operations_admin" : "super_admin";
}

export function getPermissionsForRole(role) {
  if (role === "operations_admin") return ROLE_PERMISSIONS.operations_admin;
  if (role === "super_admin") return ROLE_PERMISSIONS.super_admin;
  return [];
}
