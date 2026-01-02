import type { Vector3 } from "@minecraft/server";

/**
 * Camp tier based on distance from spawn
 */
export enum CampTier {
  None = 0,
  Starter = 1, // 100-200 blocks (Tutorial camps)
  Tier1 = 2, // 500-1000 blocks
  Tier2 = 3, // 1000-1500 blocks
  Tier3 = 4, // 1500-2000 blocks
  Tier4 = 5, // 2000-2500 blocks
  Tier5 = 6, // 2500+ blocks
}

/**
 * Represents a potential camp location
 */
export interface CampLocation {
  campId: string; // "camp_X_Z" (grid coordinates)
  position: Vector3; // Exact spawn location
  tier: CampTier; // 1-5 based on distance
  isGenerated: boolean; // Has this camp been initialized?
}

/**
 * Service for generating deterministic camp locations across the map
 */
export interface ICampLocationGenerator {
  /**
   * Get all camp locations within a chunk radius of a center position
   * @param chunkRadius - Radius in chunks (1 chunk = 16 blocks)
   * @param centerPos - Center position to search around
   * @returns Array of camp locations
   */
  getCampLocations(chunkRadius: number, centerPos: Vector3): CampLocation[];

  /**
   * Get a single camp for a specific grid cell
   * @param gridX - Grid X coordinate
   * @param gridZ - Grid Z coordinate
   * @returns Camp location or null if invalid (too close to spawn, wrong tier, etc.)
   */
  getCampForGridCell(gridX: number, gridZ: number): CampLocation | null;

  /**
   * Get all starter camps around spawn
   * @returns Array of 4 starter camps in cardinal directions
   */
  getStarterCamps(): CampLocation[];

  /**
   * Calculate tier based on distance from spawn
   * @param distance - Distance in blocks
   * @returns Camp tier (1-5)
   */
  getTierForDistance(distance: number): CampTier;
}
