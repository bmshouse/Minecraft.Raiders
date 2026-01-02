import {
  world,
  system,
  EntityInventoryComponent,
  EntityComponentTypes,
  ItemStack,
  ItemLockMode,
  type Player,
} from "@minecraft/server";
import type { IInitializer } from "./IInitializer";
import type { ICompassNavigationService } from "../features/navigation/ICompassNavigationService";
import type { IMessageProvider } from "../messaging/IMessageProvider";
import type { IRaidCampUIService } from "../features/raidcamp/IRaidCampUIService";

export class CompassInitializer implements IInitializer {
  constructor(
    private readonly compassService: ICompassNavigationService,
    private readonly messageProvider: IMessageProvider,
    private readonly raidCampUIService: IRaidCampUIService
  ) {}

  public initialize(): void {
    // Give compass on first spawn
    world.afterEvents.playerSpawn.subscribe((event) => {
      if (event.initialSpawn) {
        system.run(() => {
          if (event.player.isValid) {
            this.giveCompass(event.player);
          }
        });
      }
    });

    // Show raid camps UI on compass right-click
    world.afterEvents.itemUse.subscribe((event) => {
      if (event.itemStack.typeId === "minecraft_raids:raid_compass") {
        this.raidCampUIService.showRaidCampsUI(event.source as Player);
      }
    });

    // Update compass every second for players holding it
    system.runInterval(() => {
      for (const player of world.getAllPlayers()) {
        const inventory = player.getComponent(
          EntityComponentTypes.Inventory
        ) as EntityInventoryComponent;
        const mainhand = inventory?.container?.getItem(player.selectedSlotIndex);

        if (mainhand?.typeId === "minecraft_raids:raid_compass") {
          this.compassService.updateCompass(player);
        }
      }
    }, 20); // Every second (20 ticks)
  }

  private giveCompass(player: Player): void {
    const inventory = player.getComponent(
      EntityComponentTypes.Inventory
    ) as EntityInventoryComponent;
    if (!inventory?.container) return;

    // Check if player already has compass
    for (let i = 0; i < inventory.container.size; i++) {
      const item = inventory.container.getItem(i);
      if (item?.typeId === "minecraft_raids:raid_compass") {
        return; // Already has one
      }
    }

    // Give locked compass
    const compass = new ItemStack("minecraft_raids:raid_compass", 1);
    compass.keepOnDeath = true;
    compass.lockMode = ItemLockMode.inventory;
    inventory.container.addItem(compass);

    const receivedMessage = this.messageProvider.getMessage("mc.raiders.compass.received");
    player.sendMessage({
      rawtext: [{ text: "§a" }, receivedMessage],
    });
  }
}
