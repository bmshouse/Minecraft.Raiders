import type { Dimension } from "@minecraft/server";
import type { CampLocation } from "./ICampLocationGenerator";

/**
 * Service for activating camps (building beacon, spawning defenders)
 */
export interface ICampActivationService {
  /**
   * Activate a camp by building beacon pyramid, placing campfire, and spawning defenders
   * @param camp - Camp location to activate
   * @param dimension - Dimension to spawn in
   */
  activateCamp(camp: CampLocation, dimension: Dimension): Promise<void>;

  /**
   * Reset a camp by despawning defenders and clearing state
   * @param campId - Camp identifier
   */
  resetCamp(campId: string): void;
}
