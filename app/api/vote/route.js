import { NextResponse } from "next/server";
import { getSql, ensureReady, isLiveCategory } from "../../../lib/db";
import { rateLimited } from "../../../lib/rate-limit";

export const dynamic = "force-dynamic";

function notPooled(status = 503) {
  return NextResponse.json(
    { pooled: false, error: "Database not configured" },
    { status }
  );
}

function badRequest(error) {
  return NextResponse.json({ pooled: true, error }, { status: 400 });
}

// POST /api/vote { categoryId, candidateIds: [4 ids], deviceId }
// One ballot per device per category; re-voting replaces the previous four.
export async function POST(request) {
  const sql = getSql();
  if (!sql) return notPooled();

  let body;
  try {
    body = await request.json();
  } catch {
    return badRequest("Invalid JSON body");
  }
  const { categoryId, candidateIds, deviceId } = body ?? {};

  if (
    !Array.isArray(candidateIds) ||
    candidateIds.length !== 4 ||
    candidateIds.some((id) => typeof id !== "string" || !id) ||
    new Set(candidateIds).size !== 4
  ) {
    return badRequest("candidateIds must be exactly 4 distinct candidate ids");
  }
  if (typeof deviceId !== "string" || !deviceId || deviceId.length > 128) {
    return badRequest("deviceId is required");
  }
  if (rateLimited(`vote:${deviceId}`, 20)) {
    return NextResponse.json(
      { pooled: true, error: "Slow down — too many votes this minute" },
      { status: 429 }
    );
  }

  try {
    await ensureReady(sql);
    if (!(await isLiveCategory(sql, categoryId))) {
      return badRequest("Unknown categoryId");
    }

    const found = await sql`
      SELECT id FROM candidates
      WHERE category_id = ${categoryId} AND id = ANY(${candidateIds})`;
    if (found.length !== 4) {
      return badRequest("All 4 candidates must belong to the category");
    }

    const [ballot] = await sql`
      INSERT INTO ballots (category_id, device_id)
      VALUES (${categoryId}, ${deviceId})
      ON CONFLICT (category_id, device_id)
      DO UPDATE SET created_at = now()
      RETURNING id`;

    await sql`DELETE FROM ballot_picks WHERE ballot_id = ${ballot.id}`;
    await sql.query(
      `INSERT INTO ballot_picks (ballot_id, candidate_id)
       SELECT $1, unnest($2::text[])`,
      [ballot.id, candidateIds]
    );

    return NextResponse.json({ pooled: true, ok: true, categoryId });
  } catch (err) {
    console.error("POST /api/vote failed:", err?.message);
    return NextResponse.json(
      { pooled: false, error: "Database unavailable" },
      { status: 500 }
    );
  }
}

// DELETE /api/vote { categoryId, deviceId } — clears this device's ballot.
export async function DELETE(request) {
  const sql = getSql();
  if (!sql) return notPooled();

  let body;
  try {
    body = await request.json();
  } catch {
    return badRequest("Invalid JSON body");
  }
  const { categoryId, deviceId } = body ?? {};
  if (typeof deviceId !== "string" || !deviceId || deviceId.length > 128) {
    return badRequest("deviceId is required");
  }
  if (rateLimited(`vote:${deviceId}`, 20)) {
    return NextResponse.json(
      { pooled: true, error: "Slow down — too many requests this minute" },
      { status: 429 }
    );
  }

  try {
    await ensureReady(sql);
    if (!(await isLiveCategory(sql, categoryId))) {
      return badRequest("Unknown categoryId");
    }
    await sql`
      DELETE FROM ballots
      WHERE category_id = ${categoryId} AND device_id = ${deviceId}`;
    return NextResponse.json({ pooled: true, ok: true, categoryId });
  } catch (err) {
    console.error("DELETE /api/vote failed:", err?.message);
    return NextResponse.json(
      { pooled: false, error: "Database unavailable" },
      { status: 500 }
    );
  }
}
