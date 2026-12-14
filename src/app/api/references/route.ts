import { referenceError } from '@/lib/referenceProxy';

// Retired: submissions must use their CallPilot token, consent and saved ATS identity.
// The website no longer refreshes a separate JobAdder token or accepts candidate IDs.
export function POST() {
  return referenceError(410, 'This form has been replaced. Please ask your consultant for a new personal reference link.');
}
