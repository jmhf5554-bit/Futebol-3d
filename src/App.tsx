/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useRef, useState } from 'react';
import { ControlDock } from './components/ControlDock';
import { CourtViewport, type CourtViewportHandle } from './components/CourtViewport';
import type { SceneConfig, SceneTelemetry, WalkMode } from './types/scene';

export default function App() {
  const viewportRef = useRef<CourtViewportHandle | null>(null);

  const [config, setConfig] = useState<SceneConfig>({
    courtStyle: 'futsal-blue',
    characterFinish: 'clay-white',
    walkMode: 'auto-dribble',
    cameraPreset: 'follow',
    ballType: 'soccer',
    speedMultiplier: 1.0,
    soundEnabled: false,
  });

  const [telemetry, setTelemetry] = useState<SceneTelemetry>({
    goals: 0,
    kicks: 0,
    isMoving: true,
    lastGoalSide: null,
  });

  const handleChangeConfig = useCallback((patch: Partial<SceneConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleModeAutoSwitch = useCallback((mode: WalkMode) => {
    setConfig((prev) => (prev.walkMode === mode ? prev : { ...prev, walkMode: mode }));
  }, []);

  const handleKick = useCallback(() => {
    viewportRef.current?.kickBall();
  }, []);

  const handleReset = useCallback(() => {
    viewportRef.current?.resetScene();
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#d9e6f2]">
      <CourtViewport
        ref={viewportRef}
        config={config}
        onModeAutoSwitch={handleModeAutoSwitch}
        onTelemetryChange={setTelemetry}
      />
      <ControlDock
        config={config}
        telemetry={telemetry}
        onChangeConfig={handleChangeConfig}
        onKick={handleKick}
        onReset={handleReset}
      />
    </main>
  );
}
