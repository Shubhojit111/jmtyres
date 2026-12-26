/* Locally cached manufacturer marks used for brand identification, not proof of authorisation. */
export const brandLogos = {
  'Apollo': { src: '/brand-logos/apollo.svg', width: 300, height: 107 },
  'Bridgestone': { src: '/brand-logos/bridgestone.svg', width: 253, height: 32 },
  'CEAT': { src: '/brand-logos/ceat.png', width: 300, height: 89 },
  'Continental': { src: '/brand-logos/continental.png', width: 280, height: 165 },
  'Goodyear': { src: '/brand-logos/goodyear.png', width: 460, height: 82, dark: true },
  'Ital': { src: '/brand-logos/ital.svg', width: 240, height: 80 },
  'JK Tyre': { src: '/brand-logos/jk-tyre.png', width: 165, height: 165 },
  'MRF': { src: '/brand-logos/mrf.png', width: 138, height: 110 },
  'Michelin': { src: '/brand-logos/michelin.svg', width: 1000, height: 101 },
  'QA Brand': { src: '/brand-logos/qa-brand.svg', width: 240, height: 80 },
  'TVS Eurogrip': { src: '/brand-logos/tvs-eurogrip.png', width: 461, height: 104 },
  'Yokohama': { src: '/brand-logos/yokohama.png', width: 460, height: 64, dark: true },
  'Zetta Alloys': { src: '/brand-logos/zetta-alloys.png', width: 149, height: 100 },
};

export function brandNote(items) {
  if (!items.length) return 'These marks are illustrative brands you can ask about, not proof of stock, prices or manufacturer authorisation. No catalogue products are listed yet.';
  if (items.every(item => item.count === item.demoCount)) return 'These logos identify brands in fictional DEMO listings only. They do not represent actual J.M. stock, prices or authorised dealerships.';
  if (items.some(item => item.demoCount)) return 'Some products are marked DEMO and are not real stock. Check each listing; a logo does not imply brand authorisation.';
  return 'Logos reflect active catalogue listings, not a guarantee of stock, fitted price or brand authorisation. Confirm with the shop.';
}
