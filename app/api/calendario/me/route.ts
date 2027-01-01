import { NextResponse } from "next/server";
import { isAuthError, requireMember } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const member = await requireMember(request);
    return NextResponse.json({
      email: member.email.toLowerCase(),
      name: member.name || "Leitora",
      avatarUrl: member.avatarUrl || null,
    });
  } catch (error) {
    if (isAuthError(error)) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }
}
