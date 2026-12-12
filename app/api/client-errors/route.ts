import { NextRequest, NextResponse } from "next/server";

import { limitPublicWrite } from "@/lib/api/production-protection";
import { isSameOriginRequest } from "@/lib/api/same-origin";
import { readClientErrorReport } from "@/lib/client-error-report";
import { sendErrorAlert } from "@/lib/notifications/error-alert";

const MAX_BODY_BYTES = 8 * 1024;

// Browser crashes reported by app/error.tsx and app/global-error.tsx.
// Emails go through sendErrorAlert (live site only, 1 per error per hour,
// 20 a day). Replies carry no detail: nothing here is for the visitor.
export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return new NextResponse(null, { status: 403 });
  }

  const limited = await limitPublicWrite(request, {
    scope: "client-error",
    limit: 10,
    windowMs: 60 * 60 * 1000,
    message: "Too many reports."
  });
  if (limited) return limited;

  const raw = await request.text().catch(() => "");
  if (!raw || raw.length > MAX_BODY_BYTES) {
    return new NextResponse(null, { status: 400 });
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return new NextResponse(null, { status: 400 });
  }

  const report = readClientErrorReport(body);
  if (!report) {
    return new NextResponse(null, { status: 400 });
  }

  const error = new Error(report.message);
  error.name = report.name;
  error.stack = `${report.name}: ${report.message}\n${report.stack}`;

  await sendErrorAlert({
    source: report.kind === "whole-app" ? "browser (whole app crashed)" : "browser (page crashed)",
    path: report.path,
    error
  });

  return new NextResponse(null, { status: 204 });
}
