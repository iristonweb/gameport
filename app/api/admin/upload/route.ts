import { NextRequest, NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { requireAdmin } from "@/lib/admin-auth";
export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });
  const form = await req.formData();
  const file = form.get("file") as File;
  const kind = form.get("kind") as string;
  if (!file) return NextResponse.json({ error: "No file" }, { status: 400 });
  if (file.size > 5 * 1024 * 1024) return NextResponse.json({ error: "Too large" }, { status: 400 });
  const filename = `${kind}-${Date.now()}.${file.name.split(".").pop()}`;
  const blob = await put(filename, file, { access: "public" });
  return NextResponse.json({ url: blob.url });
}