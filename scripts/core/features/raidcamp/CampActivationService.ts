import {
  BlockPermutation,
  system,
  world,
  type Dimension,
  type Entity,
  type Vector3,
} from "@minecraft/server";
import type { ICampActivationService } from "./ICampActivationService";
import type { CampLocation } from "./ICampLocationGenerator";
import type { ICampStateManager } from "./ICampStateManager";
import { EntitySpawner, type EntitySpawnConfig, type SpawnResult } from "../../utils/EntitySpawner";
import { CampConfiguration } from "./CampConfiguration";
import { TerrainUtils } from "../../utils/TerrainUtils";
import { CampTier } from "./ICampLocationGenerator";
import type { IPlayerPowerCalculator } from "../scaling/IPlayerPowerCalculator";

/**
 * Service for activating camps by building structures and spawning defenders
 */
export class CampActivationService implements ICampActivationService {
  constructor(
    private readonly stateManager: ICampStateManager,
    private readonly playerPowerCalculator?: IPlayerPowerCalculator
  ) {}

  /**
   * Activate a camp by building beacon pyramid, placing campfire, and spawning defenders
   */
  public async activateCamp(camp: CampLocation, dimension: Dimension): Promise<void> {
    console.warn(`[RaidCamp] Activating camp ${camp.campId} at tier ${camp.tier}`);

    // Step 1: Build beacon pyramid (finds ground level and builds platform if needed)
    const beaconResult = await this.buildBeaconPyramid(camp.position, dimension, camp.tier);

    if (!beaconResult) {
      console.warn(`[RaidCamp] Cannot activate - chunk not loaded or terrain issue`);
      return; // Will retry on next scan
    }

    const actualGroundPos = {
      x: camp.position.x,
      y: beaconResult.groundY,
      z: camp.position.z,
    };

    // Step 2: Spawn defenders based on tier at correct ground level
    const config = CampConfiguration.getConfigForTierWithVariant(camp.tier, camp.campId);
    if (!config) {
      console.error(`[RaidCamp] No configuration for tier ${camp.tier}`);
      return;
    }

    const campWithCorrectY: CampLocation = {
      ...camp,
      position: actualGroundPos,
    };

    // Step 2.5: Find and record the claimer (first player within 50 blocks)
    const nearbyPlayers = dimension.getPlayers({
      location: actualGroundPos,
      maxDistance: 50, // ACTIVATION_RADIUS
    });

    // Validate player ID before storing (avoid negative/sentinel values)
    let claimerPlayerId: string | undefined = undefined;
    if (nearbyPlayers.length > 0) {
      const player = nearbyPlayers[0];

      // Validate player ID is legitimate
      if (player.id && !this.isInvalidPlayerId(player.id)) {
        claimerPlayerId = player.id;
      } else {
        console.warn(
          `[RaidCamp] Camp ${camp.campId} - invalid claimer ID "${player.id}" for player ${player.name}, ` +
            `not storing claimer`
        );
      }
    }

    // Step 2.6: Calculate scaling factor based on player power (if calculator available)
    let scalingFactor = 1.0;
    if (this.playerPowerCalculator && nearbyPlayers.length > 0) {
      const claimer = nearbyPlayers[0];
      const powerLevel = this.playerPowerCalculator.calculatePowerLevel(claimer);

      // Scale between 0.8 and 1.2 based on power level
      scalingFactor = 0.8 + powerLevel.totalScore * 0.4;

      console.warn(
        `[RaidCamp] Scaling camp ${camp.campId} for player power ${powerLevel.tier} ` +
          `(score: ${powerLevel.totalScore.toFixed(2)}) - scaling factor: ${scalingFactor.toFixed(2)}`
      );
    }

    // Step 3: Spawn defenders with scaling
    const spawnResult = await this.spawnDefenders(
      campWithCorrectY,
      config.defenders,
      dimension,
      scalingFactor
    );

    // Validate spawning succeeded
    if (spawnResult.defenders.length === 0) {
      console.warn(
        `[RaidCamp] Camp ${camp.campId} activation failed - no defenders spawned ` +
          `(attempted: ${spawnResult.result.attempted}, succeeded: ${spawnResult.result.succeeded}). ` +
          `Will retry on next scan.`
      );
      return; // Abort activation, will retry when chunk loads
    }

    const defenders = spawnResult.defenders;

    // Step 4: Update camp state
    const state = this.stateManager.getCampState(camp.campId);
    state.isActive = true;
    state.beaconBuilt = true;
    state.activeDefenders = defenders.map((e) => e.id);
    state.claimerPlayerId = claimerPlayerId;
    this.stateManager.saveCampState(state);

    console.warn(
      `[RaidCamp] Camp ${camp.campId} activated at Y=${beaconResult.groundY} with ${defenders.length} defenders` +
        (claimerPlayerId ? ` - claimed by player ${claimerPlayerId}` : " - no claimer") +
        ` (spawned ${spawnResult.result.succeeded}/${spawnResult.result.attempted})`
    );
  }

  /**
   * Reset a camp by despawning defenders and clearing state
   */
  public resetCamp(campId: string): void {
    const state = this.stateManager.getCampState(campId);
    const dimension = world.getDimension("overworld");

    // Despawn all defenders
    for (const defenderId of state.activeDefenders) {
      try {
        const entities = dimension.getEntities({ tags: [`defender_id_${defenderId}`] });
        for (const entity of entities) {
          entity.remove();
        }
      } catch {
        // Entity already gone
      }
    }

    // Clear state
    state.isActive = false;
    state.activeDefenders = [];
    state.claimerPlayerId = undefined; // Clear claimer on reset
    this.stateManager.saveCampState(state);

    console.warn(`[RaidCamp] Camp ${campId} has been reset`);
  }

  /**
   * Build a beacon pyramid at the camp location
   * Uses system.runJob to spread block placement across ticks
   * Finds actual ground level and builds platform if needed
   */
  private async buildBeaconPyramid(
    center: Vector3,
    dimension: Dimension,
    tier: CampTier
  ): Promise<{ groundY: number } | undefined> {
    // Find actual ground level (start search from center.y)
    const groundResult = TerrainUtils.findGroundLevel(dimension, center.x, center.z, center.y);

    if (!groundResult) {
      console.warn(`[RaidCamp] Chunk not loaded at ${center.x}, ${center.z}`);
      return undefined; // Chunk not loaded, will retry on next scan
    }

    // Build platform if needed (water, steep terrain)
    if (groundResult.needsPlatform) {
      const config = CampConfiguration.getConfigForTier(tier);
      if (!config) {
        console.error(`[RaidCamp] No configuration for tier ${tier}`);
        return undefined;
      }

      const maxRadius = Math.max(...config.defenders.map((d) => d.radius), 15);
      const platformRadius = maxRadius + 5;

      console.warn(
        `[RaidCamp] Building platform at ${center.x}, ${groundResult.groundY}, ${center.z} (surface: ${groundResult.surfaceType})`
      );

      await TerrainUtils.buildPlatform(
        dimension,
        center.x,
        center.z,
        groundResult.groundY,
        platformRadius
      );
    } else {
      // NEW: Even on solid ground, clear vertical space for camp structures
      const campStructureRadius = 5; // 3x3 beacon + campfire + margin

      console.warn(
        `[RaidCamp] Clearing space for camp structures at ${center.x}, ${groundResult.groundY}, ${center.z}`
      );

      await TerrainUtils.clearVerticalSpace(
        dimension,
        center.x,
        center.z,
        groundResult.groundY,
        campStructureRadius,
        4, // 4 blocks clearance (beacon at Y+1, needs Y+2/3/4 clear)
        true // Excavate if needed
      );
    }

    const baseY = groundResult.groundY;

    // Place structures AFTER clearing
    await this.placeStructures({ x: center.x, y: baseY, z: center.z }, dimension, baseY);

    return { groundY: baseY };
  }

  /**
   * Place all camp structures in cardinal layout
   * Beacon at center, campfire East, crafting table South, furnace West
   */
  private async placeStructures(
    center: Vector3,
    dimension: Dimension,
    groundY: number
  ): Promise<void> {
    let jobComplete = false;

    // Start the job to place blocks across ticks
    system.runJob(
      (function* () {
        try {
          // Beacon pyramid base (3x3 iron blocks at Y=groundY)
          for (let x = -1; x <= 1; x++) {
            for (let z = -1; z <= 1; z++) {
              const block = dimension.getBlock({
                x: center.x + x,
                y: groundY,
                z: center.z + z,
              });
              if (block) {
                block.setPermutation(BlockPermutation.resolve("minecraft:iron_block"));
              }
              yield;
            }
          }

          // Beacon on top of pyramid (Y=groundY+1)
          const beaconBlock = dimension.getBlock({
            x: center.x,
            y: groundY + 1,
            z: center.z,
          });
          if (beaconBlock) {
            beaconBlock.setPermutation(BlockPermutation.resolve("minecraft:beacon"));
          }
          yield;

          // Cardinal structures (all at Y=groundY+1)
          const structures = [
            { type: "minecraft:campfire", x: 3, z: 0 }, // East
            { type: "minecraft:crafting_table", x: 0, z: 3 }, // South
            { type: "minecraft:furnace", x: -3, z: 0 }, // West
          ];

          for (const structure of structures) {
            // Validate foundation before placing decoration
            const foundationBlock = dimension.getBlock({
              x: center.x + structure.x,
              y: groundY,
              z: center.z + structure.z,
            });

            // Reinforce with iron block if foundation is unstable (air, water, ice)
            if (foundationBlock && (foundationBlock.isAir || foundationBlock.isLiquid)) {
              console.warn(
                `[RaidCamp] Unstable foundation at ${center.x + structure.x}, ${groundY}, ${center.z + structure.z} - reinforcing with iron block`
              );
              foundationBlock.setPermutation(BlockPermutation.resolve("minecraft:iron_block"));
              yield;
            }

            // Place decoration on top
            const block = dimension.getBlock({
              x: center.x + structure.x,
              y: groundY + 1,
              z: center.z + structure.z,
            });
            if (block) {
              block.setPermutation(BlockPermutation.resolve(structure.type));
            }
            yield;
          }

          jobComplete = true;
        } catch (error) {
          console.error(`[RaidCamp] Error placing structures: ${error}`);
          jobComplete = true;
        }
      })()
    );

    // Poll for completion (max 16 yields expected)
    const maxWaitTicks = 40; // 2 seconds max
    let waitedTicks = 0;

    while (!jobComplete && waitedTicks < maxWaitTicks) {
      await new Promise<void>((resolve) => {
        system.runTimeout(() => resolve(), 5);
      });
      waitedTicks += 5;
    }

    if (!jobComplete) {
      console.warn(
        `[RaidCamp] Structure placement timed out after ${waitedTicks} ticks at ${center.x}, ${groundY}, ${center.z}`
      );
    }
  }

  /**
   * Spawn defenders using DefenseSpawner utility
   * Tags all defenders with camp ID for tracking
   * @param scalingFactor - Multiplier for defender counts (0.8 to 1.2)
   * @returns Object containing defenders array and spawn result statistics
   */
  private async spawnDefenders(
    camp: CampLocation,
    defenderConfigs: EntitySpawnConfig[],
    dimension: Dimension,
    scalingFactor: number = 1.0
  ): Promise<{ defenders: Entity[]; result: SpawnResult }> {
    // Pre-spawn validation: Check if defenders already exist for this camp
    const existingDefenders = dimension.getEntities({
      tags: [`camp_${camp.campId}`],
    });

    if (existingDefenders.length > 0) {
      console.warn(
        `[RaidCamp] Camp ${camp.campId} already has ${existingDefenders.length} defenders - ` +
          `skipping spawn to prevent stacking`
      );

      // Return existing defenders instead of spawning new ones
      return {
        defenders: existingDefenders,
        result: {
          attempted: 0,
          succeeded: existingDefenders.length,
          failed: [],
        },
      };
    }

    const defenders: Entity[] = [];
    let totalAttempted = 0;
    let totalSucceeded = 0;
    const allFailed: Array<{ entityType: string; position: Vector3; tierEvent?: string }> = [];

    for (const entityConfig of defenderConfigs) {
      // Apply scaling to defender count
      const scaledConfig: EntitySpawnConfig = {
        ...entityConfig,
        count: {
          min: Math.max(1, Math.round(entityConfig.count.min * scalingFactor)),
          max: Math.max(1, Math.round(entityConfig.count.max * scalingFactor)),
        },
      };

      // Reuse EntitySpawner for terrain-aware spawning with water fallback
      const spawnResult = EntitySpawner.spawnEntities(
        dimension,
        camp.position,
        scaledConfig,
        camp.position
      );

      totalAttempted += spawnResult.attempted;
      totalSucceeded += spawnResult.succeeded;
      allFailed.push(...spawnResult.failed);

      // Tag spawned defenders
      const spawnedEntities = dimension.getEntities({
        type: entityConfig.entityType,
        location: camp.position,
        maxDistance: entityConfig.radius + 10,
      });

      for (const entity of spawnedEntities) {
        // Only tag entities not already tagged for this camp
        if (!entity.hasTag(`camp_${camp.campId}`)) {
          entity.addTag(`camp_${camp.campId}`);
          entity.addTag("camp_defender");
          entity.addTag(`defender_id_${entity.id}`);
          defenders.push(entity);
        }
      }
    }

    // Log spawning summary
    console.warn(
      `[RaidCamp] Camp ${camp.campId} spawning: attempted=${totalAttempted}, ` +
        `succeeded=${totalSucceeded}, tagged=${defenders.length}, failed=${allFailed.length}`
    );

    if (allFailed.length > 0) {
      console.warn(
        `[RaidCamp] Failed spawns for camp ${camp.campId}: ` +
          allFailed
            .map(
              (f) => `${f.entityType} at (${Math.round(f.position.x)}, ${Math.round(f.position.z)})`
            )
            .join(", ")
      );
    }

    return {
      defenders,
      result: {
        attempted: totalAttempted,
        succeeded: totalSucceeded,
        failed: allFailed,
      },
    };
  }

  /**
   * Check if a player ID is invalid
   * Minecraft player IDs should be positive strings
   * Negative or very large numbers indicate uninitialized state
   */
  private isInvalidPlayerId(playerId: string): boolean {
    // Check for common sentinel values
    const numeric = parseInt(playerId, 10);

    if (isNaN(numeric)) {
      return true; // Not a number
    }

    if (numeric < 0) {
      return true; // Negative IDs are invalid
    }

    // Check for overflow/underflow sentinel values
    // 2147483647 = 2^31 - 1 (max safe 32-bit signed integer)
    if (Math.abs(numeric) > 2147483647) {
      return true;
    }

    return false;
  }
}
