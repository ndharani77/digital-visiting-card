import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: "Authentication is required." }, { status: 401 });
  if (user.role !== "SUPER_ADMIN") {
    return NextResponse.json({ message: "Only Super Admins can access this endpoint." }, { status: 403 });
  }
  return NextResponse.json(
    { message: "Company switching is no longer available for Super Admins." },
    { status: 410 }
  );
}
