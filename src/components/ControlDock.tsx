import {
  Camera,
  ChevronDown,
  ChevronUp,
  Footprints,
  Palette,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type {
  BallType,
  CameraPreset,
  CharacterFinish,
  CourtStyle,
  SceneConfig,
  SceneTelemetry,
  WalkMode,
} from '../types/scene';

interface ControlDockProps {
  config: SceneConfig;
  telemetry: SceneTelemetry;
  onChangeConfig: (patch: Partial<SceneConfig>) => void;
  onKick: () => void;
  onReset: () => void;
}

export function ControlDock({
  config,
  telemetry,
  onChangeConfig,
  onKick,
  onReset,
}: ControlDockProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [activeTab, setActiveTab] = useState<'controls' | 'style'>('controls');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'h' || e.key === 'H') {
        setCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const modes: { id: WalkMode; label: string }[] = [
    { id: 'auto-dribble', label: 'Drible Auto' },
    { id: 'patrol', label: 'Passeio' },
    { id: 'manual', label: 'Manual' },
  ];

  const cameras: { id: CameraPreset; label: string }[] = [
    { id: 'follow', label: 'Seguir' },
    { id: 'overview', label: 'Quadra' },
    { id: 'closeup', label: 'Perto' },
  ];

  const courtOptions: { id: CourtStyle; label: string; swatch: string }[] = [
    { id: 'futsal-blue', label: 'Azul', swatch: '#2563eb' },
    { id: 'terracotta', label: 'Laranja', swatch: '#c2593f' },
    { id: 'hardwood', label: 'Madeira', swatch: '#d4a373' },
  ];

  const finishOptions: { id: CharacterFinish; label: string; swatch: string }[] = [
    { id: 'clay-white', label: 'Argila', swatch: '#f1f3f6' },
    { id: 'gloss-vinyl', label: 'Vinil', swatch: '#ffffff' },
    { id: 'sky-pastel', label: 'Pastel', swatch: '#dbeafe' },
  ];

  const ballOptions: { id: BallType; label: string }[] = [
    { id: 'soccer', label: 'Futebol' },
    { id: 'basketball', label: 'Basquete' },
  ];

  return (
    <>
      {/* Minimal Top-Left Title & Unboxed Metadata (Zero Pills, Zero Pulsing Dots) */}
      <header className="pointer-events-none fixed top-5 left-6 z-10 max-w-md">
        <h1 className="font-display text-xl font-semibold tracking-tight text-slate-900">
          Boneco 3D na Quadra
        </h1>
        <p className="mt-0.5 text-xs font-medium text-slate-700">
          Clique na quadra para andar
          <span aria-hidden="true" className="mx-1.5 text-slate-400">·</span>
          WASD
          <span aria-hidden="true" className="mx-1.5 text-slate-400">·</span>
          Espaço para chutar
        </p>
        <p className="mt-1 text-xs font-medium text-slate-600 tabular-nums">
          Gols: {telemetry.goals}
          <span aria-hidden="true" className="mx-1.5 text-slate-400">/</span>
          Chutes: {telemetry.kicks}
        </p>
      </header>

      {/* Collapsible Unified Bottom Control Dock (Solid/RGBA, No backdrop-filter) */}
      <div
        className="fixed bottom-5 left-1/2 z-20 transition-transform duration-300 ease-out"
        style={{
          transform: collapsed
            ? 'translateX(-50%) translateY(calc(100% + 20px))'
            : 'translateX(-50%) translateY(0)',
          width: 'min(900px, 94vw)',
        }}
      >
        {/* Collapse / Expand Handle Tab */}
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            className="flex items-center gap-1.5 rounded-t-lg border border-b-0 border-white/15 bg-slate-900/92 px-3.5 py-1 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-sky-400"
            style={{
              transform: collapsed ? 'translateY(-32px)' : 'translateY(0)',
            }}
            aria-label={collapsed ? 'Mostrar controles' : 'Ocultar controles'}
          >
            {collapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            <span>{collapsed ? 'Mostrar Controles' : 'Ocultar'}</span>
          </button>
        </div>

        {/* Main Dock Panel */}
        <div className="rounded-xl border border-white/15 bg-slate-900/92 px-4 py-3 text-slate-100 shadow-2xl">
          {/* Top Row: Section Tabs + Primary Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Dock View Tabs */}
            <div className="flex items-center gap-1 rounded-lg bg-slate-800/90 p-1">
              <button
                type="button"
                onClick={() => setActiveTab('controls')}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'controls'
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Footprints className="h-3.5 w-3.5" />
                <span>Movimento</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('style')}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'style'
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Palette className="h-3.5 w-3.5" />
                <span>Aparência</span>
              </button>
            </div>

            {activeTab === 'controls' ? (
              <div className="flex flex-wrap items-center gap-2.5">
                {/* Walk Mode Segmented Control */}
                <div className="flex items-center gap-1 rounded-lg bg-slate-800/90 p-1">
                  {modes.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onChangeConfig({ walkMode: m.id })}
                      className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        config.walkMode === m.id
                          ? 'bg-slate-100 text-slate-900'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                {/* Camera Preset Control */}
                <div className="hidden sm:flex items-center gap-1 rounded-lg bg-slate-800/90 p-1">
                  <Camera className="ml-1.5 mr-1 h-3.5 w-3.5 text-slate-400 shrink-0" />
                  {cameras.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onChangeConfig({ cameraPreset: c.id })}
                      className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        config.cameraPreset === c.id
                          ? 'bg-slate-100 text-slate-900'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-4">
                {/* Court Surface Swatches */}
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-slate-400 whitespace-nowrap">Quadra</span>
                  <div className="flex items-center gap-1.5">
                    {courtOptions.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChangeConfig({ courtStyle: opt.id })}
                        className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          config.courtStyle === opt.id
                            ? 'border-sky-400 bg-slate-800 text-white'
                            : 'border-white/10 bg-slate-800/60 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: opt.swatch }}
                        />
                        <span>{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Character Finish Swatches */}
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-slate-400 whitespace-nowrap">Boneco</span>
                  <div className="flex items-center gap-1.5">
                    {finishOptions.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChangeConfig({ characterFinish: opt.id })}
                        className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          config.characterFinish === opt.id
                            ? 'border-sky-400 bg-slate-800 text-white'
                            : 'border-white/10 bg-slate-800/60 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-sm border border-slate-400/40 shrink-0"
                          style={{ backgroundColor: opt.swatch }}
                        />
                        <span>{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Ball Type */}
                <div className="flex items-center gap-1 rounded-lg bg-slate-800/90 p-1">
                  {ballOptions.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => onChangeConfig({ ballType: b.id })}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        config.ballType === b.id
                          ? 'bg-slate-100 text-slate-900'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Right Action Cluster: Kick, Speed, Sound, Reset */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="hidden md:flex items-center gap-2 px-2">
                <span className="text-xs text-slate-400 whitespace-nowrap">Ritmo</span>
                <input
                  type="range"
                  min={0.5}
                  max={1.8}
                  step={0.1}
                  value={config.speedMultiplier}
                  onChange={(e) => onChangeConfig({ speedMultiplier: Number(e.target.value) })}
                  className="h-1.5 w-20 cursor-pointer accent-sky-400"
                  aria-label="Velocidade da animação"
                />
              </div>

              <button
                type="button"
                onClick={onKick}
                className="rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 whitespace-nowrap shrink-0"
              >
                Chutar
              </button>

              <button
                type="button"
                onClick={() => onChangeConfig({ soundEnabled: !config.soundEnabled })}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-slate-800 text-slate-300 transition-colors hover:text-white shrink-0"
                aria-label={config.soundEnabled ? 'Desativar som' : 'Ativar som'}
                title={config.soundEnabled ? 'Desativar som' : 'Ativar som'}
              >
                {config.soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={onReset}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-slate-800 text-slate-300 transition-colors hover:text-white shrink-0"
                aria-label="Resetar posição"
                title="Resetar posição"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
