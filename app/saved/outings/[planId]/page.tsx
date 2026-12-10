import { redirect } from "next/navigation";

// Saved outings open in the same view as a freshly built one. This address
// stays so older links and bookmarks still land on the outing.
export default async function SavedOutingPage({
  params
}: {
  params: Promise<{ planId: string }>;
}) {
  const { planId } = await params;

  redirect(
    `/build-outing/results?saved=${encodeURIComponent(planId)}`
  );
}
