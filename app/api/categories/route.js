import { NextResponse } from "next/server";
import { getSql, ensureReady } from "../../../lib/db";

export const dynamic = "force-dynamic";

// GET /api/categories
// -> { pooled: true, groups: [{id,title,subtitle,sortOrder}],
//      categories: [{id,parentId,title,subtitle,emoji,sortOrder,
//                    candidates:[{id,name,subtitle,aliases}]}] }
// Playable categories are status='live' (NULL = legacy live);
// grouping parents are returned separately for the Browse tree.
// Neon is the source of truth: console edits appear without redeploy.
// Without DATABASE_URL: 503 { pooled: false } and the client falls
// back to bundled lib/data.json.
export async function GET() {
  const sql = getSql();
  if (!sql) {
    return NextResponse.json(
      { pooled: false, error: "Database not configured" },
      { status: 503 }
    );
  }
  try {
    await ensureReady(sql);
    const catRows = await sql`
      SELECT id, name, emoji, parent_id, subtitle, status, sort_order
      FROM categories
      ORDER BY sort_order NULLS LAST, name ASC`;
    const candRows = await sql`
      SELECT id, category_id, name, subtitle, aliases, sort_order
      FROM candidates
      ORDER BY sort_order NULLS LAST, name ASC`;

    const parseAliases = (raw) => {
      if (!raw) return [];
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.map(String);
      } catch {
        // fall through to pipe/semicolon format from manual edits
      }
      return String(raw).split(/[|;]/).map((a) => a.trim()).filter(Boolean);
    };

    const byCategory = new Map();
    for (const r of candRows) {
      if (!byCategory.has(r.category_id)) byCategory.set(r.category_id, []);
      byCategory.get(r.category_id).push({
        id: r.id,
        name: r.name,
        subtitle: r.subtitle ?? "",
        aliases: parseAliases(r.aliases),
      });
    }

    const isLive = (r) => r.status === "live" || r.status === null;
    const categories = catRows
      .filter((r) => isLive(r) && byCategory.has(r.id))
      .map((r) => ({
        id: r.id,
        parentId: r.parent_id ?? null,
        title: r.name,
        subtitle: r.subtitle ?? "",
        emoji: r.emoji ?? "🏔️",
        sortOrder: r.sort_order ?? 0,
        candidates: byCategory.get(r.id),
      }));
    const liveIds = new Set(categories.map((c) => c.id));
    const groups = catRows
      .filter((r) => !liveIds.has(r.id))
      .map((r) => ({
        id: r.id,
        title: r.name,
        subtitle: r.subtitle ?? "",
        sortOrder: r.sort_order ?? 0,
      }));

    return NextResponse.json({ pooled: true, groups, categories });
  } catch (err) {
    console.error("GET /api/categories failed:", err?.message);
    return NextResponse.json(
      { pooled: false, error: "Database unavailable" },
      { status: 500 }
    );
  }
}
