import type { Player } from "@minecraft/server";
import type { CampLocation } from "./ICampLocationGenerator";

/**
 * Service for detecting camp victories and granting rewards
 */
export interface ICampRewardService {
  /**
   * Check if a camp has been conquered (all defenders dead)
   * @param campId - Camp identifier
   * @returns True if all defenders are dead
   */
  checkVictory(campId: string): boolean;

  /**
   * Grant rewards to a player for conquering a camp
   * @param player - Player to reward
   * @param camp - Camp that was conquered
   */
  grantRewards(player: Player, camp: CampLocation): void;
}
