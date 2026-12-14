import { describe, expect, it } from 'vitest';
import { toCompanyMatch } from './companies-house';

describe('toCompanyMatch', () => {
  it('maps a Companies House search item to form fields', () => {
    const m = toCompanyMatch({
      title: 'RJT EXCAVATIONS LIMITED',
      company_number: 'SC118090',
      company_status: 'active',
      address_snippet: '65 Sussex Street, Glasgow, G41 1DX',
      address: {
        premises: '65',
        address_line_1: 'Sussex Street',
        locality: 'Glasgow',
        postal_code: 'G41 1DX',
        country: 'Scotland',
      },
    });
    expect(m).toEqual({
      name: 'RJT EXCAVATIONS LIMITED',
      number: 'SC118090',
      status: 'active',
      address: '65 Sussex Street, Glasgow, G41 1DX',
      street: '65 Sussex Street',
      city: 'Glasgow',
      county: '',
      postcode: 'G41 1DX',
      countryCode: 'GB',
    });
  });

  it('skips items with no name or number', () => {
    expect(toCompanyMatch({ title: 'X' })).toBeNull();
  });
});
