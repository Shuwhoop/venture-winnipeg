import { Suspense } from "react";
import type {
  Metadata,
  Viewport
} from "next";

import Link from "next/link";

import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";
import "./styles/venture-theme.css";
import "./styles/venture-city-pulse-theme.css";
import "./styles/venture-city-pulse-theme-v1-1.css";
import "./styles/venture-dakota-polish.css";
import "./styles/venture-v1-tighten.css";
import "./styles/venture-ux.css";
import "./styles/venture-palette.css";

import {
  AdminRouteChrome,
  PublicRouteChrome
} from "@/components/app-route-chrome";

import {
  ServiceWorkerRegistration
} from "@/components/service-worker-registration";
import {
  RouteAccessibilityRuntime
} from "@/components/accessibility/route-accessibility";
import {
  ProfileHeaderAvatar
} from "@/components/profile/profile-header-avatar";

import {
  RouteScrollReset
} from "@/components/route-scroll-reset";
import { ReturnPathTracker } from "@/components/return-path-tracker";

import { VentureSupportAccess } from "@/components/venture-support-access";
import {
  THEME_INIT_SCRIPT,
  ThemeToggle
} from "@/components/theme-toggle";
export const metadata: Metadata = {
  title: "Venture",

  description:
    "Find what is happening in Winnipeg now: events, nightlife, food, culture, free finds, and local discoveries worth knowing about.",

  applicationName:
    "Venture",

  manifest: "/manifest.webmanifest",

  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Venture"
  },

  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" }
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }
    ]
  },

  formatDetection: {
    telephone: false
  }
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fdfaf6" },
    { media: "(prefers-color-scheme: dark)", color: "#121212" }
  ],

  width:
    "device-width",

  initialScale: 1,

  viewportFit:
    "cover"
};

export default function RootLayout({
  children
}: Readonly<{
  children:
    React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body
        className="venture-body venture-app-first"
        suppressHydrationWarning
      >
        <a
          className="skip-link"
          href="#venture-main-content"
        >
          Skip to main content
        </a>

        <RouteAccessibilityRuntime />
        <RouteScrollReset />
        <Suspense fallback={null}>
          <ReturnPathTracker />
        </Suspense>

        <div className="app-shell">
          <header className="app-header">
            <Link
              className="brand"
              href="/"
              aria-label="Venture by Boogie Bangers home"
            >
              <span className="brand-mark">
                <span>V</span>
                <i aria-hidden="true" />
              </span>

              <span className="brand-copy">
                <strong>
                  Venture
                </strong>

                <small>
                  Discover Your City.
                </small>
              </span>
            </Link>

            <ThemeToggle />

            <ProfileHeaderAvatar />
          </header>

          <AdminRouteChrome />

          <div
            id="venture-main-content"
            className="page-content"
            tabIndex={-1}
          >
            {children}
          </div>

          <PublicRouteChrome
            analyticsEnabled={
              process.env.NEXT_PUBLIC_ANALYTICS_ENABLED !==
              "false"
            }
            betaFeedbackEnabled={
              process.env.NEXT_PUBLIC_BETA_FEEDBACK_ENABLED !==
              "false"
            }
          />

          <ServiceWorkerRegistration />
        </div>
        <VentureSupportAccess />
      </body>
    </html>
  );
}
