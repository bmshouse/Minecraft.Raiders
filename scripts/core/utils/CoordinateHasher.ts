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
}
