import { world, type Dimension, type Entity, type Vector3 } from "@minecraft/server";
import type { ICampActivationService } from "./ICampActivationService";
import type { CampLocation } from "./ICampLocationGenerator";
import type { ICampStateManager } from "./ICampStateManager";
import { EntitySpawner, type EntitySpawnConfig, type SpawnResult } from "../../utils/EntitySpawner";
import { CampConfiguration } from "./CampConfiguration";
import { ACTIVATION_RADIUS } from "./RaidCampConstants";
import type { IPlayerPowerCalculator } from "../scaling/IPlayerPowerCalculator";
import type { ICampStructureBuilder } from "./ICampStructureBuilder";

/**
 * Service for activating camps by spawning defenders and coordinating camp setup
 * Structure building delegated to ICampStructureBuilder (SRP)
 */
export class CampActivationService implements ICampActivationService {
  constructor(
    private readonly stateManager: ICampStateManager,
    private readonly structureBuilder: ICampStructureBuilder,
    private readonly playerPowerCalculator?: IPlayerPowerCalculator
  ) {}

  /**
   * Activate a camp by building structures and spawning defenders
   */
  public async activateCamp(camp: CampLocation, dimension: Dimension): Promise<void> {
    console.warn(`[RaidCamp] Activating camp ${camp.campId} at tier ${camp.tier}`);

    // Step 1: Build camp structures (beacon pyramid, decorations)
    const structureResult = await this.structureBuilder.buildCampStructures(
      camp.position,
      dimension,
      camp.tier
    );

    if (!structureResult) {
      console.warn(`[RaidCamp] Cannot activate - chunk not loaded or terrain issue`);
      return; // Will retry on next scan
    }

    const actualGroundPos = {
      x: camp.position.x,
      y: structureResult.groundY,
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

    // Step 2.5: Find and record the claimer (first player within activation range)
    const nearbyPlayers = dimension.getPlayers({
      location: actualGroundPos,
      maxDistance: ACTIVATION_RADIUS,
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
      `[RaidCamp] Camp ${camp.campId} activated at Y=${structureResult.groundY} with ${defenders.length} defenders` +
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
