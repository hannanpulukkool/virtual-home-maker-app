import { User as FirebaseUser } from 'firebase/auth';
import { useEffect, useState } from 'react';
import {
  Briefcase,
  Car,
  ChevronDown,
  ChevronUp,
  Coins,
  Compass,
  Copy,
  Eye,
  EyeOff,
  Hammer,
  Home,
  Lamp,
  Layers,
  Lock,
  Moon,
  MousePointer2,
  Paintbrush,
  RotateCcw,
  RotateCw,
  Save,
  Settings,
  Sofa,
  Sun,
  Sunset,
  Trash2,
  Trees,
  Trophy,
  Undo2,
  User,
  Utensils,
  Volume2,
  VolumeX,
  Waves,
  X,
  Zap,
} from 'lucide-react';
import {
  CATALOG_ITEMS,
  FLOOR_BUILD_COST,
  FLOOR_MATERIALS,
  HOUSE_TEMPLATES,
  PLOT_SIZES,
  ROOF_SWATCHES,
  WALL_BUILD_COST,
  WALL_MATERIALS,
} from '../game/catalog';
import { HomeMakerEngine } from '../game/sceneEngine';
import { CameraMode, DockTab, EngineSnapshot, ItemCategory, RoofStyle } from '../game/types';

interface GameHudProps {
  snap: EngineSnapshot;
  engine: HomeMakerEngine | null;
  user: FirebaseUser | null;
  onOpenSettings: () => void;
}

function formatClock(hours: number): string {
  const h = Math.floor(hours) % 24;
  const m = Math.floor((hours - Math.floor(hours)) * 60);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${hh}:${m.toString().padStart(2, '0')} ${ampm}`;
}

export function GameHud({ snap, engine, user, onOpenSettings }: GameHudProps) {
  const [dockOpen, setDockOpen] = useState(true);
  const [activeTab, setActiveTab] = useState<DockTab>('furnish');
  const [furnishFilter, setFurnishFilter] = useState<'all' | ItemCategory>('all');
  const [paintMode, setPaintMode] = useState<'wall' | 'floor'>('wall');
  const [newHouseName, setNewHouseName] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'KeyH') setDockOpen((v) => !v);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const claimableCount = snap.missionProgress.filter((m) => m.claimable).length;

  const interiorItems = CATALOG_ITEMS.filter(
    (it) => !it.isExterior && (furnishFilter === 'all' || it.category === furnishFilter),
  );
  const exteriorItems = CATALOG_ITEMS.filter((it) => it.isExterior);

  const cycleCamera = (mode: CameraMode) => engine?.setCameraMode(mode);

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4">
      {/* Top Row: Minimal Corner Clusters */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Home Name, Coins, Level, Time */}
        <div
          className="pointer-events-auto flex flex-wrap items-center gap-3 rounded-lg border border-white/15 px-3.5 py-2 text-xs text-slate-100"
          style={{ backgroundColor: 'rgba(15, 21, 28, 0.88)' }}
        >
          <span className="font-semibold tracking-tight text-white" style={{ fontFamily: 'var(--font-display)' }}>
            {snap.houseName}
          </span>
          <span className="text-slate-500" aria-hidden="true">·</span>
          <span className="flex items-center gap-1.5 font-mono font-semibold text-amber-400 tabular-nums">
            <Coins className="h-3.5 w-3.5" />
            {snap.mode === 'dream' ? 'Unlimited' : snap.coins.toLocaleString()}
          </span>
          <span className="text-slate-500" aria-hidden="true">·</span>
          <span className="text-slate-300 tabular-nums">Lvl {snap.level}</span>
          <span className="text-slate-500" aria-hidden="true">·</span>
          <span className="font-mono text-slate-300 tabular-nums">{formatClock(snap.timeOfDay)}</span>
          <span className="text-slate-500" aria-hidden="true">·</span>
          <span className="flex items-center gap-1 font-mono text-emerald-300 tabular-nums" title="Energy (sleep in bed to restore)">
            <Zap className="h-3.5 w-3.5" />
            {Math.round(snap.energy)}%
          </span>
          <span className="text-slate-500" aria-hidden="true">·</span>
          <span className="flex items-center gap-1 font-mono text-orange-300 tabular-nums" title="Hunger (cook & eat food to restore)">
            <Utensils className="h-3.5 w-3.5" />
            {Math.round(snap.hunger)}%
          </span>
          {snap.foodCount > 0 && (
            <button
              onClick={() => engine?.eatMeal()}
              title="Click to eat a cooked meal (+40% hunger, +10% energy)"
              className="rounded border border-orange-400/50 bg-orange-500/20 px-2 py-0.5 font-mono text-[11px] font-semibold text-orange-200 transition-colors hover:bg-orange-500/35"
            >
              Eat ({snap.foodCount})
            </button>
          )}
          {user && (
            <>
              <span className="text-slate-500" aria-hidden="true">·</span>
              <span className="flex items-center gap-1.5 text-slate-200">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Player'}
                    referrerPolicy="no-referrer"
                    className="h-4 w-4 rounded-full border border-white/25 object-cover"
                  />
                ) : (
                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-amber-500 text-[9px] font-bold text-slate-950">
                    {(user.displayName || user.email || 'A').charAt(0).toUpperCase()}
                  </span>
                )}
                <span className="max-w-[96px] truncate font-medium">
                  {(user.displayName || user.email?.split('@')[0] || 'Player').split(' ')[0]}
                </span>
              </span>
            </>
          )}
        </div>

        {/* Top-Right: Camera Mode, Time Presets, Roof Toggle, Save, Mute, Settings */}
        <div
          className="pointer-events-auto flex items-center gap-1 rounded-lg border border-white/15 p-1 text-xs"
          style={{ backgroundColor: 'rgba(15, 21, 28, 0.88)' }}
        >
          <button
            onClick={() => cycleCamera('orbit')}
            title="Orbit Architect Camera (V)"
            className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 whitespace-nowrap transition-colors ${
              snap.cameraMode === 'orbit' ? 'bg-amber-500 font-semibold text-slate-950' : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            <Compass className="h-3.5 w-3.5" />
            Orbit
          </button>
          <button
            onClick={() => cycleCamera('firstPerson')}
            title="First-Person Walk Camera (V)"
            className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 whitespace-nowrap transition-colors ${
              snap.cameraMode === 'firstPerson' ? 'bg-amber-500 font-semibold text-slate-950' : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            1st Person
          </button>
          <button
            onClick={() => cycleCamera('thirdPerson')}
            title="Third-Person Avatar Camera (V)"
            className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 whitespace-nowrap transition-colors ${
              snap.cameraMode === 'thirdPerson' ? 'bg-amber-500 font-semibold text-slate-950' : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            <User className="h-3.5 w-3.5" />
            3rd Person
          </button>

          <span className="mx-1 h-4 w-px bg-white/15" aria-hidden="true" />

          {/* Floor level switcher */}
          <button
            onClick={() => engine?.setActiveLevel(0)}
            className={`rounded-md px-2 py-1.5 font-mono text-[11px] font-semibold transition-colors ${
              snap.activeLevel === 0 ? 'bg-slate-200 text-slate-950' : 'text-slate-300 hover:bg-white/10'
            }`}
          >
            1F
          </button>
          <button
            onClick={() => engine?.setActiveLevel(1)}
            title={snap.hasSecondStorey ? 'Build on Second Storey (E)' : 'Enable Double-Storey in Build tab'}
            className={`rounded-md px-2 py-1.5 font-mono text-[11px] font-semibold transition-colors ${
              snap.activeLevel === 1
                ? 'bg-slate-200 text-slate-950'
                : snap.hasSecondStorey
                  ? 'text-slate-300 hover:bg-white/10'
                  : 'text-slate-500 hover:bg-white/5'
            }`}
          >
            2F
          </button>

          <button
            onClick={() => engine?.toggleRoof()}
            title={snap.showRoof ? 'Hide Roof (Interior View)' : 'Show Roof'}
            className="flex items-center gap-1 rounded-md px-2 py-1.5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
          >
            {snap.showRoof ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5 text-amber-400" />}
            <span className="hidden xl:inline whitespace-nowrap">Roof</span>
          </button>

          <span className="mx-1 h-4 w-px bg-white/15" aria-hidden="true" />

          {/* Quick Day/Golden/Night lighting */}
          <button
            onClick={() => engine?.setTimePreset(12.2)}
            title="Daytime Noon"
            className="rounded-md p-1.5 text-slate-300 hover:bg-white/10 hover:text-amber-300"
          >
            <Sun className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => engine?.setTimePreset(17.1)}
            title="Golden Hour"
            className="rounded-md p-1.5 text-slate-300 hover:bg-white/10 hover:text-amber-400"
          >
            <Sunset className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => engine?.setTimePreset(22.0)}
            title="Night Mode (Lights On)"
            className={`rounded-md p-1.5 hover:bg-white/10 ${snap.isNight ? 'text-sky-300' : 'text-slate-300'}`}
          >
            <Moon className="h-3.5 w-3.5" />
          </button>

          <span className="mx-1 h-4 w-px bg-white/15" aria-hidden="true" />

          <button
            onClick={() => engine?.saveNow()}
            title="Save Game"
            className="rounded-md p-1.5 text-slate-300 hover:bg-white/10 hover:text-amber-400"
          >
            <Save className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => engine?.updateSettings({ soundEnabled: !snap.settings.soundEnabled })}
            title={snap.settings.soundEnabled ? 'Mute Audio' : 'Unmute Audio'}
            className="rounded-md p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            {snap.settings.soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5 text-slate-500" />}
          </button>
          <button
            onClick={onOpenSettings}
            title="Settings & Menu (Esc)"
            className="flex items-center gap-1 rounded-md px-2 py-1.5 text-slate-200 hover:bg-white/10 hover:text-white"
          >
            <Settings className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Transient Toast Banner */}
      {snap.toast && (
        <div className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2">
          <div
            className={`rounded-lg border px-4 py-2 text-xs font-medium shadow-lg ${
              snap.toast.tone === 'gold'
                ? 'border-amber-400/70 text-amber-200'
                : snap.toast.tone === 'error'
                  ? 'border-rose-400/70 text-rose-200'
                  : 'border-white/20 text-white'
            }`}
            style={{ backgroundColor: 'rgba(15, 21, 28, 0.94)' }}
          >
            {snap.toast.text}
          </div>
        </div>
      )}

      {/* Full-screen Sleep Overlay */}
      {snap.playerActivity === 'sleeping' && (
        <div
          className="pointer-events-auto fixed inset-0 z-30 flex flex-col items-center justify-center gap-2 text-center"
          style={{ backgroundColor: 'rgba(8, 12, 18, 0.92)' }}
        >
          <Moon className="h-8 w-8 text-amber-300" />
          <p className="text-lg font-semibold text-white">Sleeping until morning...</p>
          <p className="text-xs text-slate-400">Energy recharging to 100%</p>
        </div>
      )}

      {/* Bottom Area: Active Prompts + Selected Object Bar + Collapsible Unified Dock */}
      <div className="flex flex-col items-center gap-2">
        {/* Contextual Activity Status / Progress Bar */}
        {snap.playerActivity === 'working' && (
          <div
            className="pointer-events-auto flex min-w-[260px] flex-col gap-1.5 rounded-lg border border-amber-400/60 px-4 py-2.5 text-xs text-white"
            style={{ backgroundColor: 'rgba(15, 21, 28, 0.94)' }}
          >
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-1.5 font-semibold text-amber-300">
                <Briefcase className="h-3.5 w-3.5" />
                Working Job...
              </span>
              <span className="font-mono text-[11px] text-slate-200 tabular-nums">
                {Math.round(snap.workProgress * 100)}%
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-amber-400 transition-all duration-100"
                style={{ width: `${Math.round(snap.workProgress * 100)}%` }}
              />
            </div>
          </div>
        )}

        {snap.playerActivity === 'cooking' && (
          <div
            className="pointer-events-auto flex items-center gap-2 rounded-lg border border-orange-400/60 px-4 py-2 text-xs font-semibold text-orange-200"
            style={{ backgroundColor: 'rgba(15, 21, 28, 0.94)' }}
          >
            <Utensils className="h-3.5 w-3.5" />
            Cooking meal...
          </div>
        )}

        {snap.playerActivity === 'driving' && (
          <div
            className="pointer-events-auto flex items-center gap-3 rounded-lg border border-sky-400/60 px-4 py-2 text-xs text-slate-100"
            style={{ backgroundColor: 'rgba(15, 21, 28, 0.94)' }}
          >
            <span className="flex items-center gap-1.5 font-semibold text-sky-300">
              <Car className="h-3.5 w-3.5" />
              Driving
            </span>
            <span className="text-slate-300">WASD Drive · Shift Boost · [E] Exit Car</span>
            <button
              onClick={() => engine?.exitActivity()}
              className="rounded bg-white/15 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-white/25"
            >
              Exit
            </button>
          </div>
        )}

        {snap.playerActivity === 'swimming' && (
          <div
            className="pointer-events-auto flex items-center gap-3 rounded-lg border border-cyan-400/60 px-4 py-2 text-xs text-slate-100"
            style={{ backgroundColor: 'rgba(15, 21, 28, 0.94)' }}
          >
            <span className="flex items-center gap-1.5 font-semibold text-cyan-300">
              <Waves className="h-3.5 w-3.5" />
              Swimming
            </span>
            <span className="text-slate-300">WASD Swim · [E] Exit Pool</span>
            <button
              onClick={() => engine?.exitActivity()}
              className="rounded bg-white/15 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-white/25"
            >
              Exit
            </button>
          </div>
        )}

        {/* Contextual Interactive [E] / [F] Prompt */}
        {snap.activePrompt &&
          snap.playerActivity !== 'sleeping' &&
          snap.playerActivity !== 'cooking' &&
          snap.playerActivity !== 'driving' &&
          snap.playerActivity !== 'swimming' && (
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2">
            <button
              onClick={() => engine?.triggerPrimaryInteract()}
              className="flex items-center gap-2 rounded-lg border border-amber-400/70 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:border-amber-300 hover:text-amber-200"
              style={{ backgroundColor: 'rgba(15, 21, 28, 0.94)' }}
            >
              <span className="rounded bg-amber-500 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-950">E</span>
              {snap.activePrompt.label}
            </button>
            {snap.activePrompt.secondaryLabel && (
              <button
                onClick={() => engine?.triggerSecondaryInteract()}
                className="flex items-center gap-2 rounded-lg border border-white/25 px-3.5 py-2 text-xs font-semibold text-slate-100 transition-colors hover:border-white/50 hover:text-white"
                style={{ backgroundColor: 'rgba(15, 21, 28, 0.94)' }}
              >
                <span className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-950">F</span>
                {snap.activePrompt.secondaryLabel}
              </button>
            )}
          </div>
        )}

        {/* Contextual Selected Furniture Bar */}
        {snap.selectedItem && snap.selectedItemDef && (
          <div
            className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-lg border border-amber-400/50 px-3 py-2 text-xs"
            style={{ backgroundColor: 'rgba(15, 21, 28, 0.94)' }}
          >
            <span className="font-semibold text-white whitespace-nowrap">{snap.selectedItemDef.name}</span>
            <span className="text-slate-500" aria-hidden="true">·</span>

            {/* Color Swatches */}
            <div className="flex items-center gap-1">
              {snap.selectedItemDef.swatches.map((hex) => (
                <button
                  key={hex}
                  onClick={() => engine?.recolorSelected(hex)}
                  title={`Finish ${hex}`}
                  className={`h-4 w-4 rounded-full border transition-transform hover:scale-110 ${
                    snap.selectedItem?.color === hex ? 'border-white ring-1 ring-amber-400' : 'border-white/30'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>

            <span className="mx-1 h-4 w-px bg-white/15" aria-hidden="true" />

            <button
              onClick={() => engine?.rotateSelected(-Math.PI / 4)}
              title="Rotate Left 45°"
              className="rounded p-1 text-slate-200 hover:bg-white/10"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => engine?.rotateSelected(Math.PI / 4)}
              title="Rotate Right 45° (R)"
              className="rounded p-1 text-slate-200 hover:bg-white/10"
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>

            <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
              Size
              <input
                type="range"
                min={0.6}
                max={1.7}
                step={0.05}
                value={snap.selectedItem.scale}
                onChange={(e) => engine?.scaleSelected(parseFloat(e.target.value))}
                className="w-16"
              />
            </label>

            {snap.hasSecondStorey && (
              <button
                onClick={() => engine?.moveSelectedLevel(snap.selectedItem!.level === 0 ? 1 : 0)}
                className="rounded bg-white/10 px-2 py-1 text-[11px] font-medium text-slate-100 hover:bg-white/20"
              >
                Move to {snap.selectedItem.level === 0 ? '2F' : '1F'}
              </button>
            )}

            <button
              onClick={() => engine?.duplicateSelected()}
              title="Duplicate"
              className="rounded p-1 text-slate-200 hover:bg-white/10"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => engine?.deleteSelected()}
              title="Delete Item (Delete / Backspace)"
              className="flex items-center gap-1 rounded bg-rose-500/25 px-2.5 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {snap.mode === 'dream'
                ? 'Delete'
                : `Delete (+${Math.round(snap.selectedItemDef.price * 0.7).toLocaleString()})`}
            </button>
            <button
              onClick={() => engine?.deselect()}
              title="Close"
              className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Collapse / Expand Toggle Handle */}
        <button
          onClick={() => setDockOpen((v) => !v)}
          className="pointer-events-auto flex items-center gap-1.5 rounded-t-md border border-b-0 border-white/15 px-3 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:text-white"
          style={{ backgroundColor: 'rgba(15, 21, 28, 0.90)' }}
        >
          {dockOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          {dockOpen ? 'Hide Controls' : 'Show Build Dock'}
        </button>

        {/* Unified Bottom Control Dock */}
        {dockOpen && (
          <div
            className="pointer-events-auto w-full rounded-xl border border-white/15 px-3 pb-3 pt-2 shadow-2xl"
            style={{
              backgroundColor: 'rgba(15, 21, 28, 0.92)',
              maxWidth: 'min(980px, 95vw)',
            }}
          >
            {/* Tab Row */}
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
              <div className="flex flex-wrap items-center gap-1">
                <button
                  onClick={() => engine?.setBuildTool('select')}
                  className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    snap.buildTool === 'select'
                      ? 'bg-amber-500 font-semibold text-slate-950'
                      : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <MousePointer2 className="h-3.5 w-3.5" />
                  Select
                </button>
                <button
                  onClick={() => engine?.setBuildTool(snap.buildTool === 'erase' ? 'select' : 'erase')}
                  title="Erase any item, wall, or floor tile (X)"
                  className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    snap.buildTool === 'erase'
                      ? 'bg-rose-500 font-semibold text-white'
                      : 'text-rose-300 hover:bg-rose-500/20 hover:text-rose-200'
                  }`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Erase
                </button>
                <button
                  onClick={() => engine?.undo()}
                  disabled={!snap.canUndo}
                  title="Undo last action (Ctrl+Z)"
                  className={`flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    snap.canUndo
                      ? 'text-slate-200 hover:bg-white/10 hover:text-white'
                      : 'cursor-not-allowed text-slate-600'
                  }`}
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  Undo
                </button>
                <span className="mx-1 h-4 w-px bg-white/15" aria-hidden="true" />
                {(
                  [
                    { id: 'build', label: 'Build', icon: Hammer },
                    { id: 'paint', label: 'Paint', icon: Paintbrush },
                    { id: 'furnish', label: 'Furniture Shop', icon: Sofa },
                    { id: 'exterior', label: 'Exterior', icon: Trees },
                    { id: 'missions', label: claimableCount > 0 ? `Missions (${claimableCount})` : 'Missions', icon: Trophy },
                    { id: 'houses', label: 'My Houses', icon: Home },
                  ] as Array<{ id: DockTab; label: string; icon: typeof Hammer }>
                ).map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.id}
                      onClick={() => setActiveTab(t.id)}
                      className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        activeTab === t.id
                          ? 'bg-white/15 text-white'
                          : 'text-slate-300 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <Icon className={`h-3.5 w-3.5 ${t.id === 'missions' && claimableCount > 0 ? 'text-amber-400' : ''}`} />
                      {t.label}
                    </button>
                  );
                })}
              </div>

              <span className="hidden text-[11px] text-slate-400 md:inline whitespace-nowrap">
                {snap.floorCount} floors · {snap.wallCount} walls · {snap.itemCount} items
              </span>
            </div>

            {/* Tab Contents */}
            <div className="dock-scroll max-h-36 overflow-y-auto overflow-x-auto">
              {/* BUILD TAB */}
              {activeTab === 'build' && (
                <div className="flex flex-wrap items-center gap-2 py-0.5">
                  {(
                    [
                      { tool: 'floor', label: 'Floor Tile', cost: FLOOR_BUILD_COST },
                      { tool: 'wall_solid', label: 'Wall', cost: WALL_BUILD_COST.solid },
                      { tool: 'wall_door', label: 'Door Wall', cost: WALL_BUILD_COST.door },
                      { tool: 'wall_window', label: 'Window Wall', cost: WALL_BUILD_COST.window },
                      { tool: 'wall_glass', label: 'Glass Wall', cost: WALL_BUILD_COST.glass },
                      { tool: 'wall_archway', label: 'Archway', cost: WALL_BUILD_COST.archway },
                      { tool: 'wall_railing', label: 'Balcony Rail', cost: WALL_BUILD_COST.railing },
                      { tool: 'eraseWall', label: 'Erase Wall', cost: 0 },
                      { tool: 'eraseFloor', label: 'Erase Floor', cost: 0 },
                    ] as Array<{ tool: EngineSnapshot['buildTool']; label: string; cost: number }>
                  ).map((b) => (
                    <button
                      key={b.tool}
                      onClick={() => engine?.setBuildTool(b.tool)}
                      className={`rounded-md border px-2.5 py-1.5 text-left text-xs transition-colors whitespace-nowrap ${
                        snap.buildTool === b.tool
                          ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                          : 'border-white/10 bg-white/5 text-slate-200 hover:border-white/25'
                      }`}
                    >
                      <span className="font-medium">{b.label}</span>
                      {b.cost > 0 && <span className="ml-1.5 font-mono text-[10px] text-amber-300">{b.cost}</span>}
                    </button>
                  ))}

                  <span className="mx-1 h-5 w-px bg-white/15" aria-hidden="true" />

                  <button
                    onClick={() => engine?.toggleSecondStorey()}
                    className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                      snap.hasSecondStorey
                        ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                        : 'border-white/15 bg-white/5 text-slate-200 hover:border-white/30'
                    }`}
                  >
                    <Layers className="h-3.5 w-3.5" />
                    {snap.hasSecondStorey ? 'Double-Storey On' : 'Add 2nd Storey'}
                  </button>

                  <button
                    onClick={() => engine?.quickBuildShell()}
                    className="rounded-md border border-amber-400/50 bg-amber-500/15 px-2.5 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/25 whitespace-nowrap"
                  >
                    Auto-Build Room (3,500)
                  </button>
                  <button
                    onClick={() => engine?.addGarageExtension()}
                    className="rounded-md border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/15 whitespace-nowrap"
                  >
                    Add Garage (1,800)
                  </button>
                  <button
                    onClick={() => {
                      if (confirmClear) {
                        engine?.clearHouse();
                        setConfirmClear(false);
                      } else {
                        setConfirmClear(true);
                        window.setTimeout(() => setConfirmClear(false), 3500);
                      }
                    }}
                    className={`rounded-md border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                      confirmClear
                        ? 'border-rose-400 bg-rose-500 text-white'
                        : 'border-rose-400/40 bg-rose-500/10 text-rose-200 hover:bg-rose-500/25'
                    }`}
                  >
                    {confirmClear ? 'Confirm Clear All?' : 'Clear Plot'}
                  </button>

                  {/* Roof Style */}
                  <div className="flex items-center gap-1.5 pt-1 text-[11px] text-slate-300">
                    <span>Roof:</span>
                    {(['none', 'flat', 'gabled', 'hip'] as RoofStyle[]).map((r) => (
                      <button
                        key={r}
                        onClick={() => engine?.setRoofStyle(r)}
                        className={`rounded px-2 py-1 capitalize transition-colors ${
                          snap.roofStyle === r ? 'bg-slate-200 font-semibold text-slate-950' : 'bg-white/5 text-slate-300 hover:bg-white/15'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                    <div className="ml-1 flex items-center gap-1">
                      {ROOF_SWATCHES.map((sw) => (
                        <button
                          key={sw.color}
                          title={sw.name}
                          onClick={() => engine?.setRoofColor(sw.color)}
                          className={`h-4 w-4 rounded-full border ${
                            snap.roofColor === sw.color ? 'border-white ring-1 ring-amber-400' : 'border-white/30'
                          }`}
                          style={{ backgroundColor: sw.color }}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Plot Size */}
                  <div className="flex items-center gap-1.5 pt-1 text-[11px] text-slate-300">
                    <span>Plot Size:</span>
                    {PLOT_SIZES.map((ps) => (
                      <button
                        key={ps.id}
                        onClick={() => engine?.setPlotSize(ps.cols, ps.rows, ps.cost)}
                        className={`rounded px-2 py-1 whitespace-nowrap transition-colors ${
                          snap.gridCols === ps.cols && snap.gridRows === ps.rows
                            ? 'bg-slate-200 font-semibold text-slate-950'
                            : 'bg-white/5 text-slate-300 hover:bg-white/15'
                        }`}
                      >
                        {ps.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* PAINT TAB */}
              {activeTab === 'paint' && (
                <div className="space-y-2 py-0.5">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setPaintMode('wall');
                        engine?.setBuildTool('paintWall');
                      }}
                      className={`rounded px-2.5 py-1 text-xs font-medium ${
                        paintMode === 'wall' ? 'bg-amber-500 text-slate-950' : 'bg-white/5 text-slate-300 hover:bg-white/15'
                      }`}
                    >
                      Wall Colors &amp; Materials
                    </button>
                    <button
                      onClick={() => {
                        setPaintMode('floor');
                        engine?.setBuildTool('paintFloor');
                      }}
                      className={`rounded px-2.5 py-1 text-xs font-medium ${
                        paintMode === 'floor' ? 'bg-amber-500 text-slate-950' : 'bg-white/5 text-slate-300 hover:bg-white/15'
                      }`}
                    >
                      Floor Materials
                    </button>
                    <span className="text-[11px] text-slate-400">
                      Click any {paintMode === 'wall' ? 'wall segment' : 'floor tile'} in 3D to apply.
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {(paintMode === 'wall' ? WALL_MATERIALS : FLOOR_MATERIALS).map((m) => {
                      const active =
                        paintMode === 'wall' ? snap.activeWallMatId === m.id : snap.activeFloorMatId === m.id;
                      const locked = snap.mode !== 'dream' && m.unlockLevel > snap.level;
                      return (
                        <button
                          key={m.id}
                          onClick={() => {
                            if (locked) return;
                            if (paintMode === 'wall') engine?.setActiveWallMat(m.id);
                            else engine?.setActiveFloorMat(m.id);
                          }}
                          className={`flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs transition-colors whitespace-nowrap ${
                            active
                              ? 'border-amber-400 bg-amber-500/20 text-white'
                              : locked
                                ? 'border-white/5 bg-white/5 text-slate-500'
                                : 'border-white/10 bg-white/5 text-slate-200 hover:border-white/25'
                          }`}
                        >
                          <span
                            className="h-4 w-4 rounded-sm border border-white/25"
                            style={{ backgroundColor: m.baseColor }}
                          />
                          <span>{m.name}</span>
                          {locked ? (
                            <Lock className="h-3 w-3 text-slate-500" />
                          ) : (
                            <span className="font-mono text-[10px] text-amber-300">{m.price}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* FURNITURE SHOP TAB */}
              {activeTab === 'furnish' && (
                <div className="space-y-2 py-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'all', label: 'All' },
                        { id: 'living', label: 'Living Room' },
                        { id: 'bedroom', label: 'Bedroom' },
                        { id: 'kitchen', label: 'Kitchen & Dining' },
                        { id: 'bathroom', label: 'Bathroom' },
                        { id: 'prayer', label: 'Prayer Hall' },
                        { id: 'party', label: 'Party' },
                        { id: 'lighting', label: 'Lighting' },
                        { id: 'decor', label: 'Decor & Stairs' },
                      ] as Array<{ id: 'all' | ItemCategory; label: string }>
                    ).map((cat) => (
                      <button
                        key={cat.id}
                        onClick={() => setFurnishFilter(cat.id)}
                        className={`rounded px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                          furnishFilter === cat.id
                            ? 'bg-slate-200 text-slate-950'
                            : 'bg-white/5 text-slate-300 hover:bg-white/15'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                    <span className="ml-auto hidden text-[11px] text-slate-400 lg:inline">
                      Press R to rotate before placing
                    </span>
                  </div>

                  <div className="flex gap-2 pb-1">
                    {interiorItems.map((it) => {
                      const active = snap.buildTool === 'placeItem' && snap.activeCatalogId === it.id;
                      const locked = snap.mode !== 'dream' && it.unlockLevel > snap.level;
                      return (
                        <button
                          key={it.id}
                          onClick={() => engine?.setBuildTool('placeItem', it.id)}
                          title={it.description}
                          className={`flex min-w-[132px] shrink-0 flex-col items-start rounded-lg border px-2.5 py-2 text-left transition-colors ${
                            active
                              ? 'border-amber-400 bg-amber-500/20 text-white'
                              : locked
                                ? 'border-white/5 bg-white/5 text-slate-500'
                                : 'border-white/10 bg-white/5 text-slate-200 hover:border-white/30'
                          }`}
                        >
                          <div className="flex w-full items-center justify-between gap-1">
                            <span
                              className="h-3 w-3 rounded-sm border border-white/25"
                              style={{ backgroundColor: it.defaultColor }}
                            />
                            {it.isLight && <Lamp className="h-3 w-3 text-amber-300" />}
                            {locked && <Lock className="h-3 w-3 text-slate-500" />}
                          </div>
                          <span className="mt-1.5 w-full truncate text-xs font-medium">{it.name}</span>
                          <span className="mt-0.5 font-mono text-[10px] text-amber-300 tabular-nums">
                            {locked ? `Lvl ${it.unlockLevel}` : `${it.price.toLocaleString()} coins`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* EXTERIOR TAB */}
              {activeTab === 'exterior' && (
                <div className="flex gap-2 py-1">
                  {exteriorItems.map((it) => {
                    const active = snap.buildTool === 'placeItem' && snap.activeCatalogId === it.id;
                    const locked = snap.mode !== 'dream' && it.unlockLevel > snap.level;
                    return (
                      <button
                        key={it.id}
                        onClick={() => engine?.setBuildTool('placeItem', it.id)}
                        title={it.description}
                        className={`flex min-w-[136px] shrink-0 flex-col items-start rounded-lg border px-2.5 py-2 text-left transition-colors ${
                          active
                            ? 'border-amber-400 bg-amber-500/20 text-white'
                            : locked
                              ? 'border-white/5 bg-white/5 text-slate-500'
                              : 'border-white/10 bg-white/5 text-slate-200 hover:border-white/30'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-1">
                          <span
                            className="h-3 w-3 rounded-sm border border-white/25"
                            style={{ backgroundColor: it.defaultColor }}
                          />
                          {it.isLight && <Lamp className="h-3 w-3 text-amber-300" />}
                          {locked && <Lock className="h-3 w-3 text-slate-500" />}
                        </div>
                        <span className="mt-1.5 w-full truncate text-xs font-medium">{it.name}</span>
                        <span className="mt-0.5 font-mono text-[10px] text-amber-300 tabular-nums">
                          {locked ? `Lvl ${it.unlockLevel}` : `${it.price.toLocaleString()} coins`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* MISSIONS & CHALLENGES TAB */}
              {activeTab === 'missions' && (
                <div className="grid grid-cols-1 gap-2 py-1 md:grid-cols-2">
                  {snap.missionProgress.map(({ mission, completed, claimable, checks }) => (
                    <div
                      key={mission.id}
                      className={`rounded-lg border px-3 py-2 text-xs ${
                        completed
                          ? 'border-emerald-500/30 bg-emerald-500/10'
                          : claimable
                            ? 'border-amber-400/70 bg-amber-500/15'
                            : 'border-white/10 bg-white/5'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-semibold text-white">
                            {mission.title}{' '}
                            <span className="font-normal text-slate-400">
                              · {mission.mode === 'career' ? 'Career' : 'Challenge'}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-300">{mission.subtitle}</p>
                        </div>
                        {completed ? (
                          <span className="text-[11px] font-semibold text-emerald-300 whitespace-nowrap">Claimed</span>
                        ) : claimable ? (
                          <button
                            onClick={() => engine?.claimMission(mission.id)}
                            className="rounded bg-amber-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-amber-400 whitespace-nowrap"
                          >
                            Claim +{mission.rewardCoins.toLocaleString()}
                          </button>
                        ) : (
                          <span className="font-mono text-[11px] text-amber-300 whitespace-nowrap tabular-nums">
                            +{mission.rewardCoins.toLocaleString()}
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px]">
                        {checks.map((c) => (
                          <span key={c.label} className={c.done ? 'text-emerald-300' : 'text-slate-400'}>
                            {c.done ? '✓' : '○'} {c.label} ({Math.min(c.current, c.target)}/{c.target})
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* MY HOUSES TAB */}
              {activeTab === 'houses' && (
                <div className="space-y-2 py-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      placeholder="New house name..."
                      value={newHouseName}
                      onChange={(e) => setNewHouseName(e.target.value)}
                      className="rounded-md border border-white/15 bg-black/30 px-2.5 py-1 text-xs text-white placeholder-slate-400 focus:border-amber-400 focus:outline-none"
                    />
                    {HOUSE_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        onClick={() => {
                          engine?.createHouseFromTemplate(tpl.id, newHouseName || undefined);
                          setNewHouseName('');
                        }}
                        className="rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-medium text-slate-200 hover:border-amber-400/60 hover:text-white whitespace-nowrap"
                      >
                        + {tpl.name}
                      </button>
                    ))}
                  </div>

                  <div className="flex gap-2 pb-1">
                    {snap.housesSummary.map((hs) => {
                      const active = hs.id === snap.activeHouseId;
                      return (
                        <div
                          key={hs.id}
                          className={`flex min-w-[185px] shrink-0 items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                            active ? 'border-amber-400 bg-amber-500/15' : 'border-white/10 bg-white/5'
                          }`}
                        >
                          <button
                            onClick={() => engine?.switchHouse(hs.id)}
                            className="flex flex-1 flex-col items-start text-left"
                          >
                            <span className="font-semibold text-white">{hs.name}</span>
                            <span className="text-[10px] text-slate-300 tabular-nums">
                              {hs.gridCols}×{hs.gridRows} · {hs.hasSecondStorey ? '2-Storey' : '1-Storey'} · {hs.itemCount} items
                            </span>
                          </button>
                          {snap.housesSummary.length > 1 && (
                            <button
                              onClick={() => engine?.deleteHouse(hs.id)}
                              title="Delete House"
                              className="rounded p-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
