import React, { useState } from 'react';
import { Product } from '../data/products';
import { X, Trash2, Plus, Minus, Shield, CheckCircle2, Sparkles, Lock } from 'lucide-react';

export interface CartItem {
  key: string;
  product: Product;
  size: number;
  monogram: string;
  colorwayName?: string;
  quantity: number;
}

interface BespokeCartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQty: (key: string, delta: number) => void;
  onRemove: (key: string) => void;
  onClearCart: () => void;
}

export const BespokeCartDrawer: React.FC<BespokeCartDrawerProps> = ({
  isOpen,
  onClose,
  items,
  onUpdateQty,
  onRemove,
  onClearCart,
}) => {
  const [orderSubmitted, setOrderSubmitted] = useState(false);
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');

  if (!isOpen) return null;

  const subtotal = items.reduce((acc, item) => acc + item.product.price * item.quantity, 0);

  const handleCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    setOrderSubmitted(true);
    setTimeout(() => {
      onClearCart();
    }, 400);
  };

  const handleResetAndClose = () => {
    setOrderSubmitted(false);
    setClientName('');
    setClientEmail('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-md">
      <div className="relative w-full max-w-md bg-[#09090C] border-l border-champagne-400/25 h-full flex flex-col justify-between shadow-2xl">
        {/* Header */}
        <div className="p-6 border-b border-white/10 flex items-center justify-between">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-champagne-400">
              Via Montenapoleone 14
            </p>
            <h2 className="font-serif text-2xl text-champagne-100 mt-0.5">
              Your Bespoke Trunk
            </h2>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            className="p-2 rounded-full bg-white/5 text-champagne-200 hover:bg-champagne-400 hover:text-obsidian-950 transition-all"
            aria-label="Close Trunk"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {orderSubmitted ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-10">
              <div className="h-16 w-16 rounded-full bg-champagne-400/15 border border-champagne-400 flex items-center justify-center text-champagne-400 mb-5">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <span className="font-mono text-[11px] uppercase tracking-[0.25em] text-champagne-400">
                Dossier Registered • #VG-9482
              </span>
              <h3 className="mt-2 font-serif text-3xl text-champagne-100">
                Commission Confirmed
              </h3>
              <p className="mt-3 text-sm text-champagne-200/70 leading-relaxed max-w-xs">
                Grazie{clientName ? `, ${clientName}` : ''}. Our Master Cordwainer in Milan has
                received your last specifications and cedar shoe-tree allocation.
              </p>
              <button
                type="button"
                onClick={handleResetAndClose}
                className="mt-8 px-6 py-3 rounded-full bg-champagne-400 text-obsidian-950 font-semibold text-xs uppercase tracking-[0.2em]"
              >
                Return to Gallery
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <Sparkles className="w-9 h-9 text-champagne-400/50 mb-4" />
              <h3 className="font-serif text-2xl text-champagne-100">Your Trunk is Empty</h3>
              <p className="mt-2 text-sm text-champagne-200/55 max-w-xs">
                Explore our 3D Sculptural Atelier or Sartorial Collection to commission a handcrafted
                pair.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {items.map((item) => (
                <div
                  key={item.key}
                  className="rounded-2xl bg-white/[0.03] border border-white/10 p-4 flex gap-4 items-center"
                >
                  <img
                    src={item.product.image}
                    alt={item.product.name}
                    className="w-20 h-20 rounded-xl object-cover bg-black border border-white/10 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-serif text-lg text-champagne-100 truncate">
                        {item.product.name}
                      </h4>
                      <button
                        type="button"
                        onClick={() => onRemove(item.key)}
                        className="text-white/35 hover:text-red-400 transition-colors"
                        aria-label="Remove item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="mt-0.5 text-xs text-champagne-300/75 font-mono">
                      EU {item.size}
                      {item.colorwayName ? ` • ${item.colorwayName}` : ''}
                      {item.monogram ? ` • Gold Stamp "${item.monogram}"` : ''}
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center gap-2 rounded-full bg-black/60 border border-white/10 px-2 py-0.5">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.key, -1)}
                          className="p-1 text-champagne-200/70 hover:text-champagne-400"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="font-mono text-xs w-4 text-center">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.key, 1)}
                          className="p-1 text-champagne-200/70 hover:text-champagne-400"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <span className="font-mono text-sm text-champagne-300">
                        ${(item.product.price * item.quantity).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
              ))}

              {/* Private Client Concierge Checkout Form */}
              <form id="concierge-checkout" onSubmit={handleCheckout} className="pt-4 space-y-3">
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-champagne-400">
                  Private Client Dispatch Details
                </p>
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Full Name for Atelier Certificate"
                  className="w-full rounded-xl bg-white/[0.04] border border-white/10 focus:border-champagne-400 px-3.5 py-2.5 text-xs text-champagne-100 placeholder:text-white/30 focus:outline-none"
                />
                <input
                  type="email"
                  required
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  placeholder="Private Concierge Email"
                  className="w-full rounded-xl bg-white/[0.04] border border-white/10 focus:border-champagne-400 px-3.5 py-2.5 text-xs text-champagne-100 placeholder:text-white/30 focus:outline-none"
                />
              </form>
            </div>
          )}
        </div>

        {/* Footer */}
        {!orderSubmitted && items.length > 0 && (
          <div className="p-6 border-t border-white/10 bg-[#070709]">
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-champagne-200/65">
                <span>Cedar Shoe Lasts & Velvet Dust Bags</span>
                <span className="font-mono text-champagne-300">COMPLIMENTARY</span>
              </div>
              <div className="flex justify-between text-champagne-200/65">
                <span>Insured White-Glove Air Courier</span>
                <span className="font-mono text-champagne-300">COMPLIMENTARY</span>
              </div>
              <div className="pt-3 border-t border-white/10 flex justify-between items-baseline">
                <span className="uppercase tracking-widest text-champagne-100 font-medium">
                  Total Investment
                </span>
                <span className="font-mono text-xl text-champagne-300">
                  ${subtotal.toLocaleString()}
                </span>
              </div>
            </div>

            <button
              type="submit"
              form="concierge-checkout"
              className="mt-5 w-full py-4 rounded-full bg-gradient-to-r from-champagne-300 via-champagne-400 to-champagne-500 text-obsidian-950 font-semibold text-xs uppercase tracking-[0.22em] hover:brightness-110 transition-all shadow-[0_10px_30px_rgba(212,175,55,0.3)] flex items-center justify-center gap-2"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Authorize Private Commission</span>
            </button>

            <div className="mt-3 flex items-center justify-center gap-1.5 text-[10px] text-champagne-200/50">
              <Shield className="w-3 h-3 text-champagne-400" />
              <span>NFC Blockchain Authenticity Seal Included</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
