import { NextResponse } from 'next/server';
import { searchCompanies } from '@/lib/companies-house';

// GET /api/company-search?q=acme
// Lists matching UK companies from Companies House as the user types.
// Env: COMPANIES_HOUSE_API_KEY (server only). Without it the list is
// simply empty and the form still works by typing details by hand.

export async function GET(request: Request) {
  const q = (new URL(request.url).searchParams.get('q') ?? '').trim().slice(0, 100);
  if (q.length < 2) return NextResponse.json({ items: [] });

  const key = process.env.COMPANIES_HOUSE_API_KEY;
  if (!key) return NextResponse.json({ items: [], configured: false });

  try {
    const items = await searchCompanies(q, key);
    return NextResponse.json(
      { items },
      { headers: { 'Cache-Control': 'public, max-age=300' } },
    );
  } catch (err) {
    console.error('Company search failed:', err);
    return NextResponse.json({ items: [], error: 'unavailable' }, { status: 502 });
  }
}
