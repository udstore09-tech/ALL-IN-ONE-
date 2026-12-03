export type ShoeCategory = 'All' | 'Sculptural Sneakers' | 'Sartorial Dress' | 'Architectural Boots';

export interface ColorwaySpec {
  id: string;
  name: string;
  subtitle: string;
  upperHex: string;
  secondaryHex: string;
  soleHex: string;
  hardwareHex: string;
  liningHex: string;
  roughness: number;
  metalness: number;
}

export interface Product {
  id: string;
  serialCode: string;
  name: string;
  italianSubtitle: string;
  category: Exclude<ShoeCategory, 'All'>;
  price: number;
  image: string;
  badge?: string;
  description: string;
  materials: string[];
  craftHours: number;
  weightGrams: number;
  origin: string;
  sizes: number[];
  defaultColorway: ColorwaySpec;
  hotspotNotes: {
    vamp: string;
    chassis: string;
    heel: string;
  };
}

export const COLORWAY_PRESETS: ColorwaySpec[] = [
  {
    id: 'obsidian-aurum',
    name: 'Nero Ossidiana & 24K',
    subtitle: 'Matte Tuscan Calfskin / Brushed Gold Bridge',
    upperHex: '#131316',
    secondaryHex: '#1e1e24',
    soleHex: '#0b0b0d',
    hardwareHex: '#D4AF37',
    liningHex: '#3d2b1f',
    roughness: 0.34,
    metalness: 0.12,
  },
  {
    id: 'alabaster-ivory',
    name: 'Avorio Carrara',
    subtitle: 'Alabaster Full-Grain / Champagne Hardware',
    upperHex: '#EAE3D5',
    secondaryHex: '#CFC4B0',
    soleHex: '#E5DEC9',
    hardwareHex: '#C9A449',
    liningHex: '#D8CCB8',
    roughness: 0.42,
    metalness: 0.06,
  },
  {
    id: 'cordovan-rosso',
    name: 'Rosso Cordovan 1930',
    subtitle: 'Hand-Burnished Oxblood / Obsidian Sole',
    upperHex: '#4A1219',
    secondaryHex: '#2E0A0F',
    soleHex: '#101013',
    hardwareHex: '#D4AF37',
    liningHex: '#59261B',
    roughness: 0.22,
    metalness: 0.18,
  },
  {
    id: 'smoked-emerald',
    name: 'Verde Imperiale',
    subtitle: 'Racing Green Patina / Antiqued Brass',
    upperHex: '#0F2E22',
    secondaryHex: '#091E16',
    soleHex: '#0E0F0E',
    hardwareHex: '#C8A24A',
    liningHex: '#2A1E17',
    roughness: 0.25,
    metalness: 0.15,
  },
  {
    id: 'platinum-slate',
    name: 'Grigio Titanio',
    subtitle: 'Hand-Patinated Slate / White Gold Trim',
    upperHex: '#3B3E45',
    secondaryHex: '#25272C',
    soleHex: '#111215',
    hardwareHex: '#DFC78B',
    liningHex: '#2B221B',
    roughness: 0.28,
    metalness: 0.24,
  },
];

export const PRODUCTS: Product[] = [
  {
    id: 'aethelgard-01',
    serialCode: 'VG-01 // ARCH-24K',
    name: 'L’Aethelgard Sovereign',
    italianSubtitle: 'Cantilevered Carbon & 24K Gold Bridge Sneaker',
    category: 'Sculptural Sneakers',
    price: 1680,
    image: '/images/shoe-obsidian-runner.png',
    badge: 'Flagship 3D Edition',
    description:
      'Engineered in our Via Montenapoleone atelier, L’Aethelgard suspends hand-lasted Tuscan box-calf leather above a hollowed aerospace-grade torsion bridge plated in brushed 24-karat champagne gold.',
    materials: [
      'Full-Grain Tuscan Box-Calf Leather',
      '3K Twill Woven Carbon Heel Counter',
      'PVD Brushed 24K Champagne Gold Torsion Arch',
      'Anatomical Vegetable-Tanned Calf Lining',
    ],
    craftHours: 46,
    weightGrams: 410,
    origin: 'Milano, Italia',
    sizes: [39, 40, 41, 42, 43, 44, 45, 46],
    defaultColorway: COLORWAY_PRESETS[0],
    hotspotNotes: {
      vamp: 'Seamless single-cut Tuscan calfskin vamp lasted over 72 hours for crease-resistant sculptural tension.',
      chassis: 'Suspended 24K gold-plated magnesium-carbon arch absorbs impact while creating negative-space elevation.',
      heel: 'Autoclave-cured 3K twill carbon heel stabilizer framed with hand-burnished gold piping.',
    },
  },
  {
    id: 'monolith-avorio',
    serialCode: 'VG-02 // CARRARA',
    name: 'Il Monolito Avorio',
    italianSubtitle: 'Alabaster Calfskin & Cashmere Suede Court',
    category: 'Sculptural Sneakers',
    price: 1290,
    image: '/images/shoe-ivory-monolith.png',
    badge: 'Atelier Reserve',
    description:
      'Inspired by neoclassical travertine colonnades, Il Monolito pairs velvety Biella suede quarters with unblemished alabaster calfskin, finished with solid brass-gold aglets and a recessed heel plaque.',
    materials: [
      'Alabaster Full-Grain Vicenza Leather',
      'Water-Repellent Cashmere Suede Panels',
      'Solid Milled Brass Heel Emblem & Aglets',
      'Margom-Spec Stitched Cup Outsole',
    ],
    craftHours: 34,
    weightGrams: 395,
    origin: 'Milano, Italia',
    sizes: [38, 39, 40, 41, 42, 43, 44, 45],
    defaultColorway: COLORWAY_PRESETS[1],
    hotspotNotes: {
      vamp: 'Micro-perforated alabaster toe box hand-stitched at 9SPI with waxed linen thread.',
      chassis: 'Sidewall-stitched natural rubber cup sole offering whispered acoustic dampening on marble floors.',
      heel: 'Flush-mounted 18K gold-vermeil heel plate engraved with individual edition numbering.',
    },
  },
  {
    id: 'ducale-cordovan',
    serialCode: 'VG-03 // ROSSO-30',
    name: 'Duca di Brera Hybrid',
    italianSubtitle: 'Mirror-Patina Oxblood Cordovan & Faceted Sole',
    category: 'Sculptural Sneakers',
    price: 1540,
    image: '/images/shoe-crimson-velour.png',
    badge: 'Limited 150 Pairs',
    description:
      'Bridging bespoke Savile Row broguing with kinetic Milanese modernism. Hand-dyed oxblood leather undergoes six layers of Carnauba mirror-glazing over the toe cap, set atop a geometric obsidian sole.',
    materials: [
      'Hand-Glazed Oxblood Shell & Calfskin',
      '6-Coat Carnauba Wax Mirror Toe Cap',
      'Faceted Dual-Density Vibram Architectural Sole',
      '24K Gold Foil Tongue Crest & Lace Lock',
    ],
    craftHours: 52,
    weightGrams: 440,
    origin: 'Milano, Italia',
    sizes: [40, 41, 42, 43, 44, 45],
    defaultColorway: COLORWAY_PRESETS[2],
    hotspotNotes: {
      vamp: 'Artisan champagne-cloth glacage mirror shine applied by hand for 3.5 hours per pair.',
      chassis: 'Stealth faceted geometric midsole sculpted for featherweight rebound and commanding stance.',
      heel: 'Double-stitched pull loop with rolled French calf collar padding.',
    },
  },
  {
    id: 'sforza-oxford',
    serialCode: 'VG-04 // TITANIO',
    name: 'Sforza Wholecut Sculpt',
    italianSubtitle: 'Seamless Slate Patina Oxford with Gold Cantilever Heel',
    category: 'Sartorial Dress',
    price: 1890,
    image: '/images/shoe-platinum-oxford.png',
    badge: 'Haute Calzoleria',
    description:
      'Carved from a single, flawless hide with zero side seams, the Sforza Wholecut elevates formal black-tie dressing through a smoky titanium hand-patina and a sculpted gold-leaf wave nestled into the stacked leather heel.',
    materials: [
      'Zero-Seam Grade-A French Box Calf',
      'Hand-Brushed Smoked Titanium Sfumato Patina',
      'Sculpted Cast-Bronze Champagne Heel Wave',
      'Goodyear-Bologna Fiddleback Leather Sole',
    ],
    craftHours: 64,
    weightGrams: 430,
    origin: 'Milano, Italia',
    sizes: [39, 40, 41, 42, 43, 44, 45, 46],
    defaultColorway: COLORWAY_PRESETS[4],
    hotspotNotes: {
      vamp: 'True wholecut construction blocked from a single center-cut calfskin with zero interruption.',
      chassis: 'Beveled fiddleback oak-bark tanned leather waist with concealed channel stitching.',
      heel: 'Signature architectural gold-alloy wave cantilevered inside stacked leather lifts.',
    },
  },
  {
    id: 'visconti-loafer',
    serialCode: 'VG-05 // IMPERIALE',
    name: 'Visconti Morsetto Loafer',
    italianSubtitle: 'Burnished Emerald Calfskin & Geometric Gold Bar',
    category: 'Sartorial Dress',
    price: 1460,
    image: '/images/shoe-emerald-loafer.png',
    description:
      'Deep imperial racing-green leather hand-burnished to reveal luminous emerald undertones, crowned by an interlocking architectural gold bar and a stepped metallic heel insert.',
    materials: [
      'Sfumato Emerald Antique-Finish Calfskin',
      'CNC-Milled Interlocking 24K Gold-Plated Clasp',
      'Stepped Stacked Leather & Gold-Inlay Heel',
      'Supple Glove-Soft Kidskin Interior',
    ],
    craftHours: 48,
    weightGrams: 420,
    origin: 'Milano, Italia',
    sizes: [39, 40, 41, 42, 43, 44, 45],
    defaultColorway: COLORWAY_PRESETS[3],
    hotspotNotes: {
      vamp: 'Hand-sewn apron moccasin seam paired with custom geometric gold-plated morsetto hardware.',
      chassis: 'Triple-layered storm welt profile providing commanding elevation and torsional poise.',
      heel: 'Recessed satin-gold metallic heel step catching ambient evening light with every stride.',
    },
  },
  {
    id: 'corso-chelsea',
    serialCode: 'VG-06 // BRONZO',
    name: 'Corso Monolith Chelsea',
    italianSubtitle: 'Espresso Burnished Calfskin & Architectural Pull',
    category: 'Architectural Boots',
    price: 1750,
    image: '/images/shoe-bronze-chelsea.png',
    badge: 'Winter Atelier',
    description:
      'Crimped from a single front piece of rich espresso calfskin to achieve an unbroken silhouette from toe to ankle, anchored by a bold brutalist lug sole and a jewelry-grade gold geometric pull tab.',
    materials: [
      'Hand-Crimped Espresso Burnished Calfskin',
      'Sculpted Jewelry-Grade Gold Prism Pull Tab',
      'High-Density Woven Cashmere-Blend Gore',
      'Monolithic Architectural Lug Outsole',
    ],
    craftHours: 58,
    weightGrams: 560,
    origin: 'Milano, Italia',
    sizes: [40, 41, 42, 43, 44, 45, 46],
    defaultColorway: {
      id: 'espresso-bronze',
      name: 'Bronzo Espresso',
      subtitle: 'Burnished Dark Espresso / Prism Gold Hardware',
      upperHex: '#2B1A12',
      secondaryHex: '#1C110C',
      soleHex: '#1F1510',
      hardwareHex: '#D4AF37',
      liningHex: '#3A2316',
      roughness: 0.27,
      metalness: 0.14,
    },
    hotspotNotes: {
      vamp: 'Wet-blocked over curved wooden boot trees for 96 hours to form a continuous sculptural curve.',
      chassis: 'Custom-molded brutalist tread geometry engineered for featherlight winter traction.',
      heel: 'Cast brass-gold prism pull hardware bolted through reinforced full-grain backstay.',
    },
  },
];
