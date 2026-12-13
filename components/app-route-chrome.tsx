"use client";

import {
  Suspense,
  useEffect
} from "react";

import {
  usePathname
} from "next/navigation";

import {
  AdminCommandBar
} from "@/components/admin/admin-command-bar";
import {
  VentureAnalytics
} from "@/components/analytics/venture-analytics";
import {
  BetaFeedback
} from "@/components/beta-feedback/beta-feedback";
import {
  BottomNav
} from "@/components/bottom-nav";
import {
  AppFoundationRuntime
} from "@/components/app-foundation/app-foundation";
import {
  AccountSyncRuntime
} from "@/components/account-sync/account-sync";

const ADMIN_AUTH_PATHS = [
  "/admin/login",
  "/admin/forgot-password",
  "/admin/reset-password"
];

const WEBSITE_PATHS = [
  "/newsletter",
  "/submit",
  "/privacy",
  "/terms",
  "/support",
  "/accessibility"
];

function useRouteKind() {
  const pathname = usePathname();
  const isAdmin =
    pathname === "/admin" ||
    pathname.startsWith("/admin/");
  const isAdminAuth =
    ADMIN_AUTH_PATHS.some(
      (path) => pathname.startsWith(path)
    );
  const isWebsite = WEBSITE_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`)
  );

  return {
    pathname,
    isAdmin,
    isAdminAuth,
    isWebsite
  };
}

export function AdminRouteChrome() {
  const {
    isAdmin,
    isAdminAuth
  } = useRouteKind();

  useEffect(() => {
    const shouldUseAdminShell =
      isAdmin && !isAdminAuth;

    document.body.classList.toggle(
      "venture-admin-route",
      shouldUseAdminShell
    );

    return () => {
      document.body.classList.remove(
        "venture-admin-route"
      );
    };
  }, [isAdmin, isAdminAuth]);

  if (!isAdmin || isAdminAuth) {
    return null;
  }

  return (
    <>
      <style>{`
        .venture-body.venture-admin-route .app-shell {
          width: min(100%, 1440px);
          padding-bottom: 28px;
          /* clip, not hidden: keeps rounded corners but lets sticky bars stick */
          overflow: clip;
        }

        .venture-body.venture-admin-route .page-content {
          padding: 22px clamp(16px, 2.4vw, 34px) 46px;
        }

        @media (max-width: 720px) {
          .venture-body.venture-admin-route .page-content {
            padding: 14px 10px 32px;
          }
        }
      `}</style>
      <AdminCommandBar />
    </>
  );
}

export function PublicRouteChrome({
  analyticsEnabled,
  betaFeedbackEnabled
}: {
  analyticsEnabled: boolean;
  betaFeedbackEnabled: boolean;
}) {
  const {
    pathname,
    isAdmin,
    isWebsite
  } = useRouteKind();

  if (isAdmin) {
    return null;
  }

  if (isWebsite) {
    return analyticsEnabled ? (
      <Suspense fallback={null}>
        <VentureAnalytics />
      </Suspense>
    ) : null;
  }

  return (
    <>
      <AppFoundationRuntime showInstall={pathname === "/"} />
      <AccountSyncRuntime />
      <BottomNav />
      {analyticsEnabled ? (
        <Suspense fallback={null}>
          <VentureAnalytics />
        </Suspense>
      ) : null}
      {betaFeedbackEnabled &&
      pathname === "/" ? (
        <BetaFeedback />
      ) : null}
    </>
  );
}
