"use server";

import {
  headers
} from "next/headers";

import {
  redirect
} from "next/navigation";

import {
  consumeSharedRateLimit
} from "@/lib/server-rate-limit";

import {
  isVentureAdminEmail
} from "@/lib/auth/admin";

import {
  getSupabaseServerClient
} from "@/lib/supabase/server";


function readCredential(
  formData: FormData,
  key: string,
  maximumLength: number
): string {
  const value =
    formData.get(key);

  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.length >
      maximumLength
  ) {
    redirect(
      "/admin/login?error=invalid"
    );
  }

  return value.trim();
}


export async function loginAdmin(
  formData: FormData
) {
  const email =
    readCredential(
      formData,
      "email",
      320
    ).toLowerCase();

  const password =
    readCredential(
      formData,
      "password",
      512
    );

  // The password check runs on Venture's server, so Supabase only sees the
  // server's address. Limit guesses here, per visitor and per account.
  const requestHeaders =
    await headers();

  const address =
    (
      requestHeaders
        .get("x-forwarded-for")
        ?.split(",")[0]
        ?.trim() ||
      requestHeaders
        .get("x-real-ip")
        ?.trim() ||
      "unknown"
    ).slice(0, 128);

  const loginWindowMs =
    15 * 60 * 1000;

  const [byAddress, byAccount] =
    await Promise.all([
      consumeSharedRateLimit({
        key: `admin-login:ip:${address}`,
        limit: 10,
        windowMs: loginWindowMs
      }),
      consumeSharedRateLimit({
        key: `admin-login:email:${email}`,
        limit: 20,
        windowMs: loginWindowMs
      })
    ]);

  if (
    !byAddress.allowed ||
    !byAccount.allowed
  ) {
    redirect(
      "/admin/login?error=rate"
    );
  }

  const supabase =
    await getSupabaseServerClient();

  const {
    data,
    error
  } =
    await supabase
      .auth
      .signInWithPassword({
        email,
        password
      });

  if (
    error ||
    !data.user
  ) {
    redirect(
      "/admin/login?error=invalid"
    );
  }

  if (
    !isVentureAdminEmail(
      data.user.email
    )
  ) {
    await supabase
      .auth
      .signOut();

    redirect(
      "/admin/login?error=denied"
    );
  }

  redirect(
    "/admin/submissions"
  );
}


export async function logoutAdmin() {
  const supabase =
    await getSupabaseServerClient();

  await supabase
    .auth
    .signOut();

  redirect(
    "/admin/login?signedOut=1"
  );
}
