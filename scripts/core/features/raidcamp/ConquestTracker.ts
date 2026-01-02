import { world } from "@minecraft/server";

/**
 * Service for tracking player conquest history and cooldowns
 * Manages per-player conquest timestamps and cooldown validation
 *
 * Single Responsibility: Player conquest tracking and cooldown management
 */
export class ConquestTracker {
  private readonly CONQUEST_COOLDOWN = 600000; // 10 minutes in milliseconds
  private readonly PLAYER_CONQUEST_PREFIX = "minecraftraids:player_";

  /**
   * Record that a player has conquered a camp
   * Stores the current timestamp for cooldown tracking
   *
   * @param playerId - The player's unique ID
   * @param campId - The camp identifier
   */
  public recordConquest(playerId: string, campId: string): void {
    const key = `${this.PLAYER_CONQUEST_PREFIX}${playerId}_conquests`;
    const data = world.getDynamicProperty(key);

    let conquests: Record<string, number> = {};
    if (typeof data === "string") {
      try {
        const parsed = JSON.parse(data);
        conquests = parsed.conquests || {};
      } catch {
        conquests = {};
      }
    }

    conquests[campId] = Date.now();
    world.setDynamicProperty(key, JSON.stringify({ conquests }));
  }

  /**
   * Check if a player can conquer a camp (not on cooldown)
   * Returns true if the player has never conquered this camp,
   * or if the cooldown period has elapsed
   *
   * @param playerId - The player's unique ID
   * @param campId - The camp identifier
   * @returns True if the player can conquer the camp
   */
  public canConquer(playerId: string, campId: string): boolean {
    const key = `${this.PLAYER_CONQUEST_PREFIX}${playerId}_conquests`;
    const data = world.getDynamicProperty(key);

    if (typeof data !== "string") {
      return true; // No conquests yet
    }

    try {
      const parsed = JSON.parse(data);
      const conquests: Record<string, number> = parsed.conquests || {};
      const lastConquest = conquests[campId];

      if (!lastConquest) {
        return true; // Never conquered this camp
      }

      const elapsed = Date.now() - lastConquest;
      return elapsed >= this.CONQUEST_COOLDOWN;
    } catch {
      return true; // Parse error, allow conquest
    }
  }

  /**
   * Get the remaining cooldown time in milliseconds
   * Returns 0 if the camp can be conquered
   *
   * @param playerId - The player's unique ID
   * @param campId - The camp identifier
   * @returns Milliseconds remaining, or 0 if no cooldown
   */
  public getRemainingCooldown(playerId: string, campId: string): number {
    const key = `${this.PLAYER_CONQUEST_PREFIX}${playerId}_conquests`;
    const data = world.getDynamicProperty(key);

    if (typeof data !== "string") {
      return 0; // No conquests yet
    }

    try {
      const parsed = JSON.parse(data);
      const conquests: Record<string, number> = parsed.conquests || {};
      const lastConquest = conquests[campId];

      if (!lastConquest) {
        return 0; // Never conquered this camp
      }

      const elapsed = Date.now() - lastConquest;
      const remaining = this.CONQUEST_COOLDOWN - elapsed;
      return Math.max(0, remaining);
    } catch {
      return 0; // Parse error, no cooldown
    }
  }
}
