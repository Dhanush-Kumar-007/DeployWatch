import { buildMeta, parsePagination } from '../src/common/utils/pagination';

describe('pagination helpers', () => {
  it('uses the default page and limit', () => {
    expect(parsePagination({})).toEqual({ page: 1, limit: 10, skip: 0 });
  });

  it('clamps the page to at least one and the limit to at most fifty', () => {
    expect(parsePagination({ page: 0, limit: 500 })).toEqual({
      page: 1,
      limit: 50,
      skip: 0,
    });
  });

  it('uses defaults for non-numeric inputs', () => {
    expect(parsePagination({ page: 'nope', limit: 'many' })).toEqual({
      page: 1,
      limit: 10,
      skip: 0,
    });
  });

  it('builds page metadata including an empty result set', () => {
    expect(buildMeta(21, 2, 10)).toEqual({
      page: 2,
      limit: 10,
      total: 21,
      totalPages: 3,
    });
    expect(buildMeta(0, 1, 10).totalPages).toBe(0);
  });
});
