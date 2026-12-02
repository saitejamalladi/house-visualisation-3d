import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  Eye,
  EyeOff,
  FileImage,
  List,
  MapPin,
  RotateCcw,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BlueprintModal } from './components/BlueprintModal';
import { ControlDock } from './components/ControlDock';
import { RoomInspectorPanel } from './components/RoomInspectorPanel';
import { ROOMS } from './data/houseLayout';
import { HouseViewport, type HouseViewportHandle } from './three/HouseViewport';
import type {
  FloorFilter,
  FloorId,
  FurnitureMode,
  MeasurementResult,
  RoomSpec,
  ViewMode,
  WallHeightMode,
} from './types/architecture';

export default function App() {
  const viewportRef = useRef<HouseViewportHandle | null>(null);

  const [floorFilter, setFloorFilter] = useState<FloorFilter>('ground');
  const [wallHeightMode, setWallHeightMode] = useState<WallHeightMode>('full');
  const [furnitureMode, setFurnitureMode] = useState<FurnitureMode>('solid');
  const [viewMode, setViewMode] = useState<ViewMode>('dollhouse');
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [showLabels, setShowLabels] = useState(false);
  const [showRoof, setShowRoof] = useState(false);
  const [sunAngleDeg, setSunAngleDeg] = useState(55);
  const [walkthroughFloor, setWalkthroughFloor] = useState<FloorId>('ground');

  const [dockCollapsed, setDockCollapsed] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false
  );
  const [roomDrawerOpen, setRoomDrawerOpen] = useState(false);
  const [blueprintOpen, setBlueprintOpen] = useState(false);
  const [measureResult, setMeasureResult] = useState<MeasurementResult | null>(null);
  const [measurePointsCount, setMeasurePointsCount] = useState(0);

  const selectedRoom = useMemo(
    () => ROOMS.find((r) => r.id === selectedRoomId) ?? null,
    [selectedRoomId]
  );

  const groundRooms = useMemo(() => ROOMS.filter((r) => r.floor === 'ground'), []);
  const firstRooms = useMemo(() => ROOMS.filter((r) => r.floor === 'first'), []);

  const visibleRooms = useMemo(() => {
    if (floorFilter === 'ground') return groundRooms;
    if (floorFilter === 'first') return firstRooms;
    return ROOMS;
  }, [floorFilter, groundRooms, firstRooms]);

  // Keyboard shortcut 'H' to toggle bottom control dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === 'Escape') {
        setRoomDrawerOpen(false);
        setBlueprintOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleResetOverview = useCallback(() => {
    setSelectedRoomId(null);
    setViewMode('dollhouse');
    viewportRef.current?.setCameraPreset('iso');
  }, []);

  const handleSelectRoom = useCallback(
    (roomId: string | null) => {
      setSelectedRoomId(roomId);
      if (!roomId) return;
      const room = ROOMS.find((r) => r.id === roomId);
      if (!room) return;

      // Ensure the room's floor is unobstructed when selected
      if (floorFilter === 'ground' && room.floor === 'first') {
        setFloorFilter('first');
      } else if (floorFilter === 'first' && room.floor === 'ground') {
        setFloorFilter('ground');
      } else if (floorFilter === 'both' && room.floor === 'ground') {
        setFloorFilter('ground');
      }

      if (viewMode === 'interior') {
        viewportRef.current?.focusRoomInterior(room);
      }
    },
    [floorFilter, viewMode]
  );

  const handleEnterRoom = useCallback(
    (room: RoomSpec) => {
      setSelectedRoomId(room.id);
      setViewMode('interior');
      setWallHeightMode('full');
      if (room.floor === 'ground' && (floorFilter === 'first' || floorFilter === 'both')) {
        setFloorFilter('ground');
      } else if (room.floor === 'first' && floorFilter === 'ground') {
        setFloorFilter('first');
      }
      setTimeout(() => {
        viewportRef.current?.focusRoomInterior(room);
      }, 20);
    },
    [floorFilter]
  );

  const handleLocationDropdownChange = useCallback(
    (value: string) => {
      if (value === 'overview') {
        handleResetOverview();
        return;
      }
      const room = ROOMS.find((r) => r.id === value);
      if (room) {
        handleEnterRoom(room);
      }
    },
    [handleEnterRoom, handleResetOverview]
  );

  const handleStepRoom = useCallback(
    (direction: -1 | 1) => {
      if (visibleRooms.length === 0) return;
      const currentIdx = visibleRooms.findIndex((r) => r.id === selectedRoomId);
      const nextIdx =
        currentIdx === -1
          ? 0
          : (currentIdx + direction + visibleRooms.length) % visibleRooms.length;
      const nextRoom = visibleRooms[nextIdx];
      setSelectedRoomId(nextRoom.id);
      if (viewMode === 'interior') {
        viewportRef.current?.focusRoomInterior(nextRoom);
      }
    },
    [selectedRoomId, viewMode, visibleRooms]
  );

  const handleChangeViewMode = useCallback(
    (nextMode: ViewMode) => {
      setViewMode(nextMode);
      if (nextMode === 'dollhouse') {
        viewportRef.current?.setCameraPreset('iso');
      } else if (nextMode === 'interior') {
        setWallHeightMode('full');
        const targetRoom = selectedRoom ?? visibleRooms[0] ?? ROOMS[0];
        setSelectedRoomId(targetRoom.id);
        setTimeout(() => {
          viewportRef.current?.focusRoomInterior(targetRoom);
        }, 20);
      } else if (nextMode === 'walkthrough') {
        setWallHeightMode('full');
        const entryRoom =
          selectedRoom ??
          ROOMS.find((r) => r.id === (walkthroughFloor === 'ground' ? 'gf-hall' : 'ff-living')) ??
          ROOMS[0];
        setWalkthroughFloor(entryRoom.floor);
        setTimeout(() => {
          viewportRef.current?.focusRoomInterior(entryRoom);
        }, 20);
      } else if (nextMode === 'measure') {
        viewportRef.current?.clearMeasurement();
      }
    },
    [selectedRoom, visibleRooms, walkthroughFloor]
  );

  const handleFloorFilterChange = useCallback((nextFilter: FloorFilter) => {
    setFloorFilter(nextFilter);
    if (nextFilter === 'ground') {
      setShowRoof(false);
    }
  }, []);

  const handleSwitchWalkthroughFloor = useCallback((floor: FloorId) => {
    setWalkthroughFloor(floor);
    const anchor = ROOMS.find((r) => r.id === (floor === 'ground' ? 'gf-hall' : 'ff-living'));
    if (anchor) {
      viewportRef.current?.focusRoomInterior(anchor);
    } else {
      viewportRef.current?.setWalkthroughFloor(floor);
    }
  }, []);

  return (
    <main className="relative w-screen h-[100dvh] overflow-hidden bg-[#E8EAEE]">
      {/* Fullscreen Unobstructed 3D Viewport */}
      <HouseViewport
        ref={viewportRef}
        floorFilter={floorFilter}
        wallHeightMode={wallHeightMode}
        furnitureMode={furnitureMode}
        viewMode={viewMode}
        selectedRoomId={selectedRoomId}
        showLabels={showLabels}
        showRoof={showRoof}
        sunAngleDeg={sunAngleDeg}
        walkthroughFloor={walkthroughFloor}
        onSelectRoom={handleSelectRoom}
        onMeasureUpdate={(res, count) => {
          setMeasureResult(res);
          setMeasurePointsCount(count);
        }}
      />

      {/* Responsive Top Bar: Brand + Location Selector + Labels Toggle + Floor Switcher */}
      <header className="fixed top-3 left-3 right-3 md:right-auto md:top-4 md:left-4 z-20 md:max-w-[calc(100vw-340px)]">
        <div className="bg-[#FAFAFC]/96 border border-[#111317]/15 rounded-xl shadow-sm px-2 py-1.5 md:px-3.5 md:py-2 flex items-center gap-1.5 sm:gap-2.5 md:gap-3">
          {/* Brand Title (hidden on narrow mobile to keep top bar single-row) */}
          <div className="hidden md:block min-w-0 shrink-0">
            <h1 className="text-sm font-semibold tracking-tight text-[#111317] whitespace-nowrap">
              Atelier 3D
            </h1>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 whitespace-nowrap">
              <span className="font-mono-tabular">46&apos;-3&quot; × 39&apos;-0&quot;</span>
              <span aria-hidden="true">·</span>
              <span>Interior Space</span>
            </div>
          </div>

          <div className="hidden md:block h-6 w-px bg-[#111317]/12 shrink-0" />

          {/* Location Dropdown Selector */}
          <div className="relative flex-1 md:flex-initial md:w-52 min-w-0">
            <MapPin
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500"
              aria-hidden="true"
            />
            <select
              aria-label="Select location"
              value={selectedRoomId ?? 'overview'}
              onChange={(e) => handleLocationDropdownChange(e.target.value)}
              className="w-full min-h-[40px] md:min-h-[34px] appearance-none bg-[#E8EAEE] hover:bg-slate-200/80 text-[#111317] text-xs font-medium rounded-lg pl-8 pr-7 py-1.5 truncate cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600"
            >
              <option value="overview">Whole House (Overview)</option>
              <optgroup label="Ground Floor">
                {groundRooms.map((room) => (
                  <option key={room.id} value={room.id}>
                    GF · {room.name} ({room.dimensionLabel})
                  </option>
                ))}
              </optgroup>
              <optgroup label="First Floor">
                {firstRooms.map((room) => (
                  <option key={room.id} value={room.id}>
                    FF · {room.name} ({room.dimensionLabel})
                  </option>
                ))}
              </optgroup>
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500"
              aria-hidden="true"
            />
          </div>

          {/* Floor Isolation Segmented Control (Desktop >= lg; mobile/tablet uses bottom thumb bar) */}
          <div className="hidden lg:flex items-center gap-0.5 bg-[#E8EAEE] p-0.5 rounded-lg shrink-0">
            {(
              [
                ['ground', 'Ground'],
                ['first', 'First'],
                ['exploded', 'Exploded'],
                ['both', 'Both'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => handleFloorFilterChange(id)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  floorFilter === id
                    ? 'bg-[#111317] text-white'
                    : 'text-slate-700 hover:text-[#111317]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Prominent Labels Toggle + Rooms + Plans */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowLabels((s) => !s)}
              aria-pressed={showLabels}
              title={showLabels ? 'Hide all room label names' : 'Show all room label names'}
              className={`min-h-[40px] md:min-h-[34px] flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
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
              onClick={() => setRoomDrawerOpen((o) => !o)}
              className={`hidden md:flex min-h-[34px] items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                roomDrawerOpen
                  ? 'bg-[#111317] text-white'
                  : 'bg-[#E8EAEE] text-slate-700 hover:text-[#111317]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Rooms ({visibleRooms.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setBlueprintOpen(true)}
              aria-label="View 2D Floor Plans"
              className="min-h-[40px] min-w-[40px] md:min-h-[34px] md:min-w-0 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#E8EAEE] text-xs font-medium text-slate-700 hover:text-[#111317] transition-colors whitespace-nowrap shrink-0"
            >
              <FileImage className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Plans</span>
            </button>
          </div>
        </div>
      </header>

      {/* Collapsible Room Directory Popover (Top-Left on demand only) */}
      {roomDrawerOpen && (
        <aside className="fixed top-16 left-3 right-3 sm:right-auto sm:w-72 md:top-20 md:left-4 z-20 max-h-[calc(100dvh-180px)] bg-[#FAFAFC]/96 border border-[#111317]/15 rounded-xl shadow-lg flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-[#111317]/10">
            <span className="text-xs font-semibold text-[#111317]">Interior Spaces</span>
            <button
              type="button"
              onClick={() => setRoomDrawerOpen(false)}
              aria-label="Close room list"
              className="p-1 rounded text-slate-500 hover:text-[#111317]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-y-auto p-2 space-y-3">
            {(['ground', 'first'] as FloorId[]).map((floorKey) => {
              const floorRooms = visibleRooms.filter((r) => r.floor === floorKey);
              if (floorRooms.length === 0) return null;
              return (
                <div key={floorKey}>
                  <div className="px-2 pb-1 text-[11px] font-semibold text-slate-500">
                    {floorKey === 'ground' ? 'Ground Floor' : 'First Floor'}
                  </div>
                  <div className="space-y-0.5">
                    {floorRooms.map((room) => {
                      const active = room.id === selectedRoomId;
                      return (
                        <button
                          key={room.id}
                          type="button"
                          onClick={() => {
                            handleEnterRoom(room);
                            setRoomDrawerOpen(false);
                          }}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left transition-colors ${
                            active
                              ? 'bg-[#111317] text-white'
                              : 'hover:bg-[#E8EAEE] text-[#111317]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-medium truncate">{room.name}</div>
                            <div
                              className={`font-mono-tabular text-[11px] ${
                                active ? 'text-slate-300' : 'text-slate-500'
                              }`}
                            >
                              {room.dimensionLabel}
                            </div>
                          </div>
                          <span
                            className={`font-mono-tabular text-[11px] shrink-0 ${
                              active ? 'text-slate-300' : 'text-slate-500'
                            }`}
                          >
                            {room.areaSqFt} sf
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </aside>
      )}

      {/* Walkthrough Contextual HUD (only in Walkthrough mode) */}
      {viewMode === 'walkthrough' && (
        <div className="fixed top-16 left-3 right-3 md:right-auto md:top-20 md:left-4 z-20 bg-[#FAFAFC]/96 border border-[#111317]/15 rounded-xl shadow-md px-3 py-2 flex flex-wrap items-center justify-between gap-2.5">
          <div className="text-xs text-slate-700">
            <span className="font-semibold text-[#111317]">Walkthrough</span>
            <span className="text-slate-400 mx-1.5">·</span>
            <span className="hidden sm:inline">Drag to look, WASD to walk</span>
            <span className="sm:hidden">Drag to look</span>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-0.5 bg-[#E8EAEE] p-0.5 rounded-lg">
              <button
                type="button"
                onClick={() => handleSwitchWalkthroughFloor('ground')}
                className={`min-h-[34px] px-2.5 py-1 rounded-md text-xs font-medium ${
                  walkthroughFloor === 'ground'
                    ? 'bg-white text-[#111317] shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                GF
              </button>
              <button
                type="button"
                onClick={() => handleSwitchWalkthroughFloor('first')}
                className={`min-h-[34px] px-2.5 py-1 rounded-md text-xs font-medium ${
                  walkthroughFloor === 'first'
                    ? 'bg-white text-[#111317] shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                FF
              </button>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => viewportRef.current?.nudgeWalk(0, -2.5)}
                aria-label="Step left"
                className="min-h-[34px] min-w-[34px] flex items-center justify-center p-1.5 rounded-md bg-[#E8EAEE] hover:bg-slate-300/70 text-[#111317]"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => viewportRef.current?.nudgeWalk(2.5, 0)}
                aria-label="Step forward"
                className="min-h-[34px] min-w-[34px] flex items-center justify-center p-1.5 rounded-md bg-[#E8EAEE] hover:bg-slate-300/70 text-[#111317]"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => viewportRef.current?.nudgeWalk(-2.5, 0)}
                aria-label="Step back"
                className="min-h-[34px] min-w-[34px] flex items-center justify-center p-1.5 rounded-md bg-[#E8EAEE] hover:bg-slate-300/70 text-[#111317]"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => viewportRef.current?.nudgeWalk(0, 2.5)}
                aria-label="Step right"
                className="min-h-[34px] min-w-[34px] flex items-center justify-center p-1.5 rounded-md bg-[#E8EAEE] hover:bg-slate-300/70 text-[#111317]"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Measure Tool Contextual Readout (only in Measure mode) */}
      {viewMode === 'measure' && (
        <div className="fixed top-16 left-3 right-3 md:right-auto md:top-20 md:left-4 z-20 bg-[#FAFAFC]/96 border border-amber-600/30 rounded-xl shadow-md px-3.5 py-2.5 flex items-center justify-between gap-3">
          {measureResult ? (
            <>
              <div>
                <div className="text-[11px] text-slate-500">Measured Distance</div>
                <div className="font-mono-tabular text-sm font-semibold text-[#111317]">
                  {measureResult.formatted}{' '}
                  <span className="text-xs font-normal text-slate-500">
                    ({measureResult.distanceFt.toFixed(2)} ft)
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => viewportRef.current?.clearMeasurement()}
                className="min-h-[36px] flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#E8EAEE] hover:bg-slate-300/70 text-xs font-medium text-[#111317]"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Clear</span>
              </button>
            </>
          ) : (
            <div className="text-xs text-slate-700">
              {measurePointsCount === 0
                ? 'Tap first point on any floor or wall to measure clearance'
                : 'Tap second point to complete measurement'}
            </div>
          )}
        </div>
      )}

      {/* Dismissible Selected Room Inspector (Top-Right on desktop, bottom card above dock on mobile) */}
      {selectedRoom && (
        <RoomInspectorPanel
          room={selectedRoom}
          isInsideRoom={viewMode === 'interior'}
          onClose={() => setSelectedRoomId(null)}
          onEnterRoom={handleEnterRoom}
          onResetOverview={handleResetOverview}
          onStepRoom={handleStepRoom}
        />
      )}

      {/* Responsive Bottom Control Dock */}
      <ControlDock
        collapsed={dockCollapsed}
        onToggleCollapse={() => setDockCollapsed((c) => !c)}
        floorFilter={floorFilter}
        onChangeFloorFilter={handleFloorFilterChange}
        viewMode={viewMode}
        onChangeViewMode={handleChangeViewMode}
        wallHeightMode={wallHeightMode}
        onChangeWallHeightMode={setWallHeightMode}
        furnitureMode={furnitureMode}
        onChangeFurnitureMode={setFurnitureMode}
        showLabels={showLabels}
        onToggleLabels={() => setShowLabels((s) => !s)}
        showRoof={showRoof}
        onToggleRoof={() => setShowRoof((r) => !r)}
        sunAngleDeg={sunAngleDeg}
        onChangeSunAngle={setSunAngleDeg}
        onCameraPreset={(preset) => {
          setViewMode('dollhouse');
          viewportRef.current?.setCameraPreset(preset);
        }}
      />

      {/* Source 2D Floor Plans Reference Modal */}
      {blueprintOpen && (
        <BlueprintModal
          initialFloor={floorFilter === 'first' ? 'first' : 'ground'}
          onClose={() => setBlueprintOpen(false)}
        />
      )}
    </main>
  );
}
