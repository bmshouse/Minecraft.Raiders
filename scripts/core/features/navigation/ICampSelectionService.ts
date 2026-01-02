import type { Player } from "@minecraft/server";

/**
 * Service for managing per-player camp selections for compass navigation
 */
export interface ICampSelectionService {
  /**
   * Set the selected camp for a player's compass to navigate to
   * @param player - The player
   * @param campId - Camp identifier (e.g., "camp_10_-5")
   */
  setSelectedCamp(player: Player, campId: string): void;

  /**
   * Get the selected camp for a player
   * @param player - The player
   * @returns Camp ID or null if no selection
   */
  getSelectedCamp(player: Player): string | null;

  /**
   * Clear the selected camp (revert to auto-targeting)
   * @param player - The player
   */
  clearSelectedCamp(player: Player): void;
}
