import type { Player } from "@minecraft/server";
import type { ICampLocationGenerator } from "../raidcamp/ICampLocationGenerator";
import type { IMessageProvider } from "../../messaging/IMessageProvider";
import type { ICompassNavigationService, NearestCampInfo } from "./ICompassNavigationService";
import type { ICampSelectionService } from "./ICampSelectionService";
import { CampTier } from "../raidcamp/ICampLocationGenerator";
import { DistanceUtils } from "../../utils/DistanceUtils";
import { CampInfoHelper } from "../raidcamp/CampInfoHelper";
import type { ConquestTracker } from "../raidcamp/ConquestTracker";

export class CompassNavigationService implements ICompassNavigationService {
  constructor(
    private readonly campLocationGenerator: ICampLocationGenerator,
    private readonly messageProvider: IMessageProvider,
    private readonly campSelectionService: ICampSelectionService,
    private readonly conquestTracker: ConquestTracker
  ) {}

  /**
   * Find nearest camp that player hasn't conquered yet
   * Prioritizes starter camps, then closest unconquered
   */
  public getNearestUnconqueredCamp(player: Player): NearestCampInfo | null {
    const playerPos = player.location;
    const nearbyCamps = this.campLocationGenerator.getCampLocations(50, playerPos);

    let nearestCamp: NearestCampInfo | null = null;
    let nearestDistance = Infinity;

    // Priority 1: Find unconquered starter camps
    for (const camp of nearbyCamps) {
      if (camp.tier !== CampTier.Starter) continue;

      // Check if player can conquer this camp
      if (this.conquestTracker.canConquer(player.id, camp.campId)) {
        const distance = DistanceUtils.calculateHorizontalDistance(playerPos, camp.position);

        if (distance < nearestDistance) {
          nearestDistance = distance;
          nearestCamp = {
            position: camp.position,
            tier: camp.tier,
            distance: Math.round(distance),
          };
        }
      }
    }

    // Priority 2: If no unconquered starter camps, find closest unconquered camp of any tier
    if (!nearestCamp) {
      for (const camp of nearbyCamps) {
        if (this.conquestTracker.canConquer(player.id, camp.campId)) {
          const distance = DistanceUtils.calculateHorizontalDistance(playerPos, camp.position);

          if (distance < nearestDistance) {
            nearestDistance = distance;
            nearestCamp = {
              position: camp.position,
              tier: camp.tier,
              distance: Math.round(distance),
            };
          }
        }
      }
    }

    return nearestCamp;
  }

  /**
   * Get compass target - selected camp if valid, otherwise nearest unconquered
   */
  public getCompassTarget(player: Player): NearestCampInfo | null {
    const selectedCampId = this.campSelectionService.getSelectedCamp(player);

    if (selectedCampId) {
      // Parse campId format "camp_X_Z" to get grid coordinates
      const match = selectedCampId.match(/^camp_(-?\d+)_(-?\d+)$/);

      if (match) {
        const gridX = parseInt(match[1], 10);
        const gridZ = parseInt(match[2], 10);
        const camp = this.campLocationGenerator.getCampForGridCell(gridX, gridZ);

        if (camp) {
          // Validate: camp must be unconquered
          const playerPos = player.location;
          const distance = DistanceUtils.calculateHorizontalDistance(playerPos, camp.position);

          return {
            position: camp.position,
            tier: camp.tier,
            distance: Math.round(distance),
          };
        }
      }

      // Handle Starter camps
      const starterMatch = selectedCampId.match(/^starter_camp_(\d+)$/);

      if (starterMatch) {
        // Get all starter camps and find the one with matching ID
        const starterCamps = this.campLocationGenerator.getStarterCamps();
        const selectedStarterCamp = starterCamps.find((camp) => camp.campId === selectedCampId);

        if (selectedStarterCamp) {
          // Validate: camp must be unconquered (same validation as grid camps)
          if (this.conquestTracker.canConquer(player.id, selectedStarterCamp.campId)) {
            const playerPos = player.location;
            const distance = DistanceUtils.calculateHorizontalDistance(
              playerPos,
              selectedStarterCamp.position
            );

            return {
              position: selectedStarterCamp.position,
              tier: selectedStarterCamp.tier,
              distance: Math.round(distance),
            };
          }
        }
      }
    }

    // No selection or invalid selection - use nearest unconquered
    return this.getNearestUnconqueredCamp(player);
  }

  /**
   * Update player's compass to point to nearest unconquered camp
   * Shows action bar message with distance and direction
   */
  public updateCompass(player: Player): void {
    const target = this.getCompassTarget(player);

    if (!target) {
      // No unconquered camps nearby - show message
      player.onScreenDisplay.setActionBar({
        rawtext: [{ text: "§e" }, this.messageProvider.getMessage("mc.raiders.compass.nocamps")],
      });
      return;
    }

    const direction = this.getDirectionArrow(player, target.position);

    // Get tier name
    const tierKey = CampInfoHelper.getTierKey(target.tier);

    // Show action bar with distance and direction
    player.onScreenDisplay.setActionBar({
      rawtext: [
        { text: "§6 " },
        this.messageProvider.getMessage(tierKey),
        { text: ` §f${target.distance}m ${direction}` },
      ],
    });
  }

  /**
   * Returns an arrow showing which way the player should move
   * to reach the target X,Z coordinate.
   *
   * ↑ = forward
   * ↓ = backward
   * → = right
   * ← = left
   * ↗ ↘ ↙ ↖ = diagonals
   */
  private getDirectionArrow(player: Player, target: { x: number; z: number }): string {
    // --- 1. Vector from player → target ---
    const dx = target.x - player.location.x;
    const dz = target.z - player.location.z;

    // Normalize target direction
    const len = Math.hypot(dx, dz);
    const tx = dx / len;
    const tz = dz / len;

    // --- 2. Player facing direction as a unit vector ---
    const yawRad = (player.getRotation().y * Math.PI) / 180;

    // Minecraft yaw: 0 = south, rotates clockwise
    // Convert to a forward vector:
    const fx = -Math.sin(yawRad);
    const fz = Math.cos(yawRad);

    // --- 3. Compute relative direction using dot + cross ---
    const dot = fx * tx + fz * tz; // forward/backward
    const cross = fx * tz - fz * tx; // left/right

    // Convert to angle (0° = forward)
    const angle = (Math.atan2(cross, dot) * 180) / Math.PI;
    const normalized = (angle + 360) % 360;

    // --- 4. Convert relative angle → arrow ---
    return this.angleToArrow(normalized);
  }

  /** Converts a relative angle (0–360) into a movement arrow */
  private angleToArrow(a: number): string {
    if (a >= 337.5 || a < 22.5) return "↑";
    if (a >= 22.5 && a < 67.5) return "↗";
    if (a >= 67.5 && a < 112.5) return "→";
    if (a >= 112.5 && a < 157.5) return "↘";
    if (a >= 157.5 && a < 202.5) return "↓";
    if (a >= 202.5 && a < 247.5) return "↙";
    if (a >= 247.5 && a < 292.5) return "←";
    return "↖";
  }
}
