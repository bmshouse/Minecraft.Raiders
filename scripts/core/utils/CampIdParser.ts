import type { Vector3 } from "@minecraft/server";
import { CoordinateHasher } from "./CoordinateHasher";
import { CAMP_GRID_SIZE } from "../features/raidcamp/RaidCampConstants";

/**
 * Utility for parsing and reconstructing camp IDs and positions.
 * Eliminates DRY violation in RaidCampService.
 *
 * Camp IDs follow the format: camp_{gridX}_{gridZ}
 * Example: camp_2_-3 represents a camp in grid cell (2, -3)
 */
export class CampIdParser {
  /**
   * Parse a camp ID into grid coordinates
   * @param campId - Camp identifier (e.g., "camp_2_-3")
   * @returns Grid coordinates or null if invalid format
   */
  public static parse(campId: string): { gridX: number; gridZ: number } | null {
    const match = campId.match(/^camp_(-?\d+)_(-?\d+)$/);
    if (!match) {
      return null;
    }

    return {
      gridX: parseInt(match[1], 10),
      gridZ: parseInt(match[2], 10),
    };
  }

  /**
   * Reconstruct camp world position from camp ID
   * Uses the same hash-based offset calculation as CampLocationGenerator
   *
   * @param campId - Camp identifier (e.g., "camp_2_-3")
   * @returns Camp position with Y=64, or null if invalid format
   */
  public static reconstructPosition(campId: string): Vector3 | null {
    const gridCoords = this.parse(campId);
    if (!gridCoords) {
      return null;
    }

    const { gridX, gridZ } = gridCoords;

    // Calculate base position from grid cell
    const baseX = gridX * CAMP_GRID_SIZE;
    const baseZ = gridZ * CAMP_GRID_SIZE;

    // Apply deterministic offset using hash function
    const { offsetX, offsetZ } = CoordinateHasher.getGridOffset(gridX, gridZ);

    return {
      x: baseX + offsetX,
      y: 64,
      z: baseZ + offsetZ,
    };
  }
}
