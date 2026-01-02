import { world, type Vector3 } from "@minecraft/server";
import type { CampState, ICampStateManager } from "./ICampStateManager";

/**
 * Manages camp state and per-player conquest tracking using dynamic properties
 */
export class CampStateManager implements ICampStateManager {
  private readonly CONQUEST_COOLDOWN = 600000; // 10 minutes in milliseconds
  private readonly CAMP_STATE_PREFIX = "minecraftraids:camp_";
  private readonly PLAYER_CONQUEST_PREFIX = "minecraftraids:player_";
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
   * Check if any defenders are still alive
   * Uses 3-tier fallback strategy to handle tag persistence failures
   * 1. Try individual defender_id tags
   * 2. Fall back to camp tag
   * 3. Fall back to spatial query as last resort
   */
  public isDefenderAlive(campId: string): boolean {
    const state = this.getCampState(campId);

    if (state.activeDefenders.length === 0) {
      return false;
    }

    const dimension = world.getDimension("overworld");
    const livingDefenders: string[] = [];

    // Strategy 1: Try individual defender_id tags (original method)
    for (const defenderId of state.activeDefenders) {
      try {
        const entities = dimension.getEntities({ tags: [`defender_id_${defenderId}`] });
        if (entities.length > 0 && entities[0].isValid) {
          livingDefenders.push(defenderId);
        }
      } catch {
        // Entity no longer exists
      }
    }

    // Strategy 2: If individual tags failed, use camp tag as fallback
    if (livingDefenders.length === 0) {
      try {
        const campDefenders = dimension.getEntities({
          tags: [`camp_${campId}`],
        });

        if (campDefenders.length > 0) {
          console.warn(
            `[RaidCamp] Camp ${campId} - individual tags lost but ${campDefenders.length} defenders found via camp tag`
          );

          // Rebuild state from actual entities
          livingDefenders.push(...campDefenders.map((e) => e.id));

          // Re-tag entities to restore individual tags
          for (const entity of campDefenders) {
            if (!entity.hasTag(`defender_id_${entity.id}`)) {
              entity.addTag(`defender_id_${entity.id}`);
            }
          }
        }
      } catch (error) {
        console.error(`[RaidCamp] Error querying camp tag for ${campId}:`, error);
      }
    }

    // Strategy 3: If tags completely failed, use spatial query as last resort
    if (livingDefenders.length === 0 && state.beaconBuilt) {
      // Get camp location from campId
      const camp = this.getCampLocationFromId(campId);
      if (camp) {
        try {
          const nearbyDefenders = dimension.getEntities({
            location: camp.position,
            maxDistance: 30, // Reasonable defender range
            tags: ["camp_defender"], // Generic tag
          });

          if (nearbyDefenders.length > 0) {
            console.warn(
              `[RaidCamp] Camp ${campId} - all tags lost but ${nearbyDefenders.length} defenders found via spatial query`
            );

            // Tag these entities as belonging to this camp
            for (const entity of nearbyDefenders) {
              entity.addTag(`camp_${campId}`);
              entity.addTag(`defender_id_${entity.id}`);
              livingDefenders.push(entity.id);
            }
          }
        } catch (error) {
          console.error(`[RaidCamp] Error in spatial query for ${campId}:`, error);
        }
      }
    }

    // Update state if defenders have changed
    if (livingDefenders.length !== state.activeDefenders.length) {
      state.activeDefenders = livingDefenders;
      this.saveCampState(state);
    }

    return livingDefenders.length > 0;
  }

  /**
   * Record that a player has conquered a camp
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

  /**
   * Extract camp location from campId
   * Returns null if campId format is invalid
   */
  private getCampLocationFromId(campId: string): { position: Vector3 } | null {
    // Parse camp_X_Z format
    const regularMatch = campId.match(/^camp_(-?\d+)_(-?\d+)$/);
    if (!regularMatch) {
      return null; // Starter camps or invalid format
    }

    const gridX = parseInt(regularMatch[1], 10);
    const gridZ = parseInt(regularMatch[2], 10);

    // Use same logic as RaidCampService.getCampById()
    const CAMP_GRID_SIZE = 500;
    const baseX = gridX * CAMP_GRID_SIZE;
    const baseZ = gridZ * CAMP_GRID_SIZE;

    // Calculate offset using shared hash function
    const hash = this.hashCoordinates(gridX, gridZ);
    const offsetX = (hash % 200) - 100;
    const offsetZ = ((hash >> 8) % 200) - 100;

    return {
      position: {
        x: baseX + offsetX,
        y: 64,
        z: baseZ + offsetZ,
      },
    };
  }

  /**
   * Hash coordinates (same algorithm as CoordinateHasher)
   */
  private hashCoordinates(x: number, z: number): number {
    return (x * 374761393 + z * 668265263) & 0x7fffffff;
  }
}
