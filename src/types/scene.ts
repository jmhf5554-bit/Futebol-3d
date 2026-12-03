export type CourtStyle = 'futsal-blue' | 'terracotta' | 'hardwood';
export type CharacterFinish = 'clay-white' | 'gloss-vinyl' | 'sky-pastel';
export type WalkMode = 'auto-dribble' | 'patrol' | 'manual';
export type CameraPreset = 'follow' | 'overview' | 'closeup';
export type BallType = 'soccer' | 'basketball';

export interface SceneConfig {
  courtStyle: CourtStyle;
  characterFinish: CharacterFinish;
  walkMode: WalkMode;
  cameraPreset: CameraPreset;
  ballType: BallType;
  speedMultiplier: number;
  soundEnabled: boolean;
}

export interface SceneTelemetry {
  goals: number;
  kicks: number;
  isMoving: boolean;
  lastGoalSide: 'north' | 'south' | null;
}
