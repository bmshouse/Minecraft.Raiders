import { system } from "@minecraft/server";
import type { IInitializer } from "./IInitializer";
import type { IRaidCampService } from "../features/raidcamp/IRaidCampService";

/**
 * Initializer for the raid camp system
 * Sets up periodic scanning for player proximity and camp victories
 */
export class RaidCampInitializer implements IInitializer {
  constructor(private readonly raidCampService: IRaidCampService) {}

  /**
   * Initialize periodic scanning for raid camps
   */
  public initialize(): void {
    // Defer recovery until chunks are loaded (100 ticks = 5 seconds)
    system.runTimeout(() => {
      this.raidCampService.recoverCampStates();
    }, 100);

    // Start periodic scanning
    // Scan for nearby players and camps every 5 seconds (100 ticks)
    system.runInterval(() => {
      this.raidCampService.scanForNearbyPlayers();
    }, 100);

    // Check for camp victories every 2 seconds (40 ticks)
    system.runInterval(() => {
      this.raidCampService.checkCampVictories();
    }, 40);

    console.warn("[RaidCamp] Raid camp system initialized");
  }
}
