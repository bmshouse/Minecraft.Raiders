import { world, type Player } from "@minecraft/server";
import type { ICampSelectionService } from "./ICampSelectionService";

/**
 * Manages per-player camp selections using world dynamic properties
 * Follows the same pattern as ResourceService for consistency
 */
export class CampSelectionService implements ICampSelectionService {
  private static readonly SELECTION_PREFIX = "minecraftraids:selected_camp_";

  /**
   * Get dynamic property key for player's selected camp
   */
  private getSelectionKey(player: Player): string {
    return `${CampSelectionService.SELECTION_PREFIX}${player.id}`;
  }

  public setSelectedCamp(player: Player, campId: string): void {
    const key = this.getSelectionKey(player);
    world.setDynamicProperty(key, campId);
  }

  public getSelectedCamp(player: Player): string | null {
    const key = this.getSelectionKey(player);
    const value = world.getDynamicProperty(key);
    return typeof value === "string" ? value : null;
  }

  public clearSelectedCamp(player: Player): void {
    const key = this.getSelectionKey(player);
    world.setDynamicProperty(key, undefined);
  }
}
