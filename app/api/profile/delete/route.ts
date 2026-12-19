import {
  NextResponse
} from "next/server";

import {
  unsubscribeResendContact
} from "@/lib/newsletter/resend";

import {
  getSupabaseAdminClient
} from "@/lib/supabase/admin";

import {
  requireProfileUser
} from "@/lib/profile-server";

import {
  consumeSharedRateLimit,
  getRequestAddress,
  rateLimitHeaders
} from "@/lib/server-rate-limit";
import { isSameOriginRequest } from "@/lib/api/same-origin";
import {
  DELETED_SUBMITTER,
  deleteAccount,
  exactEmailPattern,
  isDeleteConfirmed,
  type AccountDeletionStore
} from "@/lib/profile/account-deletion";

export const runtime = "nodejs";

const AVATAR_PAGE_SIZE = 100;

// The real database and email calls behind each deletion step.
function createDeletionStore(
  admin: ReturnType<typeof getSupabaseAdminClient>
): AccountDeletionStore {
  return {
    async listAvatarPaths(userId) {
      const paths: string[] = [];
      for (let offset = 0; offset < 10_000; offset += AVATAR_PAGE_SIZE) {
        const result = await admin.storage
          .from("avatars")
          .list(userId, { limit: AVATAR_PAGE_SIZE, offset });
        if (result.error) throw result.error;
        const files = result.data ?? [];
        paths.push(...files.map((item) => `${userId}/${item.name}`));
        if (files.length < AVATAR_PAGE_SIZE) break;
      }
      return paths;
    },
    async removeAvatarPaths(paths) {
      const result = await admin.storage.from("avatars").remove(paths);
      if (result.error) throw result.error;
    },
    async listSharedGroupOutings(offset, limit) {
      const result = await admin
        .from("outings")
        .select("id, owner_id, generated_plan")
        .eq("planning_mode", "group")
        .eq("visibility", "shared")
        .order("id")
        .range(offset, offset + limit - 1);
      if (result.error) throw result.error;
      return result.data ?? [];
    },
    async updateOutingPlan(outingId, plan) {
      const result = await admin
        .from("outings")
        .update({ generated_plan: plan })
        .eq("id", outingId);
      if (result.error) throw result.error;
    },
    async deleteOwnedOutings(userId) {
      const result = await admin.from("outings").delete().eq("owner_id", userId);
      if (result.error) throw result.error;
    },
    async scrubSubmittedContactDetails(userId, email) {
      const nowIso = new Date().toISOString();
      const anonymousSubmitter = {
        submitter_name: DELETED_SUBMITTER.name,
        submitter_email: DELETED_SUBMITTER.email,
        submitter_phone: null,
        submitter_notes: null,
        consent_to_contact: false,
        updated_at: nowIso
      };

      const byAccount = await admin
        .from("listing_submissions")
        .update(anonymousSubmitter)
        .eq("submitted_by", userId);
      if (byAccount.error) throw byAccount.error;

      const pattern = email ? exactEmailPattern(email) : null;
      if (!email || !pattern) return;

      // citext column: eq already ignores case.
      const byEmail = await admin
        .from("listing_submissions")
        .update(anonymousSubmitter)
        .eq("submitter_email", email);
      if (byEmail.error) throw byEmail.error;

      const requests = await admin
        .from("explore_listing_requests")
        .update({ contact_email: null, updated_at: nowIso })
        .ilike("contact_email", pattern);
      if (requests.error) throw requests.error;

      const feedback = await admin
        .from("beta_feedback")
        .update({ contact_email: null, permission_to_contact: false, updated_at: nowIso })
        .ilike("contact_email", pattern);
      if (feedback.error) throw feedback.error;
    },
    async markNewsletterUnsubscribed(email, nowIso) {
      const result = await admin
        .from("newsletter_subscribers")
        .update({
          first_name: "Former subscriber",
          status: "unsubscribed",
          unsubscribed_at: nowIso,
          updated_at: nowIso
        })
        .eq("email_normalized", email);
      if (result.error) throw result.error;
    },
    async unsubscribeEmailContact(email) {
      await unsubscribeResendContact(email);
    },
    async deleteAuthUser(userId) {
      const result = await admin.auth.admin.deleteUser(userId, false);
      if (result.error) throw result.error;
    }
  };
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json(
      { error: "This account request came from an untrusted origin." },
      { status: 403 }
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "The deletion request could not be read." },
      { status: 400 }
    );
  }

  if (!isDeleteConfirmed(body)) {
    return NextResponse.json(
      { error: "Type DELETE to confirm permanent account deletion." },
      { status: 400 }
    );
  }

  try {
    const { user } = await requireProfileUser();
    const rateLimit = await consumeSharedRateLimit({
      key: `account:delete:${user.id}:${getRequestAddress(request)}`,
      limit: 5,
      windowMs: 60 * 60 * 1000
    });

    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Too many account requests were submitted. Try again shortly." },
        {
          status: 429,
          headers: rateLimitHeaders(rateLimit)
        }
      );
    }

    await deleteAccount(
      createDeletionStore(getSupabaseAdminClient()),
      user,
      new Date()
    );

    return NextResponse.json(
      {
        ok: true,
        message: "Your Venture account was deleted."
      },
      { headers: rateLimitHeaders(rateLimit) }
    );
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "UNAUTHENTICATED"
    ) {
      return NextResponse.json(
        { error: "Sign in before deleting your account." },
        { status: 401 }
      );
    }

    console.error("Unable to delete Venture account:", error);

    return NextResponse.json(
      {
        error:
          "Venture could not finish every account-deletion step. Your request was logged; try again or contact Venture support before creating another account."
      },
      { status: 500 }
    );
  }
}
