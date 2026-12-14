import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { supabaseServerFetch } from "@/lib/supabase/fetch";

export const dynamic = "force-dynamic";

// Public endpoint: says only whether the database answers. The real error
// goes to the server log, never to the visitor (it can name tables,
// columns or settings).
function unhealthy() {
  return NextResponse.json(
    { ok: false, error: "Venture can't reach its database right now." },
    { status: 503 },
  );
}

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

  if (!url || !publishableKey) {
    console.error("Supabase health-check: environment variables missing", {
      hasUrl: Boolean(url),
      hasPublishableKey: Boolean(publishableKey),
    });

    return unhealthy();
  }

  try {
    const supabase = createClient(url, publishableKey, {
      global: {
        fetch: supabaseServerFetch,
      },
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });

    const { count, error } = await supabase.from("places").select("id", {
      count: "exact",
      head: true,
    });

    if (error) {
      console.error("Supabase health-check error:", error);

      return unhealthy();
    }

    return NextResponse.json({
      ok: true,
      message: "Venture is connected to Supabase.",
      placesCount: count ?? 0,
    });
  } catch (error) {
    console.error("Supabase health-check exception:", error);

    return unhealthy();
  }
}
