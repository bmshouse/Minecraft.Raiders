import { world, type Vector3 } from "@minecraft/server";
import type { ICampStateManager } from "./ICampStateManager";
import { CampIdParser } from "../../utils/CampIdParser";

/**
 * Service for tracking defender lifecycle and recovery
 * Handles the 3-tier fallback strategy for finding living defenders
 *
 * Single Responsibility: Defender entity tracking and tag recovery
 */
export class DefenderTracker {
  constructor(private readonly stateManager: ICampStateManager) {}

  /**
   * Check if any defenders are still alive for a camp
   * Uses 3-tier fallback strategy to handle tag persistence failures:
   * 1. Try individual defender_id tags
   * 2. Fall back to camp tag
   * 3. Fall back to spatial query as last resort
   *
   * @param campId - The camp identifier
   * @returns True if at least one defender is alive
   */
  public isDefenderAlive(campId: string): boolean {
    const state = this.stateManager.getCampState(campId);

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
      this.stateManager.saveCampState(state);
    }

    return livingDefenders.length > 0;
  }

  /**
   * Extract camp location from campId using CampIdParser utility
   * Returns null if campId format is invalid
   */
  private getCampLocationFromId(campId: string): { position: Vector3 } | null {
    const position = CampIdParser.reconstructPosition(campId);
    return position ? { position } : null;
  }
}
