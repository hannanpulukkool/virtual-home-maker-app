/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { onAuthStateChanged, User } from 'firebase/auth';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GameHud } from './components/GameHud';
import { SettingsModal } from './components/Modals';
import { TitleScreen } from './components/TitleScreen';
import {
  auth,
  loadCloudGame,
  saveCloudGame,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import { HomeMakerEngine } from './game/sceneEngine';
import { loadSavedGame } from './game/storage';
import { EngineSnapshot, GameMode, SavedGameState } from './game/types';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<HomeMakerEngine | null>(null);
  const userRef = useRef<User | null>(null);
  const isSavingRef = useRef(false);
  const pendingSaveRef = useRef<{ state: SavedGameState; manual: boolean } | null>(null);

  const [snap, setSnap] = useState<EngineSnapshot | null>(null);
  const [selectedTitleMode, setSelectedTitleMode] = useState<GameMode>('career');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hasSavedGame, setHasSavedGame] = useState(() => loadSavedGame() !== null);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const flushCloudSave = useCallback(async () => {
    if (isSavingRef.current) return;
    const activeUser = userRef.current;
    const pending = pendingSaveRef.current;
    if (!activeUser || !pending) return;

    isSavingRef.current = true;
    pendingSaveRef.current = null;
    try {
      await saveCloudGame(activeUser, pending.state);
      if (pending.manual) {
        engineRef.current?.notifyToast('Saved to cloud!', 'gold');
      }
      setHasSavedGame(true);
    } catch (err) {
      console.error('Cloud save failed:', err);
      if (pending.manual) {
        engineRef.current?.notifyToast('Saved locally. Cloud sync failed.', 'error');
      }
    } finally {
      isSavingRef.current = false;
      if (pendingSaveRef.current) {
        void flushCloudSave();
      }
    }
  }, []);

  const syncUserCloudState = useCallback(
    async (signedInUser: User) => {
      try {
        const cloud = await loadCloudGame(signedInUser);
        if (cloud) {
          engineRef.current?.loadStateQuietly(cloud, `Welcome back, ${signedInUser.displayName?.split(' ')[0] || 'Architect'}!`);
          setHasSavedGame(true);
        } else if (engineRef.current) {
          const current = engineRef.current.getSaveState();
          pendingSaveRef.current = { state: current, manual: false };
          await flushCloudSave();
          engineRef.current.notifyToast('Cloud save enabled!', 'gold');
        }
      } catch (err) {
        console.error('Could not load cloud save:', err);
        engineRef.current?.notifyToast('Could not sync cloud save. Using local copy.', 'error');
      }
    },
    [flushCloudSave],
  );

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const engine = new HomeMakerEngine(el, (nextSnap) => {
      setSnap(nextSnap);
    });
    engine.setSaveHook((state, reason) => {
      setHasSavedGame(true);
      if (!userRef.current) return;
      pendingSaveRef.current = { state, manual: reason === 'manual' };
      void flushCloudSave();
    });
    engineRef.current = engine;

    const onEsc = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        setSettingsOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onEsc);

    return () => {
      window.removeEventListener('keydown', onEsc);
      engine.setSaveHook(null);
      engine.dispose();
      engineRef.current = null;
    };
  }, [flushCloudSave]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      const prevUid = userRef.current?.uid;
      userRef.current = nextUser;
      setUser(nextUser);
      setAuthReady(true);

      if (nextUser && nextUser.uid !== prevUid) {
        void syncUserCloudState(nextUser);
      }
    });
    return () => unsub();
  }, [syncUserCloudState]);

  const handleSignIn = useCallback(async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error('Sign in failed:', err);
      setAuthError('Could not sign in with Google. Please try again.');
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    setAuthError(null);
    try {
      await signOutUser();
      engineRef.current?.notifyToast('Signed out. Local saves remain available.');
    } catch (err) {
      console.error('Sign out failed:', err);
      setAuthError('Could not sign out. Please try again.');
    }
  }, []);

  return (
    <ErrorBoundary>
      <div className="relative h-screen w-screen overflow-hidden bg-[#10161d]">
        {/* Dedicated isolated WebGL canvas container — React state never tears this down */}
        <div ref={mountRef} className="absolute inset-0 h-full w-full" />

        {/* Title Screen */}
        {snap && snap.screen === 'title' && (
          <TitleScreen
            selectedMode={selectedTitleMode}
            hasSavedGame={hasSavedGame}
            user={user}
            authReady={authReady}
            authLoading={authLoading}
            authError={authError}
            onSignIn={() => void handleSignIn()}
            onSignOut={() => void handleSignOut()}
            onSelectMode={(mode) => {
              setSelectedTitleMode(mode);
              engineRef.current?.setMode(mode);
            }}
            onPlay={(mode) => engineRef.current?.startPlaying(mode)}
            onLoadSaved={() => {
              engineRef.current?.loadFromStorage();
              engineRef.current?.startPlaying();
            }}
          />
        )}

        {/* Active Playing HUD */}
        {snap && snap.screen === 'playing' && (
          <GameHud
            snap={snap}
            engine={engineRef.current}
            user={user}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}

        {/* Pause / Settings / Save-Load Modal */}
        {snap && settingsOpen && snap.screen === 'playing' && (
          <SettingsModal
            snap={snap}
            engine={engineRef.current}
            user={user}
            authLoading={authLoading}
            onSignIn={() => void handleSignIn()}
            onSignOut={() => void handleSignOut()}
            onClose={() => setSettingsOpen(false)}
          />
        )}
      </div>
    </ErrorBoundary>
  );
}
