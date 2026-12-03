import React, { useRef, useState } from 'react';
import { Product } from '../data/products';
import { ArrowUpRight, Plus, ShieldCheck } from 'lucide-react';

interface ProductTiltCardProps {
  product: Product;
  onInspect: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}

export const ProductTiltCard: React.FC<ProductTiltCardProps> = ({
  product,
  onInspect,
  onQuickAdd,
}) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({
    rotateX: 0,
    rotateY: 0,
    glareX: 50,
    glareY: 50,
    isHovered: false,
  });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const px = x / rect.width;
    const py = y / rect.height;

    const rotateY = (px - 0.5) * 18; // -9deg to +9deg
    const rotateX = (0.5 - py) * 16; // -8deg to +8deg

    setTilt({
      rotateX,
      rotateY,
      glareX: px * 100,
      glareY: py * 100,
      isHovered: true,
    });
  };

  const handleMouseLeave = () => {
    setTilt({
      rotateX: 0,
      rotateY: 0,
      glareX: 50,
      glareY: 50,
      isHovered: false,
    });
  };

  return (
    <div className="perspective-1200 group">
      <div
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onClick={() => onInspect(product)}
        style={{
          transform: `rotateX(${tilt.rotateX}deg) rotateY(${tilt.rotateY}deg) scale3d(${
            tilt.isHovered ? 1.018 : 1
          }, ${tilt.isHovered ? 1.018 : 1}, 1)`,
          transition: tilt.isHovered
            ? 'transform 90ms cubic-bezier(0.22, 1, 0.36, 1)'
            : 'transform 650ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className="preserve-3d relative cursor-pointer rounded-2xl bg-gradient-to-b from-[#131318] via-[#0B0B0E] to-[#070709] border border-white/10 hover:border-champagne-400/45 p-6 flex flex-col justify-between shadow-[0_25px_60px_-15px_rgba(0,0,0,0.85)]"
      >
        {/* Dynamic Specular 3D Light Glare */}
        <div
          className="pointer-events-none absolute inset-0 rounded-2xl transition-opacity duration-500 overflow-hidden"
          style={{
            opacity: tilt.isHovered ? 1 : 0,
            background: `radial-gradient(420px circle at ${tilt.glareX}% ${tilt.glareY}%, rgba(212,175,55,0.14), rgba(255,255,255,0.03) 38%, transparent 70%)`,
          }}
        />

        {/* Top Serial & Limited Edition Badge (Elevated Z-plane) */}
        <div
          style={{ transform: 'translateZ(26px)' }}
          className="relative z-10 flex items-center justify-between gap-2 mb-3"
        >
          <span className="font-mono text-[10px] tracking-[0.22em] text-champagne-300/65 uppercase">
            {product.serialCode}
          </span>
          {product.badge ? (
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-widest bg-champagne-400/15 text-champagne-300 border border-champagne-400/35">
              {product.badge}
            </span>
          ) : (
            <span className="text-[10px] font-mono uppercase tracking-widest text-white/40">
              {product.craftHours}H HAND-LASTED
            </span>
          )}
        </div>

        {/* Floating 3D Product Image Showcase (Popped forward to translateZ(56px)!) */}
        <div
          style={{
            transform: tilt.isHovered
              ? 'translateZ(56px) translateY(-6px) scale(1.04)'
              : 'translateZ(30px)',
            transition: 'transform 500ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
          className="relative z-20 my-3 aspect-[16/11] w-full flex items-center justify-center rounded-xl overflow-hidden bg-black"
        >
          <img
            src={product.image}
            alt={product.name}
            className="w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
            loading="lazy"
          />
          {/* Subtle vignette so dark studio backdrop blends seamlessly into the card */}
          <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_32px_12px_rgba(8,8,10,0.92)]" />
        </div>

        {/* Product Details & Sartorial Metadata (Elevated Z-plane) */}
        <div style={{ transform: 'translateZ(32px)' }} className="relative z-10 mt-3">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-serif text-2xl font-medium tracking-wide text-champagne-100 group-hover:text-champagne-300 transition-colors">
              {product.name}
            </h3>
            <span className="font-mono text-base font-medium text-champagne-300">
              ${product.price.toLocaleString()}
            </span>
          </div>

          <p className="mt-1 text-xs text-champagne-100/60 line-clamp-1">
            {product.italianSubtitle}
          </p>

          {/* Craftsmanship Micro-Pills */}
          <div className="mt-4 pt-4 border-t border-white/10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[11px] text-champagne-200/70">
              <ShieldCheck className="w-3.5 h-3.5 text-champagne-400 shrink-0" />
              <span>{product.origin}</span>
              <span className="text-white/20">•</span>
              <span>{product.craftHours} hrs</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onQuickAdd(product);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium tracking-wider uppercase bg-white/[0.06] hover:bg-champagne-400 hover:text-obsidian-950 text-champagne-100 border border-white/10 hover:border-champagne-300 transition-all"
                title="Add EU 42 to Bespoke Trunk"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Trunk</span>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onInspect(product);
                }}
                className="p-1.5 rounded-full bg-champagne-400/15 text-champagne-300 border border-champagne-400/30 group-hover:bg-champagne-400 group-hover:text-obsidian-950 transition-all"
                aria-label={`Inspect ${product.name} in 3D`}
              >
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
