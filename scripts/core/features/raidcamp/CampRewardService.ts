import type { Player } from "@minecraft/server";
import type { ICampRewardService } from "./ICampRewardService";
import type { CampLocation } from "./ICampLocationGenerator";
import type { ICampStateManager } from "./ICampStateManager";
import type { IResourceService } from "../../resources/IResourceService";
import type { IMessageProvider } from "../../messaging/IMessageProvider";
import { CampConfiguration } from "./CampConfiguration";
import type { DefenderTracker } from "./DefenderTracker";
import type { ConquestTracker } from "./ConquestTracker";

/**
 * Service for detecting victories and granting rewards
 */
export class CampRewardService implements ICampRewardService {
  constructor(
    private readonly stateManager: ICampStateManager,
    private readonly resourceService: IResourceService,
    private readonly messageProvider: IMessageProvider,
    private readonly defenderTracker: DefenderTracker,
    private readonly conquestTracker: ConquestTracker
  ) {}

  /**
   * Check if a camp has been conquered (all defenders dead)
   */
  public checkVictory(campId: string): boolean {
    const state = this.stateManager.getCampState(campId);

    // Victory requires camp to be active
    // (CampActivationService ensures isActive is only set when defenders spawn successfully)
    if (!state.isActive) {
      return false;
    }

    // Active camps ALWAYS have defenders (enforced by spawning validation)
    // So we just check if all defenders are dead
    return !this.defenderTracker.isDefenderAlive(campId);
  }

  /**
   * Grant rewards to a player for conquering a camp
   */
  public grantRewards(player: Player, camp: CampLocation): void {
    const config = CampConfiguration.getConfigForTierWithVariant(camp.tier, camp.campId);
    if (!config) {
      console.error(`[RaidCamp] No config for tier ${camp.tier}`);
      return;
    }

    // Diagnostic logging for reward distribution
    console.warn(
      `[RaidCamp] Granting rewards for camp ${camp.campId}, tier=${camp.tier}, emeralds=${config.rewards.emeralds}`
    );

    // Add resources (emeralds only)
    if (config.rewards.emeralds > 0) {
      this.resourceService.addEmeralds(player, config.rewards.emeralds);
    }

    // Record conquest
    this.conquestTracker.recordConquest(player.id, camp.campId);

    // Notify player
    const rewardText = this.formatRewards(config.rewards);
    player.sendMessage({
      rawtext: [
        { text: "§6" },
        this.messageProvider.getMessage("mc.raiders.camp.conquered"),
        { text: ` ${rewardText}` },
      ],
    });
    player.sendMessage({
      rawtext: [{ text: "§e" }, this.messageProvider.getMessage("mc.raiders.camp.cooldown")],
    });

    console.warn(`[RaidCamp] Player ${player.name} conquered ${camp.campId}, earned ${rewardText}`);
  }

  /**
   * Format rewards as a human-readable string
   */
  private formatRewards(rewards: { emeralds: number }): string {
    return `${rewards.emeralds} emeralds`;
  }
}
