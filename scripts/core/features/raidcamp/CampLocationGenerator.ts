import { world, type Vector3 } from "@minecraft/server";
import { CampTier, type CampLocation, type ICampLocationGenerator } from "./ICampLocationGenerator";
import { DistanceUtils } from "../../utils/DistanceUtils";
import { CoordinateHasher } from "../../utils/CoordinateHasher";
import {
  CAMP_GRID_SIZE,
  DISTANCE_NONE,
  DISTANCE_SPAWN,
  DISTANCE_STARTER,
  DISTANCE_TIER1,
  DISTANCE_TIER2,
  DISTANCE_TIER3,
  DISTANCE_TIER4,
  SPAWN_BUFFER_RADIUS,
  STARTER_CAMP_DISTANCE,
  STARTER_CAMP_COUNT,
} from "./RaidCampConstants";

/**
 * Generates deterministic camp locations using coordinate-based hashing
 * Simulates world seed behavior - same world always produces same camps
 *
 * Note: Y-coordinates are set to 100 as starting point for terrain search.
 * Actual ground level is determined during camp activation by CampActivationService.
 */
export class CampLocationGenerator implements ICampLocationGenerator {
  /**
   * Get all camp locations within a chunk radius of a center position
   * Uses grid-based placement with deterministic offsets
   */
  public getCampLocations(chunkRadius: number, centerPos: Vector3): CampLocation[] {
    const camps: CampLocation[] = [];
    const spawnLoc = world.getDefaultSpawnLocation();

    // Calculate grid bounds based on chunk radius
    const searchRadius = chunkRadius * 16; // Convert chunks to blocks

    // Generate starter camps if search area includes spawn vicinity
    const distanceFromSpawn = DistanceUtils.calculateHorizontalDistance(centerPos, spawnLoc);
    if (distanceFromSpawn + searchRadius >= STARTER_CAMP_DISTANCE) {
      const starterCamps = this.generateStarterCamps(spawnLoc);
      camps.push(...starterCamps);
    }

    const minX = Math.floor((centerPos.x - searchRadius) / CAMP_GRID_SIZE);
    const maxX = Math.floor((centerPos.x + searchRadius) / CAMP_GRID_SIZE);
    const minZ = Math.floor((centerPos.z - searchRadius) / CAMP_GRID_SIZE);
    const maxZ = Math.floor((centerPos.z + searchRadius) / CAMP_GRID_SIZE);

    // Generate camps on grid points
    for (let gridX = minX; gridX <= maxX; gridX++) {
      for (let gridZ = minZ; gridZ <= maxZ; gridZ++) {
        // Calculate base position on grid
        const baseX = gridX * CAMP_GRID_SIZE;
        const baseZ = gridZ * CAMP_GRID_SIZE;

        // Add deterministic offset using coordinate hashing
        const hash = CoordinateHasher.hash(gridX, gridZ);
        const offsetX = (hash % 200) - 100; // ±100 block variance
        const offsetZ = ((hash >> 8) % 200) - 100;

        const campPos = {
          x: baseX + offsetX,
          y: 100, // Starting Y for ground search (adjusted during activation)
          z: baseZ + offsetZ,
        };

        // Check distance from spawn
        const distance = DistanceUtils.calculateHorizontalDistance(campPos, spawnLoc);

        if (distance < SPAWN_BUFFER_RADIUS) {
          continue; // Skip camps too close to spawn
        }

        // Calculate tier based on distance
        const tier = this.getTierForDistance(distance);

        if (tier === CampTier.None || tier === CampTier.Starter) {
          continue; // Skip tier 0 camps and starter tier (reserved for cardinal direction camps)
        }

        // Create camp location
        camps.push({
          campId: `camp_${gridX}_${gridZ}`,
          position: campPos,
          tier,
          isGenerated: false,
        });
      }
    }

    return camps;
  }

  /**
   * Get a single camp for a specific grid cell
   * Returns null if the camp would be invalid (too close to spawn, wrong tier, etc.)
   */
  public getCampForGridCell(gridX: number, gridZ: number): CampLocation | null {
    const spawnLoc = world.getDefaultSpawnLocation();

    // Calculate base position on grid
    const baseX = gridX * CAMP_GRID_SIZE;
    const baseZ = gridZ * CAMP_GRID_SIZE;

    // Add deterministic offset using coordinate hashing
    const hash = CoordinateHasher.hash(gridX, gridZ);
    const offsetX = (hash % 200) - 100; // ±100 block variance
    const offsetZ = ((hash >> 8) % 200) - 100;

    const campPos = {
      x: baseX + offsetX,
      y: 100, // Starting Y for ground search (adjusted during activation)
      z: baseZ + offsetZ,
    };

    // Check distance from spawn
    const distance = DistanceUtils.calculateHorizontalDistance(campPos, spawnLoc);

    if (distance < SPAWN_BUFFER_RADIUS) {
      return null; // Too close to spawn
    }

    // Calculate tier based on distance
    const tier = this.getTierForDistance(distance);

    if (tier === CampTier.None || tier === CampTier.Starter) {
      return null; // Invalid tier (reserved for starter camps)
    }

    // Create camp location
    return {
      campId: `camp_${gridX}_${gridZ}`,
      position: campPos,
      tier,
      isGenerated: false,
    };
  }

  /**
   * Get all starter camps around spawn
   */
  public getStarterCamps(): CampLocation[] {
    const spawnLoc = world.getDefaultSpawnLocation();
    return this.generateStarterCamps(spawnLoc);
  }

  /**
   * Calculate tier based on distance from world spawn
   */
  public getTierForDistance(distance: number): CampTier {
    if (distance < DISTANCE_NONE) return CampTier.None;
    if (distance < DISTANCE_STARTER) return CampTier.Starter;
    if (distance < DISTANCE_SPAWN) return CampTier.None; // Gap before Tier1
    if (distance < DISTANCE_TIER1) return CampTier.Tier1;
    if (distance < DISTANCE_TIER2) return CampTier.Tier2;
    if (distance < DISTANCE_TIER3) return CampTier.Tier3;
    if (distance < DISTANCE_TIER4) return CampTier.Tier4;
    return CampTier.Tier5;
  }

  /**
   * Generate starter camps in cardinal directions around spawn
   * Uses deterministic hashing for consistent placement
   */
  private generateStarterCamps(spawnLoc: Vector3): CampLocation[] {
    const starterCamps: CampLocation[] = [];
    const angles = [0, 90, 180, 270]; // Cardinal directions (E, S, W, N)

    for (let i = 0; i < STARTER_CAMP_COUNT; i++) {
      const angle = (angles[i] * Math.PI) / 180;
      const hash = CoordinateHasher.hash(i, 0); // Deterministic offset

      // Add ±20 block variance using hash
      const variance = (hash % 40) - 20;
      const distance = STARTER_CAMP_DISTANCE + variance;

      const position = {
        x: spawnLoc.x + Math.cos(angle) * distance,
        y: 100, // Starting Y for ground search
        z: spawnLoc.z + Math.sin(angle) * distance,
      };

      starterCamps.push({
        campId: `starter_camp_${i}`,
        position,
        tier: CampTier.Starter,
        isGenerated: false,
      });
    }

    return starterCamps;
  }
}
