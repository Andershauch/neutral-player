import { NextResponse } from "next/server";
import { SetupAlreadyCompleteError, isSetupComplete, runInitialSetup } from "@/lib/setup";
import { validateSetupInput } from "@/lib/setup-validation";
import { getRequestIdFromRequest, logApiError, logApiInfo, logApiWarn } from "@/lib/observability";
import { buildRateLimitKey, checkRateLimit, rateLimitExceededResponse } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const requestId = getRequestIdFromRequest(request);

  try {
    const limit = checkRateLimit({
      key: buildRateLimitKey("setup", request),
      max: 10,
      windowMs: 10 * 60 * 1000,
    });
    if (!limit.ok) return rateLimitExceededResponse(limit);

    if (await isSetupComplete()) {
      logApiWarn(request, "Setup rejected: already complete");
      return NextResponse.json({ error: "Setup er allerede gennemført." }, { status: 409 });
    }

    const validation = validateSetupInput(await request.json().catch(() => null));
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const result = await runInitialSetup(validation.value);
    logApiInfo(request, "Setup completed", { organizationId: result.organizationId });
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof SetupAlreadyCompleteError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    logApiError(request, "Setup route crashed", error);
    return NextResponse.json({ error: "Setup kunne ikke gennemføres.", requestId }, { status: 500 });
  }
}
