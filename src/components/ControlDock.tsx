import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Footprints,
  Layers,
  Move3d,
  Ruler,
  SlidersHorizontal,
  Sun,
  Tag,
} from 'lucide-react';
import type {
  FloorFilter,
  FurnitureMode,
  ViewMode,
  WallHeightMode,
} from '../types/architecture';

interface ControlDockProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  floorFilter: FloorFilter;
  onChangeFloorFilter: (filter: FloorFilter) => void;
  viewMode: ViewMode;
  onChangeViewMode: (mode: ViewMode) => void;
  wallHeightMode: WallHeightMode;
  onChangeWallHeightMode: (mode: WallHeightMode) => void;
  furnitureMode: FurnitureMode;
  onChangeFurnitureMode: (mode: FurnitureMode) => void;
  showLabels: boolean;
  onToggleLabels: () => void;
  showRoof: boolean;
  onToggleRoof: () => void;
  sunAngleDeg: number;
  onChangeSunAngle: (deg: number) => void;
  onCameraPreset: (preset: 'iso' | 'top' | 'front' | 'east') => void;
}

const FLOOR_OPTIONS: ReadonlyArray<readonly [FloorFilter, string]> = [
  ['ground', 'Ground'],
  ['first', 'First'],
  ['exploded', 'Exploded'],
  ['both', 'Both'],
];

export function ControlDock({
  collapsed,
  onToggleCollapse,
  floorFilter,
  onChangeFloorFilter,
  viewMode,
  onChangeViewMode,
  wallHeightMode,
  onChangeWallHeightMode,
  furnitureMode,
  onChangeFurnitureMode,
  showLabels,
  onToggleLabels,
  showRoof,
  onToggleRoof,
  sunAngleDeg,
  onChangeSunAngle,
  onCameraPreset,
}: ControlDockProps) {
  return (
    <>
      {/* Mobile & Compact Tablet Bottom Thumb Bar + Expandable Controls Sheet (< lg) */}
      <div className="fixed bottom-3 left-3 right-3 z-20 flex flex-col gap-2 lg:hidden">
        {!collapsed && (
          <div className="bg-[#FAFAFC]/96 border border-[#111317]/15 rounded-xl shadow-lg p-3 max-h-[54vh] overflow-y-auto space-y-2.5">
            {/* Navigation Mode */}
            <div>
              <div className="text-[11px] font-medium text-slate-500 mb-1">View Mode</div>
              <div className="grid grid-cols-4 gap-1 bg-[#E8EAEE] p-1 rounded-lg">
                <button
                  type="button"
                  onClick={() => onChangeViewMode('dollhouse')}
                  className={`min-h-[38px] flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    viewMode === 'dollhouse'
                      ? 'bg-[#111317] text-white'
                      : 'text-slate-700 hover:text-[#111317]'
                  }`}
                >
                  <Move3d className="w-3.5 h-3.5 shrink-0" />
                  <span>Orbit</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeViewMode('interior')}
                  className={`min-h-[38px] flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    viewMode === 'interior'
                      ? 'bg-[#111317] text-white'
                      : 'text-slate-700 hover:text-[#111317]'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5 shrink-0" />
                  <span>Room</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeViewMode('walkthrough')}
                  className={`min-h-[38px] flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    viewMode === 'walkthrough'
                      ? 'bg-[#111317] text-white'
                      : 'text-slate-700 hover:text-[#111317]'
                  }`}
                >
                  <Footprints className="w-3.5 h-3.5 shrink-0" />
                  <span>Walk</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeViewMode('measure')}
                  className={`min-h-[38px] flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    viewMode === 'measure'
                      ? 'bg-amber-600 text-white'
                      : 'text-slate-700 hover:text-[#111317]'
                  }`}
                >
                  <Ruler className="w-3.5 h-3.5 shrink-0" />
                  <span>Measure</span>
                </button>
              </div>
            </div>

            {/* Walls & Furniture */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <div className="text-[11px] font-medium text-slate-500 mb-1">Walls</div>
                <div className="grid grid-cols-3 gap-1 bg-[#E8EAEE] p-1 rounded-lg">
                  {(
                    [
                      ['full', "10' Full"],
                      ['cutaway', "4'-3\" Cut"],
                      ['low', 'Curb'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onChangeWallHeightMode(id)}
                      className={`min-h-[38px] px-2 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                        wallHeightMode === id
                          ? 'bg-white text-[#111317] shadow-xs'
                          : 'text-slate-600 hover:text-[#111317]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-medium text-slate-500 mb-1">Furniture</div>
                <div className="grid grid-cols-3 gap-1 bg-[#E8EAEE] p-1 rounded-lg">
                  {(
                    [
                      ['solid', 'Solid'],
                      ['ghost', 'Ghost'],
                      ['hidden', 'Off'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onChangeFurnitureMode(id)}
                      className={`min-h-[38px] px-2 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                        furnitureMode === id
                          ? 'bg-white text-[#111317] shadow-xs'
                          : 'text-slate-600 hover:text-[#111317]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Camera Angles */}
            <div>
              <div className="text-[11px] font-medium text-slate-500 mb-1">Camera Angle</div>
              <div className="grid grid-cols-4 gap-1.5">
                {(['iso', 'top', 'front', 'east'] as const).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onCameraPreset(preset)}
                    className="min-h-[38px] px-2 py-1.5 rounded-lg text-xs font-medium text-slate-700 bg-[#E8EAEE] hover:bg-slate-300/70 hover:text-[#111317] transition-colors capitalize whitespace-nowrap"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {/* Labels, Roof & Sun Angle */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#111317]/10">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onToggleLabels}
                  className={`min-h-[38px] flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    showLabels
                      ? 'bg-[#111317] text-white'
                      : 'bg-[#E8EAEE] text-slate-700 hover:text-[#111317]'
                  }`}
                >
                  {showLabels ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  <span>{showLabels ? 'Hide Labels' : 'Show Labels'}</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleRoof}
                  className={`min-h-[38px] flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    showRoof
                      ? 'bg-[#111317] text-white'
                      : 'bg-[#E8EAEE] text-slate-700 hover:text-[#111317]'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Roof</span>
                </button>
              </div>

              <div className="flex items-center gap-2 flex-1 min-w-[130px] justify-end">
                <Sun className="w-4 h-4 text-amber-600 shrink-0" />
                <input
                  type="range"
                  min={15}
                  max={165}
                  value={sunAngleDeg}
                  onChange={(e) => onChangeSunAngle(Number(e.target.value))}
                  aria-label="Sun angle"
                  className="arch-slider w-24 sm:w-32"
                />
              </div>
            </div>
          </div>
        )}

        {/* Slim Always-Reachable Mobile Thumb Bar */}
        <div className="bg-[#FAFAFC]/96 border border-[#111317]/15 rounded-xl shadow-lg p-1.5 flex items-center justify-between gap-1.5">
          <div className="flex-1 grid grid-cols-4 gap-0.5 bg-[#E8EAEE] p-0.5 rounded-lg">
            {FLOOR_OPTIONS.map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => onChangeFloorFilter(id)}
                className={`min-h-[38px] px-1.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  floorFilter === id
                    ? 'bg-[#111317] text-white'
                    : 'text-slate-700 hover:text-[#111317]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onToggleCollapse}
            aria-expanded={!collapsed}
            className={`min-h-[38px] flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              !collapsed
                ? 'bg-[#111317] text-white'
                : 'bg-[#E8EAEE] text-[#111317] hover:bg-slate-300/70'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden xs:inline">Controls</span>
            {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Desktop Centered Floating Control Dock (>= lg) */}
      <div
        className={`hidden lg:flex fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex-col items-center transition-transform duration-200 ease-out ${
          collapsed ? 'translate-y-[calc(100%-28px)]' : 'translate-y-0'
        }`}
        style={{ maxWidth: 'min(960px, 95vw)' }}
      >
        {/* Collapse / Expand Handle */}
        <button
          type="button"
          onClick={onToggleCollapse}
          className="flex items-center gap-1.5 px-3 py-1 rounded-t-md bg-[#FAFAFC]/96 border border-b-0 border-[#111317]/15 text-[11px] font-medium text-slate-700 hover:text-[#111317] shadow-sm whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600"
          title="Toggle controls (H)"
        >
          {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{collapsed ? 'Show Controls' : 'Hide Controls'}</span>
        </button>

        {/* Main Unified Bottom Control Bar */}
        <div className="w-full bg-[#FAFAFC]/96 border border-[#111317]/15 rounded-xl shadow-lg px-3.5 py-2.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
          {/* 1. Navigation Mode */}
          <div className="flex items-center gap-1 bg-[#E8EAEE] p-0.5 rounded-lg">
            <button
              type="button"
              onClick={() => onChangeViewMode('dollhouse')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'dollhouse'
                  ? 'bg-[#111317] text-white'
                  : 'text-slate-700 hover:text-[#111317]'
              }`}
            >
              <Move3d className="w-3.5 h-3.5" />
              <span>Orbit</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('interior')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'interior'
                  ? 'bg-[#111317] text-white'
                  : 'text-slate-700 hover:text-[#111317]'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Room View</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('walkthrough')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'walkthrough'
                  ? 'bg-[#111317] text-white'
                  : 'text-slate-700 hover:text-[#111317]'
              }`}
            >
              <Footprints className="w-3.5 h-3.5" />
              <span>Walkthrough</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('measure')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'measure'
                  ? 'bg-amber-600 text-white'
                  : 'text-slate-700 hover:text-[#111317]'
              }`}
            >
              <Ruler className="w-3.5 h-3.5" />
              <span>Measure</span>
            </button>
          </div>

          <div className="h-5 w-px bg-[#111317]/12" />

          {/* 2. Wall Cutaway Mode */}
          <div className="flex items-center gap-1 bg-[#E8EAEE] p-0.5 rounded-lg">
            <span className="px-1.5 text-[11px] font-medium text-slate-500 whitespace-nowrap">
              Walls
            </span>
            {(
              [
                ['cutaway', "4'-3\" Cut"],
                ['full', "10' Full"],
                ['low', 'Curb'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => onChangeWallHeightMode(id)}
                className={`px-2 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  wallHeightMode === id
                    ? 'bg-white text-[#111317] shadow-xs'
                    : 'text-slate-600 hover:text-[#111317]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="h-5 w-px bg-[#111317]/12" />

          {/* 3. Furniture Reference Toggle */}
          <div className="flex items-center gap-1 bg-[#E8EAEE] p-0.5 rounded-lg">
            <span className="px-1.5 text-[11px] font-medium text-slate-500 whitespace-nowrap">
              Furniture
            </span>
            {(
              [
                ['hidden', 'Off'],
                ['ghost', 'Ghost'],
                ['solid', 'Solid'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => onChangeFurnitureMode(id)}
                className={`px-2 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  furnitureMode === id
                    ? 'bg-white text-[#111317] shadow-xs'
                    : 'text-slate-600 hover:text-[#111317]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="h-5 w-px bg-[#111317]/12" />

          {/* 4. Quick Camera Angles + Labels + Roof + Sun */}
          <div className="flex items-center gap-1.5">
            {(['iso', 'top', 'front', 'east'] as const).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => onCameraPreset(preset)}
                className="px-2 py-1 rounded-md text-xs font-medium text-slate-700 bg-[#E8EAEE] hover:bg-slate-300/70 hover:text-[#111317] transition-colors capitalize whitespace-nowrap shrink-0"
              >
                {preset}
              </button>
            ))}

            <button
              type="button"
              onClick={onToggleLabels}
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                showLabels
                  ? 'bg-[#111317] text-white'
                  : 'bg-[#E8EAEE] text-slate-700 hover:text-[#111317]'
              }`}
              title="Toggle 3D Room Labels"
            >
              <Tag className="w-3.5 h-3.5" />
              <span>{showLabels ? 'Hide Labels' : 'Show Labels'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleRoof}
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                showRoof
                  ? 'bg-[#111317] text-white'
                  : 'bg-[#E8EAEE] text-slate-700 hover:text-[#111317]'
              }`}
              title="Toggle Roof Slab"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Roof</span>
            </button>

            <div className="flex items-center gap-1.5 pl-1" title="Daylight Sun Angle">
              <Sun className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <input
                type="range"
                min={15}
                max={165}
                value={sunAngleDeg}
                onChange={(e) => onChangeSunAngle(Number(e.target.value))}
                aria-label="Sun angle"
                className="arch-slider w-16"
              />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
