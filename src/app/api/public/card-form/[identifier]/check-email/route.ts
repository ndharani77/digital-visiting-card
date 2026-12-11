import { NextResponse } from "next/server";
import { validateCardField } from "@/lib/card-validation";
import { findDuplicatePublicCard, getPublicCardFormSettings } from "@/lib/platform-store";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ identifier: string }> };

export async function GET(request: Request, context: RouteContext) {
  try {
    const { identifier } = await context.params;
    const settings = await getPublicCardFormSettings(identifier);
    if (!settings) {
      return NextResponse.json({ message: "This card form link is invalid or has expired." }, { status: 404 });
    }

    const email = new URL(request.url).searchParams.get("email")?.trim() ?? "";
    const validationError = validateCardField("email", email);
    if (validationError) return NextResponse.json({ message: validationError }, { status: 400 });

    const duplicateCard = await findDuplicatePublicCard(identifier, { email });
    return NextResponse.json({ duplicateCard });
  } catch (error) {
    console.error("Unable to check for an existing card by email:", error);
    return NextResponse.json({ message: "Unable to check for an existing card." }, { status: 500 });
  }
}
