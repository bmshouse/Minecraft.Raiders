import { describe, it, expect } from "vitest";
import { CampConfiguration } from "./CampConfiguration";
import { CampTier } from "./ICampLocationGenerator";
import { SpawnPattern } from "../../spawning/SpawningTypes";

describe("CampConfiguration", () => {
  describe("getConfigForTier", () => {
    it("should return config for Tier 1", () => {
      const config = CampConfiguration.getConfigForTier(CampTier.Tier1);

      expect(config).toBeDefined();
      expect(config?.tier).toBe(CampTier.Tier1);
      expect(config?.defenders.length).toBeGreaterThan(0);
      expect(config?.rewards).toBeDefined();
    });

    it("should return config for Tier 2", () => {
      const config = CampConfiguration.getConfigForTier(CampTier.Tier2);

      expect(config).toBeDefined();
      expect(config?.tier).toBe(CampTier.Tier2);
    });

    it("should return config for Tier 3", () => {
      const config = CampConfiguration.getConfigForTier(CampTier.Tier3);

      expect(config).toBeDefined();
      expect(config?.tier).toBe(CampTier.Tier3);
    });

    it("should return config for Tier 4", () => {
      const config = CampConfiguration.getConfigForTier(CampTier.Tier4);

      expect(config).toBeDefined();
      expect(config?.tier).toBe(CampTier.Tier4);
    });

    it("should return config for Tier 5", () => {
      const config = CampConfiguration.getConfigForTier(CampTier.Tier5);

      expect(config).toBeDefined();
      expect(config?.tier).toBe(CampTier.Tier5);
    });

    it("should return undefined for Tier 0 (None)", () => {
      const config = CampConfiguration.getConfigForTier(CampTier.None);

      expect(config).toBeUndefined();
    });

    it("should return undefined for invalid tier", () => {
      const config = CampConfiguration.getConfigForTier(999 as CampTier);

      expect(config).toBeUndefined();
    });
  });

  describe("Progressive Difficulty", () => {
    it("should have increasing defender counts across tiers", () => {
      const tier1 = CampConfiguration.getConfigForTier(CampTier.Tier1)!;
      const tier2 = CampConfiguration.getConfigForTier(CampTier.Tier2)!;
      const tier3 = CampConfiguration.getConfigForTier(CampTier.Tier3)!;
      const tier4 = CampConfiguration.getConfigForTier(CampTier.Tier4)!;
      const tier5 = CampConfiguration.getConfigForTier(CampTier.Tier5)!;

      // Count total max defenders
      const countDefenders = (config: typeof tier1) =>
        config.defenders.reduce((sum, d) => sum + d.count.max, 0);

      const tier1Count = countDefenders(tier1);
      const tier2Count = countDefenders(tier2);
      const tier3Count = countDefenders(tier3);
      const tier4Count = countDefenders(tier4);
      const tier5Count = countDefenders(tier5);

      expect(tier2Count).toBeGreaterThan(tier1Count);
      expect(tier3Count).toBeGreaterThan(tier2Count);
      expect(tier4Count).toBeGreaterThan(tier3Count);
      expect(tier5Count).toBeGreaterThan(tier4Count);
    });

    it("should have increasing rewards across tiers", () => {
      const tier1 = CampConfiguration.getConfigForTier(CampTier.Tier1)!;
      const tier2 = CampConfiguration.getConfigForTier(CampTier.Tier2)!;
      const tier3 = CampConfiguration.getConfigForTier(CampTier.Tier3)!;
      const tier4 = CampConfiguration.getConfigForTier(CampTier.Tier4)!;
      const tier5 = CampConfiguration.getConfigForTier(CampTier.Tier5)!;

      // Emerald rewards should increase progressively
      expect(tier2.rewards.emeralds).toBeGreaterThan(tier1.rewards.emeralds);
      expect(tier3.rewards.emeralds).toBeGreaterThan(tier2.rewards.emeralds);
      expect(tier4.rewards.emeralds).toBeGreaterThan(tier3.rewards.emeralds);
      expect(tier5.rewards.emeralds).toBeGreaterThan(tier4.rewards.emeralds);
    });
  });

  describe("Defender Configuration", () => {
    it("should have valid entity types for all tiers", () => {
      const allConfigs = [
        CampConfiguration.getConfigForTier(CampTier.Tier1)!,
        CampConfiguration.getConfigForTier(CampTier.Tier2)!,
        CampConfiguration.getConfigForTier(CampTier.Tier3)!,
        CampConfiguration.getConfigForTier(CampTier.Tier4)!,
        CampConfiguration.getConfigForTier(CampTier.Tier5)!,
      ];

      for (const config of allConfigs) {
        for (const defender of config.defenders) {
          expect(defender.entityType).toBeTruthy();
          expect(defender.entityType).toMatch(/^minecraftraids:camp_defender_/);
        }
      }
    });

    it("should have valid spawn patterns", () => {
      const allConfigs = [
        CampConfiguration.getConfigForTier(CampTier.Tier1)!,
        CampConfiguration.getConfigForTier(CampTier.Tier2)!,
        CampConfiguration.getConfigForTier(CampTier.Tier3)!,
        CampConfiguration.getConfigForTier(CampTier.Tier4)!,
        CampConfiguration.getConfigForTier(CampTier.Tier5)!,
      ];

      const validPatterns = [
        SpawnPattern.Circular,
        SpawnPattern.Cardinal,
        SpawnPattern.Diagonal,
        SpawnPattern.Custom,
      ];

      for (const config of allConfigs) {
        for (const defender of config.defenders) {
          expect(validPatterns).toContain(defender.pattern);
        }
      }
    });

    it("should have positive count ranges", () => {
      const allConfigs = [
        CampConfiguration.getConfigForTier(CampTier.Tier1)!,
        CampConfiguration.getConfigForTier(CampTier.Tier2)!,
        CampConfiguration.getConfigForTier(CampTier.Tier3)!,
        CampConfiguration.getConfigForTier(CampTier.Tier4)!,
        CampConfiguration.getConfigForTier(CampTier.Tier5)!,
      ];

      for (const config of allConfigs) {
        for (const defender of config.defenders) {
          expect(defender.count.min).toBeGreaterThan(0);
          expect(defender.count.max).toBeGreaterThanOrEqual(defender.count.min);
        }
      }
    });

    it("should have positive spawn radius", () => {
      const allConfigs = [
        CampConfiguration.getConfigForTier(CampTier.Tier1)!,
        CampConfiguration.getConfigForTier(CampTier.Tier2)!,
        CampConfiguration.getConfigForTier(CampTier.Tier3)!,
        CampConfiguration.getConfigForTier(CampTier.Tier4)!,
        CampConfiguration.getConfigForTier(CampTier.Tier5)!,
      ];

      for (const config of allConfigs) {
        for (const defender of config.defenders) {
          expect(defender.radius).toBeGreaterThan(0);
        }
      }
    });
  });

  describe("Reward Configuration", () => {
    it("should have non-negative rewards for all tiers", () => {
      const allConfigs = [
        CampConfiguration.getConfigForTier(CampTier.Tier1)!,
        CampConfiguration.getConfigForTier(CampTier.Tier2)!,
        CampConfiguration.getConfigForTier(CampTier.Tier3)!,
        CampConfiguration.getConfigForTier(CampTier.Tier4)!,
        CampConfiguration.getConfigForTier(CampTier.Tier5)!,
      ];

      for (const config of allConfigs) {
        expect(config.rewards.emeralds).toBeGreaterThanOrEqual(0);
      }
    });

    it("should have at least one non-zero reward per tier", () => {
      const allConfigs = [
        CampConfiguration.getConfigForTier(CampTier.Tier1)!,
        CampConfiguration.getConfigForTier(CampTier.Tier2)!,
        CampConfiguration.getConfigForTier(CampTier.Tier3)!,
        CampConfiguration.getConfigForTier(CampTier.Tier4)!,
        CampConfiguration.getConfigForTier(CampTier.Tier5)!,
      ];

      for (const config of allConfigs) {
        expect(config.rewards.emeralds).toBeGreaterThan(0);
      }
    });
  });

  describe("Tier 5 (Highest Difficulty)", () => {
    it("should include evokers (elite enemy)", () => {
      const tier5 = CampConfiguration.getConfigForTier(CampTier.Tier5)!;

      const hasEvoker = tier5.defenders.some((d) => d.entityType.includes("evoker"));
      expect(hasEvoker).toBe(true);
    });

    it("should have highest total reward", () => {
      const tier5 = CampConfiguration.getConfigForTier(CampTier.Tier5)!;
      const tier4 = CampConfiguration.getConfigForTier(CampTier.Tier4)!;

      expect(tier5.rewards.emeralds).toBeGreaterThan(tier4.rewards.emeralds);
    });
  });

  describe("New Defender Types", () => {
    it("Starter tier should have zombie_villager defenders", () => {
      const config = CampConfiguration.getConfigForTier(CampTier.Starter);
      expect(config).toBeDefined();
      expect(config!.defenders.length).toBe(1);
      expect(config!.defenders[0].entityType).toBe("minecraftraids:camp_defender_zombie_villager");
      expect(config!.defenders[0].count.min).toBe(2);
      expect(config!.defenders[0].count.max).toBe(3);
      expect(config!.defenders[0].pattern).toBe(SpawnPattern.Circular);
    });

    it("Tier 5 should have ravager defenders", () => {
      const config = CampConfiguration.getConfigForTier(CampTier.Tier5);
      const ravagerDefender = config!.defenders.find(
        (d) => d.entityType === "minecraftraids:camp_defender_ravager"
      );
      expect(ravagerDefender).toBeDefined();
      expect(ravagerDefender!.count.min).toBe(1);
      expect(ravagerDefender!.count.max).toBe(2);
      expect(ravagerDefender!.pattern).toBe(SpawnPattern.Cardinal);
    });

    it("Starter tier should NOT have pillagers", () => {
      const config = CampConfiguration.getConfigForTier(CampTier.Starter);
      const hasPillager = config!.defenders.some((d) => d.entityType.includes("pillager"));
      expect(hasPillager).toBe(false);
    });
  });
});
