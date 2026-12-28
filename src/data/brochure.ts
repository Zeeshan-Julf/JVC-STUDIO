export interface BrochureSlideData {
  number: number;
  src: string;
  alt: string;
  width: number;
  height: number;
  priority: boolean;
  sectionId?: string;
}

export const PROPERTY_CONTACT = {
  phoneDisplay: '+971 55 640 1662',
  phoneHref: 'tel:+971556401662',
  whatsappNumber: '971522989241',
  whatsappMessage:
    "Hi, I'm interested in this furnished studio in Kensington Manor, JVC. I'd like to know if it's available.",
} as const;

export const WHATSAPP_HREF = `https://wa.me/${PROPERTY_CONTACT.whatsappNumber}?text=${encodeURIComponent(
  PROPERTY_CONTACT.whatsappMessage,
)}`;

export const CTA_TIMINGS_MS = {
  viewCharges: 6000,
  whatsapp: 13000,
  callNow: 18000,
} as const;

export const BROCHURE_SLIDES: BrochureSlideData[] = [
  {
    number: 1,
    src: '/assets/aistudio/01_JVC_Studio_fa673048.webp',
    alt: 'Shelters Star Presents — Kensington Manor, JVC, Dubai',
    width: 800,
    height: 534,
    priority: true,
  },
  {
    number: 2,
    src: '/assets/aistudio/JVC_Studio_Cover_4030fff2.webp',
    alt: 'Furnished Studio for Rent in Jumeirah Village Circle, Dubai',
    width: 800,
    height: 534,
    priority: true,
  },
  {
    number: 3,
    src: '/assets/aistudio/03_JVC_Studio_cf694f45.webp',
    alt: 'Studio highlights — Fully furnished, kitchen equipped, private balcony, and covered parking',
    width: 800,
    height: 534,
    priority: false,
  },
  {
    number: 4,
    src: '/assets/aistudio/04_JVC_Studio_4a015df3.webp',
    alt: 'Studio interior view featuring double bed, curtains, dresser, TV unit, and living area',
    width: 800,
    height: 534,
    priority: false,
  },
  {
    number: 5,
    src: '/assets/aistudio/05_JVC_Studio_46314e41.webp',
    alt: 'Studio interior angle overlooking the bed and private balcony sliding doors',
    width: 800,
    height: 534,
    priority: false,
  },
  {
    number: 6,
    src: '/assets/aistudio/06_JVC_Studio_18160d54.webp',
    alt: 'Studio seating corner with striped sofa, side table, and bed area',
    width: 800,
    height: 534,
    priority: false,
  },
  {
    number: 7,
    src: '/assets/aistudio/07_JVC_Studio_06fb3a49.webp',
    alt: 'Studio interior showing built-in wardrobe, sofa, and washing machine alcove',
    width: 800,
    height: 534,
    priority: false,
  },
  {
    number: 8,
    src: '/assets/aistudio/08_JVC_Studio_ccc81da5.webp',
    alt: 'Studio kitchenette, entry hallway, washing machine, wardrobe, and living area',
    width: 800,
    height: 534,
    priority: false,
  },
  {
    number: 9,
    src: '/assets/aistudio/09_JVC_Studio_651fa96a.webp',
    alt: 'Private balcony with outdoor table and chairs overlooking the swimming pool courtyard',
    width: 800,
    height: 534,
    priority: false,
  },
  {
    number: 10,
    src: '/assets/aistudio/10_JVC_Studio_6c2ac34a.webp',
    alt: 'Kensington Manor building amenities overview',
    width: 800,
    height: 534,
    priority: false,
  },
  {
    number: 11,
    src: '/assets/aistudio/11_JVC_Studio_6a3157be.webp',
    alt: 'Aerial view of the swimming pool, sun deck, and landscaped courtyard',
    width: 800,
    height: 534,
    priority: false,
  },
  {
    number: 12,
    src: '/assets/aistudio/12_JVC_Studio_67838ce6.webp',
    alt: 'Kensington Manor courtyard lawn, residential facade, and swimming pool deck',
    width: 800,
    height: 534,
    priority: false,
  },
  {
    number: 13,
    src: '/assets/aistudio/13_JVC_Studio_39b4e531.webp',
    alt: 'Residents gym featuring dumbbells, treadmill, cycling machines, and workout bench',
    width: 800,
    height: 534,
    priority: false,
  },
  {
    number: 14,
    src: '/assets/aistudio/14_JVC_Studio_4ddc8561.webp',
    alt: 'Residents gym strength training multi-station machine and free weights rack',
    width: 800,
    height: 534,
    priority: false,
  },
  {
    number: 15,
    src: '/assets/aistudio/15_JVC_Studio_7fd126ff.webp',
    alt: 'Kensington Manor JVC location map and driving times to key Dubai destinations',
    width: 800,
    height: 534,
    priority: false,
  },
  {
    number: 16,
    src: '/assets/aistudio/JVC_Cost_Breakdown_c65a1d5e.webp',
    alt: 'Cost Breakdown — Yearly rent AED 45,000 (yearly contract), DEWA deposit AED 2,155 (AED 2,000 refundable), security deposit AED 4,500 refundable. Deposits are refundable subject to valid deductions. Discounts are available for fewer cheques. Utilities bills are not included in the rent.',
    width: 800,
    height: 534,
    priority: false,
    sectionId: 'cost-breakdown',
  },
  {
    number: 17,
    src: '/assets/aistudio/JVC_No_Agency_Fee_355bee70.webp',
    alt: 'Why Rent With Us — Verified and secure rental, save time and avoid hassles, clear terms and total transparency, complete move-in assistance, ongoing support after move-in. No Agency Fee included.',
    width: 800,
    height: 534,
    priority: false,
  },
];
