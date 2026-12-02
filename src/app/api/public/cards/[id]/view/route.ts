import { NextResponse } from "next/server";
import { recordPublicCardView } from "@/lib/platform-store";

export const runtime = "nodejs";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    const viewCount = await recordPublicCardView(id);
    if (viewCount === null) {
      return NextResponse.json({ message: "Visiting card not found." }, { status: 404 });
    }
    return NextResponse.json({ viewCount });
  } catch (error) {
    console.error("Unable to record public visiting card view:", error);
    return NextResponse.json({ message: "Unable to record visiting card view." }, { status: 500 });
  }
}
