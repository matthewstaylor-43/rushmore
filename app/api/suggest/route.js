import { NextResponse } from "next/server";
import { getSql, ensureReady, isLiveCategory } from "../../../lib/db";
import { rateLimited } from "../../../lib/rate-limit";

export const dynamic = "force-dynamic";

// POST /api/suggest { categoryId, text, deviceId }
// Stores a candidate suggestion for review (status 'pending').
export async function POST(request) {
  const sql = getSql();
  if (!sql) {
    return NextResponse.json(
      { pooled: false, error: "Database not configured" },
      { status: 503 }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { pooled: true, error: "Invalid JSON body" },
      { status: 400 }
    );
  }
  const { categoryId, deviceId } = body ?? {};
  const text = typeof body?.text === "string" ? body.text.trim() : "";

  if (!text || text.length > 200) {
    return NextResponse.json(
      { pooled: true, error: "text must be 1–200 characters" },
      { status: 400 }
    );
  }

  if (rateLimited(`suggest:${typeof deviceId === "string" ? deviceId : "anon"}`, 5)) {
    return NextResponse.json(
      { pooled: true, error: "Slow down — too many suggestions this minute" },
      { status: 429 }
    );
  }

  try {
    await ensureReady(sql);
    if (!(await isLiveCategory(sql, categoryId))) {
      return NextResponse.json(
        { pooled: true, error: "Unknown categoryId" },
        { status: 400 }
      );
    }
    await sql`
      INSERT INTO suggestions (category_id, text, device_id)
      VALUES (${categoryId}, ${text},
              ${typeof deviceId === "string" && deviceId.length <= 128 ? deviceId : null})`;
    return NextResponse.json({ pooled: true, ok: true });
  } catch (err) {
    console.error("POST /api/suggest failed:", err?.message);
    return NextResponse.json(
      { pooled: false, error: "Database unavailable" },
      { status: 500 }
    );
  }
}
