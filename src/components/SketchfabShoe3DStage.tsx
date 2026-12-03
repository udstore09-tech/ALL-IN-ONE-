import React, { useState } from 'react';
import { Box, ExternalLink, LoaderCircle } from 'lucide-react';

const MODEL_ID = '2c18c63a25044e47b56044bd3db3931d';
const MODEL_PAGE = `https://sketchfab.com/3d-models/reebok-aztrek-${MODEL_ID}`;
const EMBED_URL = `https://sketchfab.com/models/${MODEL_ID}/embed?autostart=1&ui_infos=0&ui_inspector=0&ui_ar=0&ui_watermark=1&ui_hint=2&dnt=1`;

interface SketchfabShoe3DStageProps {
  compact?: boolean;
}

/** Licensed, attributed Sketchfab embed: the source model is hosted by its creator. */
export const SketchfabShoe3DStage: React.FC<SketchfabShoe3DStageProps> = ({
  compact = false,
}) => {
  const [loaded, setLoaded] = useState(false);

  return (
    <div className={`relative h-full w-full overflow-hidden bg-[#07070A] ${compact ? 'rounded-2xl' : ''}`}>
      {!loaded && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[radial-gradient(ellipse_at_center,rgba(212,175,55,0.10),transparent_60%)] text-champagne-200/70 pointer-events-none">
          <LoaderCircle className="h-6 w-6 animate-spin text-champagne-400" />
          <span className="font-mono text-[10px] uppercase tracking-[0.22em]">
            Loading Reebok Aztrek 3D Model
          </span>
        </div>
      )}

      <iframe
        title="Interactive Reebok Aztrek 3D shoe model by brothermechanic on Sketchfab"
        src={EMBED_URL}
        className="absolute inset-0 h-full w-full border-0"
        allow="autoplay; fullscreen; xr-spatial-tracking"
        allowFullScreen
        loading={compact ? 'lazy' : 'eager'}
        referrerPolicy="strict-origin-when-cross-origin"
        onLoad={() => setLoaded(true)}
      />

      <div className="pointer-events-none absolute left-4 top-4 z-20 inline-flex items-center gap-2 rounded-full border border-champagne-400/25 bg-black/65 px-3 py-2 font-mono text-[9px] uppercase tracking-[0.18em] text-champagne-200/90 backdrop-blur-md">
        <Box className="h-3.5 w-3.5 text-champagne-400" />
        <span>Reebok Aztrek • Interactive 3D</span>
      </div>

      <a
        href={MODEL_PAGE}
        target="_blank"
        rel="noreferrer"
        className="absolute bottom-4 right-4 z-20 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/70 px-3 py-2 font-mono text-[9px] uppercase tracking-[0.12em] text-champagne-100/75 backdrop-blur-md transition-colors hover:border-champagne-400/50 hover:text-champagne-300"
      >
        Model by brothermechanic <ExternalLink className="h-3 w-3" />
      </a>
    </div>
  );
};
