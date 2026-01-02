import { UnitConstants } from "./UnitConstants";

/**
 * Resource cost for a unit.
 */
export interface ResourceCost {
  emeralds: number;
  iron: number;
  gold: number;
}

/**
 * Definition of a recruitable unit type.
 */
export interface UnitDefinition {
  id: string;
  displayName: string;
  entityId: string;
  cost: ResourceCost;
  specializationEvent?: string; // Optional event to trigger after spawning (for wolf specializations)
  description: string;
}

/**
 * All available unit types that players can recruit.
 */
export class UnitDefinitions {
  /**
   * Wolf (Guard specialization) - Balanced stats.
   */
  static readonly WOLF_GUARD: UnitDefinition = {
    id: "wolf_guard",
    displayName: "Wolf (Guard)",
    entityId: "minecraftraids:raid_wolf",
    specializationEvent: "minecraftraids:become_guard",
    cost: {
      emeralds: 5,
      iron: 0,
      gold: 0,
    },
    description: "Balanced wolf - 20 HP, 4 damage",
  };

  /**
   * Wolf (Tank specialization) - High health, low damage.
   */
  static readonly WOLF_TANK: UnitDefinition = {
    id: "wolf_tank",
    displayName: "Wolf (Tank)",
    entityId: "minecraftraids:raid_wolf",
    specializationEvent: "minecraftraids:become_tank",
    cost: {
      emeralds: 8,
      iron: 0,
      gold: 0,
    },
    description: "Tank wolf - 30 HP, 2 damage",
  };

  /**
   * Wolf (DPS specialization) - High damage, low health.
   */
  static readonly WOLF_DPS: UnitDefinition = {
    id: "wolf_dps",
    displayName: "Wolf (DPS)",
    entityId: "minecraftraids:raid_wolf",
    specializationEvent: "minecraftraids:become_dps",
    cost: {
      emeralds: 8,
      iron: 0,
      gold: 0,
    },
    description: "DPS wolf - 15 HP, 8 damage",
  };

  /**
   * Pillager - Ranged crossbow unit.
   */
  static readonly PILLAGER: UnitDefinition = {
    id: "pillager",
    displayName: "Pillager",
    entityId: "minecraftraids:raid_pillager",
    cost: {
      emeralds: 10,
      iron: 0,
      gold: 0,
    },
    description: "Ranged crossbow unit - 24 HP, 5 damage",
  };

  /**
   * Vindicator - Melee axe unit with high damage.
   */
  static readonly VINDICATOR: UnitDefinition = {
    id: "vindicator",
    displayName: "Vindicator",
    entityId: "minecraftraids:raid_vindicator",
    cost: {
      emeralds: 12,
      iron: 0,
      gold: 0,
    },
    description: "Melee DPS unit - 24 HP, 8 damage",
  };

  /**
   * Iron Golem - High health tank unit.
   */
  static readonly IRON_GOLEM: UnitDefinition = {
    id: "iron_golem",
    displayName: "Iron Golem",
    entityId: "minecraftraids:raid_iron_golem",
    cost: {
      emeralds: 20,
      iron: 0,
      gold: 0,
    },
    description: "Tank unit - 100 HP, 15 damage",
  };

  /**
   * Get all unit definitions as an array.
   */
  static getAllUnits(): UnitDefinition[] {
    return [
      UnitDefinitions.WOLF_GUARD,
      UnitDefinitions.WOLF_TANK,
      UnitDefinitions.WOLF_DPS,
      UnitDefinitions.PILLAGER,
      UnitDefinitions.VINDICATOR,
      UnitDefinitions.IRON_GOLEM,
    ];
  }

  /**
   * Get a unit definition by ID.
   */
  static getUnitById(id: string): UnitDefinition | undefined {
    return UnitDefinitions.getAllUnits().find((unit) => unit.id === id);
  }

  /**
   * Find unit definition by entity ID.
   * @param entityId - The entity type identifier (e.g., "minecraftraids:raid_wolf")
   * @returns Unit definition or undefined if not found
   */
  static getByEntityId(entityId: string): UnitDefinition | undefined {
    return UnitDefinitions.getAllUnits().find((unit) => unit.entityId === entityId);
  }

  /**
   * Calculate the sell price for a unit (50% of purchase cost).
   */
  static getSellPrice(unit: UnitDefinition): ResourceCost {
    return {
      emeralds: Math.floor(unit.cost.emeralds * UnitConstants.SELL_PRICE_MULTIPLIER),
      iron: Math.floor(unit.cost.iron * UnitConstants.SELL_PRICE_MULTIPLIER),
      gold: Math.floor(unit.cost.gold * UnitConstants.SELL_PRICE_MULTIPLIER),
    };
  }

  /**
   * Identify wolf specialization by checking max health.
   * Wolf specializations share the same entityId but have unique max health values:
   * - Guard: 20 HP
   * - Tank: 30 HP
   * - DPS: 15 HP
   *
   * @param entityId - The entity type identifier
   * @param maxHealth - The entity's max health value
   * @returns The correct wolf unit definition or the first matching non-wolf unit
   */
  static getByEntityIdAndHealth(entityId: string, maxHealth: number): UnitDefinition | undefined {
    // Special case for wolves - identify by max health
    if (entityId === "minecraftraids:raid_wolf") {
      if (maxHealth === 30) {
        return UnitDefinitions.WOLF_TANK;
      } else if (maxHealth === 15) {
        return UnitDefinitions.WOLF_DPS;
      } else {
        // Default to guard (20 HP or unknown)
        return UnitDefinitions.WOLF_GUARD;
      }
    }

    // For non-wolves, use normal entity ID lookup
    return UnitDefinitions.getByEntityId(entityId);
  }
}
