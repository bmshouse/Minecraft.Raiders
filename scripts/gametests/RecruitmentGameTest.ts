/**
 * GameTests for recruitment system
 * Tests ResourceService, RecruitmentService, and entity spawning
 */

import * as gametest from "@minecraft/server-gametest";
import { ResourceService } from "../core/resources/ResourceService";
import { RecruitmentService } from "../core/recruitment/RecruitmentService";
import { UnitDefinitions } from "../core/recruitment/UnitDefinitions";
import { MessageProvider } from "../core/messaging/MessageProvider";

/**
 * Test that ResourceService can add and retrieve emeralds
 */
export function resourceServiceEmeralds(test: gametest.Test) {
  const player = test.spawnSimulatedPlayer({ x: 0, y: 0, z: 0 }, "TestPlayer");
  const resourceService = new ResourceService();

  // Initially should have 0 emeralds
  const initial = resourceService.getEmeralds(player);
  test.assert(initial === 0, `Expected 0 emeralds, got ${initial}`);

  // Add 15 emeralds
  resourceService.addEmeralds(player, 15);
  const after = resourceService.getEmeralds(player);
  test.assert(after === 15, `Expected 15 emeralds, got ${after}`);

  // Check hasEmeralds
  test.assert(resourceService.hasEmeralds(player, 10), "Should have at least 10 emeralds");
  test.assert(!resourceService.hasEmeralds(player, 20), "Should not have 20 emeralds");

  test.succeed();
}

/**
 * Test that ResourceService can remove emeralds
 */
export function resourceServiceRemoveEmeralds(test: gametest.Test) {
  const player = test.spawnSimulatedPlayer({ x: 0, y: 0, z: 0 }, "TestPlayer");
  const resourceService = new ResourceService();

  // Add 15 emeralds
  resourceService.addEmeralds(player, 15);

  // Remove 5 emeralds
  const removed = resourceService.removeEmeralds(player, 5);
  test.assert(removed, "Should successfully remove 5 emeralds");

  const after = resourceService.getEmeralds(player);
  test.assert(after === 10, `Expected 10 emeralds, got ${after}`);

  // Try to remove more than available
  const failedRemove = resourceService.removeEmeralds(player, 20);
  test.assert(!failedRemove, "Should fail to remove 20 emeralds");

  // Balance should remain 10
  const final = resourceService.getEmeralds(player);
  test.assert(final === 10, `Expected 10 emeralds, got ${final}`);

  test.succeed();
}

/**
 * Test recruiting a wolf unit
 */
export function recruitWolf(test: gametest.Test) {
  const player = test.spawnSimulatedPlayer({ x: 0, y: 0, z: 0 }, "TestPlayer");
  const resourceService = new ResourceService();
  const recruitmentService = new RecruitmentService(resourceService, new MessageProvider());

  // Give player 15 emeralds
  resourceService.addEmeralds(player, 15);

  // Recruit a wolf guard
  const result = recruitmentService.recruitUnit(player, UnitDefinitions.WOLF_GUARD);

  test.assert(
    result.success,
    `Failed to recruit wolf: ${result.message.text || result.message.translate || JSON.stringify(result.message)}`
  );
  test.assert(result.entity !== undefined, "Entity should be defined");

  // Check that emeralds were deducted (15 - 5 = 10)
  const emeralds = resourceService.getEmeralds(player);
  test.assert(emeralds === 10, `Expected 10 emeralds, got ${emeralds}`);

  // Check that entity has correct tags
  test.assert(result.entity!.hasTag("raid_unit"), "Entity should have raid_unit tag");
  test.assert(result.entity!.hasTag(`owner:${player.name}`), "Entity should have owner tag");

  test.succeed();
}

/**
 * Test recruiting fails when insufficient resources
 */
export function recruitInsufficientFunds(test: gametest.Test) {
  const player = test.spawnSimulatedPlayer({ x: 0, y: 0, z: 0 }, "TestPlayer");
  const resourceService = new ResourceService();
  const recruitmentService = new RecruitmentService(resourceService, new MessageProvider());

  // Give player only 3 emeralds (wolf costs 5)
  resourceService.addEmeralds(player, 3);

  // Try to recruit a wolf guard
  const result = recruitmentService.recruitUnit(player, UnitDefinitions.WOLF_GUARD);

  test.assert(!result.success, "Should fail to recruit with insufficient funds");
  test.assert(result.entity === undefined, "Entity should not be spawned");

  // Check that emeralds were not deducted
  const emeralds = resourceService.getEmeralds(player);
  test.assert(emeralds === 3, `Expected 3 emeralds, got ${emeralds}`);

  test.succeed();
}

/**
 * Test selling a unit for 50% refund
 */
export function sellUnit(test: gametest.Test) {
  const player = test.spawnSimulatedPlayer({ x: 0, y: 0, z: 0 }, "TestPlayer");
  const resourceService = new ResourceService();
  const recruitmentService = new RecruitmentService(resourceService, new MessageProvider());

  // Give player 10 emeralds
  resourceService.addEmeralds(player, 10);

  // Recruit a wolf guard (costs 5)
  const recruitResult = recruitmentService.recruitUnit(player, UnitDefinitions.WOLF_GUARD);
  test.assert(recruitResult.success, "Failed to recruit wolf");

  // Should have 5 emeralds left
  const afterRecruit = resourceService.getEmeralds(player);
  test.assert(afterRecruit === 5, `Expected 5 emeralds, got ${afterRecruit}`);

  // Sell the unit (50% refund = 2 emeralds)
  const sellResult = recruitmentService.sellUnit(player, recruitResult.entity!);
  test.assert(
    sellResult.success,
    `Failed to sell unit: ${sellResult.message.text || sellResult.message.translate || JSON.stringify(sellResult.message)}`
  );

  // Should have 7 emeralds now (5 + 2)
  const afterSell = resourceService.getEmeralds(player);
  test.assert(afterSell === 7, `Expected 7 emeralds, got ${afterSell}`);

  test.succeed();
}

/**
 * Test getting player units
 */
export function getPlayerUnits(test: gametest.Test) {
  const player = test.spawnSimulatedPlayer({ x: 0, y: 0, z: 0 }, "TestPlayer");
  const resourceService = new ResourceService();
  const recruitmentService = new RecruitmentService(resourceService, new MessageProvider());

  // Give player 30 emeralds
  resourceService.addEmeralds(player, 30);

  // Recruit 3 units
  recruitmentService.recruitUnit(player, UnitDefinitions.WOLF_GUARD);
  recruitmentService.recruitUnit(player, UnitDefinitions.WOLF_TANK);
  recruitmentService.recruitUnit(player, UnitDefinitions.PILLAGER);

  // Get player units
  const units = recruitmentService.getPlayerUnits(player);
  test.assert(units.length === 3, `Expected 3 units, got ${units.length}`);

  test.succeed();
}

/**
 * Test wolf specialization events
 */
export function wolfSpecialization(test: gametest.Test) {
  const player = test.spawnSimulatedPlayer({ x: 0, y: 0, z: 0 }, "TestPlayer");
  const resourceService = new ResourceService();
  const recruitmentService = new RecruitmentService(resourceService, new MessageProvider());

  // Give player 25 emeralds
  resourceService.addEmeralds(player, 25);

  // Recruit each wolf type
  const guardResult = recruitmentService.recruitUnit(player, UnitDefinitions.WOLF_GUARD);
  const tankResult = recruitmentService.recruitUnit(player, UnitDefinitions.WOLF_TANK);
  const dpsResult = recruitmentService.recruitUnit(player, UnitDefinitions.WOLF_DPS);

  test.assert(guardResult.success, "Failed to recruit guard wolf");
  test.assert(tankResult.success, "Failed to recruit tank wolf");
  test.assert(dpsResult.success, "Failed to recruit DPS wolf");

  // All three should be raid_wolf entities
  test.assert(
    guardResult.entity!.typeId === "minecraftraids:raid_wolf",
    "Guard should be raid_wolf"
  );
  test.assert(tankResult.entity!.typeId === "minecraftraids:raid_wolf", "Tank should be raid_wolf");
  test.assert(dpsResult.entity!.typeId === "minecraftraids:raid_wolf", "DPS should be raid_wolf");

  test.succeed();
}

/**
 * Test recruiting pillager
 */
export function recruitPillager(test: gametest.Test) {
  const player = test.spawnSimulatedPlayer({ x: 0, y: 0, z: 0 }, "TestPlayer");
  const resourceService = new ResourceService();
  const recruitmentService = new RecruitmentService(resourceService, new MessageProvider());

  // Give player 15 emeralds
  resourceService.addEmeralds(player, 15);

  // Recruit a pillager
  const result = recruitmentService.recruitUnit(player, UnitDefinitions.PILLAGER);

  test.assert(
    result.success,
    `Failed to recruit pillager: ${result.message.text || result.message.translate || JSON.stringify(result.message)}`
  );
  test.assert(
    result.entity!.typeId === "minecraftraids:raid_pillager",
    "Should be raid_pillager entity"
  );

  // Should have 5 emeralds left (15 - 10)
  const emeralds = resourceService.getEmeralds(player);
  test.assert(emeralds === 5, `Expected 5 emeralds, got ${emeralds}`);

  test.succeed();
}

/**
 * Test recruiting iron golem
 */
export function recruitIronGolem(test: gametest.Test) {
  const player = test.spawnSimulatedPlayer({ x: 0, y: 0, z: 0 }, "TestPlayer");
  const resourceService = new ResourceService();
  const recruitmentService = new RecruitmentService(resourceService, new MessageProvider());

  // Give player 25 emeralds
  resourceService.addEmeralds(player, 25);

  // Recruit an iron golem
  const result = recruitmentService.recruitUnit(player, UnitDefinitions.IRON_GOLEM);

  test.assert(
    result.success,
    `Failed to recruit iron golem: ${result.message.text || result.message.translate || JSON.stringify(result.message)}`
  );
  test.assert(
    result.entity!.typeId === "minecraftraids:raid_iron_golem",
    "Should be raid_iron_golem entity"
  );

  // Should have 5 emeralds left (25 - 20)
  const emeralds = resourceService.getEmeralds(player);
  test.assert(emeralds === 5, `Expected 5 emeralds, got ${emeralds}`);

  test.succeed();
}

// Register all tests
gametest
  .register("MinecraftRaiders", "resourceServiceEmeralds", resourceServiceEmeralds)
  .maxTicks(100)
  .structureName("MinecraftRaiders:simple")
  .tag("suite:recruitment");

gametest
  .register("MinecraftRaiders", "resourceServiceRemoveEmeralds", resourceServiceRemoveEmeralds)
  .maxTicks(100)
  .structureName("MinecraftRaiders:simple")
  .tag("suite:recruitment");

gametest
  .register("MinecraftRaiders", "recruitWolf", recruitWolf)
  .maxTicks(100)
  .structureName("MinecraftRaiders:simple")
  .tag("suite:recruitment");

gametest
  .register("MinecraftRaiders", "recruitInsufficientFunds", recruitInsufficientFunds)
  .maxTicks(100)
  .structureName("MinecraftRaiders:simple")
  .tag("suite:recruitment");

gametest
  .register("MinecraftRaiders", "sellUnit", sellUnit)
  .maxTicks(100)
  .structureName("MinecraftRaiders:simple")
  .tag("suite:recruitment");

gametest
  .register("MinecraftRaiders", "getPlayerUnits", getPlayerUnits)
  .maxTicks(100)
  .structureName("MinecraftRaiders:simple")
  .tag("suite:recruitment");

gametest
  .register("MinecraftRaiders", "wolfSpecialization", wolfSpecialization)
  .maxTicks(100)
  .structureName("MinecraftRaiders:simple")
  .tag("suite:recruitment");

gametest
  .register("MinecraftRaiders", "recruitPillager", recruitPillager)
  .maxTicks(100)
  .structureName("MinecraftRaiders:simple")
  .tag("suite:recruitment");

gametest
  .register("MinecraftRaiders", "recruitIronGolem", recruitIronGolem)
  .maxTicks(100)
  .structureName("MinecraftRaiders:simple")
  .tag("suite:recruitment");
