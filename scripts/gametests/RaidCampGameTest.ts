import * as gametest from "@minecraft/server-gametest";
import { CampLocationGenerator } from "../core/features/raidcamp/CampLocationGenerator";
import { CampStateManager } from "../core/features/raidcamp/CampStateManager";
import { CampStructureBuilder } from "../core/features/raidcamp/CampStructureBuilder";
import { CampActivationService } from "../core/features/raidcamp/CampActivationService";
import { CampConfiguration } from "../core/features/raidcamp/CampConfiguration";
import { CampTier } from "../core/features/raidcamp/ICampLocationGenerator";
import { DefenderTracker } from "../core/features/raidcamp/DefenderTracker";
import { ConquestTracker } from "../core/features/raidcamp/ConquestTracker";

/**
 * Test: Camp location generator produces deterministic camps
 */
export function campLocationDeterminism(test: gametest.Test) {
  const generator = new CampLocationGenerator();
  const centerPos = { x: 1000, y: 64, z: 1000 };

  // Get camps twice
  const camps1 = generator.getCampLocations(10, centerPos);
  const camps2 = generator.getCampLocations(10, centerPos);

  test.assert(camps1.length === camps2.length, "Camp count should be deterministic");
  test.assert(camps1.length > 0, "Should generate at least one camp");

  // Verify same positions
  for (let i = 0; i < camps1.length; i++) {
    test.assert(camps1[i].campId === camps2[i].campId, `Camp ${i} ID should match`);
    test.assert(camps1[i].position.x === camps2[i].position.x, `Camp ${i} X position should match`);
    test.assert(camps1[i].position.z === camps2[i].position.z, `Camp ${i} Z position should match`);
  }

  test.succeed();
}

/**
 * Test: Camp tier assignment based on distance
 */
export function campTierAssignment(test: gametest.Test) {
  const generator = new CampLocationGenerator();

  test.assert(generator.getTierForDistance(400) === CampTier.None, "Under 500 = None");
  test.assert(generator.getTierForDistance(600) === CampTier.Tier1, "500-999 = Tier1");
  test.assert(generator.getTierForDistance(1200) === CampTier.Tier2, "1000-1499 = Tier2");
  test.assert(generator.getTierForDistance(1700) === CampTier.Tier3, "1500-1999 = Tier3");
  test.assert(generator.getTierForDistance(2200) === CampTier.Tier4, "2000-2499 = Tier4");
  test.assert(generator.getTierForDistance(3000) === CampTier.Tier5, "2500+ = Tier5");

  test.succeed();
}

/**
 * Test: Camp structure building (beacon pyramid and decorations)
 */
export function beaconPyramidConstruction(test: gametest.Test) {
  const structureBuilder = new CampStructureBuilder();

  const dimension = test.getDimension();
  const testPos = test.worldLocation({ x: 3, y: 1, z: 3 });

  // Build camp structures (using Tier1 for test)
  structureBuilder
    .buildCampStructures(testPos, dimension, CampTier.Tier1)
    .then(() => {
      // Wait for block placement to complete (20 ticks + buffer = 25 ticks)
      test.runAfterDelay(25, () => {
        // Check 3x3 iron block base
        for (let x = -1; x <= 1; x++) {
          for (let z = -1; z <= 1; z++) {
            const block = dimension.getBlock({
              x: testPos.x + x,
              y: testPos.y,
              z: testPos.z + z,
            });

            test.assert(
              block?.typeId === "minecraft:iron_block",
              `Iron block at offset (${x}, ${z})`
            );
          }
        }

        // Check beacon on top
        const beaconBlock = dimension.getBlock({
          x: testPos.x,
          y: testPos.y + 1,
          z: testPos.z,
        });

        test.assert(beaconBlock?.typeId === "minecraft:beacon", "Beacon placed on top of pyramid");

        test.succeed();
      });
    })
    .catch((error: unknown) => {
      test.fail(`Beacon pyramid construction failed: ${error}`);
    });
}

/**
 * Test: Camp activation spawns defenders
 */
export function campActivationSpawnsDefenders(test: gametest.Test) {
  const stateManager = new CampStateManager();
  const structureBuilder = new CampStructureBuilder();
  const activationService = new CampActivationService(stateManager, structureBuilder);

  const dimension = test.getDimension();
  const testPos = test.worldLocation({ x: 5, y: 1, z: 5 });

  const camp = {
    campId: "test_camp_activation",
    position: testPos,
    tier: CampTier.Tier1,
    isGenerated: false,
  };

  // Activate camp
  activationService
    .activateCamp(camp, dimension)
    .then(() => {
      // Check camp state
      const state = stateManager.getCampState(camp.campId);
      test.assert(state.isActive, "Camp should be active");
      test.assert(state.beaconBuilt, "Beacon should be built");
      test.assert(state.activeDefenders.length > 0, "Should have defenders");

      // Verify defenders exist
      const defenders = dimension.getEntities({
        tags: [`camp_${camp.campId}`],
      });

      test.assert(defenders.length > 0, "Defenders should be spawned");

      // Verify defender tags
      for (const defender of defenders) {
        test.assert(defender.hasTag(`camp_${camp.campId}`), "Defender has camp tag");
        test.assert(defender.hasTag("camp_defender"), "Defender has camp_defender tag");
      }

      test.succeed();
    })
    .catch((error) => {
      test.fail(`Camp activation failed: ${error}`);
    });
}

/**
 * Test: Camp state persistence
 */
export function campStatePersistence(test: gametest.Test) {
  const stateManager = new CampStateManager();

  const testCampId = "test_camp_persistence";

  // Create and save state
  const state = stateManager.getCampState(testCampId);
  state.isActive = true;
  state.beaconBuilt = true;
  state.activeDefenders = ["defender1", "defender2"];
  stateManager.saveCampState(state);

  // Retrieve state
  const retrievedState = stateManager.getCampState(testCampId);

  test.assert(retrievedState.isActive === true, "isActive persisted");
  test.assert(retrievedState.beaconBuilt === true, "beaconBuilt persisted");
  test.assert(retrievedState.activeDefenders.length === 2, "Defender count persisted");
  test.assert(retrievedState.activeDefenders[0] === "defender1", "First defender ID persisted");
  test.assert(retrievedState.activeDefenders[1] === "defender2", "Second defender ID persisted");

  test.succeed();
}

/**
 * Test: Player conquest tracking and cooldown
 */
export function playerConquestCooldown(test: gametest.Test) {
  const conquestTracker = new ConquestTracker();

  const testPlayerId = "test_player_cooldown";
  const testCampId = "test_camp_cooldown";

  // Record conquest
  conquestTracker.recordConquest(testPlayerId, testCampId);

  // Check immediately - should NOT be able to conquer (cooldown active)
  const canConquerNow = conquestTracker.canConquer(testPlayerId, testCampId);
  test.assert(!canConquerNow, "Should be on cooldown immediately after conquest");

  // Check different camp - should be able to conquer
  const canConquerDifferentCamp = conquestTracker.canConquer(testPlayerId, "different_camp");
  test.assert(canConquerDifferentCamp, "Should be able to conquer different camp");

  // Check different player - should be able to conquer same camp
  const canConquerDifferentPlayer = conquestTracker.canConquer("different_player", testCampId);
  test.assert(canConquerDifferentPlayer, "Different player should be able to conquer");

  test.succeed();
}

/**
 * Test: Camp configuration provides valid configs for all tiers
 */
export function campConfigurationTiers(test: gametest.Test) {
  const tier1 = CampConfiguration.getConfigForTier(CampTier.Tier1);
  const tier2 = CampConfiguration.getConfigForTier(CampTier.Tier2);
  const tier3 = CampConfiguration.getConfigForTier(CampTier.Tier3);
  const tier4 = CampConfiguration.getConfigForTier(CampTier.Tier4);
  const tier5 = CampConfiguration.getConfigForTier(CampTier.Tier5);

  test.assert(tier1 !== undefined, "Tier 1 config exists");
  test.assert(tier2 !== undefined, "Tier 2 config exists");
  test.assert(tier3 !== undefined, "Tier 3 config exists");
  test.assert(tier4 !== undefined, "Tier 4 config exists");
  test.assert(tier5 !== undefined, "Tier 5 config exists");

  // Verify progressive rewards
  test.assert(tier2!.rewards.emeralds > tier1!.rewards.emeralds, "Tier 2 rewards > Tier 1");
  test.assert(tier3!.rewards.emeralds > tier2!.rewards.emeralds, "Tier 3 rewards > Tier 2");
  test.assert(tier4!.rewards.emeralds > tier3!.rewards.emeralds, "Tier 4 rewards > Tier 3");
  test.assert(tier5!.rewards.emeralds > tier4!.rewards.emeralds, "Tier 5 rewards > Tier 4");

  test.succeed();
}

/**
 * Test: Defender validation (isDefenderAlive checks actual entities)
 */
export function defenderValidation(test: gametest.Test) {
  const stateManager = new CampStateManager();
  const defenderTracker = new DefenderTracker(stateManager);

  const testCampId = "test_camp_defender_validation";

  // Spawn a test entity and tag it as defender
  const zombie = test.spawn("minecraft:zombie", { x: 10, y: 1, z: 10 });
  zombie.triggerEvent("minecraft:entity_spawned");
  zombie.addTag(`camp_${testCampId}`);
  zombie.addTag("camp_defender");
  zombie.addTag(`defender_id_${zombie.id}`);

  // Create camp state with this defender
  const state = stateManager.getCampState(testCampId);
  state.isActive = true;
  state.beaconBuilt = true;
  state.activeDefenders = [zombie.id];
  stateManager.saveCampState(state);

  // Check defender is alive
  const isAlive = defenderTracker.isDefenderAlive(testCampId);
  test.assert(isAlive, "Defender should be alive");

  // Kill defender
  zombie.kill();

  // Check defender is no longer alive
  const isAliveAfterKill = defenderTracker.isDefenderAlive(testCampId);
  test.assert(!isAliveAfterKill, "Defender should be dead");

  test.succeed();
}

/**
 * Test: Camp reset clears defenders
 */
export function campResetClearsDefenders(test: gametest.Test) {
  const stateManager = new CampStateManager();
  const structureBuilder = new CampStructureBuilder();
  const activationService = new CampActivationService(stateManager, structureBuilder);
  const dimension = test.getDimension();

  const testCampId = "test_camp_reset";

  // Spawn test defenders
  const zombie1 = test.spawn("minecraft:zombie", { x: 15, y: 1, z: 15 });
  zombie1.triggerEvent("minecraft:entity_spawned");
  zombie1.addTag(`camp_${testCampId}`);
  zombie1.addTag("camp_defender");
  zombie1.addTag(`defender_id_${zombie1.id}`);

  const zombie2 = test.spawn("minecraft:zombie", { x: 16, y: 1, z: 15 });
  zombie2.triggerEvent("minecraft:entity_spawned");
  zombie2.addTag(`camp_${testCampId}`);
  zombie2.addTag("camp_defender");
  zombie2.addTag(`defender_id_${zombie2.id}`);

  // Create camp state with defenders
  const state = stateManager.getCampState(testCampId);
  state.isActive = true;
  state.beaconBuilt = true;
  state.activeDefenders = [zombie1.id, zombie2.id];
  stateManager.saveCampState(state);

  // Reset camp
  activationService.resetCamp(testCampId);

  // Verify state cleared
  const resetState = stateManager.getCampState(testCampId);
  test.assert(!resetState.isActive, "Camp should be inactive");
  test.assert(resetState.activeDefenders.length === 0, "Defenders cleared");

  // Verify defenders removed
  const remainingDefenders = dimension.getEntities({
    tags: [`camp_${testCampId}`],
  });
  test.assert(remainingDefenders.length === 0, "All defenders removed");

  test.succeed();
}

/**
 * Test: Starter camp spawns zombie villagers instead of pillagers
 */
export function starterCampSpawnsZombieVillagers(test: gametest.Test) {
  const stateManager = new CampStateManager();
  const structureBuilder = new CampStructureBuilder();
  const activationService = new CampActivationService(stateManager, structureBuilder);
  const dimension = test.getDimension();
  const testPos = test.worldLocation({ x: 5, y: 1, z: 5 });

  const camp = {
    campId: "test_starter_zombie_villager",
    position: testPos,
    tier: CampTier.Starter,
    isGenerated: false,
  };

  activationService
    .activateCamp(camp, dimension)
    .then(() => {
      const defenders = dimension.getEntities({
        tags: [`camp_${camp.campId}`],
      });

      test.assert(defenders.length >= 2, "At least 2 defenders");
      test.assert(defenders.length <= 3, "At most 3 defenders");

      // Verify all are zombie villagers
      for (const defender of defenders) {
        test.assert(
          defender.typeId === "minecraftraids:camp_defender_zombie_villager",
          `Defender is zombie villager (got ${defender.typeId})`
        );
      }

      // Verify no pillagers spawned
      const hasPillager = defenders.some((d) => d.typeId.includes("pillager"));
      test.assert(!hasPillager, "No pillagers should spawn in starter camp");

      test.succeed();
    })
    .catch((error) => {
      test.fail(`Test failed: ${error}`);
    });
}

/**
 * Test: Tier 5 camp includes ravagers
 */
export function tier5CampIncludesRavagers(test: gametest.Test) {
  const stateManager = new CampStateManager();
  const structureBuilder = new CampStructureBuilder();
  const activationService = new CampActivationService(stateManager, structureBuilder);
  const dimension = test.getDimension();
  const testPos = test.worldLocation({ x: 10, y: 1, z: 10 });

  const camp = {
    campId: "test_tier5_ravager",
    position: testPos,
    tier: CampTier.Tier5,
    isGenerated: false,
  };

  activationService
    .activateCamp(camp, dimension)
    .then(() => {
      const allDefenders = dimension.getEntities({
        tags: [`camp_${camp.campId}`],
      });

      test.assert(allDefenders.length > 0, "Should have defenders");

      // Find ravagers
      const ravagers = allDefenders.filter(
        (e) => e.typeId === "minecraftraids:camp_defender_ravager"
      );

      test.assert(ravagers.length >= 1, `At least 1 ravager (found ${ravagers.length})`);
      test.assert(ravagers.length <= 2, `At most 2 ravagers (found ${ravagers.length})`);

      // Verify Tier 5 also has other defender types
      const hasEvoker = allDefenders.some((d) => d.typeId.includes("evoker"));
      test.assert(hasEvoker, "Tier 5 should still have evokers");

      test.succeed();
    })
    .catch((error) => {
      test.fail(`Test failed: ${error}`);
    });
}

// Register all tests - using simple.mcstructure for all tests
gametest
  .register("MinecraftRaiders", "campLocationDeterminism", campLocationDeterminism)
  .maxTicks(100)
  .structureName("MinecraftRaiders:simple")
  .tag("suite:raidcamp")
  .tag("batch");

gametest
  .register("MinecraftRaiders", "campTierAssignment", campTierAssignment)
  .maxTicks(20)
  .structureName("MinecraftRaiders:simple")
  .tag("suite:raidcamp")
  .tag("batch");

gametest
  .register("MinecraftRaiders", "beaconPyramidConstruction", beaconPyramidConstruction)
  .maxTicks(200)
  .structureName("MinecraftRaiders:beacon_test_7x5x7")
  .padding(5)
  .tag("suite:raidcamp")
  .tag("batch");

gametest
  .register("MinecraftRaiders", "campActivationSpawnsDefenders", campActivationSpawnsDefenders)
  .maxTicks(400)
  .structureName("MinecraftRaiders:simple")
  .padding(10)
  .tag("suite:raidcamp")
  .tag("batch");

gametest
  .register("MinecraftRaiders", "campStatePersistence", campStatePersistence)
  .maxTicks(100)
  .structureName("MinecraftRaiders:simple")
  .tag("suite:raidcamp")
  .tag("batch");

gametest
  .register("MinecraftRaiders", "playerConquestCooldown", playerConquestCooldown)
  .maxTicks(100)
  .structureName("MinecraftRaiders:simple")
  .tag("suite:raidcamp")
  .tag("batch");

gametest
  .register("MinecraftRaiders", "campConfigurationTiers", campConfigurationTiers)
  .maxTicks(20)
  .structureName("MinecraftRaiders:simple")
  .tag("suite:raidcamp")
  .tag("batch");

gametest
  .register("MinecraftRaiders", "defenderValidation", defenderValidation)
  .maxTicks(200)
  .structureName("MinecraftRaiders:simple")
  .padding(5)
  .tag("suite:raidcamp")
  .tag("batch");

gametest
  .register("MinecraftRaiders", "campResetClearsDefenders", campResetClearsDefenders)
  .maxTicks(200)
  .structureName("MinecraftRaiders:simple")
  .padding(5)
  .tag("suite:raidcamp")
  .tag("batch");

gametest
  .register(
    "MinecraftRaiders",
    "starterCampSpawnsZombieVillagers",
    starterCampSpawnsZombieVillagers
  )
  .maxTicks(400)
  .structureName("MinecraftRaiders:simple")
  .padding(10)
  .tag("suite:raidcamp")
  .tag("batch");

gametest
  .register("MinecraftRaiders", "tier5CampIncludesRavagers", tier5CampIncludesRavagers)
  .maxTicks(600)
  .structureName("MinecraftRaiders:simple")
  .padding(20)
  .tag("suite:raidcamp")
  .tag("batch");
