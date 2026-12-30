import { User as FirebaseUser } from 'firebase/auth';
import { useRef } from 'react';
import { Download, FolderOpen, Home, LogIn, LogOut, RotateCcw, Save, Upload, X } from 'lucide-react';
import { HomeMakerEngine } from '../game/sceneEngine';
import { exportSaveToJson, parseImportedSave } from '../game/storage';
import { EngineSnapshot, GameMode } from '../game/types';

interface SettingsModalProps {
  snap: EngineSnapshot;
  engine: HomeMakerEngine | null;
  user: FirebaseUser | null;
  authLoading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onClose: () => void;
}

export function SettingsModal({
  snap,
  engine,
  user,
  authLoading,
  onSignIn,
  onSignOut,
  onClose,
}: SettingsModalProps) {
  const fileRef = useRef<HTMLInputElement>(null);

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !engine) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseImportedSave(String(reader.result || ''));
      if (parsed) {
        engine.importSaveState(parsed);
        onClose();
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/55 p-4">
      <div
        className="w-full max-w-lg rounded-xl border border-white/15 p-6 text-slate-100 shadow-2xl"
        style={{ backgroundColor: 'rgba(15, 21, 28, 0.97)' }}
      >
        <div className="mb-5 flex items-center justify-between border-b border-white/10 pb-3">
          <h2 className="text-lg font-semibold text-white" style={{ fontFamily: 'var(--font-display)' }}>
            Settings &amp; Game Menu
          </h2>
          <button
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 text-xs">
          {/* Account & Cloud Save */}
          <div className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-white/5 px-3 py-2.5">
            {user ? (
              <>
                <div className="flex min-w-0 items-center gap-2.5">
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || 'Player'}
                      referrerPolicy="no-referrer"
                      className="h-7 w-7 rounded-full border border-white/25 object-cover"
                    />
                  ) : (
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-500 text-xs font-bold text-slate-950">
                      {(user.displayName || user.email || 'A').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-white">
                      {user.displayName || user.email?.split('@')[0] || 'Architect'}
                    </div>
                    <div className="truncate text-[10px] text-emerald-300">
                      Cloud save synced · {user.email}
                    </div>
                  </div>
                </div>
                <button
                  onClick={onSignOut}
                  className="flex shrink-0 items-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-2.5 py-1.5 font-medium text-slate-200 hover:bg-white/15 hover:text-white"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <div>
                  <div className="font-semibold text-white">Guest Mode (Local Save)</div>
                  <div className="text-[10px] text-slate-400">
                    Sign in to back up houses &amp; progress to the cloud.
                  </div>
                </div>
                <button
                  onClick={onSignIn}
                  disabled={authLoading}
                  className="flex shrink-0 items-center gap-1.5 rounded-md bg-white px-3 py-1.5 font-semibold text-slate-900 hover:bg-slate-100 disabled:opacity-60"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Sign in with Google
                </button>
              </>
            )}
          </div>

          {/* Active Game Mode */}
          <div className="space-y-1.5">
            <span className="font-medium text-slate-300">Game Mode</span>
            <div className="grid grid-cols-4 gap-1.5">
              {(
                [
                  { id: 'career', label: 'Career' },
                  { id: 'free', label: 'Free Build' },
                  { id: 'challenge', label: 'Challenges' },
                  { id: 'dream', label: 'Dream House' },
                ] as Array<{ id: GameMode; label: string }>
              ).map((m) => (
                <button
                  key={m.id}
                  onClick={() => engine?.setMode(m.id)}
                  className={`rounded-md border px-2 py-1.5 font-medium transition-colors ${
                    snap.mode === m.id
                      ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Lighting & Time */}
          <div className="grid grid-cols-2 gap-4 rounded-lg border border-white/10 bg-white/5 p-3">
            <label className="space-y-1">
              <span className="flex justify-between text-slate-300">
                <span>Time of Day</span>
                <span className="font-mono text-amber-300 tabular-nums">{snap.timeOfDay.toFixed(1)}h</span>
              </span>
              <input
                type="range"
                min={0}
                max={23.9}
                step={0.1}
                value={snap.timeOfDay}
                onChange={(e) => engine?.updateSettings({ timeOfDay: parseFloat(e.target.value) })}
                className="w-full"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between pt-4 text-slate-200">
              <span>Auto Day / Night Cycle</span>
              <input
                type="checkbox"
                checked={snap.settings.autoDayNight}
                onChange={(e) => engine?.updateSettings({ autoDayNight: e.target.checked })}
                className="h-4 w-4 accent-amber-500"
              />
            </label>
          </div>

          {/* Build & Graphics Options */}
          <div className="grid grid-cols-2 gap-3">
            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3 py-2">
              <span>Grid Snap</span>
              <input
                type="checkbox"
                checked={snap.settings.gridSnap}
                onChange={(e) => engine?.updateSettings({ gridSnap: e.target.checked })}
                className="h-4 w-4 accent-amber-500"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3 py-2">
              <span>Show Build Grid</span>
              <input
                type="checkbox"
                checked={snap.settings.showGrid}
                onChange={(e) => engine?.updateSettings({ showGrid: e.target.checked })}
                className="h-4 w-4 accent-amber-500"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3 py-2">
              <span>Realistic Shadows</span>
              <input
                type="checkbox"
                checked={snap.settings.highQualityShadows}
                onChange={(e) => engine?.updateSettings({ highQualityShadows: e.target.checked })}
                className="h-4 w-4 accent-amber-500"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-white/10 bg-white/5 px-3 py-2">
              <span>Sound Effects</span>
              <input
                type="checkbox"
                checked={snap.settings.soundEnabled}
                onChange={(e) => engine?.updateSettings({ soundEnabled: e.target.checked })}
                className="h-4 w-4 accent-amber-500"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <label className="space-y-1">
              <span className="flex justify-between text-slate-300">
                <span>Camera Sensitivity</span>
                <span className="font-mono text-slate-400 tabular-nums">{snap.settings.cameraSensitivity.toFixed(1)}×</span>
              </span>
              <input
                type="range"
                min={0.5}
                max={2.0}
                step={0.1}
                value={snap.settings.cameraSensitivity}
                onChange={(e) => engine?.updateSettings({ cameraSensitivity: parseFloat(e.target.value) })}
                className="w-full"
              />
            </label>
            <label className="space-y-1">
              <span className="flex justify-between text-slate-300">
                <span>Audio Volume</span>
                <span className="font-mono text-slate-400 tabular-nums">{Math.round(snap.settings.soundVolume * 100)}%</span>
              </span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={snap.settings.soundVolume}
                onChange={(e) => engine?.updateSettings({ soundVolume: parseFloat(e.target.value) })}
                className="w-full"
              />
            </label>
          </div>

          {/* Save / Load / Export / Import */}
          <div className="grid grid-cols-2 gap-2 border-t border-white/10 pt-3 sm:grid-cols-4">
            <button
              onClick={() => engine?.saveNow()}
              className="flex items-center justify-center gap-1.5 rounded-md bg-amber-500 px-3 py-2 font-semibold text-slate-950 hover:bg-amber-400"
            >
              <Save className="h-3.5 w-3.5" />
              Save
            </button>
            <button
              onClick={() => {
                engine?.loadFromStorage();
                onClose();
              }}
              className="flex items-center justify-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-3 py-2 font-medium text-white hover:bg-white/15"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              Load
            </button>
            <button
              onClick={() => engine && exportSaveToJson(engine.getSaveState())}
              className="flex items-center justify-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-3 py-2 font-medium text-white hover:bg-white/15"
            >
              <Download className="h-3.5 w-3.5" />
              Export
            </button>
            <button
              onClick={() => fileRef.current?.click()}
              className="flex items-center justify-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-3 py-2 font-medium text-white hover:bg-white/15"
            >
              <Upload className="h-3.5 w-3.5" />
              Import
            </button>
            <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={handleImport} />
          </div>

          {/* Footer Quick Actions */}
          <div className="flex items-center justify-between pt-1">
            <button
              onClick={() => {
                engine?.resetCamera();
                onClose();
              }}
              className="flex items-center gap-1.5 text-slate-300 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Camera
            </button>
            <button
              onClick={() => {
                engine?.returnToTitle();
                onClose();
              }}
              className="flex items-center gap-1.5 text-amber-300 hover:text-amber-200"
            >
              <Home className="h-3.5 w-3.5" />
              Return to Title Screen
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
