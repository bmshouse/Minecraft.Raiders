import { BlockPermutation, system, type Dimension, type Vector3 } from "@minecraft/server";
import type { ICampStructureBuilder } from "./ICampStructureBuilder";
import type { CampTier } from "./ICampLocationGenerator";
import { TerrainUtils } from "../../utils/TerrainUtils";
import { CampConfiguration } from "./CampConfiguration";

/**
 * Service for building raid camp structures (beacon pyramid, decorations)
 * Extracted from CampActivationService following Single Responsibility Principle
 */
export class CampStructureBuilder implements ICampStructureBuilder {
  /**
   * Build beacon pyramid and camp decorations at the specified location
   * Uses system.runJob to spread block placement across ticks
   * Finds actual ground level and builds platform if needed
   */
  public async buildCampStructures(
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
      // Even on solid ground, clear vertical space for camp structures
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
}
