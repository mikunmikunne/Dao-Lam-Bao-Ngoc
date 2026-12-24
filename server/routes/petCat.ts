import { Router, type Request, type Response } from 'express';
import {
  MAX_DAILY_MILESTONES,
  STROKES_PER_MILESTONE,
  VND_PER_MILESTONE,
} from '../constants.ts';
import {
  type RewardTokenPayload,
  formatRewardState,
  signRewardToken,
  verifyAndNormalizeRewardToken,
  walletVersionStore,
} from '../rewardToken.ts';

export const petCatRouter = Router();

petCatRouter.get('/api/pet-cat/status', (req: Request, res: Response) => {
  const rawToken = req.headers['x-pet-reward-token'];
  const payload = verifyAndNormalizeRewardToken(rawToken);
  walletVersionStore.set(payload.id, payload.version);
  res.json({
    state: formatRewardState(payload),
    rewardToken: signRewardToken(payload),
  });
});

petCatRouter.post('/api/pet-cat/stroke', (req: Request, res: Response) => {
  const body = req.body as { strokesDelta?: unknown; rewardToken?: unknown };
  const strokesDelta = Number(body?.strokesDelta);
  if (!Number.isInteger(strokesDelta) || strokesDelta < 1 || strokesDelta > 25) {
    res.status(400).json({
      error: 'INVALID_STROKES',
      message: 'Số lượt vuốt không hợp lệ.',
    });
    return;
  }

  const rawToken = body?.rewardToken || req.headers['x-pet-reward-token'];
  const current = verifyAndNormalizeRewardToken(rawToken);

  const nextStrokesToday = current.strokesToday + strokesDelta;
  const eligibleMilestonesToday = Math.min(
    MAX_DAILY_MILESTONES,
    Math.floor(nextStrokesToday / STROKES_PER_MILESTONE),
  );
  const newlyUnlockedMilestones = Math.max(
    0,
    eligibleMilestonesToday - current.claimsToday,
  );
  const unlockedVnd = newlyUnlockedMilestones * VND_PER_MILESTONE;

  const updated: RewardTokenPayload = {
    id: current.id,
    date: current.date,
    strokesToday: nextStrokesToday,
    claimsToday: current.claimsToday + newlyUnlockedMilestones,
    balanceVnd: current.balanceVnd + unlockedVnd,
    totalStrokesAllTime: current.totalStrokesAllTime + strokesDelta,
    version: current.version + 1,
  };
  walletVersionStore.set(updated.id, updated.version);

  res.json({
    state: formatRewardState(updated),
    rewardToken: signRewardToken(updated),
    unlockedMilestones: newlyUnlockedMilestones,
    unlockedVnd,
  });
});
