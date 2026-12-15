import type { Metadata } from 'next';
import ReferenceForm from '@/components/ReferenceForm';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'References | Recruitment Direct UK', robots: { index: false, follow: false }, referrer: 'no-referrer' };
export default async function Page({ searchParams }: { searchParams: Promise<{ d?: string | string[] }> }) {
  const { d } = await searchParams;
  return <ReferenceForm kind="candidate" token={typeof d === 'string' ? d : undefined} />;
}
