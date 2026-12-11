import { NextRequest, NextResponse } from "next/server";
import { searchGlobalTickers } from "@/lib/data/marketProviders";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (q.length < 1 || q.length > 40) {
    return NextResponse.json({ results: [] }, { status: 200 });
  }

  const results = await searchGlobalTickers(q);
  return NextResponse.json(
    { results },
    {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=7200",
      },
    }
  );
}
