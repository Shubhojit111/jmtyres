/* business.js — verified public listing facts; see the linked source before changing them. */
const callDigits = (process.env.NEXT_PUBLIC_CALL_PHONE || '918336819093').replace(/\D/g, '');
const whatsappDigits = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '918336819093').replace(/\D/g, '');
export const business = {
  name: 'J.M. Tyre Services',
  phoneDisplay: callDigits.startsWith('91') && callDigits.length === 12 ? `+91 ${callDigits.slice(2,7)} ${callDigits.slice(7)}` : `+${callDigits}`,
  phoneHref: `tel:+${callDigits}`,
  whatsappNumber: whatsappDigits, // Owner-specified editable number; confirm activation before production.
  mapHref: 'https://www.google.com/maps/place/J.M.+Tyre+Services/@19.1683695,72.9460223,17z/data=!3m1!4b1!4m6!3m5!1s0x3be7b8f65c87f373:0x2f3adc956eda65c0!8m2!3d19.1683695!4d72.9485972!16s%2Fg%2F1ptz65x5b?entry=ttu&g_ep=EgoyMDI2MTIwOS4wIKXMDSoASAFQAw%3D%3D',
  address: 'Goshala Rd, opp. Aishwarya Tower, Ramgad Nagar, Ramgadh, Mulund West, Mumbai, Maharashtra 400080',
  area: 'Mulund West, Mumbai',
  rating: '5.0',
  reviewCount: 922,
  verifiedAt: '6 November 2026',
  invoiceLogo: '',
};
