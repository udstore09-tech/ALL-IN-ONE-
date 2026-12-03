import React, { useState } from 'react';
import { Product } from '../data/products';
import { LuxuryShoe3DStage, CameraAnglePreset } from './LuxuryShoe3DStage';
import { X, Check, Rotate3d, Image as ImageIcon, Award, Sparkles, ShoppingBag } from 'lucide-react';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
  onAddToCart: (product: Product, size: number, monogram: string) => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  onClose,
  onAddToCart,
}) => {
  const [selectedSize, setSelectedSize] = useState<number>(42);
  const [viewMode, setViewMode] = useState<'studio' | '3d'>('studio');
  const [exploded, setExploded] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraAnglePreset>('quarter');
  const [monogram, setMonogram] = useState('');
  const [addedFeedback, setAddedFeedback] = useState(false);

  if (!product) return null;

  const handleAdd = () => {
    onAddToCart(product, selectedSize, monogram.trim().toUpperCase());
    setAddedFeedback(true);
    setTimeout(() => {
      setAddedFeedback(false);
      onClose();
    }, 800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/85 backdrop-blur-xl animate-fadeIn">
      <div className="relative w-full max-w-5xl rounded-3xl bg-[#0A0A0D] border border-champagne-400/30 shadow-[0_35px_90px_rgba(0,0,0,0.95)] overflow-hidden max-h-[92vh] flex flex-col lg:flex-row">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 z-30 p-2.5 rounded-full luxury-glass text-champagne-200 hover:text-obsidian-950 hover:bg-champagne-400 transition-all"
          aria-label="Close salon view"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Left: Dual Studio Photo / Interactive 3D Stage */}
        <div className="relative lg:w-[54%] min-h-[340px] sm:min-h-[440px] bg-black flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-white/10">
          {/* View Mode Switcher */}
          <div className="absolute top-4 left-4 z-20 flex items-center gap-1.5 luxury-glass p-1 rounded-full">
            <button
              type="button"
              onClick={() => setViewMode('studio')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
                viewMode === 'studio'
                  ? 'bg-champagne-400 text-obsidian-950 font-semibold'
                  : 'text-champagne-200/75 hover:text-champagne-100'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Atelier Studio</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
                viewMode === '3d'
                  ? 'bg-champagne-400 text-obsidian-950 font-semibold'
                  : 'text-champagne-200/75 hover:text-champagne-100'
              }`}
            >
              <Rotate3d className="w-3.5 h-3.5" />
              <span>Interactive 3D Last</span>
            </button>
          </div>

          {viewMode === 'studio' ? (
            <div className="relative w-full h-full flex-1 flex items-center justify-center p-6 overflow-hidden">
              <img
                src={product.image}
                alt={product.name}
                className="w-full h-full max-h-[420px] object-contain transition-transform duration-700 hover:scale-105"
              />
              {/* Anatomy Callout Strip */}
              <div className="absolute bottom-4 left-4 right-4 grid grid-cols-3 gap-2">
                <div className="luxury-glass-subtle rounded-xl p-2.5">
                  <p className="font-mono text-[9px] uppercase tracking-widest text-champagne-400">
                    Upper Last
                  </p>
                  <p className="mt-0.5 text-[11px] text-champagne-100/80 line-clamp-2">
                    {product.hotspotNotes.vamp}
                  </p>
                </div>
                <div className="luxury-glass-subtle rounded-xl p-2.5">
                  <p className="font-mono text-[9px] uppercase tracking-widest text-champagne-400">
                    Sole Chassis
                  </p>
                  <p className="mt-0.5 text-[11px] text-champagne-100/80 line-clamp-2">
                    {product.hotspotNotes.chassis}
                  </p>
                </div>
                <div className="luxury-glass-subtle rounded-xl p-2.5">
                  <p className="font-mono text-[9px] uppercase tracking-widest text-champagne-400">
                    Heel Architecture
                  </p>
                  <p className="mt-0.5 text-[11px] text-champagne-100/80 line-clamp-2">
                    {product.hotspotNotes.heel}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="w-full h-[420px] lg:h-full pt-10">
              <LuxuryShoe3DStage
                colorway={product.defaultColorway}
                exploded={exploded}
                onToggleExploded={() => setExploded((v) => !v)}
                cameraPreset={cameraPreset}
                onChangeCameraPreset={setCameraPreset}
                activeHotspot={null}
                onSelectHotspot={() => {}}
                compact
              />
            </div>
          )}
        </div>

        {/* Right: Bespoke Sizing, Monogramming & Acquisition */}
        <div className="lg:w-[46%] p-6 sm:p-8 overflow-y-auto flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.22em] text-champagne-400">
              <span>{product.serialCode}</span>
              <span>•</span>
              <span>{product.category}</span>
            </div>

            <h2 className="mt-2 font-serif text-3xl sm:text-4xl text-champagne-100">
              {product.name}
            </h2>
            <p className="mt-1 text-sm text-champagne-200/65">{product.italianSubtitle}</p>

            <div className="mt-4 flex items-baseline gap-4">
              <span className="font-mono text-2xl text-champagne-300">
                ${product.price.toLocaleString()}
              </span>
              <span className="text-xs text-champagne-200/50">
                Includes Cedar Lasts & DHL Express Armored Courier
              </span>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-champagne-100/75">
              {product.description}
            </p>

            {/* Material Provenance */}
            <div className="mt-5 grid grid-cols-2 gap-2">
              {product.materials.map((mat) => (
                <div
                  key={mat}
                  className="flex items-start gap-2 rounded-lg bg-white/[0.03] border border-white/[0.06] px-3 py-2 text-xs text-champagne-100/80"
                >
                  <Sparkles className="w-3.5 h-3.5 text-champagne-400 shrink-0 mt-0.5" />
                  <span>{mat}</span>
                </div>
              ))}
            </div>

            {/* EU Sartorial Sizing */}
            <div className="mt-6">
              <div className="flex items-center justify-between text-xs uppercase tracking-widest">
                <span className="text-champagne-200/80 font-medium">Select Italian Last (EU)</span>
                <span className="text-champagne-400 font-mono">True to Milanese Fit</span>
              </div>
              <div className="mt-2.5 grid grid-cols-4 sm:grid-cols-8 lg:grid-cols-4 gap-2">
                {product.sizes.map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setSelectedSize(size)}
                    className={`py-2 rounded-lg font-mono text-xs transition-all border ${
                      selectedSize === size
                        ? 'bg-champagne-400 text-obsidian-950 font-bold border-champagne-300 shadow-[0_0_20px_rgba(212,175,55,0.35)]'
                        : 'bg-white/[0.03] text-champagne-100/80 border-white/10 hover:border-champagne-400/50'
                    }`}
                  >
                    EU {size}
                  </button>
                ))}
              </div>
            </div>

            {/* Complimentary 24K Gold Foil Insole Monogram */}
            <div className="mt-5">
              <label className="block text-xs uppercase tracking-widest text-champagne-200/80">
                Complimentary 24K Gold Foil Monogram (Optional)
              </label>
              <div className="mt-2 relative">
                <input
                  type="text"
                  maxLength={4}
                  value={monogram}
                  onChange={(e) => setMonogram(e.target.value)}
                  placeholder="E.g. A.V."
                  className="w-full rounded-xl bg-white/[0.04] border border-white/15 focus:border-champagne-400 px-4 py-2.5 text-sm font-serif tracking-[0.25em] uppercase text-champagne-100 placeholder:text-white/25 focus:outline-none"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[10px] text-champagne-400/75 uppercase">
                  Max 4 Chars
                </span>
              </div>
            </div>
          </div>

          {/* Reserve / Add to Bespoke Trunk CTA */}
          <div className="mt-7 pt-5 border-t border-white/10">
            <button
              type="button"
              onClick={handleAdd}
              className="w-full py-4 px-6 rounded-full bg-gradient-to-r from-champagne-300 via-champagne-400 to-champagne-500 text-obsidian-950 font-semibold text-xs uppercase tracking-[0.22em] hover:brightness-110 transition-all shadow-[0_12px_35px_rgba(212,175,55,0.3)] flex items-center justify-center gap-2.5"
            >
              {addedFeedback ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Placed in Bespoke Trunk</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-4 h-4" />
                  <span>
                    Commission Pair — ${product.price.toLocaleString()}
                  </span>
                </>
              )}
            </button>
            <div className="mt-3 flex items-center justify-center gap-2 text-[11px] text-champagne-200/55">
              <Award className="w-3.5 h-3.5 text-champagne-400" />
              <span>Lifetime Vigano Milanese Resoling & Patina Care Guarantee</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
