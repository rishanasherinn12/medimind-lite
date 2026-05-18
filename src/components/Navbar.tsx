"use client";

import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { signOutUser } from "@/firebase/auth";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "./AuthProvider";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { cn } from "@/lib/utils";
import {
  Brain,
  Home,
  LayoutDashboard,
  MessageSquare,
  LogOut,
  Activity,
} from "lucide-react";

// ── Nav link definition ───────────────────────────────────────────────────────
interface NavItem {
  href:     string;
  label:    string;
  icon:     React.ElementType;
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/home",  label: "Home",  icon: Home           },
  { href: "/chat",  label: "Chat",  icon: MessageSquare  },
  { href: "/admin", label: "Admin", icon: LayoutDashboard, adminOnly: true },
];

export default function Navbar() {
  const { user, profile, isAdmin } = useAuth();
  const router   = useRouter();
  const pathname = usePathname();
  const toast    = useToast();

  const handleSignOut = async () => {
    await signOutUser();
    toast.info("Signed out successfully.");
    router.push("/login");
  };

  if (!user) return null;

  const visibleItems = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 border-b border-border bg-background/80 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">

          {/* ── Logo ─────────────────────────────────────────────────────────── */}
          <Link href="/home" className="flex items-center gap-2.5 group flex-shrink-0">
            <div className="relative">
              <div className="w-8 h-8 rounded-lg bg-primary/20 border border-primary/40 flex items-center justify-center shadow-glow-sm group-hover:shadow-glow transition-all duration-300">
                <Brain className="w-4 h-4 text-primary-glow" />
              </div>
              {/* Live indicator dot */}
              <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]" />
            </div>
            <div className="hidden sm:block">
              <span className="font-bold text-foreground tracking-tight">MediMind</span>
              <span className="text-primary-glow font-bold"> Lite</span>
            </div>
          </Link>

          {/* ── Nav links ────────────────────────────────────────────────────── */}
          <div className="flex items-center gap-0.5">
            {visibleItems.map(({ href, label, icon: Icon }) => {
              const active = pathname === href;
              return (
                <Link key={href} href={href}>
                  <Button
                    variant="ghost"
                    size="sm"
                    className={cn(
                      "gap-2 relative transition-all duration-150",
                      active
                        ? "text-primary-glow bg-primary/10 hover:bg-primary/15 font-semibold"
                        : "text-muted-foreground hover:text-foreground hover:bg-surface-2"
                    )}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="hidden sm:inline">{label}</span>
                    {/* Active underline */}
                    {active && (
                      <span className="absolute bottom-0 left-2 right-2 h-0.5 rounded-full bg-primary-glow" />
                    )}
                  </Button>
                </Link>
              );
            })}
          </div>

          {/* ── User info + sign out ──────────────────────────────────────────── */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* User identity — hidden on very small screens */}
            <div className="hidden sm:flex flex-col items-end">
              <span className="text-xs font-medium text-foreground-dim leading-none">
                {profile?.name || profile?.email || user.email}
              </span>
              <Badge
                variant={isAdmin ? "accent" : "muted"}
                className="mt-1 text-[10px] px-1.5 py-0"
              >
                {profile?.role || "user"}
              </Badge>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={handleSignOut}
              className="gap-1.5 text-muted-foreground hover:text-red-400 hover:border-red-400/50 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>

        </div>
      </div>
    </nav>
  );
}
