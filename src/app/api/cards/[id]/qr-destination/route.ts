import { NextResponse } from "next/server";
import { authFailureResponse } from "@/lib/api-auth";
import { requireUser } from "@/lib/auth";
import { isValidQrDestinationUrl } from "@/lib/card-slug";
import { setCardQrDestinationForUser } from "@/lib/platform-store";

export const runtime = "nodejs";

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  let user;
  try {
    user = await requireUser();
  } catch (error) {
    return authFailureResponse(error) ?? NextResponse.json({ message: "Unable to authenticate this request." }, { status: 500 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body) ||
      !("qrDestinationUrl" in body) || typeof body.qrDestinationUrl !== "string") {
    return NextResponse.json({ message: "A QR destination URL is required." }, { status: 400 });
  }

  const destinationUrl = body.qrDestinationUrl.trim();
  if (!isValidQrDestinationUrl(destinationUrl)) {
    return NextResponse.json({ message: "Enter a valid HTTP or HTTPS destination URL." }, { status: 400 });
  }

  try {
    const { id } = await context.params;
    const card = await setCardQrDestinationForUser(user, id, destinationUrl);
    if (!card) return NextResponse.json({ message: "Visiting card not found." }, { status: 404 });
    return NextResponse.json({ qrDestinationUrl: card.qrDestinationUrl });
  } catch (error) {
    const authResponse = authFailureResponse(error);
    if (authResponse) return authResponse;
    console.error("Unable to update QR destination:", error);
    return NextResponse.json({ message: "Unable to update QR destination." }, { status: 500 });
  }
}
