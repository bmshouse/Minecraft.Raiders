/**
 * Centralized utility for generating dynamic property keys.
 * Eliminates scattered key patterns across ResourceService, WolfLevelingService,
 * CampStateManager, and ResourceInitializer.
 *
 * All keys follow the pattern: minecraftraids:{category}_{identifier}_{suffix}
 */
export class DynamicPropertyKeys {
  // Resource keys
  private static readonly EMERALD_PREFIX = "minecraftraids:emeralds_";
  private static readonly IRON_PREFIX = "minecraftraids:iron_";
  private static readonly GOLD_PREFIX = "minecraftraids:gold_";

  // Wolf leveling keys
  private static readonly WOLF_KILL_PREFIX = "minecraftraids:wolf_";
  private static readonly WOLF_KILL_SUFFIX = "_kills";

  // Camp state keys
  private static readonly CAMP_STATE_PREFIX = "minecraftraids:camp_";
  private static readonly PLAYER_CONQUEST_PREFIX = "minecraftraids:player_";
  private static readonly ACTIVE_CAMPS_KEY = "minecraftraids:active_camps";

  // Player initialization keys
  private static readonly INITIALIZED_PREFIX = "minecraftraids:initialized_";

  /**
   * Get key for player's emerald count
   * @param playerName - Player name
   * @returns Dynamic property key
   */
  public static emeralds(playerName: string): string {
    return `${this.EMERALD_PREFIX}${playerName}`;
  }

  /**
   * Get key for player's iron count
   * @param playerName - Player name
   * @returns Dynamic property key
   */
  public static iron(playerName: string): string {
    return `${this.IRON_PREFIX}${playerName}`;
  }

  /**
   * Get key for player's gold count
   * @param playerName - Player name
   * @returns Dynamic property key
   */
  public static gold(playerName: string): string {
    return `${this.GOLD_PREFIX}${playerName}`;
  }

  /**
   * Get key for wolf's kill count
   * @param wolfId - Wolf entity ID
   * @returns Dynamic property key
   */
  public static wolfKillCount(wolfId: string): string {
    return `${this.WOLF_KILL_PREFIX}${wolfId}${this.WOLF_KILL_SUFFIX}`;
  }

  /**
   * Get key for camp state
   * @param campId - Camp identifier
   * @returns Dynamic property key
   */
  public static campState(campId: string): string {
    return `${this.CAMP_STATE_PREFIX}${campId}_state`;
  }

  /**
   * Get key for player's conquest tracking
   * @param playerId - Player ID
   * @returns Dynamic property key
   */
  public static playerConquests(playerId: string): string {
    return `${this.PLAYER_CONQUEST_PREFIX}${playerId}_conquests`;
  }

  /**
   * Get key for active camps list
   * @returns Dynamic property key
   */
  public static activeCamps(): string {
    return this.ACTIVE_CAMPS_KEY;
  }

  /**
   * Get key for tracking if player has been initialized
   * @param playerName - Player name
   * @returns Dynamic property key
   */
  public static playerInitialized(playerName: string): string {
    return `${this.INITIALIZED_PREFIX}${playerName}`;
  }

  // Unit pocket keys
  private static readonly POCKETED_UNITS_PREFIX = "minecraftraids:pocketed_";

  /**
   * Get key for player's pocketed units data
   * @param playerName - Player name
   * @returns Dynamic property key
   */
  public static pocketedUnits(playerName: string): string {
    return `${this.POCKETED_UNITS_PREFIX}${playerName}`;
  }
}
