import type {
  OutingDraft
} from "@/lib/outings/outing-draft";
import type {
  GeneratedOutingPlan
} from "@/lib/saved-outings";

// Everything shareOuting needs from the browser and the rest of the app is
// passed in, so the steps can be tested without a browser.
export type ShareOutingDeps = {
  storedDraft: string | null;
  parseDraft: (value: unknown) => OutingDraft | null;
  shareText: string;
  fetchShareLink: (
    input: string,
    init: RequestInit
  ) => Promise<Response>;
  // Undefined when the device has no share sheet.
  nativeShare?: (data: ShareData) => Promise<void>;
  copyText: (text: string) => Promise<void>;
  // Called once the draft checks out and the share link request starts.
  onStart: () => void;
};

// Creates a share link for the outing, then opens the device share sheet
// or copies the link. Returns the message to show the person
// ("" if they closed the share sheet).
export async function shareOuting(
  plan: GeneratedOutingPlan,
  deps: ShareOutingDeps
): Promise<string> {
  if (!deps.storedDraft) {
    return "The outing setup could not be found.";
  }

  let parsedValue: unknown;

  try {
    parsedValue = JSON.parse(deps.storedDraft);
  } catch {
    return "The outing setup could not be read.";
  }

  const draft = deps.parseDraft(parsedValue);

  if (!draft) {
    return "The outing setup is incomplete or no longer supported.";
  }

  deps.onStart();

  try {
    const response = await deps.fetchShareLink(
      "/api/outings/share",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          draft,
          plan
        })
      }
    );

    const responseText = await response.text();

    let result: {
      shareUrl?: string;
      shareCode?: string;
      error?: string;
    };

    try {
      result = JSON.parse(responseText);
    } catch {
      throw new Error(
        `Share request failed with status ${response.status}.`
      );
    }

    if (!response.ok || !result.shareUrl) {
      throw new Error(
        result.error ||
        "The share link could not be created."
      );
    }

    if (deps.nativeShare) {
      await deps.nativeShare({
        title: plan.title,
        text: deps.shareText,
        url: result.shareUrl
      });

      return "Outing shared.";
    }

    await deps.copyText(
      `${deps.shareText}\n\n${result.shareUrl}`
    );

    return "Share link copied to your clipboard.";
  } catch (error) {
    if (
      error instanceof DOMException &&
      error.name === "AbortError"
    ) {
      return "";
    }

    return error instanceof Error
      ? error.message
      : "The outing could not be shared.";
  }
}
