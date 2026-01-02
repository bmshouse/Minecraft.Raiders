import type { Player, RawMessage } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import type { IMessageProvider } from "../../messaging/IMessageProvider";
import type { ICampLocationGenerator } from "./ICampLocationGenerator";
import type { ICampSelectionService } from "../navigation/ICampSelectionService";
import type { ICompassNavigationService } from "../navigation/ICompassNavigationService";
import type { ICampStateManager } from "./ICampStateManager";
import type { IRaidCampUIService } from "./IRaidCampUIService";
import { CampInfoHelper } from "./CampInfoHelper";

/**
 * Service for displaying raid camp selection UI
 * Extracts raid camps UI logic from PlayerBookService following SRP
 */
export class RaidCampUIService implements IRaidCampUIService {
  constructor(
    private readonly messageProvider: IMessageProvider,
    private readonly campLocationGenerator: ICampLocationGenerator,
    private readonly campSelectionService: ICampSelectionService,
    private readonly compassNavigationService: ICompassNavigationService,
    private readonly campStateManager: ICampStateManager
  ) {}

  /**
   * Shows raid camps selection UI to player
   * Displays nearby raid camp locations with coordinates, distance, and tier
   */
  public async showRaidCampsUI(player: Player): Promise<void> {
    const playerPos = player.location;

    // Get camps within 50 chunk radius (800 blocks)
    const nearbyCamps = this.campLocationGenerator.getCampLocations(50, playerPos);

    // Calculate distance for each camp and sort by distance
    const campsWithDistance = nearbyCamps.map((camp) => {
      const dx = camp.position.x - playerPos.x;
      const dz = camp.position.z - playerPos.z;
      const distance = Math.sqrt(dx * dx + dz * dz);
      return { camp, distance };
    });

    // Sort by distance (closest first) and take top 20
    campsWithDistance.sort((a, b) => a.distance - b.distance);
    const closestCamps = campsWithDistance.slice(0, 20);

    // Build the form
    const form = new ActionFormData().title(
      this.messageProvider.getMessage("mc.raiders.raidcamps.title")
    );

    // Build body text
    let bodyText: RawMessage;
    if (closestCamps.length === 0) {
      form.body(this.messageProvider.getMessage("mc.raiders.raidcamps.nocamps"));
    } else {
      // Add body text
      bodyText = {
        rawtext: [this.messageProvider.getMessage("mc.raiders.raidcamps.header"), { text: "\n\n" }],
      };
      form.body(bodyText);

      // Build camp list as flat array of rawtext components
      for (const { camp, distance } of closestCamps) {
        const tierKey = CampInfoHelper.getTierKey(camp.tier);
        const distanceText = Math.round(distance);
        const coords = `${Math.round(camp.position.x)}, ~, ${Math.round(camp.position.z)}`;

        form.button({
          rawtext: [
            { text: "§1" },
            { translate: tierKey },
            { text: `§5 - ${distanceText}m\n  §0${coords}§r` },
          ],
        });
      }
    }

    const result = await form.show(player);

    // Handle camp selection
    if (!result.canceled && result.selection !== undefined) {
      const selectedCamp = closestCamps[result.selection].camp;

      // Validate camp is conquerable
      if (!this.campStateManager.canConquer(player.id, selectedCamp.campId)) {
        player.sendMessage({
          rawtext: [
            { text: "§c" },
            this.messageProvider.getMessage("mc.raiders.raidcamps.conquered"),
          ],
        });
        return;
      }

      // Set selection and update compass
      this.campSelectionService.setSelectedCamp(player, selectedCamp.campId);
      this.compassNavigationService.updateCompass(player);

      // Show confirmation
      const tierKey = CampInfoHelper.getTierKey(selectedCamp.tier);
      player.sendMessage({
        rawtext: [{ text: "§aCompass now points to: " }, this.messageProvider.getMessage(tierKey)],
      });
    }

    // Form closes naturally (no navigation back to parent)
  }
}
