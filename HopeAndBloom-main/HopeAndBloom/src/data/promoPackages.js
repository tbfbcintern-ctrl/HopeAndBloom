export const PROMO_PACKAGES = Object.freeze([
  {
    id: 'promo-a',
    name: 'Promo A',
    sessions: '10 Sessions',
    count: '10 therapy sessions',
    bonus: '+ 1 free session',
    price: '₱12,000',
    amountCents: 1200000
  },
  {
    id: 'promo-b',
    name: 'Promo B',
    sessions: '15 Sessions',
    count: '15 therapy sessions',
    bonus: '+ 2 free sessions',
    price: '₱18,000',
    amountCents: 1800000
  },
  {
    id: 'promo-c',
    name: 'Promo C',
    sessions: '20 Sessions',
    count: '20 therapy sessions',
    inclusions: ['2 free sessions', 'Free assessment', 'Uniform and handbook'],
    price: '₱24,000',
    amountCents: 2400000,
    featured: true
  }
]);
