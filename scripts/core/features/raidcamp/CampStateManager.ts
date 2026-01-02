import { world } from "@minecraft/server";
import type { CampState, ICampStateManager } from "./ICampStateManager";

/**
 * Manages camp state using dynamic properties
 * Single Responsibility: Camp state CRUD operations only
 *
 * Note: Defender tracking moved to DefenderTracker
 * Note: Conquest tracking moved to ConquestTracker
 */
export class CampStateManager implements ICampStateManager {
  private readonly CAMP_STATE_PREFIX = "minecraftraids:camp_";
  private readonly ACTIVE_CAMPS_KEY = "minecraftraids:active_camps";

  /**
   * Get the current state of a camp from dynamic properties
   */
  public getCampState(campId: string): CampState {
    const key = `${this.CAMP_STATE_PREFIX}${campId}_state`;
    const data = world.getDynamicProperty(key);

    if (typeof data !== "string") {
      // Return default state if not found
      return {
        campId,
        isActive: false,
        activeDefenders: [],
        beaconBuilt: false,
        claimerPlayerId: undefined,
      };
    }

    try {
      const parsed = JSON.parse(data);
      return {
        campId,
        isActive: parsed.isActive ?? false,
        activeDefenders: parsed.activeDefenders ?? [],
        beaconBuilt: parsed.beaconBuilt ?? false,
        claimerPlayerId: parsed.claimerPlayerId,
      };
    } catch (error) {
      console.error(`[CampState] Failed to parse state for ${campId}:`, error);
      return {
        campId,
        isActive: false,
        activeDefenders: [],
        beaconBuilt: false,
        claimerPlayerId: undefined,
      };
    }
  }

  /**
   * Save camp state to dynamic properties
   */
  public saveCampState(state: CampState): void {
    const key = `${this.CAMP_STATE_PREFIX}${state.campId}_state`;
    const data = JSON.stringify({
      isActive: state.isActive,
      activeDefenders: state.activeDefenders,
      beaconBuilt: state.beaconBuilt,
      claimerPlayerId: state.claimerPlayerId,
    });
    world.setDynamicProperty(key, data);

    // Update active camps list
    this.updateActiveCampsList(state.campId, state.isActive);
  }

  /**
   * Get all active camp IDs
   */
  public getActiveCamps(): string[] {
    const data = world.getDynamicProperty(this.ACTIVE_CAMPS_KEY);

    if (typeof data !== "string") {
      return [];
    }

    try {
      const parsed = JSON.parse(data);
      return parsed.camps || [];
    } catch {
      return [];
    }
  }

  /**
   * Update the active camps list
   */
  private updateActiveCampsList(campId: string, isActive: boolean): void {
    const activeCamps = this.getActiveCamps();

    if (isActive && !activeCamps.includes(campId)) {
      // Add to active list
      activeCamps.push(campId);
      world.setDynamicProperty(this.ACTIVE_CAMPS_KEY, JSON.stringify({ camps: activeCamps }));
    } else if (!isActive && activeCamps.includes(campId)) {
      // Remove from active list
      const filtered = activeCamps.filter((id) => id !== campId);
      world.setDynamicProperty(this.ACTIVE_CAMPS_KEY, JSON.stringify({ camps: filtered }));
    }
  }
}
