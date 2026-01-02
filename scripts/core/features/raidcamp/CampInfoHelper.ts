import { CampTier } from "./ICampLocationGenerator";

/**
 * Utility for camp display information.
 * Moves camp tier display logic out of PlayerBookService (violates SRP).
 */
export class CampInfoHelper {
  /**
   * Get the i18n message key for a camp tier.
   * Returns the key that should be used with MessageProvider.getMessage().
   *
   * @param tier - Camp tier
   * @returns Message key for the tier (e.g., "mc.raiders.camp.tier1")
   */
  public static getTierKey(tier: CampTier): string {
    switch (tier) {
      case CampTier.Starter:
        return "mc.raiders.camp.starter";
      case CampTier.Tier1:
        return "mc.raiders.camp.tier1";
      case CampTier.Tier2:
        return "mc.raiders.camp.tier2";
      case CampTier.Tier3:
        return "mc.raiders.camp.tier3";
      case CampTier.Tier4:
        return "mc.raiders.camp.tier4";
      case CampTier.Tier5:
        return "mc.raiders.camp.tier5";
      default:
        return "mc.raiders.camp.unknown";
    }
  }
}
