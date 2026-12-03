import React, { useState } from 'react';
import {
  PRODUCTS,
  COLORWAY_PRESETS,
  Product,
  ShoeCategory,
  ColorwaySpec,
} from './data/products';
import { LuxuryShoe3DStage, CameraAnglePreset } from './components/LuxuryShoe3DStage';
import { ProductTiltCard } from './components/ProductTiltCard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { BespokeCartDrawer, CartItem } from './components/BespokeCartDrawer';
import {
  ShoppingBag,
  Sparkles,
  Rotate3d,
  Layers,
  ShieldCheck,
  Compass,
  Gem,
  ArrowRight,
  Check,
  Award,
  MapPin,
  Clock,
} from 'lucide-react';

const CATEGORIES: ShoeCategory[] = [
  'All',
  'Sculptural Sneakers',
  'Sartorial Dress',
  'Architectural Boots',
];

export function App() {
  // Interactive 3D Hero / Bespoke Configurator State
  const [heroColorway, setHeroColorway] = useState<ColorwaySpec>(COLORWAY_PRESETS[0]);
  const [heroExploded, setHeroExploded] = useState<boolean>(false);
  const [heroCamera, setHeroCamera] = useState<CameraAnglePreset>('quarter');
  const [activeHotspot, setActiveHotspot] = useState<'vamp' | 'chassis' | 'heel' | null>('chassis');
  const [bespokeSize, setBespokeSize] = useState<number>(42);
  const [bespokeMonogram, setBespokeMonogram] = useState<string>('');
  const [heroAddedToast, setHeroAddedToast] = useState<boolean>(false);

  // Collection Filtering & Modal State
  const [selectedCategory, setSelectedCategory] = useState<ShoeCategory>('All');
  const [inspectedProduct, setInspectedProduct] = useState<Product | null>(null);

  // Bespoke Trunk (Cart) State
  const [cartOpen, setCartOpen] = useState<boolean>(false);
  const [cartItems, setCartItems] = useState<CartItem[]>([
    {
      key: `${PRODUCTS[0].id}-42--${COLORWAY_PRESETS[0].name}`,
      product: PRODUCTS[0],
      size: 42,
      monogram: 'V.G.',
      colorwayName: COLORWAY_PRESETS[0].name,
      quantity: 1,
    },
  ]);

  // Private Salon Appointment Form State
  const [appointmentBooked, setAppointmentBooked] = useState(false);
  const [selectedSalon, setSelectedSalon] = useState('Milano — Via Montenapoleone 14');

  const flagshipProduct = PRODUCTS[0];

  const filteredProducts =
    selectedCategory === 'All'
      ? PRODUCTS
      : PRODUCTS.filter((p) => p.category === selectedCategory);

  const totalCartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  const handleAddToCart = (
    product: Product,
    size = 42,
    monogram = '',
    colorwayName?: string
  ) => {
    const key = `${product.id}-${size}-${monogram}-${colorwayName || product.defaultColorway.name}`;
    setCartItems((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) => (i.key === key ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [
        ...prev,
        {
          key,
          product,
          size,
          monogram,
          colorwayName: colorwayName || product.defaultColorway.name,
          quantity: 1,
        },
      ];
    });
  };

  const handleCommissionHeroShoe = () => {
    handleAddToCart(
      flagshipProduct,
      bespokeSize,
      bespokeMonogram.trim().toUpperCase(),
      heroColorway.name
    );
    setHeroAddedToast(true);
    setTimeout(() => setHeroAddedToast(false), 1800);
  };

  const handleUpdateQty = (key: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((item) =>
          item.key === key ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (key: string) => {
    setCartItems((prev) => prev.filter((item) => item.key !== key));
  };

  const hotspotCopy = {
    vamp: {
      title: '01 // Single-Cut Tuscan Box-Calf Vamp',
      desc: flagshipProduct.hotspotNotes.vamp,
    },
    chassis: {
      title: '02 // Cantilevered 24K Gold Torsion Bridge',
      desc: flagshipProduct.hotspotNotes.chassis,
    },
    heel: {
      title: '03 // 3K Autoclave Carbon Heel Stabilizer',
      desc: flagshipProduct.hotspotNotes.heel,
    },
  };

  return (
    <div className="min-h-screen bg-obsidian-950 text-champagne-100 relative selection:bg-champagne-400 selection:text-obsidian-950">
      {/* Subtle Ambient Gold Glows */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute -top-48 left-1/2 -translate-x-1/2 w-[900px] h-[480px] rounded-full bg-champagne-400/[0.05] blur-[130px]" />
        <div className="absolute top-[38%] -right-52 w-[600px] h-[600px] rounded-full bg-champagne-500/[0.04] blur-[140px]" />
      </div>

      {/* Top Heritage Marquee Bar */}
      <div className="relative z-30 border-b border-champagne-400/15 bg-black/80 backdrop-blur-md text-[10px] font-mono uppercase tracking-[0.26em] text-champagne-300/80 py-2 px-4 text-center">
        <span>VIGANO CALZOLERIA MILANO • EST. 1930</span>
        <span className="mx-4 text-champagne-400/40">|</span>
        <span className="hidden md:inline">
          COMPLIMENTARY CEDAR SHOE LASTS & ARMORED GLOBAL DISPATCH
        </span>
      </div>

      {/* Floating Glassmorphic Navigation */}
      <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-obsidian-950/75 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-20 flex items-center justify-between">
          {/* Brand Crest */}
          <a href="#" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-full border border-champagne-400/50 bg-gradient-to-b from-champagne-400/20 to-transparent flex items-center justify-center shadow-[0_0_20px_rgba(212,175,55,0.18)]">
              <span className="font-serif text-xl font-semibold text-champagne-300 tracking-tighter">
                V
              </span>
            </div>
            <div>
              <span className="block font-serif text-xl sm:text-2xl tracking-[0.22em] text-champagne-100 leading-none">
                VIGANO
              </span>
              <span className="block font-mono text-[9px] tracking-[0.34em] text-champagne-400 uppercase mt-1">
                Milano • 1930
              </span>
            </div>
          </a>

          {/* Navigation Links */}
          <nav className="hidden lg:flex items-center gap-9 text-xs uppercase tracking-[0.2em] text-champagne-200/75">
            <a href="#atelier-3d" className="hover:text-champagne-300 transition-colors">
              3D Sculpture Stage
            </a>
            <a href="#collection" className="hover:text-champagne-300 transition-colors">
              La Collezione
            </a>
            <a href="#bespoke-studio" className="hover:text-champagne-300 transition-colors">
              Bespoke Configurator
            </a>
            <a href="#heritage" className="hover:text-champagne-300 transition-colors">
              Savoir-Faire
            </a>
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-3">
            <a
              href="#salon"
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-full text-[11px] uppercase tracking-[0.18em] border border-white/15 text-champagne-200 hover:border-champagne-400/60 hover:text-champagne-300 transition-all"
            >
              <span>Private Salon</span>
            </a>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="relative inline-flex items-center gap-2.5 px-4 py-2.5 rounded-full luxury-glass hover:border-champagne-400 transition-all"
              aria-label="Open Bespoke Trunk"
            >
              <ShoppingBag className="w-4 h-4 text-champagne-400" />
              <span className="text-xs uppercase tracking-[0.16em] font-medium hidden sm:inline">
                Trunk
              </span>
              <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-champagne-400 text-obsidian-950 font-mono text-[11px] font-bold flex items-center justify-center">
                {totalCartCount}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* =====================================================================
          HERO SECTION: REAL-TIME WEBGL 3D SCULPTURAL SHOE SHOWCASE
      ===================================================================== */}
      <section
        id="atelier-3d"
        className="relative z-10 max-w-7xl mx-auto px-4 sm:px-8 pt-8 pb-20 lg:pt-12 lg:pb-28"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          {/* Left Editorial Column */}
          <div className="lg:col-span-5 space-y-6">
            <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-champagne-400/10 border border-champagne-400/30 text-champagne-300 text-[11px] font-mono uppercase tracking-[0.2em]">
              <Sparkles className="w-3.5 h-3.5 text-champagne-400" />
              <span>Archivio 2026 • Flagship 3D Edition</span>
            </div>

            <h1 className="font-serif text-5xl sm:text-6xl xl:text-[68px] leading-[0.98] font-normal tracking-tight text-champagne-100">
              Sculpted in{' '}
              <span className="italic gold-gradient-text font-medium">24-Karat</span>{' '}
              Poise.
            </h1>

            <p className="text-sm sm:text-base text-champagne-100/70 leading-relaxed max-w-xl">
              Meet <strong className="text-champagne-200 font-medium">L’Aethelgard Sovereign</strong>.
              Hand-lasted over 46 hours in our Milanese calzoleria, suspending full-grain Tuscan
              box-calf above a cantilevered aerospace carbon and brushed 24K champagne-gold bridge.
            </p>

            {/* Live Colorway Swatch Selector synced to the 3D Shoe! */}
            <div className="pt-1">
              <div className="flex items-center justify-between text-xs mb-2.5">
                <span className="font-mono uppercase tracking-[0.2em] text-champagne-300/75">
                  Live 3D Patina:
                </span>
                <span className="font-serif italic text-base text-champagne-300">
                  {heroColorway.name}
                </span>
              </div>

              <div className="flex items-center gap-3">
                {COLORWAY_PRESETS.map((preset) => {
                  const active = heroColorway.id === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setHeroColorway(preset)}
                      className={`group relative p-1 rounded-full transition-all ${
                        active
                          ? 'ring-2 ring-champagne-400 scale-110'
                          : 'ring-1 ring-white/15 hover:ring-champagne-400/50'
                      }`}
                      title={preset.name}
                    >
                      <span
                        className="block w-7 h-7 rounded-full shadow-inner"
                        style={{
                          background: `linear-gradient(135deg, ${preset.upperHex} 55%, ${preset.hardwareHex} 100%)`,
                        }}
                      />
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-champagne-200/55">{heroColorway.subtitle}</p>
            </div>

            {/* Active 3D Anatomy Callout Box */}
            {activeHotspot && (
              <div className="luxury-glass rounded-2xl p-4 border-l-2 border-l-champagne-400 transition-all">
                <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-champagne-400">
                  {hotspotCopy[activeHotspot].title}
                </p>
                <p className="mt-1 text-xs text-champagne-100/80 leading-relaxed">
                  {hotspotCopy[activeHotspot].desc}
                </p>
              </div>
            )}

            {/* Primary CTAs */}
            <div className="pt-2 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => setInspectedProduct(flagshipProduct)}
                className="px-7 py-4 rounded-full bg-gradient-to-r from-champagne-300 via-champagne-400 to-champagne-500 text-obsidian-950 font-semibold text-xs uppercase tracking-[0.22em] hover:brightness-110 transition-all shadow-[0_14px_40px_rgba(212,175,55,0.32)] flex items-center gap-2.5"
              >
                <span>Acquire Flagship — $1,680</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setHeroExploded((v) => !v)}
                className="px-6 py-4 rounded-full luxury-glass text-champagne-200 hover:border-champagne-400 text-xs uppercase tracking-[0.2em] flex items-center gap-2 transition-all"
              >
                <Layers className="w-4 h-4 text-champagne-400" />
                <span>{heroExploded ? 'Assemble 3D Last' : 'Deconstruct 3D'}</span>
              </button>
            </div>

            {/* Micro Telemetry Strip */}
            <div className="pt-4 grid grid-cols-3 gap-4 border-t border-white/10">
              <div>
                <span className="block font-serif text-2xl text-champagne-300">46 Hrs</span>
                <span className="text-[11px] text-champagne-200/55 uppercase tracking-wider">
                  Master Hand-Lasting
                </span>
              </div>
              <div>
                <span className="block font-serif text-2xl text-champagne-300">24K PVD</span>
                <span className="text-[11px] text-champagne-200/55 uppercase tracking-wider">
                  Torsion Arch Alloy
                </span>
              </div>
              <div>
                <span className="block font-serif text-2xl text-champagne-300">410 g</span>
                <span className="text-[11px] text-champagne-200/55 uppercase tracking-wider">
                  Carbon Featherweight
                </span>
              </div>
            </div>
          </div>

          {/* Right Interactive 3D WebGL Showroom Stage */}
          <div className="lg:col-span-7">
            <div className="relative h-[460px] sm:h-[540px] lg:h-[600px] rounded-3xl border border-champagne-400/20 bg-gradient-to-b from-[#111116] via-[#08080B] to-[#040406] shadow-[0_35px_100px_rgba(0,0,0,0.95)] overflow-hidden noise-overlay">
              <LuxuryShoe3DStage
                colorway={heroColorway}
                exploded={heroExploded}
                onToggleExploded={() => setHeroExploded((v) => !v)}
                cameraPreset={heroCamera}
                onChangeCameraPreset={setHeroCamera}
                activeHotspot={activeHotspot}
                onSelectHotspot={setActiveHotspot}
              />
            </div>
            <p className="mt-3 text-center font-mono text-[11px] text-champagne-200/45 tracking-widest uppercase">
              Tip: Click pulsing gold pins to inspect anatomy • Drag to orbit 360° • Click "Explode
              3D Layers"
            </p>
          </div>
        </div>
      </section>

      {/* =====================================================================
          3D PERSPECTIVE TILT LUXURY COLLECTION GALLERY
      ===================================================================== */}
      <section
        id="collection"
        className="relative z-10 py-24 border-t border-white/[0.07] bg-gradient-to-b from-[#070709] to-obsidian-950"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div>
              <span className="font-mono text-xs uppercase tracking-[0.28em] text-champagne-400">
                La Collezione Permanente
              </span>
              <h2 className="mt-2 font-serif text-4xl sm:text-5xl text-champagne-100">
                Architectural Silhouettes
              </h2>
              <p className="mt-2 text-sm text-champagne-200/60 max-w-xl">
                Move your cursor across any creation to experience spatial 3D depth parallax, or open
                the salon modal to inspect sizing and interactive 3D geometry.
              </p>
            </div>

            {/* Category Filter Pills */}
            <div className="flex flex-wrap items-center gap-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-4 py-2 rounded-full text-xs uppercase tracking-[0.16em] transition-all border ${
                    selectedCategory === cat
                      ? 'bg-champagne-400 text-obsidian-950 font-semibold border-champagne-300 shadow-[0_0_20px_rgba(212,175,55,0.3)]'
                      : 'bg-white/[0.03] text-champagne-200/75 border-white/10 hover:border-champagne-400/50'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* 3D Tilt Product Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredProducts.map((product) => (
              <ProductTiltCard
                key={product.id}
                product={product}
                onInspect={(p) => setInspectedProduct(p)}
                onQuickAdd={(p) => {
                  handleAddToCart(p, 42, '');
                  setCartOpen(true);
                }}
              />
            ))}
          </div>
        </div>
      </section>

      {/* =====================================================================
          DECONSTRUCTED 3D ANATOMY & BESPOKE ATELIER CONFIGURATOR
      ===================================================================== */}
      <section
        id="bespoke-studio"
        className="relative z-10 py-24 border-t border-white/[0.07] bg-[#060608]"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-8">
          <div className="rounded-3xl border border-champagne-400/25 bg-gradient-to-br from-[#111116] via-[#09090C] to-[#050507] p-6 sm:p-10 lg:p-12 shadow-2xl">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              {/* Left 7 Cols: Flagship Studio Anatomy Visual + 3 Layer Callouts */}
              <div className="lg:col-span-7 space-y-6">
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <div>
                    <span className="font-mono text-[11px] uppercase tracking-[0.26em] text-champagne-400">
                      Su Misura • Made-To-Order Studio
                    </span>
                    <h2 className="mt-1 font-serif text-3xl sm:text-4xl text-champagne-100">
                      Commission Your Personal Patina
                    </h2>
                  </div>
                  <a
                    href="#atelier-3d"
                    onClick={() => setHeroExploded(true)}
                    className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-champagne-300 hover:text-champagne-400"
                  >
                    <Rotate3d className="w-4 h-4" />
                    <span>View in 3D Stage Above</span>
                  </a>
                </div>

                {/* High-Resolution Studio Showcase with Floating 3D Layer Cards */}
                <div className="relative rounded-2xl overflow-hidden border border-white/10 bg-black aspect-[16/10] flex items-center justify-center group">
                  <img
                    src="/images/shoe-obsidian-runner.png"
                    alt="L'Aethelgard Sovereign Studio Profile"
                    className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30" />

                  <div className="absolute bottom-4 left-4 right-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="luxury-glass rounded-xl p-3">
                      <span className="font-mono text-[10px] text-champagne-400 uppercase">
                        01. Hide Grade
                      </span>
                      <p className="text-xs text-champagne-100 mt-0.5 font-medium">
                        Center-Cut Box Calfskin
                      </p>
                    </div>
                    <div className="luxury-glass rounded-xl p-3">
                      <span className="font-mono text-[10px] text-champagne-400 uppercase">
                        02. Suspension
                      </span>
                      <p className="text-xs text-champagne-100 mt-0.5 font-medium">
                        24K Gold Cantilever Arch
                      </p>
                    </div>
                    <div className="luxury-glass rounded-xl p-3">
                      <span className="font-mono text-[10px] text-champagne-400 uppercase">
                        03. Stabilizer
                      </span>
                      <p className="text-xs text-champagne-100 mt-0.5 font-medium">
                        3K Twill Woven Carbon
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right 5 Cols: Interactive Bespoke Order Builder */}
              <div className="lg:col-span-5 space-y-6 bg-black/50 rounded-2xl p-6 border border-white/10">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-champagne-400">
                    Step 01 // Select Leather & Hardware Finish
                  </span>
                  <div className="mt-3 space-y-2">
                    {COLORWAY_PRESETS.map((preset) => {
                      const isSelected = heroColorway.id === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setHeroColorway(preset)}
                          className={`w-full flex items-center justify-between p-3 rounded-xl border text-left transition-all ${
                            isSelected
                              ? 'bg-champagne-400/15 border-champagne-400 text-champagne-100'
                              : 'bg-white/[0.02] border-white/10 text-champagne-200/75 hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <span
                              className="w-6 h-6 rounded-full border border-white/20 shrink-0"
                              style={{
                                background: `linear-gradient(135deg, ${preset.upperHex} 55%, ${preset.hardwareHex} 100%)`,
                              }}
                            />
                            <div>
                              <p className="text-xs font-semibold">{preset.name}</p>
                              <p className="text-[11px] text-champagne-200/55">{preset.subtitle}</p>
                            </div>
                          </div>
                          {isSelected && <Check className="w-4 h-4 text-champagne-400 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Step 02: EU Size */}
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-champagne-400">
                    Step 02 // Anatomical Last Size (EU)
                  </span>
                  <div className="mt-2.5 grid grid-cols-4 gap-2">
                    {[39, 40, 41, 42, 43, 44, 45, 46].map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setBespokeSize(sz)}
                        className={`py-2 rounded-lg font-mono text-xs border transition-all ${
                          bespokeSize === sz
                            ? 'bg-champagne-400 text-obsidian-950 font-bold border-champagne-300'
                            : 'bg-white/[0.03] border-white/10 text-champagne-200/80 hover:border-champagne-400/40'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Step 03: Gold Foil Insole Stamp */}
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-champagne-400">
                    Step 03 // 24K Gold Insole Monogram
                  </span>
                  <input
                    type="text"
                    maxLength={4}
                    value={bespokeMonogram}
                    onChange={(e) => setBespokeMonogram(e.target.value)}
                    placeholder="Initials (e.g. L.V.)"
                    className="mt-2 w-full rounded-xl bg-white/[0.04] border border-white/15 focus:border-champagne-400 px-4 py-2.5 text-xs font-serif uppercase tracking-[0.25em] text-champagne-100 placeholder:text-white/25 focus:outline-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleCommissionHeroShoe}
                  className="w-full py-4 rounded-full bg-gradient-to-r from-champagne-300 via-champagne-400 to-champagne-500 text-obsidian-950 font-semibold text-xs uppercase tracking-[0.2em] hover:brightness-110 transition-all shadow-[0_10px_30px_rgba(212,175,55,0.28)] flex items-center justify-center gap-2"
                >
                  {heroAddedToast ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Added Bespoke Spec to Trunk</span>
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="w-4 h-4" />
                      <span>Add Custom Spec to Trunk — $1,680</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          MILANESE SAVOIR-FAIRE & HERITAGE ATELIER SECTION
      ===================================================================== */}
      <section id="heritage" className="relative z-10 py-24 border-t border-white/[0.07]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Editorial Photograph */}
            <div className="lg:col-span-6">
              <div className="relative rounded-3xl overflow-hidden border border-champagne-400/25 shadow-2xl group">
                <img
                  src="/images/atelier-craft.jpg"
                  alt="Master Cordwainer hand-welting leather in Vigano Milano 1930 Atelier"
                  className="w-full h-[440px] sm:h-[520px] object-cover object-center transition-transform duration-1000 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                <div className="absolute bottom-6 left-6 right-6 flex items-end justify-between">
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-champagne-400">
                      Archivio Storico • Milano
                    </span>
                    <p className="font-serif text-2xl text-champagne-100 mt-1">
                      Maestro Ettore Vigano at the Lasting Bench
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Savoir-Faire Narrative & Pillars */}
            <div className="lg:col-span-6 space-y-6">
              <span className="font-mono text-xs uppercase tracking-[0.28em] text-champagne-400">
                Calzoleria d’Alta Moda Since 1930
              </span>
              <h2 className="font-serif text-4xl sm:text-5xl text-champagne-100 leading-tight">
                Where Old-World Cordwaining Meets Aerospace Sculpture.
              </h2>
              <p className="text-sm sm:text-base text-champagne-100/70 leading-relaxed">
                For nearly a century, every pair bearing the Vigano crest has begun as a hand-carved
                hornbeam wood last in Milan. Today, fourth-generation artisans pair 210-step
                hand-welting and mirror sfumato patinas with autoclave carbon-fiber and 24K PVD
                cantilevered soles.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-5">
                  <Gem className="w-5 h-5 text-champagne-400 mb-3" />
                  <h3 className="font-serif text-xl text-champagne-100">
                    Grade-A Center-Cut Hides
                  </h3>
                  <p className="mt-1.5 text-xs text-champagne-200/65 leading-relaxed">
                    Only the top 4% of full-grain Alpine and Tuscan box-calfskins pass our zero-scar
                    light-table inspection.
                  </p>
                </div>

                <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-5">
                  <Compass className="w-5 h-5 text-champagne-400 mb-3" />
                  <h3 className="font-serif text-xl text-champagne-100">
                    Zero-Gravity Torsion Balance
                  </h3>
                  <p className="mt-1.5 text-xs text-champagne-200/65 leading-relaxed">
                    Architectural soles distribute weight across a suspended metallic arch for
                    all-day gallery comfort.
                  </p>
                </div>

                <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-5">
                  <ShieldCheck className="w-5 h-5 text-champagne-400 mb-3" />
                  <h3 className="font-serif text-xl text-champagne-100">
                    Lifetime Atelier Restoration
                  </h3>
                  <p className="mt-1.5 text-xs text-champagne-200/65 leading-relaxed">
                    Every pair may be returned to Milan at any time for complimentary Carnauba
                    glacage re-burnishing and resoling.
                  </p>
                </div>

                <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-5">
                  <Award className="w-5 h-5 text-champagne-400 mb-3" />
                  <h3 className="font-serif text-xl text-champagne-100">
                    Numbered Edition Provenance
                  </h3>
                  <p className="mt-1.5 text-xs text-champagne-200/65 leading-relaxed">
                    Individually engraved 24K heel plaques paired with encrypted NFC ownership
                    certification.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          PRIVATE SALON APPOINTMENT CONCIERGE
      ===================================================================== */}
      <section
        id="salon"
        className="relative z-10 py-20 border-t border-white/[0.07] bg-gradient-to-b from-obsidian-950 to-black"
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-8">
          <div className="luxury-glass rounded-3xl p-8 sm:p-12 text-center">
            <span className="font-mono text-xs uppercase tracking-[0.28em] text-champagne-400">
              Private 3D Foot-Scanning & Champagne Fitting
            </span>
            <h2 className="mt-2 font-serif text-3xl sm:text-5xl text-champagne-100">
              Reserve a Private Salon Fitting
            </h2>
            <p className="mt-3 text-sm text-champagne-200/65 max-w-xl mx-auto">
              Experience biometric 3D optical foot-mapping and bespoke leather swatch curation with
              our Master Lastmaker in Milan, Paris, London, or New York.
            </p>

            {appointmentBooked ? (
              <div className="mt-8 inline-flex items-center gap-3 px-6 py-4 rounded-2xl bg-champagne-400/15 border border-champagne-400 text-champagne-200 text-sm">
                <Check className="w-5 h-5 text-champagne-400" />
                <span>
                  Private Concierge Invitation Dispatched for <strong>{selectedSalon}</strong>.
                </span>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setAppointmentBooked(true);
                }}
                className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-3xl mx-auto"
              >
                <div className="relative">
                  <MapPin className="w-4 h-4 text-champagne-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    value={selectedSalon}
                    onChange={(e) => setSelectedSalon(e.target.value)}
                    className="w-full rounded-full bg-black/70 border border-white/15 focus:border-champagne-400 pl-10 pr-4 py-3.5 text-xs text-champagne-100 focus:outline-none"
                  >
                    <option value="Milano — Via Montenapoleone 14">
                      Milano — Via Montenapoleone 14
                    </option>
                    <option value="Paris — Place Vendôme Salon">
                      Paris — Place Vendôme Salon
                    </option>
                    <option value="London — Mount Street Mayfair">
                      London — Mount Street Mayfair
                    </option>
                    <option value="New York — Madison Ave Penthouse">
                      New York — Madison Ave Penthouse
                    </option>
                  </select>
                </div>

                <input
                  type="email"
                  required
                  placeholder="Your Private Email"
                  className="w-full rounded-full bg-black/70 border border-white/15 focus:border-champagne-400 px-5 py-3.5 text-xs text-champagne-100 placeholder:text-white/35 focus:outline-none"
                />

                <button
                  type="submit"
                  className="w-full rounded-full bg-champagne-400 hover:bg-champagne-300 text-obsidian-950 font-semibold text-xs uppercase tracking-[0.2em] py-3.5 px-6 transition-all"
                >
                  Request Invitation
                </button>
              </form>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-center gap-6 text-[11px] text-champagne-200/50 font-mono">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-champagne-400" /> By Appointment Only
              </span>
              <span>•</span>
              <span>Biometric 0.1mm 3D Laser Last Scan</span>
              <span>•</span>
              <span>Franciacorta Vintage Hospitality</span>
            </div>
          </div>
        </div>
      </section>

      {/* Luxury Footer */}
      <footer className="relative z-10 border-t border-white/10 bg-black py-14 px-4 sm:px-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full border border-champagne-400/50 flex items-center justify-center font-serif text-champagne-300">
              V
            </div>
            <div>
              <p className="font-serif text-lg tracking-[0.22em] text-champagne-100">
                VIGANO MILANO
              </p>
              <p className="font-mono text-[10px] tracking-[0.2em] text-champagne-200/45">
                CALZOLERIA D’ALTA MODA • DAL 1930
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-champagne-200/55">
            <a href="#atelier-3d" className="hover:text-champagne-300 transition-colors">
              3D Atelier
            </a>
            <a href="#collection" className="hover:text-champagne-300 transition-colors">
              Collection
            </a>
            <a href="#bespoke-studio" className="hover:text-champagne-300 transition-colors">
              Su Misura
            </a>
            <a href="#heritage" className="hover:text-champagne-300 transition-colors">
              Heritage
            </a>
          </div>

          <p className="font-mono text-[11px] text-champagne-200/40">
            © 2026 Vigano Calzoleria S.r.l. Milano
          </p>
        </div>
      </footer>

      {/* Product Detail & Interactive 3D Salon Modal */}
      <ProductDetailModal
        product={inspectedProduct}
        onClose={() => setInspectedProduct(null)}
        onAddToCart={(product, size, monogram) => {
          handleAddToCart(product, size, monogram);
        }}
      />

      {/* Bespoke Trunk Slide-Over Cart */}
      <BespokeCartDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cartItems}
        onUpdateQty={handleUpdateQty}
        onRemove={handleRemoveItem}
        onClearCart={() => setCartItems([])}
      />
    </div>
  );
}

export default App;
