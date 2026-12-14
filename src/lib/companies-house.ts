// Companies House company search, used by the credit account form so a
// company can be picked as it is typed and its number and registered
// address filled in for the later credit check.
//
// Needs a free REST API key from
// https://developer.company-information.service.gov.uk/ set as
// COMPANIES_HOUSE_API_KEY on the server. The key never reaches the browser.

export interface CompanyMatch {
  name: string;
  number: string;
  status: string;
  /** One-line registered address, for showing in the list. */
  address: string;
  street: string;
  city: string;
  county: string;
  postcode: string;
  countryCode: string;
}

interface CHAddress {
  address_line_1?: string;
  address_line_2?: string;
  premises?: string;
  locality?: string;
  region?: string;
  postal_code?: string;
  country?: string;
}

interface CHItem {
  title?: string;
  company_number?: string;
  company_status?: string;
  address_snippet?: string;
  address?: CHAddress;
}

const SEARCH_URL = 'https://api.company-information.service.gov.uk/search/companies';

const COUNTRY_CODES: Record<string, string> = {
  'united kingdom': 'GB',
  england: 'GB',
  scotland: 'GB',
  wales: 'GB',
  'northern ireland': 'GB',
  'england and wales': 'GB',
  'great britain': 'GB',
  uk: 'GB',
};

export function toCompanyMatch(item: CHItem): CompanyMatch | null {
  if (!item.title || !item.company_number) return null;
  const a = item.address ?? {};
  const line1 = [a.premises, a.address_line_1].filter(Boolean).join(' ');
  const street = [line1, a.address_line_2].filter(Boolean).join(', ');
  const country = (a.country ?? '').trim().toLowerCase();
  return {
    name: item.title,
    number: item.company_number,
    status: item.company_status ?? '',
    address:
      item.address_snippet ??
      [street, a.locality, a.region, a.postal_code].filter(Boolean).join(', '),
    street,
    city: a.locality ?? '',
    county: a.region ?? '',
    postcode: a.postal_code ?? '',
    countryCode: country ? COUNTRY_CODES[country] ?? '' : 'GB',
  };
}

export async function searchCompanies(
  query: string,
  apiKey: string,
  limit = 8,
): Promise<CompanyMatch[]> {
  const url = `${SEARCH_URL}?q=${encodeURIComponent(query)}&items_per_page=${limit}`;
  const res = await fetch(url, {
    headers: {
      // Companies House uses HTTP Basic auth: the key is the username, no password.
      Authorization: `Basic ${Buffer.from(`${apiKey}:`).toString('base64')}`,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) throw new Error(`Companies House search failed: ${res.status}`);
  const body = (await res.json()) as { items?: CHItem[] };
  return (body.items ?? [])
    .map(toCompanyMatch)
    .filter((m): m is CompanyMatch => m !== null);
}
