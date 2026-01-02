import type { Dimension, Vector3 } from "@minecraft/server";
import type { CampTier } from "./ICampLocationGenerator";

/**
 * Interface for building raid camp structures
 * Extracted from CampActivationService following SRP
 */
export interface ICampStructureBuilder {
  /**
   * Build beacon pyramid and camp decorations at the specified location
   * Finds actual ground level and builds platform if needed
   * @returns Object containing actual ground Y level, or undefined if chunk not loaded
   */
  buildCampStructures(
    center: Vector3,
    dimension: Dimension,
    tier: CampTier
  ): Promise<{ groundY: number } | undefined>;
}
