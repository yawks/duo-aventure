import { levels } from './level.ts';

export type CampaignState = { levelIndex: number; bankedScore: number; bankedRescued: number };
export function campaignState(data: Partial<CampaignState> = {}): CampaignState {
  return {
    levelIndex: Number.isInteger(data.levelIndex) && data.levelIndex! >= 0 && data.levelIndex! < levels.length ? data.levelIndex! : 0,
    bankedScore: Math.max(0, data.bankedScore ?? 0),
    bankedRescued: Math.max(0, data.bankedRescued ?? 0),
  };
}

export function nextStage(state: CampaignState, score: number, rescued: number): CampaignState | undefined {
  if (state.levelIndex >= levels.length - 1) return undefined;
  return {
    levelIndex: state.levelIndex + 1,
    bankedScore: state.bankedScore + score,
    bankedRescued: state.bankedRescued + rescued,
  };
}
