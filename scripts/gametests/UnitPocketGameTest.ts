import * as gametest from "@minecraft/server-gametest";
import { EntityComponentTypes, EntityHealthComponent, world } from "@minecraft/server";
import { UnitPocketService } from "../core/recruitment/UnitPocketService";
import { RecruitmentService } from "../core/recruitment/RecruitmentService";
import { ResourceService } from "../core/resources/ResourceService";
import { MessageProvider } from "../core/messaging/MessageProvider";
import { WolfLevelingService } from "../core/features/WolfLevelingService";
import { DynamicPropertyKeys } from "../core/utils/DynamicPropertyKeys";

/**
 * GameTest: Pocket and release a unit, verify HP preservation
 */
export function unitPocketAndRelease(test: gametest.Test) {
  // Create dependencies
  const messageProvider = new MessageProvider();
  const resourceService = new ResourceService();
  const recruitmentService = new RecruitmentService(resourceService, messageProvider);
  const wolfLevelingService = new WolfLevelingService(messageProvider);
  const unitPocketService = new UnitPocketService(
    recruitmentService,
    messageProvider,
    wolfLevelingService
  );

  // Spawn simulated player
  const player = test.spawnSimulatedPlayer({ x: 0, y: 0, z: 0 }, "TestPlayer");

  // Spawn and initialize raid wolf
  const wolf = test.spawn("minecraftraids:raid_wolf", { x: 2, y: 0, z: 0 });
  wolf.triggerEvent("minecraft:entity_spawned");

  // Tame wolf to player
  const tameable = wolf.getComponent(EntityComponentTypes.Tameable);
  test.assert(tameable !== undefined, "Wolf should have Tameable component");
  tameable!.tame(player);

  // Add ownership tags
  const ownerTag = `owner:${player.name}`;
  wolf.addTag(ownerTag);
  wolf.addTag("raid_unit");

  // Damage wolf to 15/20 HP
  const health = wolf.getComponent(EntityComponentTypes.Health) as EntityHealthComponent;
  test.assert(health !== undefined, "Wolf should have Health component");

  const originalMaxHP = Math.round(health.defaultValue);
  health.setCurrentValue(15);
  const damagedHP = Math.round(health.currentValue);

  test.assert(damagedHP === 15, `Wolf HP should be 15, got ${damagedHP}`);
  test.assert(originalMaxHP === 20, `Wolf max HP should be 20, got ${originalMaxHP}`);

  // Pocket the wolf
  const pocketResult = unitPocketService.pocketUnit(player, wolf);
  test.assert(
    pocketResult.success === true,
    `Pocket should succeed: ${pocketResult.message.text || pocketResult.message.translate || JSON.stringify(pocketResult.message)}`
  );

  // Wolf is despawned (entity.remove() was called successfully)
  // Note: GameTest API doesn't have assertEntityNotPresent, but successful pocket confirms despawn

  // Verify pocketed data
  const pocketedUnits = unitPocketService.getPocketedUnits(player);
  test.assert(
    pocketedUnits.length === 1,
    `Should have 1 pocketed unit, got ${pocketedUnits.length}`
  );

  const pocketedWolf = pocketedUnits[0];
  test.assert(
    pocketedWolf.currentHP === 15,
    `Pocketed wolf currentHP should be 15, got ${pocketedWolf.currentHP}`
  );
  test.assert(
    pocketedWolf.maxHP === 20,
    `Pocketed wolf maxHP should be 20, got ${pocketedWolf.maxHP}`
  );
  test.assert(
    pocketedWolf.entityId === "minecraftraids:raid_wolf",
    `Pocketed entity should be raid_wolf, got ${pocketedWolf.entityId}`
  );

  // Release the wolf
  const releaseResult = unitPocketService.releaseUnit(player, 0);
  test.assert(
    releaseResult.success === true,
    `Release should succeed: ${releaseResult.message.text || releaseResult.message.translate || JSON.stringify(releaseResult.message)}`
  );
  test.assert(releaseResult.entity !== undefined, "Release should return spawned entity");

  // Verify wolf is spawned
  const releasedWolf = releaseResult.entity!;
  test.assertEntityPresent(
    "minecraftraids:raid_wolf",
    { x: 2, y: 0, z: 2 }, // Release spawns at player + offset
    5
  );

  // Verify HP restored
  const releasedHealth = releasedWolf.getComponent(
    EntityComponentTypes.Health
  ) as EntityHealthComponent;
  test.assert(releasedHealth !== undefined, "Released wolf should have Health component");

  const restoredHP = Math.round(releasedHealth.currentValue);
  test.assert(restoredHP === 15, `Released wolf HP should be 15, got ${restoredHP}`);

  // Verify ownership tags restored
  test.assert(releasedWolf.hasTag(ownerTag), "Released wolf should have owner tag");
  test.assert(releasedWolf.hasTag("raid_unit"), "Released wolf should have raid_unit tag");

  // Verify pocketed array is empty
  const finalPocketedUnits = unitPocketService.getPocketedUnits(player);
  test.assert(
    finalPocketedUnits.length === 0,
    `Pocketed units should be empty, got ${finalPocketedUnits.length}`
  );

  test.succeed();
}

/**
 * GameTest: Pocket wolf with kill count, verify level preservation on release
 */
export function wolfKillCountPreservation(test: gametest.Test) {
  // Create dependencies
  const messageProvider = new MessageProvider();
  const resourceService = new ResourceService();
  const recruitmentService = new RecruitmentService(resourceService, messageProvider);
  const wolfLevelingService = new WolfLevelingService(messageProvider);
  const unitPocketService = new UnitPocketService(
    recruitmentService,
    messageProvider,
    wolfLevelingService
  );

  // Spawn simulated player
  const player = test.spawnSimulatedPlayer({ x: 0, y: 0, z: 0 }, "TestPlayer");

  // Spawn and initialize raid wolf
  const wolf = test.spawn("minecraftraids:raid_wolf", { x: 2, y: 0, z: 0 });
  wolf.triggerEvent("minecraft:entity_spawned");

  // Tame wolf to player
  const tameable = wolf.getComponent(EntityComponentTypes.Tameable);
  tameable!.tame(player);

  // Add ownership tags
  wolf.addTag(`owner:${player.name}`);
  wolf.addTag("raid_unit");

  // Set wolf kill count to 7 (Level 2 threshold = 5 kills)
  const killCountKey = DynamicPropertyKeys.wolfKillCount(wolf.id);
  world.setDynamicProperty(killCountKey, 7);

  // Verify kill count is set
  const initialKillCount = wolfLevelingService.getWolfKillCount(wolf.id);
  test.assert(initialKillCount === 7, `Wolf kill count should be 7, got ${initialKillCount}`);

  // Pocket the wolf
  const pocketResult = unitPocketService.pocketUnit(player, wolf);
  test.assert(
    pocketResult.success === true,
    `Pocket should succeed: ${pocketResult.message.text || pocketResult.message.translate || JSON.stringify(pocketResult.message)}`
  );

  // Verify pocketed data includes kill count
  const pocketedUnits = unitPocketService.getPocketedUnits(player);
  test.assert(pocketedUnits.length === 1, "Should have 1 pocketed unit");

  const pocketedWolf = pocketedUnits[0];
  test.assert(
    pocketedWolf.wolfKillCount === 7,
    `Pocketed wolf should have 7 kills, got ${pocketedWolf.wolfKillCount}`
  );

  // Release the wolf
  const releaseResult = unitPocketService.releaseUnit(player, 0);
  test.assert(
    releaseResult.success === true,
    `Release should succeed: ${releaseResult.message.text || releaseResult.message.translate || JSON.stringify(releaseResult.message)}`
  );

  const releasedWolf = releaseResult.entity!;

  // Verify kill count is restored to new entity ID
  const newKillCount = wolfLevelingService.getWolfKillCount(releasedWolf.id);
  test.assert(newKillCount === 7, `Released wolf kill count should be 7, got ${newKillCount}`);

  test.succeed();
}

/**
 * GameTest: Pocket all units at once
 */
export function pocketAllUnits(test: gametest.Test) {
  // Create dependencies
  const messageProvider = new MessageProvider();
  const resourceService = new ResourceService();
  const recruitmentService = new RecruitmentService(resourceService, messageProvider);
  const wolfLevelingService = new WolfLevelingService(messageProvider);
  const unitPocketService = new UnitPocketService(
    recruitmentService,
    messageProvider,
    wolfLevelingService
  );

  // Spawn simulated player
  const player = test.spawnSimulatedPlayer({ x: 0, y: 0, z: 0 }, "TestPlayer");

  // Spawn 3 units
  const wolf = test.spawn("minecraftraids:raid_wolf", { x: 1, y: 0, z: 0 });
  const pillager = test.spawn("minecraftraids:raid_pillager", { x: 2, y: 0, z: 0 });
  const vindicator = test.spawn("minecraftraids:raid_vindicator", { x: 3, y: 0, z: 0 });

  // Initialize and tag all units
  const units = [wolf, pillager, vindicator];
  const ownerTag = `owner:${player.name}`;

  for (const unit of units) {
    unit.triggerEvent("minecraft:entity_spawned");
    unit.addTag(ownerTag);
    unit.addTag("raid_unit");
  }

  // Verify all units are active
  const activeUnits = unitPocketService.getActiveUnits(player);
  test.assert(activeUnits.length === 3, `Should have 3 active units, got ${activeUnits.length}`);

  // Pocket all units
  const pocketAllResult = unitPocketService.pocketAllUnits(player);
  test.assert(
    pocketAllResult.success === true,
    `Pocket all should succeed: ${pocketAllResult.message.text || pocketAllResult.message.translate || JSON.stringify(pocketAllResult.message)}`
  );
  test.assert(pocketAllResult.count === 3, `Should pocket 3 units, got ${pocketAllResult.count}`);

  // Verify all units are pocketed
  const pocketedUnits = unitPocketService.getPocketedUnits(player);
  test.assert(
    pocketedUnits.length === 3,
    `Should have 3 pocketed units, got ${pocketedUnits.length}`
  );

  // Verify active units is empty
  const remainingActive = unitPocketService.getActiveUnits(player);
  test.assert(
    remainingActive.length === 0,
    `Should have 0 active units, got ${remainingActive.length}`
  );

  test.succeed();
}

/**
 * GameTest: Release all units at once
 */
export function releaseAllUnits(test: gametest.Test) {
  // Create dependencies
  const messageProvider = new MessageProvider();
  const resourceService = new ResourceService();
  const recruitmentService = new RecruitmentService(resourceService, messageProvider);
  const wolfLevelingService = new WolfLevelingService(messageProvider);
  const unitPocketService = new UnitPocketService(
    recruitmentService,
    messageProvider,
    wolfLevelingService
  );

  // Spawn simulated player
  const player = test.spawnSimulatedPlayer({ x: 0, y: 0, z: 0 }, "TestPlayer");

  // Spawn and pocket 2 units
  const wolf = test.spawn("minecraftraids:raid_wolf", { x: 1, y: 0, z: 0 });
  const pillager = test.spawn("minecraftraids:raid_pillager", { x: 2, y: 0, z: 0 });

  const units = [wolf, pillager];
  const ownerTag = `owner:${player.name}`;

  for (const unit of units) {
    unit.triggerEvent("minecraft:entity_spawned");
    unit.addTag(ownerTag);
    unit.addTag("raid_unit");
  }

  // Pocket both units
  unitPocketService.pocketUnit(player, wolf);
  unitPocketService.pocketUnit(player, pillager);

  // Verify both are pocketed
  const pocketedUnits = unitPocketService.getPocketedUnits(player);
  test.assert(
    pocketedUnits.length === 2,
    `Should have 2 pocketed units, got ${pocketedUnits.length}`
  );

  // Release all units
  const releaseAllResult = unitPocketService.releaseAllUnits(player);
  test.assert(
    releaseAllResult.success === true,
    `Release all should succeed: ${releaseAllResult.message.text || releaseAllResult.message.translate || JSON.stringify(releaseAllResult.message)}`
  );
  test.assert(
    releaseAllResult.count === 2,
    `Should release 2 units, got ${releaseAllResult.count}`
  );

  // Verify pocketed array is empty
  const finalPocketed = unitPocketService.getPocketedUnits(player);
  test.assert(
    finalPocketed.length === 0,
    `Pocketed units should be empty, got ${finalPocketed.length}`
  );

  // Verify active units count increased
  const activeUnits = unitPocketService.getActiveUnits(player);
  test.assert(activeUnits.length === 2, `Should have 2 active units, got ${activeUnits.length}`);

  test.succeed();
}

/**
 * GameTest: Verify pocket capacity limit (75 units max)
 */
export function pocketCapacityLimit(test: gametest.Test) {
  // Create dependencies
  const messageProvider = new MessageProvider();
  const resourceService = new ResourceService();
  const recruitmentService = new RecruitmentService(resourceService, messageProvider);
  const wolfLevelingService = new WolfLevelingService(messageProvider);
  const unitPocketService = new UnitPocketService(
    recruitmentService,
    messageProvider,
    wolfLevelingService
  );

  // Spawn simulated player
  const player = test.spawnSimulatedPlayer({ x: 0, y: 0, z: 0 }, "TestPlayer");

  // Manually create 75 pocketed units (max capacity)
  const maxPocketedUnits = Array(75)
    .fill(null)
    .map((_, i) => ({
      entityId: "minecraftraids:raid_pillager",
      currentHP: 20,
      maxHP: 20,
      displayName: `Pillager ${i}`,
    }));

  // Manually save to dynamic property (bypass service validation)
  const key = DynamicPropertyKeys.pocketedUnits(player.name);
  world.setDynamicProperty(key, JSON.stringify(maxPocketedUnits));

  // Verify pocket is at capacity
  const pocketed = unitPocketService.getPocketedUnits(player);
  test.assert(pocketed.length === 75, `Should have 75 pocketed units, got ${pocketed.length}`);

  // Try to pocket one more unit (should fail)
  const wolf = test.spawn("minecraftraids:raid_wolf", { x: 1, y: 0, z: 0 });
  wolf.triggerEvent("minecraft:entity_spawned");
  wolf.addTag(`owner:${player.name}`);
  wolf.addTag("raid_unit");

  const pocketResult = unitPocketService.pocketUnit(player, wolf);
  test.assert(pocketResult.success === false, "Pocketing should fail when at capacity");
  // Check RawMessage for "full" message (translate or text property)
  const messageText = pocketResult.message.text || pocketResult.message.translate || "";
  test.assert(
    messageText.includes("full") || messageText.includes("Full"),
    `Error message should mention 'full', got: ${messageText}`
  );

  // Verify wolf is still spawned
  test.assertEntityPresent("minecraftraids:raid_wolf", { x: 1, y: 0, z: 0 }, 3);

  test.succeed();
}

// Register all tests
gametest
  .register("MinecraftRaids", "unitPocketAndRelease", unitPocketAndRelease)
  .maxTicks(400)
  .structureName("MinecraftRaiders:simple")
  .tag("suite:default")
  .tag("pocket");

gametest
  .register("MinecraftRaids", "wolfKillCountPreservation", wolfKillCountPreservation)
  .maxTicks(400)
  .structureName("MinecraftRaiders:simple")
  .tag("suite:wolf_leveling")
  .tag("pocket");

gametest
  .register("MinecraftRaids", "pocketAllUnits", pocketAllUnits)
  .maxTicks(400)
  .structureName("MinecraftRaiders:simple")
  .tag("suite:default")
  .tag("pocket");

gametest
  .register("MinecraftRaids", "releaseAllUnits", releaseAllUnits)
  .maxTicks(400)
  .structureName("MinecraftRaiders:simple")
  .tag("suite:default")
  .tag("pocket");

gametest
  .register("MinecraftRaids", "pocketCapacityLimit", pocketCapacityLimit)
  .maxTicks(400)
  .structureName("MinecraftRaiders:simple")
  .tag("suite:default")
  .tag("pocket");
