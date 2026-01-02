/**
 * Main entry point for Minecraft Raiders behavior pack
 *
 * This file orchestrates the initialization of all systems.
 * Follows SOLID principles:
 * - Single Responsibility: Only orchestrates initialization
 * - Open/Closed: Easy to add new initializers without modifying this file
 * - Dependency Injection: All dependencies are injected
 */

import { system } from "@minecraft/server";
import { MessageProvider } from "./core/messaging/MessageProvider";
import { WelcomeInitializer } from "./core/initialization/WelcomeInitializer";
import { PlayerBookInitializer } from "./core/initialization/PlayerBookInitializer";
import { PlayerBookService } from "./core/features/PlayerBookService";
import { WealthCalculationService } from "./core/features/WealthCalculationService";
import { WolfLevelingService } from "./core/features/WolfLevelingService";
import { WolfLevelingInitializer } from "./core/initialization/WolfLevelingInitializer";
import { ResourceService } from "./core/resources/ResourceService";
import { ResourceInitializer } from "./core/initialization/ResourceInitializer";
import { RecruitmentService } from "./core/recruitment/RecruitmentService";
import { RecruitmentInitializer } from "./core/initialization/RecruitmentInitializer";
import { UnitPocketService } from "./core/recruitment/UnitPocketService";
import { CampLocationGenerator } from "./core/features/raidcamp/CampLocationGenerator";
import { CampStateManager } from "./core/features/raidcamp/CampStateManager";
import { CampStructureBuilder } from "./core/features/raidcamp/CampStructureBuilder";
import { CampActivationService } from "./core/features/raidcamp/CampActivationService";
import { CampRewardService } from "./core/features/raidcamp/CampRewardService";
import { RaidCampService } from "./core/features/raidcamp/RaidCampService";
import { RaidCampInitializer } from "./core/initialization/RaidCampInitializer";
import { CompassNavigationService } from "./core/features/navigation/CompassNavigationService";
import { CompassInitializer } from "./core/initialization/CompassInitializer";
import { CampSelectionService } from "./core/features/navigation/CampSelectionService";
import { RaidCampUIService } from "./core/features/raidcamp/RaidCampUIService";
import { PlayerPowerCalculator } from "./core/features/scaling/PlayerPowerCalculator";
import { DefenderTracker } from "./core/features/raidcamp/DefenderTracker";
import { ConquestTracker } from "./core/features/raidcamp/ConquestTracker";
import type { IInitializer } from "./core/initialization/IInitializer";

/**
 * Initializes all pack systems
 * Uses dependency injection and composition pattern
 */
function initializePack(): void {
  // Create dependencies (Composition Root pattern)
  const messageProvider = new MessageProvider();

  // Resource system
  const resourceService = new ResourceService();

  // Recruitment system
  const recruitmentService = new RecruitmentService(resourceService, messageProvider);

  // Camp system foundation
  const campLocationGenerator = new CampLocationGenerator();
  const campStateManager = new CampStateManager();
  const campSelectionService = new CampSelectionService();
  const defenderTracker = new DefenderTracker(campStateManager);
  const conquestTracker = new ConquestTracker();

  // Wolf leveling system
  const wolfLevelingService = new WolfLevelingService(messageProvider);

  // Unit pocket system
  const unitPocketService = new UnitPocketService(
    recruitmentService,
    messageProvider,
    wolfLevelingService
  );

  // Wealth calculation service
  const wealthCalculationService = new WealthCalculationService(
    resourceService,
    recruitmentService,
    unitPocketService
  );

  // Player power calculator for dynamic difficulty scaling
  const playerPowerCalculator = new PlayerPowerCalculator(unitPocketService);

  // Raid camp services
  const campStructureBuilder = new CampStructureBuilder();
  const campActivationService = new CampActivationService(
    campStateManager,
    campStructureBuilder,
    playerPowerCalculator
  );
  const campRewardService = new CampRewardService(
    campStateManager,
    resourceService,
    messageProvider,
    defenderTracker,
    conquestTracker
  );
  const raidCampService = new RaidCampService(
    campLocationGenerator,
    campStateManager,
    campActivationService,
    campRewardService,
    defenderTracker,
    conquestTracker
  );

  // Navigation system (compass) with selection capability
  const compassNavigationService = new CompassNavigationService(
    campLocationGenerator,
    messageProvider,
    campSelectionService,
    conquestTracker
  );

  // Raid camp UI service (for compass interaction)
  const raidCampUIService = new RaidCampUIService(
    messageProvider,
    campLocationGenerator,
    campSelectionService,
    compassNavigationService,
    conquestTracker
  );

  // Player book service (moved here after compass service)
  const playerBookService = new PlayerBookService(
    messageProvider,
    resourceService,
    recruitmentService,
    unitPocketService,
    wealthCalculationService
  );

  // Create initializers
  const initializers: IInitializer[] = [
    new WelcomeInitializer(messageProvider),
    new ResourceInitializer(resourceService, messageProvider),
    new PlayerBookInitializer(playerBookService),
    new RecruitmentInitializer(recruitmentService),
    new WolfLevelingInitializer(wolfLevelingService),
    new RaidCampInitializer(raidCampService),
    new CompassInitializer(compassNavigationService, messageProvider, raidCampUIService),
  ];

  // Execute all initializers
  initializers.forEach((initializer) => initializer.initialize());
}

/**
 * Register startup event to initialize pack on world load
 * Note: Messages are sent via playerSpawn events, not at startup
 */
system.beforeEvents.startup.subscribe(() => {
  initializePack();
});
