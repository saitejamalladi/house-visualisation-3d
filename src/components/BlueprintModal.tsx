import { X } from 'lucide-react';
import { useState } from 'react';
import type { FloorId } from '../types/architecture';

interface BlueprintModalProps {
  initialFloor: FloorId;
  onClose: () => void;
}

const BLUEPRINT_IMAGES: Record<FloorId, { src: string; title: string }> = {
  ground: {
    src: `${import.meta.env.BASE_URL}assets/aistudio/Screenshot_20261128-170022_Adobe_Acrobat_9ec71ad7.png`,
    title: 'Ground Floor Plan (46\'-3" × 39\'-0")',
  },
  first: {
    src: `${import.meta.env.BASE_URL}assets/aistudio/Screenshot_20261128-170013_Adobe_Acrobat_f7254298.png`,
    title: 'First Floor Plan (46\'-3" × 39\'-0")',
  },
};

export function BlueprintModal({ initialFloor, onClose }: BlueprintModalProps) {
  const [activeTab, setActiveTab] = useState<FloorId>(initialFloor);
  const current = BLUEPRINT_IMAGES[activeTab];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#111317]/60 p-4 sm:p-8">
      <div className="w-full max-w-3xl max-h-[88vh] bg-[#FAFAFC] border border-[#111317]/15 rounded-xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 sm:px-5 sm:py-3.5 border-b border-[#111317]/10">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 min-w-0">
            <h2 className="text-sm font-semibold text-[#111317] whitespace-nowrap">Floor Plans</h2>
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#E8EAEE]">
              <button
                type="button"
                onClick={() => setActiveTab('ground')}
                className={`min-h-[34px] px-2.5 sm:px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  activeTab === 'ground'
                    ? 'bg-white text-[#111317] shadow-xs'
                    : 'text-slate-600 hover:text-[#111317]'
                }`}
              >
                Ground
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('first')}
                className={`min-h-[34px] px-2.5 sm:px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  activeTab === 'first'
                    ? 'bg-white text-[#111317] shadow-xs'
                    : 'text-slate-600 hover:text-[#111317]'
                }`}
              >
                First
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close floor plans"
            className="min-h-[36px] min-w-[36px] flex items-center justify-center p-1.5 rounded-md text-slate-500 hover:text-[#111317] hover:bg-slate-200/70 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Image Container */}
        <div className="flex-1 overflow-auto bg-white p-4 flex items-center justify-center">
          <img
            src={current.src}
            alt={current.title}
            referrerPolicy="no-referrer"
            className="max-h-[70vh] w-auto object-contain rounded border border-slate-200"
          />
        </div>
      </div>
    </div>
  );
}
