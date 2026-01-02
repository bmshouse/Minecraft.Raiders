/**
 * Utility for deterministic coordinate hashing.
 * Eliminates DRY violation between CampLocationGenerator and RaidCampService.
 */
export class CoordinateHasher {
  /**
   * Deterministic hash function for coordinates.
   * Same coordinates always produce the same hash (simulates world seed).
   *
   * Uses multiplicative hash for even distribution across coordinate space.
   * @param x - X coordinate
   * @param z - Z coordinate
   * @returns Positive integer hash value
   */
  public static hash(x: number, z: number): number {
    // Simple multiplicative hash
    let hash = 0;
    hash = (hash << 5) - hash + x;
    hash = hash & hash; // Convert to 32-bit integer
    hash = (hash << 5) - hash + z;
    hash = hash & hash;
    return Math.abs(hash);
  }

  /**
   * Calculate grid offset for a given grid coordinate.
   * Provides ±100 block variance from grid center for natural-looking camp placement.
   *
   * Eliminates DRY violation - used in 4+ locations throughout the codebase.
   * @param gridX - Grid X coordinate
   * @param gridZ - Grid Z coordinate
   * @returns Object with offsetX and offsetZ (range: -100 to +100)
   */
  public static getGridOffset(gridX: number, gridZ: number): { offsetX: number; offsetZ: number } {
    const hash = this.hash(gridX, gridZ);
    return {
      offsetX: (hash % 200) - 100,
      offsetZ: ((hash >> 8) % 200) - 100,
    };
  }
}
