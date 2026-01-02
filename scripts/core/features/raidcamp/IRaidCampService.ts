/**
 * Main orchestrator service for the raid camp system
 */
export interface IRaidCampService {
  /**
   * Recover camp states on world load
   * Synchronizes state with actual entities in the world
   * Called once during initialization
   */
  recoverCampStates(): void;

  /**
   * Scan for nearby players and activate camps within range
   * Called periodically by RaidCampInitializer
   */
  scanForNearbyPlayers(): void;

  /**
   * Check all active camps for victories and grant rewards
   * Called periodically by RaidCampInitializer
   */
  checkCampVictories(): void;
}
