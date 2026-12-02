import { ChevronLeft, ChevronRight, Eye, Maximize2, X } from 'lucide-react';
import type { RoomSpec } from '../types/architecture';

interface RoomInspectorPanelProps {
  room: RoomSpec;
  isInsideRoom: boolean;
  onClose: () => void;
  onEnterRoom: (room: RoomSpec) => void;
  onResetOverview: () => void;
  onStepRoom: (direction: -1 | 1) => void;
}

export function RoomInspectorPanel({
  room,
  isInsideRoom,
  onClose,
  onEnterRoom,
  onResetOverview,
  onStepRoom,
}: RoomInspectorPanelProps) {
  return (
    <div className="fixed bottom-[72px] left-3 right-3 md:bottom-auto md:left-auto md:top-4 md:right-4 z-20 md:w-76 bg-[#FAFAFC]/96 border border-[#111317]/15 rounded-xl shadow-lg p-3 md:p-4 text-[#111317]">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
            <span className="font-mono-tabular font-medium text-slate-700">{room.code}</span>
            <span aria-hidden="true">·</span>
            <span>{room.floor === 'ground' ? 'Ground Floor' : 'First Floor'}</span>
          </div>
          <h2 className="text-sm md:text-base font-semibold tracking-tight text-[#111317] mt-0.5 truncate">
            {room.name}
          </h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close room inspector"
          className="min-h-[36px] min-w-[36px] md:min-h-0 md:min-w-0 flex items-center justify-center p-1 rounded-md text-slate-500 hover:text-[#111317] hover:bg-slate-200/70 transition-colors shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Key Spatial Metrics */}
      <div className="grid grid-cols-3 gap-2 mt-2.5 md:mt-3 pt-2.5 md:pt-3 border-t border-[#111317]/10">
        <div>
          <div className="text-[11px] text-slate-500">Plan Size</div>
          <div className="font-mono-tabular text-xs font-semibold text-[#111317] mt-0.5">
            {room.dimensionLabel}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-500">Floor Area</div>
          <div className="font-mono-tabular text-xs font-semibold text-[#111317] mt-0.5">
            {room.areaSqFt} sq.ft
          </div>
        </div>
        <div>
          <div className="text-[11px] text-slate-500">Ceiling</div>
          <div className="font-mono-tabular text-xs font-semibold text-[#111317] mt-0.5">
            {room.ceilingHeightFt}&apos;-0&quot;
          </div>
        </div>
      </div>

      <p className="hidden md:block text-xs text-slate-600 leading-relaxed mt-3">{room.notes}</p>

      {/* Primary Action + Step Controls */}
      <div className="flex items-center gap-2 mt-3 md:mt-4">
        {isInsideRoom ? (
          <button
            type="button"
            onClick={onResetOverview}
            className="flex-1 min-h-[40px] md:min-h-0 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#E8EAEE] text-[#111317] text-xs font-medium hover:bg-slate-300/70 transition-colors whitespace-nowrap"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Whole House</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onEnterRoom(room)}
            className="flex-1 min-h-[40px] md:min-h-0 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#111317] text-white text-xs font-medium hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Step Inside</span>
          </button>
        )}

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onStepRoom(-1)}
            aria-label="Previous room"
            className="min-h-[40px] min-w-[40px] md:min-h-0 md:min-w-0 flex items-center justify-center p-2 rounded-lg bg-[#E8EAEE] text-slate-700 hover:text-[#111317] hover:bg-slate-300/70 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onStepRoom(1)}
            aria-label="Next room"
            className="min-h-[40px] min-w-[40px] md:min-h-0 md:min-w-0 flex items-center justify-center p-2 rounded-lg bg-[#E8EAEE] text-slate-700 hover:text-[#111317] hover:bg-slate-300/70 transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
