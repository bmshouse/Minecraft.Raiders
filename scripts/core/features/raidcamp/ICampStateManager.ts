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
 * Service for managing camp state (CRUD operations only)
 *
 * Single Responsibility: Camp state persistence
 * Note: Defender tracking moved to DefenderTracker
 * Note: Conquest tracking moved to ConquestTracker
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
   * Get all active camp IDs (camps with defenders spawned)
   * @returns Array of camp IDs
   */
  getActiveCamps(): string[];
}
