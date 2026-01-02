/**
 * Shared constants for the raid camp system
 * Centralized configuration to avoid duplication and ensure consistency
 */

/**
 * Grid spacing for camp placement (in blocks)
 * Camps are placed on a grid with this spacing, plus random offsets
 */
export const CAMP_GRID_SIZE = 500;

/**
 * Minimum distance from spawn before camps can appear (in blocks)
 * Starter camps appear at 100-200 blocks
 * Regular camps start at 500+ blocks
 */
export const SPAWN_BUFFER_RADIUS = 500;

/**
 * Distance from spawn for starter camps (in blocks)
 * Actual distance varies ±20 blocks using deterministic hashing
 */
export const STARTER_CAMP_DISTANCE = 150;

/**
 * Number of starter camps to generate (in cardinal directions)
 */
export const STARTER_CAMP_COUNT = 4;

/**
 * Player proximity radius for camp activation (in blocks)
 * When a player comes within this distance, the camp activates
 */
export const ACTIVATION_RADIUS = 50;

/**
 * Chunk radius for scanning around players
 * 10 chunks = 160 blocks
 */
export const SCAN_CHUNK_RADIUS = 10;

/**
 * Raid camp distances
 */
export const DISTANCE_NONE = 100;
export const DISTANCE_STARTER = 250;
export const DISTANCE_SPAWN = 500;
export const DISTANCE_TIER1 = 1000;
export const DISTANCE_TIER2 = 1500;
export const DISTANCE_TIER3 = 2000;
export const DISTANCE_TIER4 = 2500;
export const DISTANCE_TIER5 = 3000;
