import { openReference } from '@/lib/referenceProxy';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export function GET(request: Request) {
  return openReference(request, 'r');
}
