import type { Player, Vector3 } from "@minecraft/server";

export interface NearestCampInfo {
  position: Vector3;
  tier: number;
  distance: number;
}

export interface ICompassNavigationService {
  /**
   * Get the nearest unconquered camp for a player
   * @param player - The player
   * @returns Camp info or null if no unconquered camps nearby
   */
  getNearestUnconqueredCamp(player: Player): NearestCampInfo | null;

  /**
   * Get compass target for player - selected camp or nearest unconquered
   * Validates selected camp and falls back to nearest if invalid
   * @param player - The player
   * @returns Camp info or null if no valid target
   */
  getCompassTarget(player: Player): NearestCampInfo | null;

  /**
   * Update player's compass to point to nearest unconquered camp
   * Shows action bar message with distance and direction
   * @param player - The player holding the compass
   */
  updateCompass(player: Player): void;
}
