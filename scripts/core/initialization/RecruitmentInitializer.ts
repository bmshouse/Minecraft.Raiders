import { IInitializer } from "./IInitializer";
import { IRecruitmentService } from "../recruitment/IRecruitmentService";

/**
 * Initializer for the recruitment system.
 * Currently minimal, but can be extended to handle entity death events,
 * cleanup when players leave, etc.
 */
export class RecruitmentInitializer implements IInitializer {
  // RecruitmentService reserved for future event subscriptions
  // (entity death events, player cleanup, etc.)
  // @ts-expect-error - Parameter reserved for future use
  constructor(private readonly recruitmentService: IRecruitmentService) {}

  initialize(): void {
    // Currently no event subscriptions needed
    // All recruitment happens through UI interactions in PlayerBookService
    // Future enhancements could include:
    // - Subscribe to entity death events to notify player
    // - Subscribe to player leave events to cleanup units
    // - Subscribe to entity hurt events to show health status
  }
}
