import type { Metadata } from 'next';
import ReferenceForm from '@/components/ReferenceForm';

export const metadata: Metadata = {
  title: 'Your References | Recruitment Direct UK',
  robots: { index: false, follow: false },
};

interface Props {
  searchParams: Promise<{ d?: string }> | { d?: string };
}

export default async function Page({ searchParams }: Props) {
  const p = await searchParams;
  const d = typeof p?.d === 'string' ? p.d : undefined;
  return (
    <main>
      <ReferenceForm kind="candidate" d={d} />
    </main>
  );
}
