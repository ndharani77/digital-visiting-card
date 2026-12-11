import { NextResponse } from "next/server";
import { authFailureResponse } from "@/lib/api-auth";
import { AuthorizationError, requireUser } from "@/lib/auth";
import { readJsonPlatform, updateJsonPlatform } from "@/lib/json-store";

export const runtime = "nodejs";

const DEFAULT_SIDEBAR_LOGO = "/brihaspathi-sidebar-logo.svg";
const MAX_LOGO_DATA_LENGTH = 700_000;

function requireSuperAdmin(role: string) {
  if (role !== "SUPER_ADMIN") throw new AuthorizationError();
}

function isSidebarLogo(value: unknown): value is string {
  return value === DEFAULT_SIDEBAR_LOGO ||
    (typeof value === "string" &&
      value.length <= MAX_LOGO_DATA_LENGTH &&
      /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value));
}

export async function GET() {
  try {
    const user = await requireUser();
    requireSuperAdmin(user.role);
    const state = await readJsonPlatform();
    return NextResponse.json({
      sidebarLogoData: state.platformSettings?.superAdminSidebarLogoData ?? DEFAULT_SIDEBAR_LOGO,
    });
  } catch (error) {
    const authResponse = authFailureResponse(error);
    if (authResponse) return authResponse;
    console.error("Unable to load superadmin sidebar logo:", error);
    return NextResponse.json({ message: "Unable to load superadmin sidebar logo." }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  let user;
  try {
    user = await requireUser();
    requireSuperAdmin(user.role);
  } catch (error) {
    return authFailureResponse(error) ?? NextResponse.json({ message: "Unable to authorize this request." }, { status: 500 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body) ||
      !("sidebarLogoData" in body) || !isSidebarLogo(body.sidebarLogoData)) {
    return NextResponse.json({ message: "Choose a PNG, JPEG, or WebP logo no larger than 500 KB." }, { status: 400 });
  }
  const logoData = body.sidebarLogoData;

  try {
    const sidebarLogoData = await updateJsonPlatform((state) => {
      state.platformSettings = {
        ...state.platformSettings,
        superAdminSidebarLogoData: logoData,
      };
      return state.platformSettings.superAdminSidebarLogoData;
    });
    return NextResponse.json({ sidebarLogoData });
  } catch (error) {
    console.error("Unable to save superadmin sidebar logo:", error);
    return NextResponse.json({ message: "Unable to save superadmin sidebar logo." }, { status: 500 });
  }
}
