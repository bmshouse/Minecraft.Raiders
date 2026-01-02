import type { ResourceCost } from "../recruitment/UnitDefinitions";

/**
 * Utility for formatting resource costs in different formats.
 * Eliminates DRY violation between PlayerBookService and RecruitmentService.
 */
export class CostFormatter {
  /**
   * Format cost in abbreviated form (e.g., "10E, 5I, 3G")
   * Used in UI displays where space is limited.
   * @param cost - Resource cost to format
   * @returns Abbreviated cost string
   */
  public static formatAbbreviated(cost: ResourceCost): string {
    const parts: string[] = [];
    if (cost.emeralds > 0) parts.push(`${cost.emeralds}E`);
    if (cost.iron > 0) parts.push(`${cost.iron}I`);
    if (cost.gold > 0) parts.push(`${cost.gold}G`);
    return parts.join(", ");
  }

  /**
   * Format cost in verbose form (e.g., "10 emeralds, 5 iron, 3 gold")
   * Used in user-facing messages and error feedback.
   * @param cost - Resource cost to format
   * @returns Verbose cost string
   */
  public static formatVerbose(cost: ResourceCost): string {
    const parts: string[] = [];
    if (cost.emeralds > 0) parts.push(`${cost.emeralds} emeralds`);
    if (cost.iron > 0) parts.push(`${cost.iron} iron`);
    if (cost.gold > 0) parts.push(`${cost.gold} gold`);
    return parts.join(", ");
  }
}
