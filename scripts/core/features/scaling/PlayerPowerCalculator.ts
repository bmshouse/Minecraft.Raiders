import {
  Player,
  EntityComponentTypes,
  EntityEquippableComponent,
  EquipmentSlot,
} from "@minecraft/server";
import type { IUnitPocketService } from "../../recruitment/IUnitPocketService";
import type { IPlayerPowerCalculator, PlayerPowerLevel } from "./IPlayerPowerCalculator";

export class PlayerPowerCalculator implements IPlayerPowerCalculator {
  // Equipment scoring constants
  private readonly ARMOR_SCORES = {
    leather: 0.2,
    chainmail: 0.4,
    iron: 0.6,
    diamond: 0.8,
    netherite: 1.0,
  };

  private readonly WEAPON_SCORES = {
    wood: 0.2,
    stone: 0.3,
    iron: 0.5,
    diamond: 0.8,
    netherite: 1.0,
  };

  // Party size thresholds
  private readonly MAX_PARTY_SIZE = 20; // Cap for scoring

  constructor(private readonly unitPocketService: IUnitPocketService) {}

  /**
   * Calculate player's power level based on equipment and raid party
   */
  public calculatePowerLevel(player: Player): PlayerPowerLevel {
    const equipmentScore = this.calculateEquipmentScore(player);
    const partyScore = this.calculatePartyScore(player);

    // Weighted average: 60% equipment, 40% party
    const totalScore = equipmentScore * 0.6 + partyScore * 0.4;

    return {
      equipmentScore,
      partyScore,
      totalScore,
      tier: this.getTierFromScore(totalScore),
    };
  }

  /**
   * Calculate score from player's equipment (armor + weapon)
   * Returns 0.0 to 1.0
   */
  private calculateEquipmentScore(player: Player): number {
    const equippable = player.getComponent(
      EntityComponentTypes.Equippable
    ) as EntityEquippableComponent;
    if (!equippable) return 0;

    // Check all armor slots
    const armorSlots = [
      EquipmentSlot.Head,
      EquipmentSlot.Chest,
      EquipmentSlot.Legs,
      EquipmentSlot.Feet,
    ];

    let armorScore = 0;
    let armorCount = 0;

    for (const slot of armorSlots) {
      const item = equippable.getEquipment(slot);
      if (item) {
        armorScore += this.getArmorScore(item.typeId);
        armorCount++;
      }
    }

    // Average armor score (0 if no armor)
    const avgArmorScore = armorCount > 0 ? armorScore / 4 : 0;

    // Check weapon (mainhand)
    const weapon = equippable.getEquipment(EquipmentSlot.Mainhand);
    const weaponScore = weapon ? this.getWeaponScore(weapon.typeId) : 0;

    // Enchantment bonus (if enchanted, add 0.2)
    const enchantmentBonus = this.hasEnchantments(player) ? 0.2 : 0;

    // Combine: 50% armor, 40% weapon, 10% enchantments
    return Math.min(1.0, avgArmorScore * 0.5 + weaponScore * 0.4 + enchantmentBonus);
  }

  /**
   * Get armor score from item ID
   */
  private getArmorScore(itemId: string): number {
    if (itemId.includes("netherite")) return this.ARMOR_SCORES.netherite;
    if (itemId.includes("diamond")) return this.ARMOR_SCORES.diamond;
    if (itemId.includes("iron")) return this.ARMOR_SCORES.iron;
    if (itemId.includes("chainmail")) return this.ARMOR_SCORES.chainmail;
    if (itemId.includes("leather")) return this.ARMOR_SCORES.leather;
    return 0;
  }

  /**
   * Get weapon score from item ID
   */
  private getWeaponScore(itemId: string): number {
    if (!itemId.includes("sword") && !itemId.includes("axe")) return 0.1; // Not a weapon

    if (itemId.includes("netherite")) return this.WEAPON_SCORES.netherite;
    if (itemId.includes("diamond")) return this.WEAPON_SCORES.diamond;
    if (itemId.includes("iron")) return this.WEAPON_SCORES.iron;
    if (itemId.includes("stone")) return this.WEAPON_SCORES.stone;
    if (itemId.includes("wooden")) return this.WEAPON_SCORES.wood;
    return 0.1;
  }

  /**
   * Check if player has enchanted equipment
   */
  private hasEnchantments(player: Player): boolean {
    const equippable = player.getComponent(
      EntityComponentTypes.Equippable
    ) as EntityEquippableComponent;
    if (!equippable) return false;

    const slots = [
      EquipmentSlot.Head,
      EquipmentSlot.Chest,
      EquipmentSlot.Legs,
      EquipmentSlot.Feet,
      EquipmentSlot.Mainhand,
    ];

    for (const slot of slots) {
      const item = equippable.getEquipment(slot);
      if (item?.hasComponent("minecraft:enchantments")) {
        return true;
      }
    }

    return false;
  }

  /**
   * Calculate score from raid party size
   * Returns 0.0 to 1.0
   */
  private calculatePartyScore(player: Player): number {
    const activeUnits = this.unitPocketService.getActiveUnits(player);
    const pocketedUnits = this.unitPocketService.getPocketedUnits(player);
    const totalUnits = activeUnits.length + pocketedUnits.length;

    // Scale linearly up to MAX_PARTY_SIZE
    return Math.min(1.0, totalUnits / this.MAX_PARTY_SIZE);
  }

  /**
   * Classify power level into tiers
   */
  private getTierFromScore(score: number): "beginner" | "intermediate" | "advanced" | "expert" {
    if (score < 0.25) return "beginner";
    if (score < 0.5) return "intermediate";
    if (score < 0.75) return "advanced";
    return "expert";
  }
}
