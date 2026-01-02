import { CampTier } from "./ICampLocationGenerator";
import { SpawnPattern, type EntitySpawnConfig } from "../../spawning/SpawningTypes";
import { CoordinateHasher } from "../../utils/CoordinateHasher";

/**
 * Resource rewards for conquering a camp
 */
export interface ResourceReward {
  emeralds: number;
}

/**
 * Camp composition variant
 */
export type CampVariant = "balanced" | "archer" | "melee";

/**
 * Configures all entities and rewards for a camp tier
 */
export interface TierCampConfig {
  tier: CampTier;
  variant: CampVariant;
  defenders: EntitySpawnConfig[];
  rewards: ResourceReward;
}

/**
 * Data-driven configuration for raid camp tiers
 * Mirrors DefenseConfiguration pattern for consistency
 */
export class CampConfiguration {
  /**
   * Camp tier configurations
   * Progressive difficulty and rewards based on distance from spawn
   */
  public static readonly TIER_CONFIGS: TierCampConfig[] = [
    // Starter: 100-200 blocks (Tutorial camps) - Balanced
    {
      tier: CampTier.Starter,
      variant: "balanced",
      defenders: [
        {
          entityType: "minecraftraids:camp_defender_zombie_villager",
          count: { min: 2, max: 3 },
          radius: 10,
          pattern: SpawnPattern.Circular,
          tierEvent: "minecraft:entity_spawned",
        },
      ],
      rewards: { emeralds: 15 },
    },

    // Tier 1: 500-1000 blocks - Balanced
    {
      tier: CampTier.Tier1,
      variant: "balanced",
      defenders: [
        {
          entityType: "minecraftraids:camp_defender_pillager",
          count: { min: 3, max: 5 },
          radius: 15,
          pattern: SpawnPattern.Circular,
          tierEvent: "minecraft:entity_spawned",
        },
      ],
      rewards: { emeralds: 30 },
    },

    // Tier 2: 1000-1500 blocks - Balanced
    {
      tier: CampTier.Tier2,
      variant: "balanced",
      defenders: [
        {
          entityType: "minecraftraids:camp_defender_pillager",
          count: { min: 4, max: 6 },
          radius: 20,
          pattern: SpawnPattern.Circular,
          tierEvent: "minecraft:entity_spawned",
        },
        {
          entityType: "minecraftraids:camp_defender_vindicator",
          count: { min: 2, max: 3 },
          radius: 15,
          pattern: SpawnPattern.Cardinal,
          tierEvent: "minecraft:entity_spawned",
        },
      ],
      rewards: { emeralds: 60 },
    },

    // Tier 3: 1500-2000 blocks - Balanced
    {
      tier: CampTier.Tier3,
      variant: "balanced",
      defenders: [
        {
          entityType: "minecraftraids:camp_defender_pillager",
          count: { min: 6, max: 8 },
          radius: 25,
          pattern: SpawnPattern.Circular,
          tierEvent: "minecraft:entity_spawned",
        },
        {
          entityType: "minecraftraids:camp_defender_vindicator",
          count: { min: 3, max: 4 },
          radius: 18,
          pattern: SpawnPattern.Circular,
          tierEvent: "minecraft:entity_spawned",
        },
        {
          entityType: "minecraftraids:camp_defender_iron_golem",
          count: { min: 1, max: 1 },
          radius: 12,
          pattern: SpawnPattern.Cardinal,
          tierEvent: "minecraft:entity_spawned",
        },
      ],
      rewards: { emeralds: 80 },
    },

    // Tier 4: 2000-2500 blocks - Balanced
    {
      tier: CampTier.Tier4,
      variant: "balanced",
      defenders: [
        {
          entityType: "minecraftraids:camp_defender_pillager",
          count: { min: 8, max: 10 },
          radius: 30,
          pattern: SpawnPattern.Circular,
          tierEvent: "minecraft:entity_spawned",
        },
        {
          entityType: "minecraftraids:camp_defender_vindicator",
          count: { min: 5, max: 6 },
          radius: 22,
          pattern: SpawnPattern.Circular,
          tierEvent: "minecraft:entity_spawned",
        },
        {
          entityType: "minecraftraids:camp_defender_iron_golem",
          count: { min: 2, max: 3 },
          radius: 15,
          pattern: SpawnPattern.Cardinal,
          tierEvent: "minecraft:entity_spawned",
        },
      ],
      rewards: { emeralds: 120 },
    },

    // Tier 5: 2500+ blocks - Balanced
    {
      tier: CampTier.Tier5,
      variant: "balanced",
      defenders: [
        {
          entityType: "minecraftraids:camp_defender_pillager",
          count: { min: 10, max: 12 },
          radius: 35,
          pattern: SpawnPattern.Circular,
          tierEvent: "minecraft:entity_spawned",
        },
        {
          entityType: "minecraftraids:camp_defender_vindicator",
          count: { min: 6, max: 8 },
          radius: 25,
          pattern: SpawnPattern.Circular,
          tierEvent: "minecraft:entity_spawned",
        },
        {
          entityType: "minecraftraids:camp_defender_iron_golem",
          count: { min: 3, max: 4 },
          radius: 18,
          pattern: SpawnPattern.Cardinal,
          tierEvent: "minecraft:entity_spawned",
        },
        {
          entityType: "minecraftraids:camp_defender_evoker",
          count: { min: 1, max: 2 },
          radius: 20,
          pattern: SpawnPattern.Custom,
          customPositions: [{ x: 0, z: 0 }], // Center of camp
          tierEvent: "minecraft:entity_spawned",
        },
        {
          entityType: "minecraftraids:camp_defender_ravager",
          count: { min: 1, max: 2 },
          radius: 22,
          pattern: SpawnPattern.Cardinal,
          tierEvent: "minecraft:entity_spawned",
        },
      ],
      rewards: { emeralds: 180 },
    },
  ];

  /**
   * Gets configuration for a specific tier (balanced variant)
   * @param tier - Camp tier to retrieve
   * @returns Tier configuration, or undefined if tier has no configuration
   */
  public static getConfigForTier(tier: CampTier): TierCampConfig | undefined {
    return this.TIER_CONFIGS.find(
      (config) => config.tier === tier && config.variant === "balanced"
    );
  }

  /**
   * Gets configuration for a specific tier with deterministic variant selection
   * Uses coordinate hashing to select variant based on camp position
   * @param tier - Camp tier
   * @param campId - Camp identifier (e.g., "camp_10_5" or "starter_camp_0")
   * @returns Tier configuration with deterministically selected variant
   */
  public static getConfigForTierWithVariant(
    tier: CampTier,
    campId: string
  ): TierCampConfig | undefined {
    // Extract coordinates from campId for hashing
    const match = campId.match(/camp_(-?\d+)_(-?\d+)/);

    // For non-grid camps (starter_camp_X), use simple hash
    const starterMatch = campId.match(/starter_camp_(\d+)/);

    let hash: number;
    if (match) {
      const gridX = parseInt(match[1], 10);
      const gridZ = parseInt(match[2], 10);
      hash = CoordinateHasher.hash(gridX, gridZ);
    } else if (starterMatch) {
      const index = parseInt(starterMatch[1], 10);
      hash = CoordinateHasher.hash(index, 0);
    } else {
      // Fallback to balanced variant for unknown camp ID format
      return this.TIER_CONFIGS.find(
        (config) => config.tier === tier && config.variant === "balanced"
      );
    }

    // Use hash to deterministically select variant (0, 1, or 2)
    const variantIndex = hash % 3;
    const variants: CampVariant[] = ["balanced", "archer", "melee"];
    const selectedVariant = variants[variantIndex];

    // Find config matching tier and variant (fallback to balanced if variant not found)
    const config = this.TIER_CONFIGS.find((c) => c.tier === tier && c.variant === selectedVariant);

    return config || this.TIER_CONFIGS.find((c) => c.tier === tier && c.variant === "balanced");
  }
}
