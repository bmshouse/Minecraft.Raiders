/**
 * GameTests for player book functionality
 * Tests the PlayerBookInitializer and PlayerBookService
 */

import * as gametest from "@minecraft/server-gametest";
import { MessageProvider } from "../core/messaging/MessageProvider";
import { PlayerBookInitializer } from "../core/initialization/PlayerBookInitializer";
import { PlayerBookService } from "../core/features/PlayerBookService";
import { WealthCalculationService } from "../core/features/WealthCalculationService";
import { ResourceService } from "../core/resources/ResourceService";
import { RecruitmentService } from "../core/recruitment/RecruitmentService";
import { UnitPocketService } from "../core/recruitment/UnitPocketService";
import { WolfLevelingService } from "../core/features/WolfLevelingService";

/**
 * Test that PlayerBookInitializer initializes without errors
 * Verifies that the itemUse event subscription is properly set up
 */
export function playerBookInitializerSubscribesTest(test: gametest.Test) {
  const messageProvider = new MessageProvider();
  const resourceService = new ResourceService();
  const recruitmentService = new RecruitmentService(resourceService, messageProvider);
  const wolfLevelingService = new WolfLevelingService(messageProvider);
  const unitPocketService = new UnitPocketService(
    recruitmentService,
    messageProvider,
    wolfLevelingService
  );
  const wealthCalculationService = new WealthCalculationService(
    resourceService,
    recruitmentService,
    unitPocketService
  );
  const playerBookService = new PlayerBookService(
    messageProvider,
    resourceService,
    recruitmentService,
    unitPocketService,
    wealthCalculationService
  );
  const initializer = new PlayerBookInitializer(playerBookService);

  // Should not throw
  initializer.initialize();

  test.succeed();
}

/**
 * Test that PlayerBookService has all required book navigation messages
 * Verifies that message keys are correctly configured for the table of contents
 */
export function bookNavigationMessagesExistTest(test: gametest.Test) {
  const messageProvider = new MessageProvider();

  // Verify all required message keys are present
  const requiredKeys = [
    // Book table of contents
    "mc.raiders.book.title",
    "mc.raiders.book.body",
    "mc.raiders.book.section.leaderboard",
    "mc.raiders.book.section.raidparty",
    "mc.raiders.book.section.recruit",
    "mc.raiders.book.section.managearmy",
    // Leaderboard section
    "mc.raiders.leaderboard.title",
    "mc.raiders.leaderboard.body",
    "mc.raiders.leaderboard.noplayers",
    // Player list (backwards compatibility)
    "mc.raiders.playerlist.received",
    // Raid Party section
    "mc.raiders.raidparty.title",
    "mc.raiders.raidparty.header",
    "mc.raiders.raidparty.noentities",
  ];

  for (const key of requiredKeys) {
    const message = messageProvider.getMessage(key);
    if (!message || message === key) {
      test.fail(`Message key '${key}' is missing or not configured`);
      return;
    }
  }

  test.succeed();
}

// Register the GameTests
gametest
  .register("MinecraftRaiders", "playerBookInitializer", playerBookInitializerSubscribesTest)
  .maxTicks(100)
  .structureName("MinecraftRaiders:simple")
  .tag("suite:default")
  .tag("batch");

gametest
  .register("MinecraftRaiders", "bookNavigationMessages", bookNavigationMessagesExistTest)
  .maxTicks(100)
  .structureName("MinecraftRaiders:simple")
  .tag("suite:default")
  .tag("batch");
