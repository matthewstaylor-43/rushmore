import { NextResponse } from "next/server";
import { getSql, ensureReady, isLiveCategory } from "../../../lib/db";

export const dynamic = "force-dynamic";

// GET /api/results?categoryId=us-cities
// -> { pooled: true, categoryId, totalBallots,
//      results: [{ candidateId, name, count, pct }] (all, sorted desc),
//      top: first 10 of results }
// pct = percentage of ballots (lists) the candidate appears on.
// Without DATABASE_URL: 503 { pooled: false } so the client falls back
// to on-device counts.
export async function GET(request) {
  const sql = getSql();
  if (!sql) {
    return NextResponse.json(
      { pooled: false, error: "Database not configured" },
      { status: 503 }
    );
  }

  const categoryId = new URL(request.url).searchParams.get("categoryId");

  try {
    await ensureReady(sql);
    if (!(await isLiveCategory(sql, categoryId))) {
      return NextResponse.json(
        { pooled: true, error: "Unknown categoryId" },
        { status: 400 }
      );
    }

    const [{ total }] = await sql`
      SELECT count(*)::int AS total FROM ballots WHERE category_id = ${categoryId}`;

    const rows = await sql`
      SELECT c.id AS candidate_id, c.name,
             count(p.ballot_id)::int AS count
      FROM candidates c
      LEFT JOIN ballot_picks p ON p.candidate_id = c.id
      LEFT JOIN ballots b ON b.id = p.ballot_id AND b.category_id = ${categoryId}
      WHERE c.category_id = ${categoryId}
      GROUP BY c.id, c.name
      ORDER BY count DESC, c.name ASC`;

    const results = rows.map((r) => ({
      candidateId: r.candidate_id,
      name: r.name,
      count: r.count,
      pct: total ? Math.round((r.count / total) * 1000) / 10 : 0,
    }));

    return NextResponse.json({
      pooled: true,
      categoryId,
      totalBallots: total,
      results,
      top: results.slice(0, 10),
    });
  } catch (err) {
    console.error("GET /api/results failed:", err?.message);
    return NextResponse.json(
      { pooled: false, error: "Database unavailable" },
      { status: 500 }
    );
  }
}
