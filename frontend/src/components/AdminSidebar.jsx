import { useNavigate } from "react-router-dom";
import {
  FileText,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  LogOut,
  Percent,
  Plus,
  Scale,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { BRAND } from "../config/brand.js";
import BrandLogo from "./BrandLogo.jsx";

export function getAdminNavItems(isSuperAdmin, counts = {}) {
  const {
    pendingKycCount = 0,
    bookingsCount,
    decoratorsCount,
    customersCount,
    disputesCount,
  } = counts;

  return [
    { key: "dashboard", label: "Overview", icon: LayoutDashboard },
    {
      key: "kyc",
      label: "Decorator KYC",
      icon: ShieldCheck,
      badge: pendingKycCount > 0 ? pendingKycCount : null,
    },
    {
      key: "create-decorator",
      label: "Create Decorator",
      icon: Plus,
    },
    { key: "categories", label: "Categories", icon: Layers },
    { key: "banners", label: "Carousel Banners", icon: ImageIcon },
    { key: "bookings", label: "Bookings", icon: FileText, count: bookingsCount },
    { key: "decorators", label: "Decorators", icon: ShieldCheck, count: decoratorsCount },
    ...(isSuperAdmin
      ? [
          { key: "users", label: "Users", icon: Users, count: customersCount },
          { key: "commission", label: "Commission", icon: Percent },
          { key: "disputes", label: "Disputes", icon: Scale, count: disputesCount },
          { key: "escrow", label: "Escrow & Policy", icon: ShieldAlert },
        ]
      : []),
    { key: "settings", label: "Settings", icon: Settings },
  ];
}

export default function AdminSidebar({
  navItems,
  activeTab,
  onSelectTab,
  isSuperAdmin,
  sessionEmail,
  logoutUser,
  mobileNavOpen,
  onCloseMobileNav,
}) {
  const navigate = useNavigate();

  const sidebarInner = (
    <div className="flex h-full min-h-0 flex-col border-r border-[#DDD5C8] bg-white text-[#20211F]">
      <div className="shrink-0 p-4 sm:p-5 pb-3 flex items-center justify-between gap-2">
        <div className="space-y-1 min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#C99A36]">
            {isSuperAdmin ? "Super Admin" : "Operations Admin"}
          </p>
          <BrandLogo variant="light" size="sm" />
        </div>
        <button
          type="button"
          onClick={onCloseMobileNav}
          className="lg:hidden rounded-lg p-1.5 text-[#20211F]/70 hover:bg-[#F4EFE5]"
          aria-label="Close menu"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-1 space-y-0.5">
        {navItems.map(({ key, label, icon: Icon, badge, count }) => {
          const active = activeTab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                onCloseMobileNav?.();
                onSelectTab(key);
              }}
              className={`flex w-full items-center justify-between rounded-[10px] px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? "bg-[#9E3024] text-white shadow-xs"
                  : "text-[#20211F]/75 hover:bg-[#F4EFE5] hover:text-[#20211F]"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon className={`h-4 w-4 ${active ? "text-white" : "text-[#20211F]/55"}`} />
                {label}
              </span>
              {badge ? (
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    active ? "bg-white text-[#9E3024]" : "bg-[#C99A36] text-white"
                  }`}
                >
                  {badge}
                </span>
              ) : typeof count === "number" ? (
                <span
                  className={`text-[11px] ${
                    active ? "text-white/85" : "text-[#20211F]/50"
                  }`}
                >
                  {count}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      <div className="shrink-0 border-t border-[#DDD5C8] bg-white p-3.5 sm:p-4 space-y-2.5">
        <div className="px-2">
          <p className="text-[10px] uppercase tracking-wider text-[#20211F]/50">Signed in as</p>
          <p className="truncate text-xs font-medium text-[#20211F]">{sessionEmail}</p>
        </div>
        <button
          type="button"
          onClick={async () => {
            navigate("/", { replace: true });
            await logoutUser();
          }}
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-[10px] bg-[#9E3024] py-2.5 text-xs font-semibold text-white hover:bg-[#80251C] transition-colors cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:h-full bg-white">
        {sidebarInner}
      </aside>

      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/50" onClick={onCloseMobileNav} />
          <aside className="relative z-10 w-64 max-w-[80vw] h-full">{sidebarInner}</aside>
        </div>
      )}
    </>
  );
}
