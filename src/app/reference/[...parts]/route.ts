import { proxyReference } from '@/lib/referenceProxy';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type Context = { params: Promise<{ parts: string[] }> };

export async function GET(request: Request, context: Context) {
  return proxyReference(request, (await context.params).parts);
}

export async function POST(request: Request, context: Context) {
  return proxyReference(request, (await context.params).parts);
}
