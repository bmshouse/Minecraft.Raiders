import { world, type Player } from "@minecraft/server";
import type { IRaidCampService } from "./IRaidCampService";
import type { ICampLocationGenerator } from "./ICampLocationGenerator";
import type { ICampStateManager } from "./ICampStateManager";
import type { ICampActivationService } from "./ICampActivationService";
import type { ICampRewardService } from "./ICampRewardService";
import type { CampLocation } from "./ICampLocationGenerator";
import { DistanceUtils } from "../../utils/DistanceUtils";
import { CoordinateHasher } from "../../utils/CoordinateHasher";
import { ACTIVATION_RADIUS, SCAN_CHUNK_RADIUS, CAMP_GRID_SIZE } from "./RaidCampConstants";

/**
 * Main orchestrator for the raid camp system
 * Coordinates player proximity detection, camp activation, and victory checks
 */
export class RaidCampService implements IRaidCampService {
  private readonly campCache = new Map<string, CampLocation>(); // Cache for discovered camps
  private readonly scannedGridCells = new Set<string>(); // Track which grid cells we've scanned
  private starterCampsLoaded = false; // Track if starter camps have been loaded

  constructor(
    private readonly locationGenerator: ICampLocationGenerator,
    private readonly stateManager: ICampStateManager,
    private readonly activationService: ICampActivationService,
    private readonly rewardService: ICampRewardService
  ) {}

  /**
   * Recover camp states on world load
   * Synchronizes state with actual entities in the world
   * Fixes orphaned defenders and inconsistent states
   */
  public recoverCampStates(): void {
    const activeCamps = this.stateManager.getActiveCamps();
    const dimension = world.getDimension("overworld");

    console.warn(`[RaidCamp] World load recovery: checking ${activeCamps.length} active camps`);

    for (const campId of activeCamps) {
      const state = this.stateManager.getCampState(campId);

      // Query for ANY defenders with camp tag (more reliable than individual IDs)
      const campDefenders = dimension.getEntities({
        tags: [`camp_${campId}`],
      });

      if (campDefenders.length === 0) {
        // Camp marked active but defenders not found (chunk may not be loaded)
        console.warn(
          `[RaidCamp] Recovery: Camp ${campId} marked active but no defenders found ` +
            `(chunk may not be loaded, letting normal logic handle it)`
        );
        // DON'T deactivate - let normal proximity/victory checks handle it
        continue; // Skip to next camp
      } else {
        // Defenders found - sync state with reality
        console.warn(
          `[RaidCamp] Recovery: Camp ${campId} has ${campDefenders.length} defenders, syncing state`
        );

        // Rebuild activeDefenders array from actual entities
        state.activeDefenders = campDefenders.map((e) => e.id);

        // Re-tag entities to ensure all tags are present
        for (const entity of campDefenders) {
          if (!entity.hasTag(`camp_${campId}`)) {
            entity.addTag(`camp_${campId}`);
          }
          if (!entity.hasTag("camp_defender")) {
            entity.addTag("camp_defender");
          }
          if (!entity.hasTag(`defender_id_${entity.id}`)) {
            entity.addTag(`defender_id_${entity.id}`);
          }
        }

        this.stateManager.saveCampState(state);
      }
    }
  }

  /**
   * Scan for nearby players and activate camps within range
   * Uses caching to avoid recalculating camp locations every tick
   */
  public scanForNearbyPlayers(): void {
    const players = world.getAllPlayers();

    for (const player of players) {
      // Load starter camps once on first scan
      if (!this.starterCampsLoaded) {
        const starterCamps = this.locationGenerator.getStarterCamps();
        for (const camp of starterCamps) {
          this.campCache.set(camp.campId, camp);
        }
        this.starterCampsLoaded = true;
      }

      // Determine which grid cells are near this player
      const searchRadius = SCAN_CHUNK_RADIUS * 16; // 10 chunks = 160 blocks
      const minGridX = Math.floor((player.location.x - searchRadius) / CAMP_GRID_SIZE);
      const maxGridX = Math.floor((player.location.x + searchRadius) / CAMP_GRID_SIZE);
      const minGridZ = Math.floor((player.location.z - searchRadius) / CAMP_GRID_SIZE);
      const maxGridZ = Math.floor((player.location.z + searchRadius) / CAMP_GRID_SIZE);

      // Generate camps for any grid cells we haven't scanned yet
      for (let gridX = minGridX; gridX <= maxGridX; gridX++) {
        for (let gridZ = minGridZ; gridZ <= maxGridZ; gridZ++) {
          const gridKey = `${gridX},${gridZ}`;

          if (!this.scannedGridCells.has(gridKey)) {
            // Generate camp for this grid cell
            const camp = this.locationGenerator.getCampForGridCell(gridX, gridZ);

            // Cache the camp if valid
            if (camp) {
              this.campCache.set(camp.campId, camp);
            }

            this.scannedGridCells.add(gridKey);
          }
        }
      }

      // Check all cached camps within activation range
      for (const camp of this.campCache.values()) {
        const distance = DistanceUtils.calculateHorizontalDistance(player.location, camp.position);

        if (distance <= ACTIVATION_RADIUS) {
          this.handlePlayerProximity(player, camp).catch((error) => {
            console.error(`[RaidCamp] Error handling player proximity:`, error);
          });
        }
      }
    }
  }

  /**
   * Check all active camps for victories and grant rewards
   */
  public checkCampVictories(): void {
    const activeCamps = this.stateManager.getActiveCamps();

    for (const campId of activeCamps) {
      const isVictory = this.rewardService.checkVictory(campId);

      if (isVictory) {
        const camp = this.getCampById(campId);
        if (!camp) continue;

        const state = this.stateManager.getCampState(campId);
        console.log(`Camp state: ${state}`);

        // Find nearby players to award
        const nearbyPlayers = world.getDimension("overworld").getPlayers({
          location: camp.position,
          maxDistance: ACTIVATION_RADIUS,
        });

        if (nearbyPlayers.length > 0) {
          let rewardPlayer = nearbyPlayers[0]; // Default to closest

          // Check if original claimer is still present
          if (state.claimerPlayerId) {
            const claimer = nearbyPlayers.find((p) => p.id === state.claimerPlayerId);
            if (claimer) {
              // Claimer stayed - reward them (loyalty rewarded)
              rewardPlayer = claimer;
              console.warn(`[RaidCamp] Camp ${campId} - rewarding original claimer`);
            } else {
              // Claimer left - auto-reclaim to whoever stayed
              console.warn(
                `[RaidCamp] Camp ${campId} - claimer left, auto-reclaim to ${rewardPlayer.name}`
              );
            }
          }

          // Grant rewards
          this.rewardService.grantRewards(rewardPlayer, camp);

          // Deactivate camp
          state.isActive = false;
          state.activeDefenders = [];
          state.claimerPlayerId = undefined; // Clear claimer after victory
          this.stateManager.saveCampState(state);
        } else {
          // No one present at victory - no rewards (rare edge case)
          console.warn(`[RaidCamp] Camp ${campId} - victory but no players present, no rewards`);

          // Still deactivate camp
          state.isActive = false;
          state.activeDefenders = [];
          state.claimerPlayerId = undefined;
          this.stateManager.saveCampState(state);
        }
      }
    }
  }

  /**
   * Handle player approaching a camp
   */
  private async handlePlayerProximity(player: Player, camp: CampLocation): Promise<void> {
    const state = this.stateManager.getCampState(camp.campId);

    // Defensive state validation
    // If state says active but no defenders exist, fix the inconsistency
    if (state.isActive && state.activeDefenders.length === 0) {
      console.warn(
        `[RaidCamp] Camp ${camp.campId} - state inconsistency: isActive=true but no defenders, correcting`
      );
      state.isActive = false;
      this.stateManager.saveCampState(state);
    }

    // If beacon built but defenders still exist, don't spawn more
    if (state.beaconBuilt && this.stateManager.isDefenderAlive(camp.campId)) {
      console.warn(
        `[RaidCamp] Camp ${camp.campId} - beacon exists with living defenders, maintaining active state`
      );

      // Ensure isActive flag matches reality
      if (!state.isActive) {
        state.isActive = true;
        this.stateManager.saveCampState(state);
      }
      return; // Don't spawn more defenders
    }

    // Case 1: Camp already active (defenders alive)
    if (state.isActive && this.stateManager.isDefenderAlive(camp.campId)) {
      return; // Nothing to do
    }

    // Case 1.5: Camp active but defenders dead - waiting for victory detection
    // Do NOT reset yet, let checkCampVictories() handle it
    if (state.isActive && !this.stateManager.isDefenderAlive(camp.campId)) {
      return; // Victory detection will handle deactivation and rewards
    }

    // Case 2: Camp conquered (inactive), check if this player can re-conquer
    if (!state.isActive && state.activeDefenders.length === 0 && state.beaconBuilt) {
      // Check if ANY new player (who hasn't conquered) is nearby
      const nearbyPlayers = world.getDimension("overworld").getPlayers({
        location: camp.position,
        maxDistance: ACTIVATION_RADIUS,
      });

      const hasNewPlayer = this.hasUnconqueredPlayer(camp.campId, nearbyPlayers);

      if (hasNewPlayer) {
        // Reset camp for new player
        await this.resetCamp(camp);
      } else {
        // All nearby players have conquered, check cooldown
        if (!this.stateManager.canConquer(player.id, camp.campId)) {
          // Don't spam messages - only show once per minute
          return;
        }

        // Cooldown expired, reset camp
        await this.resetCamp(camp);
      }
      return;
    }

    // Case 3: Camp never activated
    if (!state.isActive && !state.beaconBuilt) {
      await this.activationService.activateCamp(camp, world.getDimension("overworld"));
    }
  }

  /**
   * Reset a camp by clearing defenders and reactivating
   */
  private async resetCamp(camp: CampLocation): Promise<void> {
    this.activationService.resetCamp(camp.campId);
    await this.activationService.activateCamp(camp, world.getDimension("overworld"));
  }

  /**
   * Check if any players near camp have NOT conquered it
   */
  private hasUnconqueredPlayer(campId: string, players: Player[]): boolean {
    for (const player of players) {
      const key = `minecraftraids:player_${player.id}_conquests`;
      const data = world.getDynamicProperty(key);

      if (typeof data !== "string") {
        return true; // No conquests = new player
      }

      try {
        const parsed = JSON.parse(data);
        const conquests: Record<string, number> = parsed.conquests || {};
        if (!conquests[campId]) {
          return true; // This player hasn't conquered this camp
        }
      } catch {
        return true;
      }
    }

    return false;
  }

  /**
   * Get camp by ID from cache
   */
  private getCampById(campId: string): CampLocation | null {
    // Check cache first
    if (this.campCache.has(campId)) {
      return this.campCache.get(campId)!;
    }

    // Parse camp ID to extract grid coordinates
    const match = campId.match(/^camp_(-?\d+)_(-?\d+)$/);
    if (!match) {
      return null;
    }

    const gridX = parseInt(match[1], 10);
    const gridZ = parseInt(match[2], 10);

    // Reconstruct camp location
    const baseX = gridX * CAMP_GRID_SIZE;
    const baseZ = gridZ * CAMP_GRID_SIZE;

    // Calculate offset using shared hash function
    const hash = CoordinateHasher.hash(gridX, gridZ);
    const offsetX = (hash % 200) - 100;
    const offsetZ = ((hash >> 8) % 200) - 100;

    const position = {
      x: baseX + offsetX,
      y: 64,
      z: baseZ + offsetZ,
    };

    const spawnLoc = world.getDefaultSpawnLocation();
    const distance = DistanceUtils.calculateHorizontalDistance(position, spawnLoc);
    const tier = this.locationGenerator.getTierForDistance(distance);

    const camp: CampLocation = {
      campId,
      position,
      tier,
      isGenerated: true,
    };

    // Cache for future lookups
    this.campCache.set(campId, camp);

    return camp;
  }
}
