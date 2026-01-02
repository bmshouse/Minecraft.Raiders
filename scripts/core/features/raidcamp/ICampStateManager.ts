/**
 * Represents the current state of a camp
 */
export interface CampState {
  campId: string;
  isActive: boolean; // Are defenders spawned?
  activeDefenders: string[]; // Entity IDs of living defenders
  beaconBuilt: boolean; // Has beacon been constructed?
  claimerPlayerId?: string; // Player ID who first claimed the camp (when it activated)
}

/**
 * Service for managing camp state and per-player conquest tracking
 */
export interface ICampStateManager {
  /**
   * Get the current state of a camp
   * @param campId - Camp identifier
   * @returns Camp state (or default if not found)
   */
  getCampState(campId: string): CampState;

  /**
   * Save camp state to dynamic properties
   * @param state - Camp state to save
   */
  saveCampState(state: CampState): void;

  /**
   * Check if any defenders are still alive in a camp
   * Validates entities still exist and updates state
   * @param campId - Camp identifier
   * @returns True if at least one defender is alive
   */
  isDefenderAlive(campId: string): boolean;

  /**
   * Record that a player has conquered a camp
   * @param playerId - Player identifier
   * @param campId - Camp identifier
   */
  recordConquest(playerId: string, campId: string): void;

  /**
   * Check if a player can conquer a camp (not on cooldown)
   * @param playerId - Player identifier
   * @param campId - Camp identifier
   * @returns True if cooldown has expired or never conquered
   */
  canConquer(playerId: string, campId: string): boolean;

  /**
   * Get all active camp IDs (camps with defenders spawned)
   * @returns Array of camp IDs
   */
  getActiveCamps(): string[];
}
