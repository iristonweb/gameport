import { NextResponse } from "next/server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
function disabled() {
  return NextResponse.json(
    {
      error: "AVATAR_UPLOAD_DISABLED",
      message: "GAMEPORT использует Steam-аватар. Загрузка своего аватара отключена на текущем этапе.",
    },
    {
      status: 410,
      headers: {
        "cache-control": "no-store",
        "x-gameport-avatar-disabled": "1",
      },
    }
  );
}
export async function GET() {
  return disabled();
}
export async function POST() {
  return disabled();
}
export async function PUT() {
  return disabled();
}
export async function PATCH() {
  return disabled();
}
export async function DELETE() {
  return disabled();
}