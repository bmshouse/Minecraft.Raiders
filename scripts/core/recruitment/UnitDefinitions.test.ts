import { describe, it, expect } from "vitest";
import { UnitDefinitions } from "./UnitDefinitions";

describe("UnitDefinitions", () => {
  describe("getAllUnits", () => {
    it("should return all 6 unit types", () => {
      const allUnits = UnitDefinitions.getAllUnits();
      expect(allUnits).toHaveLength(6);
    });

    it("should include all expected unit types", () => {
      const allUnits = UnitDefinitions.getAllUnits();
      const ids = allUnits.map((u) => u.id);
      expect(ids).toContain("wolf_guard");
      expect(ids).toContain("wolf_tank");
      expect(ids).toContain("wolf_dps");
      expect(ids).toContain("pillager");
      expect(ids).toContain("vindicator");
      expect(ids).toContain("iron_golem");
    });
  });

  describe("getUnitById", () => {
    it("should find wolf_guard unit", () => {
      const unit = UnitDefinitions.getUnitById("wolf_guard");
      expect(unit).toBeDefined();
      expect(unit?.id).toBe("wolf_guard");
      expect(unit?.displayName).toBe("Wolf (Guard)");
    });

    it("should find pillager unit", () => {
      const unit = UnitDefinitions.getUnitById("pillager");
      expect(unit).toBeDefined();
      expect(unit?.id).toBe("pillager");
      expect(unit?.displayName).toBe("Pillager");
    });

    it("should return undefined for non-existent unit", () => {
      const unit = UnitDefinitions.getUnitById("nonexistent");
      expect(unit).toBeUndefined();
    });
  });

  describe("unit costs", () => {
    it("wolf_guard should cost 5 emeralds", () => {
      const unit = UnitDefinitions.WOLF_GUARD;
      expect(unit.cost.emeralds).toBe(5);
      expect(unit.cost.iron).toBe(0);
      expect(unit.cost.gold).toBe(0);
    });

    it("wolf_tank should cost 8 emeralds", () => {
      const unit = UnitDefinitions.WOLF_TANK;
      expect(unit.cost.emeralds).toBe(8);
    });

    it("wolf_dps should cost 8 emeralds", () => {
      const unit = UnitDefinitions.WOLF_DPS;
      expect(unit.cost.emeralds).toBe(8);
    });

    it("pillager should cost 10 emeralds", () => {
      const unit = UnitDefinitions.PILLAGER;
      expect(unit.cost.emeralds).toBe(10);
    });

    it("vindicator should cost 12 emeralds", () => {
      const unit = UnitDefinitions.VINDICATOR;
      expect(unit.cost.emeralds).toBe(12);
    });

    it("iron_golem should cost 20 emeralds", () => {
      const unit = UnitDefinitions.IRON_GOLEM;
      expect(unit.cost.emeralds).toBe(20);
    });
  });

  describe("getSellPrice", () => {
    it("should return 50% of purchase cost for wolf_guard", () => {
      const sellPrice = UnitDefinitions.getSellPrice(UnitDefinitions.WOLF_GUARD);
      expect(sellPrice.emeralds).toBe(2); // 5 * 0.5 = 2.5, floored to 2
      expect(sellPrice.iron).toBe(0);
      expect(sellPrice.gold).toBe(0);
    });

    it("should return 50% of purchase cost for wolf_tank", () => {
      const sellPrice = UnitDefinitions.getSellPrice(UnitDefinitions.WOLF_TANK);
      expect(sellPrice.emeralds).toBe(4); // 8 * 0.5 = 4
    });

    it("should return 50% of purchase cost for pillager", () => {
      const sellPrice = UnitDefinitions.getSellPrice(UnitDefinitions.PILLAGER);
      expect(sellPrice.emeralds).toBe(5); // 10 * 0.5 = 5
    });

    it("should return 50% of purchase cost for iron_golem", () => {
      const sellPrice = UnitDefinitions.getSellPrice(UnitDefinitions.IRON_GOLEM);
      expect(sellPrice.emeralds).toBe(10); // 20 * 0.5 = 10
    });

    it("should handle iron and gold costs", () => {
      const customUnit = {
        id: "custom",
        displayName: "Custom Unit",
        entityId: "custom:entity",
        cost: {
          emeralds: 10,
          iron: 6,
          gold: 4,
        },
        description: "Test",
      };

      const sellPrice = UnitDefinitions.getSellPrice(customUnit);
      expect(sellPrice.emeralds).toBe(5); // 10 * 0.5 = 5
      expect(sellPrice.iron).toBe(3); // 6 * 0.5 = 3
      expect(sellPrice.gold).toBe(2); // 4 * 0.5 = 2
    });
  });

  describe("specialization events", () => {
    it("wolf units should have specialization events", () => {
      expect(UnitDefinitions.WOLF_GUARD.specializationEvent).toBe("minecraftraids:become_guard");
      expect(UnitDefinitions.WOLF_TANK.specializationEvent).toBe("minecraftraids:become_tank");
      expect(UnitDefinitions.WOLF_DPS.specializationEvent).toBe("minecraftraids:become_dps");
    });

    it("non-wolf units should not have specialization events", () => {
      expect(UnitDefinitions.PILLAGER.specializationEvent).toBeUndefined();
      expect(UnitDefinitions.VINDICATOR.specializationEvent).toBeUndefined();
      expect(UnitDefinitions.IRON_GOLEM.specializationEvent).toBeUndefined();
    });
  });

  describe("entity identifiers", () => {
    it("wolf units should all use raid_wolf entity", () => {
      expect(UnitDefinitions.WOLF_GUARD.entityId).toBe("minecraftraids:raid_wolf");
      expect(UnitDefinitions.WOLF_TANK.entityId).toBe("minecraftraids:raid_wolf");
      expect(UnitDefinitions.WOLF_DPS.entityId).toBe("minecraftraids:raid_wolf");
    });

    it("other units should use their specific entities", () => {
      expect(UnitDefinitions.PILLAGER.entityId).toBe("minecraftraids:raid_pillager");
      expect(UnitDefinitions.VINDICATOR.entityId).toBe("minecraftraids:raid_vindicator");
      expect(UnitDefinitions.IRON_GOLEM.entityId).toBe("minecraftraids:raid_iron_golem");
    });
  });

  describe("getByEntityIdAndHealth", () => {
    it("should identify wolf guard by 20 HP", () => {
      const unit = UnitDefinitions.getByEntityIdAndHealth("minecraftraids:raid_wolf", 20);
      expect(unit).toBe(UnitDefinitions.WOLF_GUARD);
      expect(unit?.displayName).toBe("Wolf (Guard)");
    });

    it("should identify wolf tank by 30 HP", () => {
      const unit = UnitDefinitions.getByEntityIdAndHealth("minecraftraids:raid_wolf", 30);
      expect(unit).toBe(UnitDefinitions.WOLF_TANK);
      expect(unit?.displayName).toBe("Wolf (Tank)");
    });

    it("should identify wolf DPS by 15 HP", () => {
      const unit = UnitDefinitions.getByEntityIdAndHealth("minecraftraids:raid_wolf", 15);
      expect(unit).toBe(UnitDefinitions.WOLF_DPS);
      expect(unit?.displayName).toBe("Wolf (DPS)");
    });

    it("should default to wolf guard for unknown HP values", () => {
      const unit = UnitDefinitions.getByEntityIdAndHealth("minecraftraids:raid_wolf", 999);
      expect(unit).toBe(UnitDefinitions.WOLF_GUARD);
    });

    it("should use normal lookup for non-wolf entities", () => {
      const pillager = UnitDefinitions.getByEntityIdAndHealth("minecraftraids:raid_pillager", 24);
      expect(pillager).toBe(UnitDefinitions.PILLAGER);

      const vindicator = UnitDefinitions.getByEntityIdAndHealth(
        "minecraftraids:raid_vindicator",
        24
      );
      expect(vindicator).toBe(UnitDefinitions.VINDICATOR);

      const ironGolem = UnitDefinitions.getByEntityIdAndHealth(
        "minecraftraids:raid_iron_golem",
        100
      );
      expect(ironGolem).toBe(UnitDefinitions.IRON_GOLEM);
    });
  });
});
