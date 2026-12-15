import { proxyReferenceData } from '@/lib/referenceProxy';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
type Context = { params: Promise<{ kind: string; token: string }> };
export async function GET(request: Request, context: Context) {
  const { kind, token } = await context.params;
  return proxyReferenceData(request, kind, token);
}
export async function POST(request: Request, context: Context) {
  const { kind, token } = await context.params;
  return proxyReferenceData(request, kind, token);
}
