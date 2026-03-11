import { PrismaClient } from '@prisma/client';
import { createHash, randomBytes } from 'crypto';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

// ── Auth & Settings Constants ──────────────────────────────

const PERMISSIONS = [
  'catalog:read',
  'catalog:write',
  'orders:read',
  'orders:manage',
  'customers:read',
  'customers:manage',
  'settings:read',
  'settings:manage',
  'content:read',
  'content:manage',
] as const;

const READ_PERMISSIONS = [
  'catalog:read',
  'orders:read',
  'customers:read',
  'settings:read',
  'content:read',
] as const;

const DEFAULT_SETTINGS = [
  { key: 'store.name', value: 'EFluxCom Store', group: 'store', isPublic: true },
  { key: 'store.currency', value: 'USD', group: 'store', isPublic: true },
  { key: 'store.locale', value: 'en-US', group: 'store', isPublic: true },
  { key: 'store.timezone', value: 'UTC', group: 'store', isPublic: true },
  { key: 'tax.inclusive', value: false, group: 'tax', isPublic: false },
] as const;

const SEED_ADMIN_PASSWORD = process.env['SEED_ADMIN_PASSWORD'] ?? 'Admin123!';

// ── Catalog Data ───────────────────────────────────────────

interface CategoryNode {
  slug: string;
  name: string;
  description: string;
  children: { slug: string; name: string; description: string }[];
}

const CATEGORY_TREE: CategoryNode[] = [
  {
    slug: 'clothing',
    name: 'Clothing',
    description: 'All clothing items',
    children: [
      { slug: 't-shirts', name: 'T-Shirts', description: 'Casual t-shirts and tees' },
      { slug: 'hoodies', name: 'Hoodies', description: 'Hoodies and sweatshirts' },
      { slug: 'pants', name: 'Pants', description: 'Pants, jeans, and bottoms' },
      { slug: 'jackets', name: 'Jackets', description: 'Outerwear and jackets' },
    ],
  },
  {
    slug: 'electronics',
    name: 'Electronics',
    description: 'Electronic devices and gadgets',
    children: [
      {
        slug: 'headphones',
        name: 'Headphones',
        description: 'Over-ear, in-ear, and wireless headphones',
      },
      {
        slug: 'keyboards',
        name: 'Keyboards',
        description: 'Mechanical, wireless, and ergonomic keyboards',
      },
      { slug: 'mice', name: 'Mice', description: 'Computer mice and trackpads' },
      { slug: 'monitors', name: 'Monitors', description: 'Desktop monitors and displays' },
    ],
  },
  {
    slug: 'home-living',
    name: 'Home & Living',
    description: 'Home decor and lifestyle products',
    children: [
      { slug: 'candles', name: 'Candles', description: 'Scented and decorative candles' },
      { slug: 'pillows', name: 'Pillows', description: 'Throw pillows and sleeping pillows' },
      { slug: 'blankets', name: 'Blankets', description: 'Cozy blankets and throws' },
      { slug: 'kitchenware', name: 'Kitchenware', description: 'Kitchen tools and accessories' },
    ],
  },
  {
    slug: 'accessories',
    name: 'Accessories',
    description: 'Fashion accessories and essentials',
    children: [
      { slug: 'bags', name: 'Bags', description: 'Backpacks, totes, and messenger bags' },
      { slug: 'wallets', name: 'Wallets', description: 'Wallets and card holders' },
      { slug: 'watches', name: 'Watches', description: 'Wristwatches and smartwatches' },
    ],
  },
];

const COLLECTION_DEFS = [
  {
    slug: 'summer-essentials',
    name: 'Summer Essentials',
    description: 'Beat the heat with our summer collection',
  },
  {
    slug: 'work-from-home',
    name: 'Work From Home',
    description: 'Everything you need for your home office',
  },
  { slug: 'new-arrivals', name: 'New Arrivals', description: 'Latest products added to our store' },
  { slug: 'best-sellers', name: 'Best Sellers', description: 'Our most popular products' },
  { slug: 'gift-ideas', name: 'Gift Ideas', description: 'Perfect gifts for every occasion' },
];

interface VariantSeed {
  sku: string;
  name: string;
  weight: number;
  uah: number;
  usd: number;
}

interface ProductSeed {
  slug: string;
  name: string;
  description: string;
  short: string;
  category: string;
  collections: string[];
  brand: string;
  material: string;
  variants: VariantSeed[];
}

// Variant helper: size variants (S / M / L)
function sizes(skuBase: string, weight: number, uah: number, usd: number): VariantSeed[] {
  return [
    { sku: `${skuBase}-S`, name: 'Small', weight: weight - 20, uah, usd },
    { sku: `${skuBase}-M`, name: 'Medium', weight, uah, usd },
    { sku: `${skuBase}-L`, name: 'Large', weight: weight + 20, uah, usd },
  ];
}

// Variant helper: colour variants
const CLR: Record<string, string> = {
  Black: 'BLK',
  White: 'WHT',
  Navy: 'NVY',
  Gray: 'GRY',
  Brown: 'BRN',
  Red: 'RED',
  Blue: 'BLU',
  Green: 'GRN',
  Beige: 'BEG',
  Silver: 'SLV',
  Gold: 'GLD',
  Charcoal: 'CHR',
  Walnut: 'WNT',
  Olive: 'OLV',
};

function colors(
  skuBase: string,
  weight: number,
  uah: number,
  usd: number,
  cols: string[],
): VariantSeed[] {
  return cols.map((c) => ({
    sku: `${skuBase}-${CLR[c] ?? c.substring(0, 3).toUpperCase()}`,
    name: c,
    weight,
    uah,
    usd,
  }));
}

// Variant helper: single default variant
function single(sku: string, weight: number, uah: number, usd: number): VariantSeed[] {
  return [{ sku, name: 'Default', weight, uah, usd }];
}

const PRODUCTS: ProductSeed[] = [
  // ── T-Shirts (5) ──────────────────────────────────────────
  {
    slug: 'classic-cotton-tshirt',
    name: 'Classic Cotton T-Shirt',
    description:
      'Comfortable cotton t-shirt for everyday wear. Features a relaxed fit and reinforced stitching.',
    short: 'Soft cotton tee',
    category: 't-shirts',
    collections: ['summer-essentials', 'best-sellers'],
    brand: 'eflux',
    material: '100% Cotton',
    variants: sizes('TSH-CLS', 180, 89900, 2199),
  },
  {
    slug: 'vintage-graphic-tee',
    name: 'Vintage Graphic Tee',
    description:
      'Retro-inspired graphic t-shirt with a worn-in feel. Pre-washed for extra softness.',
    short: 'Retro graphic tee',
    category: 't-shirts',
    collections: ['summer-essentials'],
    brand: 'urban',
    material: '100% Cotton',
    variants: sizes('TSH-VNT', 190, 99900, 2499),
  },
  {
    slug: 'performance-sport-tee',
    name: 'Performance Sport Tee',
    description:
      'Moisture-wicking sport tee engineered for high performance. Quick-dry fabric keeps you cool.',
    short: 'Athletic performance tee',
    category: 't-shirts',
    collections: ['summer-essentials'],
    brand: 'eflux',
    material: 'Polyester Blend',
    variants: sizes('TSH-SPT', 160, 119900, 2999),
  },
  {
    slug: 'oversized-pocket-tee',
    name: 'Oversized Pocket Tee',
    description:
      'Relaxed oversized fit with a chest pocket detail. Perfect for a casual layered look.',
    short: 'Oversized pocket tee',
    category: 't-shirts',
    collections: ['new-arrivals'],
    brand: 'urban',
    material: '100% Cotton',
    variants: sizes('TSH-PKT', 200, 79900, 1999),
  },
  {
    slug: 'striped-crew-neck-tee',
    name: 'Striped Crew Neck Tee',
    description:
      'Classic striped pattern with a clean crew neckline. Soft jersey knit construction.',
    short: 'Striped crew neck',
    category: 't-shirts',
    collections: ['summer-essentials', 'best-sellers'],
    brand: 'eflux',
    material: 'Cotton Jersey',
    variants: sizes('TSH-STP', 185, 84900, 2099),
  },
  // ── Hoodies (4) ───────────────────────────────────────────
  {
    slug: 'everyday-pullover-hoodie',
    name: 'Everyday Pullover Hoodie',
    description: 'Classic pullover hoodie with kangaroo pocket. Brushed fleece lining for warmth.',
    short: 'Classic pullover hoodie',
    category: 'hoodies',
    collections: ['best-sellers'],
    brand: 'eflux',
    material: 'Cotton/Polyester',
    variants: sizes('HOD-EVR', 450, 179900, 4499),
  },
  {
    slug: 'zip-up-tech-hoodie',
    name: 'Zip-Up Tech Hoodie',
    description:
      'Full-zip hoodie with tech-friendly features. Headphone routing and zippered pockets.',
    short: 'Tech zip hoodie',
    category: 'hoodies',
    collections: ['work-from-home'],
    brand: 'eflux',
    material: 'Polyester Fleece',
    variants: sizes('HOD-TCH', 480, 219900, 5499),
  },
  {
    slug: 'cropped-hoodie',
    name: 'Cropped Hoodie',
    description: 'Trendy cropped silhouette with a raw-edge hem. Lightweight French terry fabric.',
    short: 'Cropped casual hoodie',
    category: 'hoodies',
    collections: ['new-arrivals'],
    brand: 'urban',
    material: 'French Terry',
    variants: sizes('HOD-CRP', 380, 159900, 3999),
  },
  {
    slug: 'heavyweight-fleece-hoodie',
    name: 'Heavyweight Fleece Hoodie',
    description: 'Premium heavyweight fleece for cold weather. Double-lined hood and ribbed cuffs.',
    short: 'Heavyweight fleece hoodie',
    category: 'hoodies',
    collections: ['best-sellers'],
    brand: 'urban',
    material: 'Heavyweight Fleece',
    variants: sizes('HOD-HVY', 600, 249900, 6299),
  },
  // ── Pants (4) ─────────────────────────────────────────────
  {
    slug: 'slim-chino-pants',
    name: 'Slim Chino Pants',
    description: 'Tailored slim-fit chinos with stretch comfort. Versatile from office to weekend.',
    short: 'Slim fit chinos',
    category: 'pants',
    collections: ['best-sellers'],
    brand: 'eflux',
    material: 'Cotton Twill',
    variants: sizes('PNT-CHN', 400, 149900, 3799),
  },
  {
    slug: 'relaxed-jogger-pants',
    name: 'Relaxed Jogger Pants',
    description:
      'Comfortable joggers with elastic waistband and tapered leg. Perfect for lounging or errands.',
    short: 'Relaxed jogger pants',
    category: 'pants',
    collections: ['work-from-home'],
    brand: 'urban',
    material: 'Cotton/Spandex',
    variants: sizes('PNT-JGR', 350, 129900, 3299),
  },
  {
    slug: 'cargo-utility-pants',
    name: 'Cargo Utility Pants',
    description:
      'Rugged cargo pants with multiple pockets. Durable ripstop fabric for outdoor adventures.',
    short: 'Utility cargo pants',
    category: 'pants',
    collections: ['new-arrivals'],
    brand: 'nomad',
    material: 'Ripstop Cotton',
    variants: sizes('PNT-CRG', 480, 169900, 4299),
  },
  {
    slug: 'straight-denim-jeans',
    name: 'Straight Denim Jeans',
    description:
      'Classic straight-leg jeans with a timeless wash. Premium selvedge denim construction.',
    short: 'Classic straight jeans',
    category: 'pants',
    collections: ['best-sellers'],
    brand: 'eflux',
    material: 'Selvedge Denim',
    variants: sizes('PNT-DNM', 520, 189900, 4799),
  },
  // ── Jackets (3) ───────────────────────────────────────────
  {
    slug: 'lightweight-windbreaker',
    name: 'Lightweight Windbreaker',
    description:
      'Packable windbreaker with water-resistant coating. Folds into its own pocket for travel.',
    short: 'Packable windbreaker',
    category: 'jackets',
    collections: ['summer-essentials'],
    brand: 'nomad',
    material: 'Nylon',
    variants: sizes('JKT-WND', 300, 229900, 5799),
  },
  {
    slug: 'insulated-puffer-jacket',
    name: 'Insulated Puffer Jacket',
    description: 'Warm insulated puffer with synthetic down fill. Lightweight yet incredibly warm.',
    short: 'Insulated puffer jacket',
    category: 'jackets',
    collections: ['new-arrivals'],
    brand: 'nomad',
    material: 'Recycled Polyester',
    variants: sizes('JKT-PFR', 650, 399900, 9999),
  },
  {
    slug: 'denim-trucker-jacket',
    name: 'Denim Trucker Jacket',
    description:
      'Iconic trucker jacket in premium denim. Features classic button front and chest pockets.',
    short: 'Denim trucker jacket',
    category: 'jackets',
    collections: ['best-sellers'],
    brand: 'urban',
    material: 'Denim',
    variants: sizes('JKT-DNM', 700, 279900, 6999),
  },
  // ── Headphones (4) ────────────────────────────────────────
  {
    slug: 'studio-over-ear-headphones',
    name: 'Studio Over-Ear Headphones',
    description:
      'Professional studio headphones with 40mm drivers. Closed-back design for isolation.',
    short: 'Studio over-ear headphones',
    category: 'headphones',
    collections: ['best-sellers'],
    brand: 'techpro',
    material: 'Aluminum/Protein Leather',
    variants: colors('HDR-STD', 280, 699900, 17499, ['Black', 'White']),
  },
  {
    slug: 'wireless-noise-cancelling-buds',
    name: 'Wireless Noise-Cancelling Buds',
    description:
      'True wireless earbuds with active noise cancellation. 30-hour battery with charging case.',
    short: 'ANC wireless earbuds',
    category: 'headphones',
    collections: ['work-from-home', 'best-sellers'],
    brand: 'techpro',
    material: 'ABS Plastic',
    variants: colors('HDR-ANC', 55, 499900, 12499, ['Black', 'White']),
  },
  {
    slug: 'sport-bluetooth-earphones',
    name: 'Sport Bluetooth Earphones',
    description: 'Sweat-proof sport earphones with secure ear hooks. IPX7 waterproof rated.',
    short: 'Sporty bluetooth earphones',
    category: 'headphones',
    collections: ['summer-essentials'],
    brand: 'techpro',
    material: 'Silicone/ABS',
    variants: colors('HDR-SPT', 30, 249900, 6299, ['Black', 'Red']),
  },
  {
    slug: 'open-back-reference-headphones',
    name: 'Open-Back Reference Headphones',
    description:
      'Audiophile-grade open-back headphones for critical listening. Wide soundstage and flat response.',
    short: 'Reference open-back cans',
    category: 'headphones',
    collections: ['new-arrivals'],
    brand: 'techpro',
    material: 'Steel/Velour',
    variants: single('HDR-REF-BLK', 350, 799900, 19999),
  },
  // ── Keyboards (4) ─────────────────────────────────────────
  {
    slug: 'mechanical-gaming-keyboard',
    name: 'Mechanical Gaming Keyboard',
    description:
      'Full-size mechanical keyboard with hot-swappable switches. Per-key RGB backlighting.',
    short: 'Mechanical RGB keyboard',
    category: 'keyboards',
    collections: ['best-sellers'],
    brand: 'techpro',
    material: 'Aluminum/ABS',
    variants: colors('KBD-MCH', 850, 449900, 11299, ['Black', 'White']),
  },
  {
    slug: 'wireless-compact-keyboard',
    name: 'Wireless Compact Keyboard',
    description: 'Compact 75% wireless keyboard with multi-device pairing. Rechargeable via USB-C.',
    short: 'Wireless 75% keyboard',
    category: 'keyboards',
    collections: ['work-from-home'],
    brand: 'techpro',
    material: 'ABS Plastic',
    variants: colors('KBD-CMP', 550, 349900, 8799, ['White', 'Gray']),
  },
  {
    slug: 'ergonomic-split-keyboard',
    name: 'Ergonomic Split Keyboard',
    description:
      'Split ergonomic design reduces wrist strain. Tenting adjustable for optimal comfort.',
    short: 'Split ergo keyboard',
    category: 'keyboards',
    collections: ['work-from-home'],
    brand: 'techpro',
    material: 'ABS/Silicone',
    variants: single('KBD-ERG-BLK', 750, 599900, 14999),
  },
  {
    slug: 'low-profile-slim-keyboard',
    name: 'Low-Profile Slim Keyboard',
    description:
      'Ultra-thin keyboard with low-profile mechanical switches. Sleek design for minimal desks.',
    short: 'Low-profile slim keyboard',
    category: 'keyboards',
    collections: ['new-arrivals'],
    brand: 'techpro',
    material: 'Aluminum',
    variants: colors('KBD-SLM', 450, 299900, 7499, ['Silver', 'Black']),
  },
  // ── Mice (3) ──────────────────────────────────────────────
  {
    slug: 'wireless-ergonomic-mouse',
    name: 'Wireless Ergonomic Mouse',
    description: 'Ergonomic wireless mouse designed for all-day comfort. Silent click switches.',
    short: 'Ergonomic wireless mouse',
    category: 'mice',
    collections: ['work-from-home', 'best-sellers'],
    brand: 'techpro',
    material: 'ABS Plastic',
    variants: colors('MSE-ERG', 85, 199900, 4999, ['Black', 'White']),
  },
  {
    slug: 'lightweight-gaming-mouse',
    name: 'Lightweight Gaming Mouse',
    description: 'Ultralight gaming mouse at just 58g. 25K DPI sensor with PTFE glide feet.',
    short: 'Ultralight gaming mouse',
    category: 'mice',
    collections: ['new-arrivals'],
    brand: 'techpro',
    material: 'Honeycomb ABS',
    variants: single('MSE-GAM-BLK', 58, 249900, 6299),
  },
  {
    slug: 'vertical-comfort-mouse',
    name: 'Vertical Comfort Mouse',
    description:
      'Vertical design promotes natural hand position. Reduces forearm strain and RSI risk.',
    short: 'Vertical ergonomic mouse',
    category: 'mice',
    collections: ['work-from-home'],
    brand: 'techpro',
    material: 'Soft-Touch ABS',
    variants: colors('MSE-VRT', 120, 149900, 3799, ['Black', 'Gray']),
  },
  // ── Monitors (3) ──────────────────────────────────────────
  {
    slug: '27-4k-ips-monitor',
    name: '27" 4K IPS Monitor',
    description:
      '27-inch 4K UHD monitor with IPS panel. 99% sRGB coverage and factory-calibrated colours.',
    short: '27" 4K IPS display',
    category: 'monitors',
    collections: ['work-from-home'],
    brand: 'techpro',
    material: 'ABS/Metal Stand',
    variants: single('MON-27K-BLK', 5500, 1599900, 39999),
  },
  {
    slug: '34-ultrawide-curved-monitor',
    name: '34" Ultrawide Curved Monitor',
    description:
      '34-inch ultrawide 21:9 curved monitor. Ideal for multitasking and immersive gaming.',
    short: '34" ultrawide curved',
    category: 'monitors',
    collections: ['best-sellers'],
    brand: 'techpro',
    material: 'ABS/Metal Stand',
    variants: single('MON-34U-BLK', 7200, 1999900, 49999),
  },
  {
    slug: '24-full-hd-monitor',
    name: '24" Full HD Monitor',
    description:
      '24-inch 1080p monitor with 75Hz refresh rate. Great value for everyday computing.',
    short: '24" FHD monitor',
    category: 'monitors',
    collections: ['work-from-home'],
    brand: 'techpro',
    material: 'ABS/Plastic Stand',
    variants: single('MON-24F-BLK', 3800, 799900, 19999),
  },
  // ── Candles (4) ───────────────────────────────────────────
  {
    slug: 'lavender-soy-candle',
    name: 'Lavender Soy Candle',
    description:
      'Hand-poured soy candle with calming lavender scent. Burns clean for up to 45 hours.',
    short: 'Lavender soy candle',
    category: 'candles',
    collections: ['gift-ideas'],
    brand: 'nordic',
    material: '100% Soy Wax',
    variants: single('CND-LAV', 350, 44900, 1099),
  },
  {
    slug: 'vanilla-bean-candle',
    name: 'Vanilla Bean Candle',
    description:
      'Rich vanilla bean fragrance in a recycled glass jar. Cotton wick for even burning.',
    short: 'Vanilla bean candle',
    category: 'candles',
    collections: ['gift-ideas', 'best-sellers'],
    brand: 'nordic',
    material: 'Coconut/Soy Wax',
    variants: single('CND-VNL', 380, 49900, 1299),
  },
  {
    slug: 'cedar-pine-candle',
    name: 'Cedar & Pine Candle',
    description:
      'Woodsy blend of cedar and pine for a cabin-in-the-woods ambiance. Long-lasting fragrance.',
    short: 'Cedar & pine candle',
    category: 'candles',
    collections: ['new-arrivals'],
    brand: 'nordic',
    material: 'Soy/Beeswax',
    variants: single('CND-CDR', 400, 54900, 1399),
  },
  {
    slug: 'ocean-breeze-candle',
    name: 'Ocean Breeze Candle',
    description:
      'Fresh ocean breeze scent that transports you to the coast. Made with essential oils.',
    short: 'Ocean breeze candle',
    category: 'candles',
    collections: ['summer-essentials'],
    brand: 'nordic',
    material: 'Soy Wax',
    variants: single('CND-OCN', 340, 47900, 1199),
  },
  // ── Pillows (3) ───────────────────────────────────────────
  {
    slug: 'memory-foam-pillow',
    name: 'Memory Foam Pillow',
    description:
      'Contoured memory foam pillow for neck support. Cooling gel layer regulates temperature.',
    short: 'Cooling memory foam pillow',
    category: 'pillows',
    collections: ['best-sellers'],
    brand: 'nordic',
    material: 'Memory Foam/Bamboo Cover',
    variants: single('PLW-MEM', 900, 129900, 3299),
  },
  {
    slug: 'linen-throw-pillow',
    name: 'Linen Throw Pillow',
    description:
      'Stonewashed linen throw pillow with down-alternative fill. Available in neutral tones.',
    short: 'Linen throw pillow',
    category: 'pillows',
    collections: ['new-arrivals'],
    brand: 'nordic',
    material: 'Linen',
    variants: colors('PLW-LIN', 500, 89900, 2299, ['Gray', 'Beige']),
  },
  {
    slug: 'velvet-accent-pillow',
    name: 'Velvet Accent Pillow',
    description:
      'Plush velvet accent pillow in rich jewel tones. Hidden zipper closure for clean lines.',
    short: 'Velvet accent pillow',
    category: 'pillows',
    collections: ['gift-ideas'],
    brand: 'nordic',
    material: 'Velvet',
    variants: colors('PLW-VLV', 550, 99900, 2499, ['Navy', 'Green']),
  },
  // ── Blankets (3) ──────────────────────────────────────────
  {
    slug: 'chunky-knit-blanket',
    name: 'Chunky Knit Blanket',
    description:
      'Hand-knitted chunky blanket that adds texture to any room. Incredibly soft merino-style yarn.',
    short: 'Chunky knit throw',
    category: 'blankets',
    collections: ['gift-ideas'],
    brand: 'nordic',
    material: 'Acrylic Yarn',
    variants: colors('BLK-CNK', 2000, 249900, 6299, ['Beige', 'Gray']),
  },
  {
    slug: 'weighted-comfort-blanket',
    name: 'Weighted Comfort Blanket',
    description:
      'Therapeutic weighted blanket with glass bead fill. Promotes calm and restful sleep.',
    short: 'Weighted comfort blanket',
    category: 'blankets',
    collections: ['gift-ideas'],
    brand: 'nordic',
    material: 'Cotton/Glass Beads',
    variants: single('BLK-WGT-GRY', 6800, 299900, 7499),
  },
  {
    slug: 'sherpa-fleece-blanket',
    name: 'Sherpa Fleece Blanket',
    description:
      'Ultra-soft sherpa on one side, smooth fleece on the other. Machine washable for easy care.',
    short: 'Reversible sherpa blanket',
    category: 'blankets',
    collections: ['best-sellers'],
    brand: 'nordic',
    material: 'Polyester Sherpa',
    variants: colors('BLK-SHP', 1500, 179900, 4499, ['White', 'Brown']),
  },
  // ── Kitchenware (4) ───────────────────────────────────────
  {
    slug: 'ceramic-pour-over-set',
    name: 'Ceramic Pour-Over Set',
    description:
      'Handcrafted ceramic dripper with glass carafe. Includes stainless steel filter for eco-friendly brewing.',
    short: 'Ceramic pour-over coffee set',
    category: 'kitchenware',
    collections: ['gift-ideas'],
    brand: 'nordic',
    material: 'Ceramic/Borosilicate Glass',
    variants: single('KIT-POR-WHT', 800, 119900, 2999),
  },
  {
    slug: 'bamboo-cutting-board',
    name: 'Bamboo Cutting Board',
    description:
      'Sustainably sourced bamboo cutting board with juice groove. Knife-friendly and easy to clean.',
    short: 'Bamboo cutting board',
    category: 'kitchenware',
    collections: [],
    brand: 'nordic',
    material: 'Moso Bamboo',
    variants: single('KIT-CUT-BAM', 1200, 69900, 1799),
  },
  {
    slug: 'stainless-steel-knife-set',
    name: 'Stainless Steel Knife Set',
    description:
      'Professional 5-piece knife set with magnetic block. High-carbon stainless steel blades.',
    short: '5-piece knife set',
    category: 'kitchenware',
    collections: ['gift-ideas'],
    brand: 'nordic',
    material: 'High-Carbon Stainless Steel',
    variants: single('KIT-KNF-SET', 2500, 399900, 9999),
  },
  {
    slug: 'cast-iron-skillet',
    name: 'Cast Iron Skillet',
    description:
      'Pre-seasoned 12-inch cast iron skillet. Oven-safe up to 500F for versatile cooking.',
    short: 'Pre-seasoned cast iron skillet',
    category: 'kitchenware',
    collections: ['best-sellers'],
    brand: 'nordic',
    material: 'Cast Iron',
    variants: single('KIT-SKL-BLK', 3200, 149900, 3799),
  },
  // ── Bags (4) ──────────────────────────────────────────────
  {
    slug: 'canvas-tote-bag',
    name: 'Canvas Tote Bag',
    description:
      'Durable canvas tote with reinforced handles. Spacious main compartment and inner zip pocket.',
    short: 'Heavy-duty canvas tote',
    category: 'bags',
    collections: ['summer-essentials'],
    brand: 'urban',
    material: '16oz Canvas',
    variants: colors('BAG-TOT', 450, 89900, 2299, ['Black', 'Beige']),
  },
  {
    slug: 'leather-messenger-bag',
    name: 'Leather Messenger Bag',
    description:
      'Full-grain leather messenger bag with padded laptop sleeve. Fits up to 15" laptops.',
    short: 'Leather messenger bag',
    category: 'bags',
    collections: ['work-from-home'],
    brand: 'luxe',
    material: 'Full-Grain Leather',
    variants: colors('BAG-MSG', 1200, 349900, 8799, ['Brown', 'Black']),
  },
  {
    slug: 'urban-backpack',
    name: 'Urban Backpack',
    description:
      'Minimalist urban backpack with water-resistant coating. USB charging port and hidden pockets.',
    short: 'Urban tech backpack',
    category: 'bags',
    collections: ['work-from-home', 'best-sellers'],
    brand: 'nomad',
    material: '600D Polyester',
    variants: colors('BAG-UBP', 800, 199900, 4999, ['Black', 'Navy']),
  },
  {
    slug: 'waxed-travel-duffle',
    name: 'Waxed Travel Duffle',
    description:
      'Waxed canvas weekender duffle with leather trim. Separate shoe compartment and detachable strap.',
    short: 'Waxed canvas duffle',
    category: 'bags',
    collections: ['gift-ideas'],
    brand: 'nomad',
    material: 'Waxed Canvas/Leather',
    variants: colors('BAG-DFL', 1500, 399900, 9999, ['Brown', 'Olive']),
  },
  // ── Wallets (3) ───────────────────────────────────────────
  {
    slug: 'slim-card-holder',
    name: 'Slim Card Holder',
    description:
      'Minimalist card holder for up to 6 cards. RFID-blocking technology keeps data safe.',
    short: 'RFID slim card holder',
    category: 'wallets',
    collections: ['gift-ideas'],
    brand: 'luxe',
    material: 'Top-Grain Leather',
    variants: colors('WLT-CRD', 50, 79900, 1999, ['Black', 'Brown']),
  },
  {
    slug: 'bifold-leather-wallet',
    name: 'Bifold Leather Wallet',
    description:
      'Classic bifold wallet with 8 card slots and bill compartment. Hand-stitched edges.',
    short: 'Classic bifold wallet',
    category: 'wallets',
    collections: ['gift-ideas', 'best-sellers'],
    brand: 'luxe',
    material: 'Full-Grain Leather',
    variants: colors('WLT-BIF', 80, 149900, 3799, ['Black', 'Brown']),
  },
  {
    slug: 'zip-around-wallet',
    name: 'Zip-Around Wallet',
    description:
      'Full zip-around closure with accordion card slots. Smooth leather with branded hardware.',
    short: 'Zip-around leather wallet',
    category: 'wallets',
    collections: ['new-arrivals'],
    brand: 'luxe',
    material: 'Nappa Leather',
    variants: colors('WLT-ZIP', 100, 129900, 3299, ['Black', 'Red']),
  },
  // ── Watches (2) ───────────────────────────────────────────
  {
    slug: 'minimalist-quartz-watch',
    name: 'Minimalist Quartz Watch',
    description:
      'Clean dial design with Japanese quartz movement. Interchangeable Italian leather straps.',
    short: 'Minimalist quartz watch',
    category: 'watches',
    collections: ['gift-ideas'],
    brand: 'luxe',
    material: 'Stainless Steel/Leather',
    variants: colors('WCH-MIN', 65, 499900, 12499, ['Silver', 'Black']),
  },
  {
    slug: 'digital-sport-watch',
    name: 'Digital Sport Watch',
    description:
      'Multi-function digital sport watch with 100m water resistance. Built-in compass and altimeter.',
    short: 'Digital sport watch',
    category: 'watches',
    collections: ['summer-essentials'],
    brand: 'techpro',
    material: 'Resin/Stainless Steel',
    variants: single('WCH-DIG-BLK', 55, 249900, 6299),
  },
  // ── Sunglasses (2) — assigned to parent "accessories" ────
  {
    slug: 'classic-aviator-sunglasses',
    name: 'Classic Aviator Sunglasses',
    description:
      'Iconic aviator frame with polarized lenses. UV400 protection and anti-glare coating.',
    short: 'Polarized aviator shades',
    category: 'accessories',
    collections: ['summer-essentials'],
    brand: 'luxe',
    material: 'Metal/Polarized Glass',
    variants: colors('SNG-AVT', 30, 199900, 4999, ['Gold', 'Silver']),
  },
  {
    slug: 'retro-round-sunglasses',
    name: 'Retro Round Sunglasses',
    description:
      'Vintage-inspired round frames with gradient lenses. Lightweight acetate construction.',
    short: 'Retro round sunglasses',
    category: 'accessories',
    collections: ['summer-essentials', 'new-arrivals'],
    brand: 'luxe',
    material: 'Acetate',
    variants: colors('SNG-RND', 25, 149900, 3799, ['Black', 'Brown']),
  },
];

// ── Seed Functions ─────────────────────────────────────────

async function seedAuthAndSettings(): Promise<void> {
  const permissionRecords = await Promise.all(
    PERMISSIONS.map((key) =>
      prisma.permission.upsert({
        where: { key },
        create: { key },
        update: {},
      }),
    ),
  );
  console.log(`Created ${permissionRecords.length} permissions`);

  const superadminRole = await prisma.role.upsert({
    where: { name: 'superadmin' },
    create: { name: 'superadmin' },
    update: {},
  });

  const adminRole = await prisma.role.upsert({
    where: { name: 'admin' },
    create: { name: 'admin' },
    update: {},
  });
  console.log('Created roles: superadmin, admin');

  for (const perm of permissionRecords) {
    await prisma.rolePermission.upsert({
      where: {
        roleId_permissionId: { roleId: superadminRole.id, permissionId: perm.id },
      },
      create: { roleId: superadminRole.id, permissionId: perm.id },
      update: {},
    });
  }
  console.log('Assigned all permissions to superadmin');

  const readPermRecords = permissionRecords.filter((p) =>
    (READ_PERMISSIONS as readonly string[]).includes(p.key),
  );
  for (const perm of readPermRecords) {
    await prisma.rolePermission.upsert({
      where: {
        roleId_permissionId: { roleId: adminRole.id, permissionId: perm.id },
      },
      create: { roleId: adminRole.id, permissionId: perm.id },
      update: {},
    });
  }
  console.log('Assigned read permissions to admin');

  const adminPasswordHash = await bcrypt.hash(SEED_ADMIN_PASSWORD, 12);
  const adminUser =
    (await prisma.adminUser.findFirst({
      where: { email: 'admin@efluxcom.local', deletedAt: null },
    })) ??
    (await prisma.adminUser.create({
      data: {
        email: 'admin@efluxcom.local',
        passwordHash: adminPasswordHash,
        firstName: 'Admin',
        lastName: 'User',
      },
    }));

  await prisma.adminUserRole.upsert({
    where: {
      adminUserId_roleId: { adminUserId: adminUser.id, roleId: superadminRole.id },
    },
    create: { adminUserId: adminUser.id, roleId: superadminRole.id },
    update: {},
  });
  console.log(`Created admin user: admin@efluxcom.local (superadmin)`);

  for (const setting of DEFAULT_SETTINGS) {
    // Use composite unique (key + null salesChannelId)
    const existing = await prisma.storeSettings.findFirst({
      where: { key: setting.key, salesChannelId: null },
    });
    if (!existing) {
      await prisma.storeSettings.create({
        data: {
          key: setting.key,
          value: setting.value as never,
          group: setting.group,
          isPublic: setting.isPublic,
          salesChannelId: null,
        },
      });
    }
  }
  console.log(`Created ${DEFAULT_SETTINGS.length} default store settings`);
}

async function seedAttributes(): Promise<{
  colorDef: { id: string };
  sizeDef: { id: string };
  materialDef: { id: string };
  brandDef: { id: string };
}> {
  // Color attribute (SELECT) — expanded palette
  const colorDef = await prisma.attributeDefinition.upsert({
    where: { slug: 'color' },
    create: {
      name: 'Color',
      slug: 'color',
      type: 'SELECT',
      isFilterable: true,
      isVisible: true,
      position: 0,
    },
    update: {},
  });

  const colorOptions = [
    'Red',
    'Blue',
    'Green',
    'Black',
    'White',
    'Navy',
    'Gray',
    'Beige',
    'Brown',
    'Olive',
    'Silver',
    'Gold',
    'Charcoal',
  ];
  for (let i = 0; i < colorOptions.length; i++) {
    const label = colorOptions[i]!;
    const value = label.toLowerCase();
    await prisma.attributeOption.upsert({
      where: { attributeDefinitionId_value: { attributeDefinitionId: colorDef.id, value } },
      create: { attributeDefinitionId: colorDef.id, label, value, position: i },
      update: {},
    });
  }

  // Size attribute (SELECT)
  const sizeDef = await prisma.attributeDefinition.upsert({
    where: { slug: 'size' },
    create: {
      name: 'Size',
      slug: 'size',
      type: 'SELECT',
      isFilterable: true,
      isVisible: true,
      position: 1,
    },
    update: {},
  });

  const sizeOptions = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
  for (let i = 0; i < sizeOptions.length; i++) {
    const label = sizeOptions[i]!;
    const value = label.toLowerCase();
    await prisma.attributeOption.upsert({
      where: { attributeDefinitionId_value: { attributeDefinitionId: sizeDef.id, value } },
      create: { attributeDefinitionId: sizeDef.id, label, value, position: i },
      update: {},
    });
  }

  // Material attribute (TEXT)
  const materialDef = await prisma.attributeDefinition.upsert({
    where: { slug: 'material' },
    create: {
      name: 'Material',
      slug: 'material',
      type: 'TEXT',
      isFilterable: true,
      isVisible: true,
      position: 2,
    },
    update: {},
  });

  // Brand attribute (SELECT) — new
  const brandDef = await prisma.attributeDefinition.upsert({
    where: { slug: 'brand' },
    create: {
      name: 'Brand',
      slug: 'brand',
      type: 'SELECT',
      isFilterable: true,
      isVisible: true,
      position: 3,
    },
    update: {},
  });

  const brandOptions = [
    { label: 'EFlux', value: 'eflux' },
    { label: 'Nordic', value: 'nordic' },
    { label: 'TechPro', value: 'techpro' },
    { label: 'Urban', value: 'urban' },
    { label: 'Luxe', value: 'luxe' },
    { label: 'Nomad', value: 'nomad' },
  ];
  for (let i = 0; i < brandOptions.length; i++) {
    const opt = brandOptions[i]!;
    await prisma.attributeOption.upsert({
      where: {
        attributeDefinitionId_value: { attributeDefinitionId: brandDef.id, value: opt.value },
      },
      create: {
        attributeDefinitionId: brandDef.id,
        label: opt.label,
        value: opt.value,
        position: i,
      },
      update: {},
    });
  }

  console.log('Created attribute definitions: Color (13), Size (6), Material, Brand (6)');
  return { colorDef, sizeDef, materialDef, brandDef };
}

async function seedCatalog(attrIds: {
  colorDef: { id: string };
  sizeDef: { id: string };
  materialDef: { id: string };
  brandDef: { id: string };
}): Promise<string[]> {
  // ── Categories ────────────────────────────────────────────
  const categoryMap = new Map<string, string>(); // slug → id

  for (let p = 0; p < CATEGORY_TREE.length; p++) {
    const parent = CATEGORY_TREE[p]!;
    const parentRec =
      (await prisma.category.findFirst({ where: { slug: parent.slug, deletedAt: null } })) ??
      (await prisma.category.create({
        data: {
          slug: parent.slug,
          name: parent.name,
          description: parent.description,
          position: p,
        },
      }));
    categoryMap.set(parent.slug, parentRec.id);

    for (let c = 0; c < parent.children.length; c++) {
      const child = parent.children[c]!;
      const childRec =
        (await prisma.category.findFirst({ where: { slug: child.slug, deletedAt: null } })) ??
        (await prisma.category.create({
          data: {
            slug: child.slug,
            name: child.name,
            description: child.description,
            parentId: parentRec.id,
            position: c,
          },
        }));
      categoryMap.set(child.slug, childRec.id);
    }
  }
  console.log(`Created ${categoryMap.size} categories`);

  // ── Collections ───────────────────────────────────────────
  const collectionMap = new Map<string, string>(); // slug → id

  for (const col of COLLECTION_DEFS) {
    const rec =
      (await prisma.collection.findFirst({ where: { slug: col.slug, deletedAt: null } })) ??
      (await prisma.collection.create({
        data: { slug: col.slug, name: col.name, description: col.description },
      }));
    collectionMap.set(col.slug, rec.id);
  }
  console.log(`Created ${collectionMap.size} collections`);

  // ── Products ──────────────────────────────────────────────
  const allVariantIds: string[] = [];

  for (const prod of PRODUCTS) {
    const product =
      (await prisma.product.findFirst({ where: { slug: prod.slug, deletedAt: null } })) ??
      (await prisma.product.create({
        data: {
          slug: prod.slug,
          name: prod.name,
          description: prod.description,
          shortDescription: prod.short,
          status: 'ACTIVE',
          metaTitle: prod.name,
          metaDescription: prod.short,
        },
      }));

    // Category link
    const categoryId = categoryMap.get(prod.category);
    if (categoryId) {
      await prisma.productCategory.upsert({
        where: { productId_categoryId: { productId: product.id, categoryId } },
        create: { productId: product.id, categoryId },
        update: {},
      });
    }

    // Collection links
    for (const colSlug of prod.collections) {
      const collectionId = collectionMap.get(colSlug);
      if (collectionId) {
        await prisma.productCollection.upsert({
          where: { productId_collectionId: { productId: product.id, collectionId } },
          create: { productId: product.id, collectionId },
          update: {},
        });
      }
    }

    // Product attributes: brand + material
    await prisma.productAttributeValue.upsert({
      where: {
        productId_attributeDefinitionId: {
          productId: product.id,
          attributeDefinitionId: attrIds.brandDef.id,
        },
      },
      create: {
        productId: product.id,
        attributeDefinitionId: attrIds.brandDef.id,
        value: prod.brand,
      },
      update: {},
    });

    await prisma.productAttributeValue.upsert({
      where: {
        productId_attributeDefinitionId: {
          productId: product.id,
          attributeDefinitionId: attrIds.materialDef.id,
        },
      },
      create: {
        productId: product.id,
        attributeDefinitionId: attrIds.materialDef.id,
        value: prod.material,
      },
      update: {},
    });

    // Media placeholder
    const mediaUrl = `products/${prod.slug}/main.webp`;
    const existingMedia = await prisma.mediaAsset.findFirst({
      where: { productId: product.id, url: mediaUrl },
    });
    if (!existingMedia) {
      await prisma.mediaAsset.create({
        data: {
          productId: product.id,
          url: mediaUrl,
          altText: prod.name,
          mimeType: 'image/webp',
          width: 800,
          height: 800,
          position: 0,
          type: 'IMAGE',
        },
      });
    }

    // Variants with prices
    for (let vi = 0; vi < prod.variants.length; vi++) {
      const v = prod.variants[vi]!;
      const variant =
        (await prisma.productVariant.findFirst({ where: { sku: v.sku, deletedAt: null } })) ??
        (await prisma.productVariant.create({
          data: {
            productId: product.id,
            sku: v.sku,
            name: v.name,
            weight: v.weight,
            position: vi,
          },
        }));

      allVariantIds.push(variant.id);

      // UAH price
      const existingUah = await prisma.variantPrice.findFirst({
        where: { variantId: variant.id, currencyCode: 'UAH', priceListId: null },
      });
      if (!existingUah) {
        await prisma.variantPrice.create({
          data: { variantId: variant.id, currencyCode: 'UAH', amount: v.uah },
        });
      }

      // USD price
      const existingUsd = await prisma.variantPrice.findFirst({
        where: { variantId: variant.id, currencyCode: 'USD', priceListId: null },
      });
      if (!existingUsd) {
        await prisma.variantPrice.create({
          data: { variantId: variant.id, currencyCode: 'USD', amount: v.usd },
        });
      }
    }
  }

  console.log(`Created ${PRODUCTS.length} products with ${allVariantIds.length} variants`);
  return allVariantIds;
}

async function seedPricingAndPromotions(): Promise<{ defaultPriceListId: string }> {
  // Currencies — added UAH
  const currencies = [
    { code: 'UAH', name: 'Ukrainian Hryvnia', symbol: '\u20B4', decimalPlaces: 2 },
    { code: 'USD', name: 'US Dollar', symbol: '$', decimalPlaces: 2 },
    { code: 'EUR', name: 'Euro', symbol: '\u20AC', decimalPlaces: 2 },
    { code: 'GBP', name: 'British Pound', symbol: '\u00A3', decimalPlaces: 2 },
  ] as const;

  for (const currency of currencies) {
    await prisma.currency.upsert({
      where: { code: currency.code },
      create: { ...currency, isActive: true },
      update: {},
    });
  }
  console.log('Created currencies: UAH, USD, EUR, GBP');

  // Default price list
  const defaultPriceList = await prisma.priceList.upsert({
    where: { id: 'default-price-list' },
    create: {
      id: 'default-price-list',
      name: 'Default Price List',
      description: 'Default retail prices',
      currencyCode: 'USD',
      isDefault: true,
      priority: 0,
    },
    update: {},
  });
  console.log('Created default price list');

  // Tax category
  const generalTax = await prisma.taxCategory.upsert({
    where: { name: 'General' },
    create: {
      name: 'General',
      description: 'General merchandise tax category',
      isDefault: true,
    },
    update: {},
  });

  // Tax zone
  const usTaxZone = await prisma.taxZone
    .create({
      data: {
        name: 'US - Texas',
        countryCodes: ['US'],
        stateCodes: ['TX'],
      },
    })
    .catch(async () => {
      const existing = await prisma.taxZone.findFirst({ where: { name: 'US - Texas' } });
      return existing!;
    });

  // Tax rate (8.25%)
  await prisma.taxRate.upsert({
    where: {
      taxCategoryId_taxZoneId: {
        taxCategoryId: generalTax.id,
        taxZoneId: usTaxZone.id,
      },
    },
    create: {
      taxCategoryId: generalTax.id,
      taxZoneId: usTaxZone.id,
      name: 'Texas Sales Tax',
      rate: 0.0825,
      isCompound: false,
      priority: 0,
    },
    update: {},
  });
  console.log('Created tax category, zone, and rate (8.25%)');

  // Discounts
  const save10Discount = await prisma.discount
    .create({
      data: {
        name: '10% Off Everything',
        type: 'PERCENTAGE',
        value: 1000,
        scope: 'ORDER',
        isActive: true,
      },
    })
    .catch(async () => {
      const existing = await prisma.discount.findFirst({
        where: { name: '10% Off Everything', deletedAt: null },
      });
      return existing!;
    });

  const freeShipDiscount = await prisma.discount
    .create({
      data: {
        name: 'Free Shipping',
        type: 'FREE_SHIPPING',
        value: 0,
        scope: 'SHIPPING',
        minimumOrderAmount: 5000,
        isActive: true,
      },
    })
    .catch(async () => {
      const existing = await prisma.discount.findFirst({
        where: { name: 'Free Shipping', deletedAt: null },
      });
      return existing!;
    });

  // Coupons
  await prisma.coupon.upsert({
    where: { code: 'SAVE10' },
    create: {
      discountId: save10Discount.id,
      code: 'SAVE10',
      usageLimit: 1000,
      usageLimitPerCustomer: 1,
      isActive: true,
    },
    update: {},
  });

  await prisma.coupon.upsert({
    where: { code: 'FREESHIP' },
    create: {
      discountId: freeShipDiscount.id,
      code: 'FREESHIP',
      isActive: true,
    },
    update: {},
  });
  console.log('Created discounts and coupons: SAVE10, FREESHIP');

  return { defaultPriceListId: defaultPriceList.id };
}

async function seedInventory(variantIds: string[]): Promise<void> {
  const warehouse = await prisma.warehouse.upsert({
    where: { code: 'WH-MAIN' },
    create: {
      name: 'Main Warehouse',
      code: 'WH-MAIN',
      address1: '123 Commerce St',
      city: 'Austin',
      state: 'TX',
      postalCode: '78701',
      countryCode: 'US',
      isActive: true,
      priority: 0,
    },
    update: {},
  });
  console.log('Created warehouse: Main Warehouse (WH-MAIN)');

  for (let i = 0; i < variantIds.length; i++) {
    const variantId = variantIds[i]!;
    const onHand = 20 + ((i * 37 + 13) % 181); // deterministic 20-200

    const inventoryItem = await prisma.inventoryItem.upsert({
      where: { variantId },
      create: { variantId, trackInventory: true, allowBackorder: false },
      update: {},
    });

    await prisma.stockLevel.upsert({
      where: {
        inventoryItemId_warehouseId: {
          inventoryItemId: inventoryItem.id,
          warehouseId: warehouse.id,
        },
      },
      create: {
        inventoryItemId: inventoryItem.id,
        warehouseId: warehouse.id,
        onHand,
        reserved: 0,
        available: onHand,
      },
      update: {},
    });
  }
  console.log(`Created inventory for ${variantIds.length} variants`);
}

async function seedContentPages(): Promise<void> {
  const pages = [
    {
      slug: 'about-us',
      title: 'About Us',
      body: `<h1>About EFluxCom</h1>
<p>We are an online store offering a curated selection of clothing, electronics, home goods, and accessories. Our mission is to provide high-quality products at fair prices with exceptional customer service.</p>
<h2>Our Story</h2>
<p>Founded in 2024, EFluxCom started as a small idea to bring together the best brands under one roof. Today we partner with brands like EFlux, Nordic, TechPro, Urban, Luxe, and Nomad to deliver products our customers love.</p>
<h2>Our Values</h2>
<ul>
<li>Quality over quantity</li>
<li>Sustainable sourcing</li>
<li>Customer-first approach</li>
<li>Transparent pricing</li>
</ul>`,
      seoTitle: 'About Us — EFluxCom Store',
      seoDescription: 'Learn about EFluxCom, our story, values, and the brands we carry.',
    },
    {
      slug: 'terms-of-service',
      title: 'Terms of Service',
      body: `<h1>Terms of Service</h1>
<p>Last updated: January 1, 2025</p>
<h2>1. Agreement to Terms</h2>
<p>By accessing or using the EFluxCom website and services, you agree to be bound by these Terms of Service.</p>
<h2>2. Products and Pricing</h2>
<p>All prices are displayed in the selected currency and include applicable taxes unless stated otherwise. We reserve the right to modify prices without prior notice.</p>
<h2>3. Orders and Payment</h2>
<p>Orders are subject to availability. Payment is processed securely through our payment partners. You agree to provide accurate billing information.</p>
<h2>4. Shipping and Delivery</h2>
<p>Shipping times vary by method and destination. We are not responsible for delays caused by carriers or customs.</p>
<h2>5. Returns and Refunds</h2>
<p>Products may be returned within 30 days of delivery in their original condition. Refunds are processed within 5-10 business days.</p>`,
      seoTitle: 'Terms of Service — EFluxCom Store',
      seoDescription:
        'Read the EFluxCom terms of service covering orders, payments, shipping, and returns.',
    },
    {
      slug: 'privacy-policy',
      title: 'Privacy Policy',
      body: `<h1>Privacy Policy</h1>
<p>Last updated: January 1, 2025</p>
<h2>1. Information We Collect</h2>
<p>We collect personal information you provide when creating an account, placing an order, or contacting us. This includes your name, email, shipping address, and payment details.</p>
<h2>2. How We Use Your Information</h2>
<p>Your information is used to process orders, provide customer support, send order updates, and improve our services.</p>
<h2>3. Data Security</h2>
<p>We implement industry-standard security measures to protect your data. Payment information is encrypted and processed by certified payment providers.</p>
<h2>4. Cookies</h2>
<p>We use cookies to enhance your browsing experience, remember preferences, and analyse site traffic.</p>
<h2>5. Your Rights</h2>
<p>You may access, update, or delete your personal data at any time through your account settings or by contacting support.</p>`,
      seoTitle: 'Privacy Policy — EFluxCom Store',
      seoDescription:
        'Read the EFluxCom privacy policy on how we collect, use, and protect your data.',
    },
  ];

  for (const page of pages) {
    const existing = await prisma.contentPage.findFirst({
      where: { slug: page.slug, deletedAt: null },
    });
    if (!existing) {
      await prisma.contentPage.create({
        data: {
          slug: page.slug,
          title: page.title,
          body: page.body,
          status: 'PUBLISHED',
          seoTitle: page.seoTitle,
          seoDescription: page.seoDescription,
          publishedAt: new Date(),
        },
      });
    }
  }
  console.log(`Created ${pages.length} content pages`);
}

async function seedShippingAndPayments(): Promise<void> {
  // Shipping zones
  const usDomesticZone = await prisma.shippingZone
    .create({
      data: {
        name: 'US Domestic',
        countryCodes: ['US'],
        stateCodes: [],
        postalCodePatterns: [],
      },
    })
    .catch(async () => {
      const existing = await prisma.shippingZone.findFirst({ where: { name: 'US Domestic' } });
      return existing!;
    });

  const internationalZone = await prisma.shippingZone
    .create({
      data: {
        name: 'International',
        countryCodes: ['CA', 'GB', 'DE', 'FR', 'AU', 'JP'],
        stateCodes: [],
        postalCodePatterns: [],
      },
    })
    .catch(async () => {
      const existing = await prisma.shippingZone.findFirst({ where: { name: 'International' } });
      return existing!;
    });

  console.log('Created shipping zones: US Domestic, International');

  // Shipping methods
  const standardMethod = await prisma.shippingMethod
    .create({
      data: {
        name: 'Standard Shipping',
        description: 'Delivery in 5-7 business days',
        carrier: 'USPS',
        isActive: true,
        minDeliveryDays: 5,
        maxDeliveryDays: 7,
      },
    })
    .catch(async () => {
      const existing = await prisma.shippingMethod.findFirst({
        where: { name: 'Standard Shipping' },
      });
      return existing!;
    });

  const expressMethod = await prisma.shippingMethod
    .create({
      data: {
        name: 'Express Shipping',
        description: 'Delivery in 2-3 business days',
        carrier: 'FedEx',
        isActive: true,
        minDeliveryDays: 2,
        maxDeliveryDays: 3,
      },
    })
    .catch(async () => {
      const existing = await prisma.shippingMethod.findFirst({
        where: { name: 'Express Shipping' },
      });
      return existing!;
    });

  const freeShippingMethod = await prisma.shippingMethod
    .create({
      data: {
        name: 'Free Shipping',
        description: 'Free delivery in 7-10 business days on orders over $50',
        carrier: 'USPS',
        isActive: true,
        minDeliveryDays: 7,
        maxDeliveryDays: 10,
      },
    })
    .catch(async () => {
      const existing = await prisma.shippingMethod.findFirst({
        where: { name: 'Free Shipping' },
      });
      return existing!;
    });

  console.log('Created shipping methods: Standard, Express, Free Shipping');

  // Shipping rates
  const ratesToCreate = [
    {
      shippingMethodId: standardMethod.id,
      shippingZoneId: usDomesticZone.id,
      price: 599,
      currencyCode: 'USD',
    },
    {
      shippingMethodId: expressMethod.id,
      shippingZoneId: usDomesticZone.id,
      price: 1499,
      currencyCode: 'USD',
    },
    {
      shippingMethodId: standardMethod.id,
      shippingZoneId: internationalZone.id,
      price: 1999,
      currencyCode: 'USD',
    },
    {
      shippingMethodId: freeShippingMethod.id,
      shippingZoneId: usDomesticZone.id,
      minOrderAmount: 5000,
      price: 0,
      currencyCode: 'USD',
    },
  ];

  for (const rate of ratesToCreate) {
    await prisma.shippingRate.create({ data: rate }).catch(() => {
      // Rate might already exist
    });
  }

  console.log('Created shipping rates (4 rates)');

  // Payment provider config (Stripe)
  await prisma.paymentProviderConfig
    .create({
      data: {
        provider: 'stripe',
        displayName: 'Stripe',
        isActive: true,
        configEncrypted: Buffer.from('{}'),
        supportedCurrencies: ['USD', 'EUR', 'GBP'],
      },
    })
    .catch(() => {
      // Config might already exist
    });

  console.log('Created payment provider config: Stripe');

  // Payment provider config (Monobank)
  await prisma.paymentProviderConfig
    .create({
      data: {
        provider: 'monobank',
        displayName: 'Monobank',
        isActive: true,
        configEncrypted: Buffer.from('{}'),
        supportedCurrencies: ['UAH', 'USD', 'EUR'],
      },
    })
    .catch(() => {
      // Config might already exist
    });

  console.log('Created payment provider config: Monobank');
}

async function seedEventsAndNotifications(): Promise<void> {
  const templates = [
    {
      slug: 'order-confirmation',
      channel: 'EMAIL' as const,
      subjectTemplate: 'Order Confirmation - {{orderNumber}}',
      bodyTemplate: 'Your order {{orderNumber}} has been placed.',
      locale: 'en',
    },
    {
      slug: 'shipping-confirmation',
      channel: 'EMAIL' as const,
      subjectTemplate: 'Your Order Has Shipped - {{orderNumber}}',
      bodyTemplate: 'Your order {{orderNumber}} is on its way.',
      locale: 'en',
    },
    {
      slug: 'password-reset',
      channel: 'EMAIL' as const,
      subjectTemplate: 'Password Reset Request',
      bodyTemplate: 'Click the link to reset your password.',
      locale: 'en',
    },
    {
      slug: 'welcome',
      channel: 'EMAIL' as const,
      subjectTemplate: 'Welcome to {{storeName}}!',
      bodyTemplate: 'Welcome {{firstName}}, thank you for joining us!',
      locale: 'en',
    },
  ];

  for (const template of templates) {
    await prisma.notificationTemplate.upsert({
      where: {
        slug_channel_locale: {
          slug: template.slug,
          channel: template.channel,
          locale: template.locale,
        },
      },
      create: template,
      update: {},
    });
  }

  console.log(`Created ${templates.length} notification templates`);
}

async function seedSalesChannels(): Promise<{
  storeA: { id: string; slug: string };
  storeB: { id: string; slug: string };
}> {
  const channels = [
    {
      name: 'Store A (Ukraine)',
      slug: 'store-a',
      description: 'Ukrainian storefront — prices in UAH',
      defaultCurrencyCode: 'UAH',
      defaultLocale: 'uk-UA',
    },
    {
      name: 'Store B (International)',
      slug: 'store-b',
      description: 'International storefront — prices in USD',
      defaultCurrencyCode: 'USD',
      defaultLocale: 'en-US',
    },
    {
      name: 'Admin Panel',
      slug: 'admin-panel',
      description: 'Internal admin dashboard',
      defaultCurrencyCode: 'USD',
      defaultLocale: 'en-US',
    },
  ];

  console.log('\n── Sales Channels ──────────────────────────────────');

  const channelRecords: Record<string, { id: string; slug: string }> = {};

  for (const channelData of channels) {
    const channel =
      (await prisma.salesChannel.findUnique({ where: { slug: channelData.slug } })) ??
      (await prisma.salesChannel.create({ data: channelData }));

    channelRecords[channelData.slug] = { id: channel.id, slug: channel.slug };

    // Create a dev API key if none exists
    const existingKeys = await prisma.salesChannelApiKey.findMany({
      where: { salesChannelId: channel.id, isActive: true },
    });

    if (existingKeys.length === 0) {
      const rawKey = `sc_pk_${randomBytes(16).toString('hex')}`;
      const keyHash = createHash('sha256').update(rawKey).digest('hex');
      const keyPrefix = rawKey.slice(0, 8);

      await prisma.salesChannelApiKey.create({
        data: {
          salesChannelId: channel.id,
          keyPrefix,
          keyHash,
          label: `Dev key for ${channelData.name}`,
        },
      });

      console.log(`  ${channelData.name}: ${rawKey}`);
    } else {
      console.log(
        `  ${channelData.name}: (key already exists, prefix: ${existingKeys[0]!.keyPrefix}...)`,
      );
    }
  }

  console.log(`Created ${channels.length} sales channels with API keys`);

  // ── Seller Admin Users ─────────────────────────────────
  const adminPasswordHash = await bcrypt.hash(SEED_ADMIN_PASSWORD, 12);
  const adminRole = await prisma.role.findUnique({ where: { name: 'admin' } });

  if (adminRole) {
    const sellerAdmins = [
      {
        email: 'seller-a@efluxcom.local',
        firstName: 'Seller',
        lastName: 'A',
        salesChannelId: channelRecords['store-a']!.id,
      },
      {
        email: 'seller-b@efluxcom.local',
        firstName: 'Seller',
        lastName: 'B',
        salesChannelId: channelRecords['store-b']!.id,
      },
    ];

    for (const seller of sellerAdmins) {
      const sellerUser =
        (await prisma.adminUser.findFirst({
          where: { email: seller.email, deletedAt: null },
        })) ??
        (await prisma.adminUser.create({
          data: {
            email: seller.email,
            passwordHash: adminPasswordHash,
            firstName: seller.firstName,
            lastName: seller.lastName,
            salesChannelId: seller.salesChannelId,
          },
        }));

      await prisma.adminUserRole.upsert({
        where: {
          adminUserId_roleId: { adminUserId: sellerUser.id, roleId: adminRole.id },
        },
        create: { adminUserId: sellerUser.id, roleId: adminRole.id },
        update: {},
      });

      console.log(`  Created seller admin: ${seller.email} → channel ${seller.salesChannelId}`);
    }
  }

  return {
    storeA: channelRecords['store-a']!,
    storeB: channelRecords['store-b']!,
  };
}

async function seedChannelAssignments(
  storeA: { id: string },
  storeB: { id: string },
): Promise<void> {
  console.log('\n── Channel Assignments ─────────────────────────────');

  // ── Channel-specific PriceLists ────────────────────────
  const uahPriceList = await prisma.priceList.upsert({
    where: { id: 'store-a-price-list' },
    create: {
      id: 'store-a-price-list',
      name: 'Store A — UAH Prices',
      description: 'Channel-specific UAH prices for Store A',
      currencyCode: 'UAH',
      isDefault: false,
      priority: 10,
      salesChannelId: storeA.id,
    },
    update: {},
  });

  const usdPriceList = await prisma.priceList.upsert({
    where: { id: 'store-b-price-list' },
    create: {
      id: 'store-b-price-list',
      name: 'Store B — USD Prices',
      description: 'Channel-specific USD prices for Store B',
      currencyCode: 'USD',
      isDefault: false,
      priority: 10,
      salesChannelId: storeB.id,
    },
    update: {},
  });

  // Set default price lists on channels
  await prisma.salesChannel.update({
    where: { id: storeA.id },
    data: { defaultPriceListId: uahPriceList.id },
  });
  await prisma.salesChannel.update({
    where: { id: storeB.id },
    data: { defaultPriceListId: usdPriceList.id },
  });

  console.log('  Created channel-specific PriceLists and linked to channels');

  // ── Product assignments ────────────────────────────────
  // Strategy: first 30 → Store A, last 30 → Store B, middle 10 → shared (both)
  const allProducts = await prisma.product.findMany({
    where: { deletedAt: null },
    orderBy: { createdAt: 'asc' },
    select: { id: true, slug: true },
  });

  const total = allProducts.length;
  const sharedStart = Math.floor(total / 2) - 5;
  const sharedEnd = sharedStart + 10;

  let storeACount = 0;
  let storeBCount = 0;
  let sharedCount = 0;

  for (let i = 0; i < total; i++) {
    const product = allProducts[i]!;
    const isShared = i >= sharedStart && i < sharedEnd;
    const isStoreA = i < sharedEnd; // first half + shared
    const isStoreB = i >= sharedStart; // second half + shared

    if (isStoreA) {
      await prisma.productSalesChannel
        .create({ data: { productId: product.id, salesChannelId: storeA.id } })
        .catch(() => {});
      if (isShared) sharedCount++;
      else storeACount++;
    }

    if (isStoreB) {
      await prisma.productSalesChannel
        .create({ data: { productId: product.id, salesChannelId: storeB.id } })
        .catch(() => {});
      if (!isStoreA) storeBCount++;
    }
  }

  console.log(
    `  Products: ${storeACount} Store A only, ${storeBCount} Store B only, ${sharedCount} shared`,
  );

  // ── Category assignments — all categories visible on both channels ──
  const allCategories = await prisma.category.findMany({
    where: { deletedAt: null },
    select: { id: true },
  });

  for (const cat of allCategories) {
    await prisma.categorySalesChannel
      .create({ data: { categoryId: cat.id, salesChannelId: storeA.id } })
      .catch(() => {});
    await prisma.categorySalesChannel
      .create({ data: { categoryId: cat.id, salesChannelId: storeB.id } })
      .catch(() => {});
  }

  console.log(`  Categories: ${allCategories.length} assigned to both channels`);

  // ── Collection assignments — all collections visible on both channels ──
  const allCollections = await prisma.collection.findMany({
    where: { deletedAt: null },
    select: { id: true },
  });

  for (const col of allCollections) {
    await prisma.collectionSalesChannel
      .create({ data: { collectionId: col.id, salesChannelId: storeA.id } })
      .catch(() => {});
    await prisma.collectionSalesChannel
      .create({ data: { collectionId: col.id, salesChannelId: storeB.id } })
      .catch(() => {});
  }

  console.log(`  Collections: ${allCollections.length} assigned to both channels`);

  // ── Shipping method assignments ────────────────────────
  const allShippingMethods = await prisma.shippingMethod.findMany({
    select: { id: true, name: true },
  });

  for (const method of allShippingMethods) {
    // All shipping methods available to both channels
    await prisma.shippingMethodSalesChannel
      .create({ data: { shippingMethodId: method.id, salesChannelId: storeA.id } })
      .catch(() => {});
    await prisma.shippingMethodSalesChannel
      .create({ data: { shippingMethodId: method.id, salesChannelId: storeB.id } })
      .catch(() => {});
  }

  console.log(`  Shipping methods: ${allShippingMethods.length} assigned to both channels`);

  console.log('Channel assignments complete');
}

// ── Main ───────────────────────────────────────────────────

async function main(): Promise<void> {
  console.log('Seeding database...');

  await seedAuthAndSettings();
  const attributeIds = await seedAttributes();
  const variantIds = await seedCatalog(attributeIds);
  await seedPricingAndPromotions();
  await seedInventory(variantIds);
  await seedContentPages();
  await seedShippingAndPayments();
  await seedEventsAndNotifications();
  const { storeA, storeB } = await seedSalesChannels();
  await seedChannelAssignments(storeA, storeB);

  console.log('\nSeeding complete!');
}

main()
  .catch((error: unknown) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
