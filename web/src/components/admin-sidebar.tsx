"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Box, ClipboardList, Inbox, LayoutDashboard, MessageSquareText, Tags } from "lucide-react";

import { useAdminAlerts } from "@/components/admin-alerts";

const items = [
  { label: "Overview", href: "/admin", icon: LayoutDashboard },
  { label: "Orders", href: "/admin/orders", icon: ClipboardList, badge: "pendingOrders" as const },
  { label: "Products", href: "/admin/products", icon: Box },
  { label: "Categories", href: "/admin/categories", icon: Tags },
  { label: "Enquiries", href: "/admin/enquiries", icon: Inbox, badge: "newEnquiries" as const },
  { label: "Reviews", href: "/admin/reviews", icon: MessageSquareText },
  { label: "Analytics", href: "/admin/analytics", icon: BarChart3 },
];

export function AdminSidebar() {
  const pathname = usePathname();
  const alerts = useAdminAlerts();

  return (
    <nav aria-label="Admin sections" className="-mx-5 flex gap-1 overflow-x-auto px-5 pb-1 sm:mx-0 sm:px-0 lg:flex-col lg:overflow-visible lg:pb-0">
      {items.map(({ label, href, icon: Icon, badge }) => {
        const active = href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
        const count = badge ? alerts[badge] : 0;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-11 shrink-0 items-center gap-2.5 rounded-lg px-3.5 text-sm font-semibold transition lg:w-full ${active ? "bg-[#102b43] text-white shadow-sm" : "text-slate-700 hover:bg-white hover:text-slate-950"}`}
          >
            <Icon className="h-4 w-4" />
            {label}
            {count > 0 && <span aria-label={`${count} new`} className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-rose-600 px-1.5 text-[11px] font-bold text-white">{count}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
