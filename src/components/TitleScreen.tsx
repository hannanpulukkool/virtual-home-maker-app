import { User } from 'firebase/auth';
import { Home, Play, FolderOpen, Sparkles, Compass, Trophy, LogOut, Loader2 } from 'lucide-react';
import { GameMode } from '../game/types';

interface TitleScreenProps {
  selectedMode: GameMode;
  hasSavedGame: boolean;
  user: User | null;
  authReady: boolean;
  authLoading: boolean;
  authError: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onSelectMode: (mode: GameMode) => void;
  onPlay: (mode: GameMode) => void;
  onLoadSaved: () => void;
}

const MODES: Array<{
  id: GameMode;
  title: string;
  desc: string;
  icon: typeof Home;
}> = [
  { id: 'career', title: 'Career Mode', desc: '50,000 coins · Complete home projects', icon: Trophy },
  { id: 'free', title: 'Free Build', desc: 'Empty plot · Design from scratch', icon: Compass },
  { id: 'challenge', title: 'Design Challenges', desc: 'Curated interior room briefs', icon: Home },
  { id: 'dream', title: 'Dream House', desc: 'Unlimited budget · All items unlocked', icon: Sparkles },
];

function GoogleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function TitleScreen({
  selectedMode,
  hasSavedGame,
  user,
  authReady,
  authLoading,
  authError,
  onSignIn,
  onSignOut,
  onSelectMode,
  onPlay,
  onLoadSaved,
}: TitleScreenProps) {
  const displayName = user?.displayName || user?.email?.split('@')[0] || 'Architect';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-8 lg:p-12">
      {/* Subtle left-side scrim for crisp typography legibility over the live golden-hour 3D world */}
      <div
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            'linear-gradient(105deg, rgba(12,18,26,0.78) 0%, rgba(12,18,26,0.44) 38%, rgba(12,18,26,0.08) 70%, rgba(12,18,26,0.18) 100%)',
        }}
      />

      {/* Top-Right Account Bar (no backdrop-blur over WebGL) */}
      <div className="pointer-events-auto fixed top-8 right-8 flex items-center gap-2 lg:top-12 lg:right-12">
        {!authReady ? (
          <div
            className="flex items-center gap-2 rounded-lg border border-white/15 px-3.5 py-2 text-xs text-slate-300"
            style={{ backgroundColor: 'rgba(15, 21, 28, 0.88)' }}
          >
            <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-400" />
            Checking account...
          </div>
        ) : user ? (
          <div
            className="flex items-center gap-2.5 rounded-lg border border-white/20 px-3 py-1.5 text-xs text-slate-100"
            style={{ backgroundColor: 'rgba(15, 21, 28, 0.90)' }}
          >
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="h-6 w-6 rounded-full border border-white/25 object-cover"
              />
            ) : (
              <div className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-500 text-[11px] font-bold text-slate-950">
                {displayName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="flex flex-col leading-tight">
              <span className="font-semibold text-white">{displayName}</span>
              <span className="text-[10px] text-emerald-300">Cloud save active</span>
            </div>
            <button
              onClick={onSignOut}
              title="Sign Out"
              className="ml-1 rounded-md p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
              aria-label="Sign Out"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <button
            onClick={onSignIn}
            disabled={authLoading}
            className="flex items-center gap-2 rounded-lg border border-white/25 bg-white px-4 py-2 text-xs font-semibold text-slate-900 shadow-lg transition-colors hover:bg-slate-100 disabled:opacity-60"
          >
            {authLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-700" />
            ) : (
              <GoogleIcon />
            )}
            Sign in with Google
          </button>
        )}
      </div>

      {/* Top/Upper-Left Architectural Brand Lockup + Mode Picker */}
      <div className="pointer-events-auto max-w-md space-y-6">
        <div className="space-y-3">
          {/* Bespoke inline SVG architectural logo lockup */}
          <div className="flex items-center gap-3">
            <svg
              width="46"
              height="46"
              viewBox="0 0 46 46"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <rect x="2" y="2" width="42" height="42" rx="10" fill="rgba(217,119,6,0.18)" stroke="#f59e0b" strokeWidth="1.75" />
              <path d="M11 23.5L23 13L35 23.5" stroke="#fef3c7" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M15 21.5V33H31V21.5" stroke="#fef3c7" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M20.5 33V25.5H25.5V33" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M27.5 16.5V12.5H31V19.5" stroke="#f59e0b" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="text-xs font-medium tracking-wider text-amber-300">
              3D Architecture &amp; Interior Simulator
            </span>
          </div>

          <h1
            className="text-4xl font-bold tracking-tight text-white lg:text-5xl"
            style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
          >
            Virtual Home Maker 3D
          </h1>
          <p className="max-w-sm text-sm leading-relaxed text-slate-200/90">
            Start with an open sunlit plot or sculpt a two-storey villa. Build walls, paint finishes, furnish every room, landscape the yard, and watch your design glow at dusk.
          </p>
        </div>

        {/* Mode selector grid */}
        <div className="grid grid-cols-2 gap-2">
          {MODES.map((m) => {
            const Icon = m.icon;
            const active = selectedMode === m.id;
            return (
              <button
                key={m.id}
                onClick={() => onSelectMode(m.id)}
                className={`flex flex-col items-start rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                  active
                    ? 'border-amber-400/90 bg-[#1a222c]/95 text-white'
                    : 'border-white/15 bg-[#10161d]/75 text-slate-200 hover:border-white/35 hover:bg-[#17202b]/85'
                }`}
              >
                <span className="flex items-center gap-2 text-xs font-semibold whitespace-nowrap">
                  <Icon className={`h-3.5 w-3.5 ${active ? 'text-amber-400' : 'text-slate-400'}`} />
                  {m.title}
                </span>
                <span className="mt-1 text-[11px] leading-snug text-slate-300/85">
                  {m.desc}
                </span>
              </button>
            );
          })}
        </div>

        {/* Primary Play & Sign-In Actions */}
        <div className="space-y-2.5 pt-1">
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => onPlay(selectedMode)}
              className="flex items-center gap-2.5 rounded-lg bg-amber-500 px-7 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
            >
              <Play className="h-4 w-4 fill-slate-950" />
              {user ? 'Play' : 'Play as Guest'}
            </button>

            {!user && authReady && (
              <button
                onClick={onSignIn}
                disabled={authLoading}
                className="flex items-center gap-2.5 rounded-lg border border-white/25 bg-white px-5 py-3 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-100 disabled:opacity-60"
              >
                {authLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin text-slate-700" />
                ) : (
                  <GoogleIcon />
                )}
                Sign In to Save
              </button>
            )}

            {hasSavedGame && (
              <button
                onClick={onLoadSaved}
                className="flex items-center gap-2 rounded-lg border border-white/25 bg-[#121922]/85 px-5 py-3 text-sm font-medium text-white transition-colors hover:border-white/45 hover:bg-[#1c2633]/90"
              >
                <FolderOpen className="h-4 w-4 text-amber-400" />
                Continue Saved
              </button>
            )}
          </div>

          {authError && (
            <p className="text-xs font-medium text-rose-300">{authError}</p>
          )}
          {!user && authReady && !authError && (
            <p className="text-[11px] text-slate-300/80">
              Sign in with Google to sync your houses, coins, and mission progress across devices.
            </p>
          )}
        </div>
      </div>

      {/* Bottom flat single-line control hint */}
      <div className="pointer-events-none flex items-center justify-between text-xs text-slate-200/85">
        <span className="tracking-wide">
          WASD Move · Right-Drag Look · Left-Click Select &amp; Drag · R Rotate · Scroll Zoom · Esc Menu
        </span>
      </div>
    </div>
  );
}
