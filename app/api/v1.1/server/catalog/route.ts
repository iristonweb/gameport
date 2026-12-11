import { NextResponse } from "next/server";
import { db } from "../../../../../packages/db/src/client";
import { servers } from "../../../../../packages/db/src/schema";
export async function GET() {
  const rows = await db.select({ id: servers.id, name: servers.name, address: servers.address, port: servers.port }).from(servers).limit(500);
  return NextResponse.json({ servers: rows });
}