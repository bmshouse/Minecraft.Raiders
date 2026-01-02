/**
 * GameTests for Wealth Leaderboard functionality
 * Tests wealth calculation with real Minecraft entities
 */

import * as gametest from "@minecraft/server-gametest";
import { ResourceService } from "../core/resources/ResourceService";
import { RecruitmentService } from "../core/recruitment/RecruitmentService";
import { UnitPocketService } from "../core/recruitment/UnitPocketService";
import { WealthCalculationService } from "../core/features/WealthCalculationService";
import { MessageProvider } from "../core/messaging/MessageProvider";
import { WolfLevelingService } from "../core/features/WolfLevelingService";
import { UnitDefinitions } from "../core/recruitment/UnitDefinitions";

/**
 * Test that wealth calculation includes unspent emeralds
 */
function wealthIncludesUnspentEmeralds(test: gametest.Test): void {
  const player = test.spawnSimulatedPlayer({ x: 1, y: 0, z: 1 }, "TestPlayer");

  const messageProvider = new MessageProvider();
  const resourceService = new ResourceService();
  const recruitmentService = new RecruitmentService(resourceService, messageProvider);
  const wolfLevelingService = new WolfLevelingService(messageProvider);
  const unitPocketService = new UnitPocketService(
    recruitmentService,
    messageProvider,
    wolfLevelingService
  );
  const wealthService = new WealthCalculationService(
    resourceService,
    recruitmentService,
    unitPocketService
  );

  // Give player 50 emeralds
  resourceService.addEmeralds(player, 50);

  // Calculate wealth
  const wealth = wealthService.calculatePlayerWealth(player);

  test.assert(wealth.unspentEmeralds === 50, "Expected 50 unspent emeralds");
  test.assert(wealth.activeUnitsValue === 0, "Expected 0 active units value");
  test.assert(wealth.pocketedUnitsValue === 0, "Expected 0 pocketed units value");
  test.assert(wealth.totalWealth === 50, "Expected total wealth of 50");

  test.succeed();
}

/**
 * Test that wealth calculation includes active unit values
 */
function wealthIncludesActiveUnits(test: gametest.Test): void {
  const player = test.spawnSimulatedPlayer({ x: 1, y: 0, z: 1 }, "TestPlayer");

  const messageProvider = new MessageProvider();
  const resourceService = new ResourceService();
  const recruitmentService = new RecruitmentService(resourceService, messageProvider);
  const wolfLevelingService = new WolfLevelingService(messageProvider);
  const unitPocketService = new UnitPocketService(
    recruitmentService,
    messageProvider,
    wolfLevelingService
  );
  const wealthService = new WealthCalculationService(
    resourceService,
    recruitmentService,
    unitPocketService
  );

  // Give player emeralds and recruit a wolf guard (cost 5E, sell 2E)
  resourceService.addEmeralds(player, 10);
  recruitmentService.recruitUnit(player, UnitDefinitions.WOLF_GUARD);

  // Calculate wealth
  const wealth = wealthService.calculatePlayerWealth(player);

  test.assert(wealth.unspentEmeralds === 5, "Expected 5 unspent emeralds (10 - 5)");
  test.assert(wealth.activeUnitsValue === 2, "Expected 2E active units value (wolf guard)");
  test.assert(wealth.totalWealth === 7, "Expected total wealth of 7E (5 + 2)");

  test.succeed();
}

/**
 * Test that wealth calculation includes pocketed unit values
 */
function wealthIncludesPocketedUnits(test: gametest.Test): void {
  const player = test.spawnSimulatedPlayer({ x: 1, y: 0, z: 1 }, "TestPlayer");

  const messageProvider = new MessageProvider();
  const resourceService = new ResourceService();
  const recruitmentService = new RecruitmentService(resourceService, messageProvider);
  const wolfLevelingService = new WolfLevelingService(messageProvider);
  const unitPocketService = new UnitPocketService(
    recruitmentService,
    messageProvider,
    wolfLevelingService
  );
  const wealthService = new WealthCalculationService(
    resourceService,
    recruitmentService,
    unitPocketService
  );

  // Give player emeralds and recruit a wolf
  resourceService.addEmeralds(player, 10);
  const result = recruitmentService.recruitUnit(player, UnitDefinitions.WOLF_GUARD);

  // Pocket the wolf
  if (result.success && result.entity) {
    unitPocketService.pocketUnit(player, result.entity);
  }

  // Calculate wealth
  const wealth = wealthService.calculatePlayerWealth(player);

  test.assert(wealth.unspentEmeralds === 5, "Expected 5 unspent emeralds");
  test.assert(wealth.activeUnitsValue === 0, "Expected 0 active units (wolf is pocketed)");
  test.assert(wealth.pocketedUnitsValue === 2, "Expected 2E pocketed units value");
  test.assert(wealth.totalWealth === 7, "Expected total wealth of 7E");

  test.succeed();
}

/**
 * Test that wealth calculation handles multiple unit types correctly
 */
function wealthCalculatesMultipleUnitTypes(test: gametest.Test): void {
  const player = test.spawnSimulatedPlayer({ x: 1, y: 0, z: 1 }, "TestPlayer");

  const messageProvider = new MessageProvider();
  const resourceService = new ResourceService();
  const recruitmentService = new RecruitmentService(resourceService, messageProvider);
  const wolfLevelingService = new WolfLevelingService(messageProvider);
  const unitPocketService = new UnitPocketService(
    recruitmentService,
    messageProvider,
    wolfLevelingService
  );
  const wealthService = new WealthCalculationService(
    resourceService,
    recruitmentService,
    unitPocketService
  );

  // Give player emeralds and recruit multiple units
  resourceService.addEmeralds(player, 100);

  // Recruit wolf guard (5E, sells for 2E)
  recruitmentService.recruitUnit(player, UnitDefinitions.WOLF_GUARD);
  // Recruit wolf tank (8E, sells for 4E)
  recruitmentService.recruitUnit(player, UnitDefinitions.WOLF_TANK);
  // Recruit pillager (10E, sells for 5E)
  const pillagerResult = recruitmentService.recruitUnit(player, UnitDefinitions.PILLAGER);

  // Pocket the pillager
  if (pillagerResult.success && pillagerResult.entity) {
    unitPocketService.pocketUnit(player, pillagerResult.entity);
  }

  // Calculate wealth
  const wealth = wealthService.calculatePlayerWealth(player);

  // Spent: 5 + 8 + 10 = 23E
  // Remaining: 100 - 23 = 77E
  // Active: wolf guard (2E) + wolf tank (4E) = 6E
  // Pocketed: pillager (5E) = 5E
  // Total: 77 + 6 + 5 = 88E

  test.assert(wealth.unspentEmeralds === 77, "Expected 77 unspent emeralds");
  test.assert(wealth.activeUnitsValue === 6, "Expected 6E active units value");
  test.assert(wealth.pocketedUnitsValue === 5, "Expected 5E pocketed units value");
  test.assert(wealth.totalWealth === 88, "Expected total wealth of 88E");

  test.succeed();
}

/**
 * Test edge case: player with no units and no emeralds
 */
function wealthHandlesEmptyPlayer(test: gametest.Test): void {
  const player = test.spawnSimulatedPlayer({ x: 1, y: 0, z: 1 }, "PoorPlayer");

  const messageProvider = new MessageProvider();
  const resourceService = new ResourceService();
  const recruitmentService = new RecruitmentService(resourceService, messageProvider);
  const wolfLevelingService = new WolfLevelingService(messageProvider);
  const unitPocketService = new UnitPocketService(
    recruitmentService,
    messageProvider,
    wolfLevelingService
  );
  const wealthService = new WealthCalculationService(
    resourceService,
    recruitmentService,
    unitPocketService
  );

  // Don't give player anything
  const wealth = wealthService.calculatePlayerWealth(player);

  test.assert(wealth.totalWealth === 0, "Expected total wealth of 0");
  test.assert(wealth.unspentEmeralds === 0, "Expected 0 emeralds");
  test.assert(wealth.activeUnitsValue === 0, "Expected 0 active units");
  test.assert(wealth.pocketedUnitsValue === 0, "Expected 0 pocketed units");

  test.succeed();
}

// Register all tests
gametest
  .register("MinecraftRaiders", "wealthIncludesUnspentEmeralds", wealthIncludesUnspentEmeralds)
  .maxTicks(100)
  .structureName("MinecraftRaiders:simple")
  .tag("suite:leaderboard")
  .tag("batch");

gametest
  .register("MinecraftRaiders", "wealthIncludesActiveUnits", wealthIncludesActiveUnits)
  .maxTicks(100)
  .structureName("MinecraftRaiders:simple")
  .tag("suite:leaderboard")
  .tag("batch");

gametest
  .register("MinecraftRaiders", "wealthIncludesPocketedUnits", wealthIncludesPocketedUnits)
  .maxTicks(100)
  .structureName("MinecraftRaiders:simple")
  .tag("suite:leaderboard")
  .tag("batch");

gametest
  .register(
    "MinecraftRaiders",
    "wealthCalculatesMultipleUnitTypes",
    wealthCalculatesMultipleUnitTypes
  )
  .maxTicks(100)
  .structureName("MinecraftRaiders:simple")
  .tag("suite:leaderboard")
  .tag("batch");

gametest
  .register("MinecraftRaiders", "wealthHandlesEmptyPlayer", wealthHandlesEmptyPlayer)
  .maxTicks(100)
  .structureName("MinecraftRaiders:simple")
  .tag("suite:leaderboard")
  .tag("batch");
