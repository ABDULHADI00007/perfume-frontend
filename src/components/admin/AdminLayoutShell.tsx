"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useAdminAuth } from "@/features/admin/context/AdminAuthContext";
import { useAdminNotification } from "@/features/admin/context/AdminNotificationContext";
import { AdminSidebar } from "./AdminSidebar";
import { AdminHeader } from "./AdminHeader";
import { AdminLoginForm } from "./AdminLoginForm";
import { AdminAppShellSkeleton } from "./AdminAppShellSkeleton";
import { Drawer } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Icons } from "@/components/ui/icons";
import { formatCurrency } from "@/lib/utils";

export const AdminLayoutShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, isLoading } = useAdminAuth();
  const { newOrderAlert, dismissAlert } = useAdminNotification();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [hasMounted, setHasMounted] = useState(false);

  useEffect(() => {
    setHasMounted(true);
  }, []);

  if (!hasMounted || isLoading) {
    return <AdminAppShellSkeleton />;
  }

  if (!isAuthenticated) {
    return <AdminLoginForm />;
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F8F9FA] font-sans text-slate-900 selection:bg-[#D4ADFC]/30 selection:text-[#0C134F] relative">
      {/* Realtime New Order Notification Toast Banner */}
      {newOrderAlert && (
        <aside
          aria-label="New Order Notification"
          className="fixed top-4 right-4 sm:top-5 sm:right-5 z-[9995] max-w-sm w-[calc(100%-2rem)] sm:w-[390px] bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-2xl shadow-[0_20px_50px_rgba(12,19,79,0.16)] overflow-hidden font-sans animate-in slide-in-from-top-4 fade-in duration-300"
        >
          {/* Luxury Gradient Top Accent */}
          <div className="h-1 w-full bg-gradient-to-r from-[#0C134F] via-[#590B16] to-[#C5A880]" />

          <div className="p-4 flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#0C134F] to-[#1A2470] text-[#E5C38B] flex items-center justify-center shrink-0 shadow-md ring-1 ring-[#0C134F]/10">
              <Icons.Bell size={19} />
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200/80">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                  </span>
                  New Order Received
                </span>
                <button
                  type="button"
                  onClick={dismissAlert}
                  className="text-slate-400 hover:text-slate-700 hover:bg-slate-100 p-1 rounded-lg transition-colors cursor-pointer"
                  aria-label="Dismiss notification"
                  title="Dismiss"
                >
                  <Icons.Close size={14} />
                </button>
              </div>

              <Link
                href={`/admin/orders/${newOrderAlert._id}`}
                onClick={dismissAlert}
                className="block mt-2.5 group"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-mono text-xs font-bold text-[#0C134F] group-hover:underline truncate">
                    #{newOrderAlert.orderNumber}
                  </p>
                  <span className="font-mono text-xs font-bold text-[#0C134F] bg-[#FAF7EE] border border-[#C5A880]/40 px-2 py-0.5 rounded-md shrink-0">
                    {formatCurrency(
                      newOrderAlert.totalAmount || newOrderAlert.total || 0,
                      "PKR"
                    )}
                  </span>
                </div>
                <p className="text-xs text-slate-600 truncate mt-1 font-medium">
                  {newOrderAlert.customerSnapshot?.name ||
                    newOrderAlert.shippingAddress?.fullName ||
                    "Customer"}
                </p>
              </Link>

              <div className="mt-3.5 flex items-center gap-2">
                <Link
                  href={`/admin/orders/${newOrderAlert._id}`}
                  onClick={dismissAlert}
                  className="flex-1"
                >
                  <Button
                    variant="brand"
                    size="xs"
                    className="w-full bg-[#0C134F] hover:bg-[#151E6B] text-white text-[11px] font-semibold tracking-wide rounded-xl h-8 shadow-sm transition-all cursor-pointer"
                  >
                    Review Order →
                  </Button>
                </Link>
                <Button
                  variant="outline"
                  size="xs"
                  onClick={dismissAlert}
                  className="text-[11px] font-medium h-8 px-3 rounded-xl border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
                >
                  Dismiss
                </Button>
              </div>
            </div>
          </div>
        </aside>
      )}
      {/* Desktop Persistent Sidebar */}
      <div className="hidden lg:block h-screen sticky top-0 shrink-0 z-30">
        <AdminSidebar />
      </div>

      {/* Mobile Navigation Drawer */}
      <Drawer
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        position="left"
        maxWidth="sm"
      >
        <div className="-m-4 sm:-m-6 h-[calc(100vh-5rem)]">
          <AdminSidebar
            className="w-full border-r-0 max-h-full"
            onItemClick={() => setMobileMenuOpen(false)}
          />
        </div>
      </Drawer>

      {/* Main Administrative Area with Top Header */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        <AdminHeader onToggleMobileMenu={() => setMobileMenuOpen(true)} />

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="w-full max-w-[1700px] mx-auto space-y-8 animate-fade-in">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
};
