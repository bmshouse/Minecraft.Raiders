import type { Player } from "@minecraft/server";

/**
 * Service for displaying raid camp selection UI
 * Shows nearby raid camps with tier, distance, and coordinates
 * Allows players to select a camp to update compass navigation
 */
export interface IRaidCampUIService {
  /**
   * Show raid camps selection UI to player
   * Displays nearest camps with tier, distance, coordinates
   * Allows selection to update compass target
   * @param player - The player viewing the UI
   */
  showRaidCampsUI(player: Player): Promise<void>;
}
