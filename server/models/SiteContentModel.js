import { z } from 'zod';
import { text } from '../utils/validation.js';

export const defaultTestimonials = [
  {
    id: 'chandrashekhar',
    author: 'Chandrashekhar Pandey',
    initials: 'CP',
    context: 'Google review',
    quote:
      'A genuine workshop for tyre renewal. Mr Ashish and Mr Vijay were kind enough to explain and show around the process for tyre renewal. The job was carried out with proper equipments and complete tyre renewal along with alignment and balancing at best price.',
    rating: 5,
    visible: true,
  },
  {
    id: 'abhay',
    author: 'Abhay Pratap Singh',
    initials: 'AS',
    context: 'Google review',
    quote:
      'Genuine Store, person, parts. I own CB 350 RS. MRF NYLOREX-F available 100/90-19, which was not available anywhere else. Thanks to Mr. Ashish for continuous guidance.',
    rating: 5,
    visible: true,
  },
];

export const testimonialSchema = z.object({
  id: z.string().trim().min(1).max(64),
  author: text(80),
  initials: text(4),
  context: text(80),
  quote: text(600),
  rating: z.number().int().min(1).max(5).default(5),
  visible: z.boolean().default(true),
});

/** Single document with _id:'home'; preserves existing field names/defaults. */
export const siteContent = db => db.collection('site_content');
export const defaultHome = {
  heroIntroLine1: 'Confidence in',
  heroIntroLine2: 'every kilometre.',
  heroLocation: 'YOUR LOCAL TYRE EXPERTS · MULUND WEST',
  heroLine1: 'Tyres & wheel care.',
  heroLine2: 'Mulund West.',
  heroDescription:
    'Need new tyres or wheel care? Tell us your vehicle or tyre size. We can check options and fitted pricing before you visit.',
  heroImage: 'HeroMountainDrive',
  catalogueHeading: 'Explore available tyres',
  catalogueDescription:
    'Browse sizes and categories entered by the shop. Check details and request to buy after signing in.',
  testimonialIds: ['chandrashekhar', 'abhay'],
  testimonials: defaultTestimonials,
};
export const contentSchema = z
  .object({
    heroIntroLine1: text(65),
    heroIntroLine2: text(65),
    heroLocation: text(90),
    heroLine1: text(70),
    heroLine2: text(70),
    heroDescription: text(350),
    heroImage: z
      .string()
      .trim()
      .max(1000)
      .refine(
        value =>
          /^[a-zA-Z]+$/.test(value) ||
          value.startsWith('/uploads/') ||
          /^https:\/\//.test(value),
      ),
    catalogueHeading: text(90),
    catalogueDescription: text(300),
    testimonialIds: z
      .array(z.string().trim().min(1).max(64))
      .max(30)
      .default(defaultHome.testimonialIds),
    testimonials: z.array(testimonialSchema).max(30).optional(),
  })
  .strict();
