# Testing Guide

This project follows Microsoft's recommended testing approach for Minecraft Bedrock scripts, combining unit tests for pure logic with in-game GameTest validation for Minecraft-specific features.

## Table of Contents

- [Build System Overview](#build-system-overview)
- [Development Workflow](#development-workflow)
- [Testing Strategy](#testing-strategy)
  - [Unit Tests (Vitest)](#unit-tests-vitest)
  - [GameTest Framework](#gametest-framework)
  - [Manual Testing](#manual-testing)
- [Release Process](#release-process)
- [Troubleshooting](#troubleshooting)

## Build System Overview

This project uses **separate build configurations** for development and production to avoid requiring Beta APIs in production releases.

### Manifest Files

The project maintains two manifest templates:

| File | Purpose | GameTest? | Beta APIs? | Tracked in Git? |
|------|---------|-----------|------------|-----------------|
| `manifest.prod.json` | Production template | ❌ No | ❌ Not required | ✅ Yes |
| `manifest.dev.json` | Development template | ✅ Yes | ✅ Required | ✅ Yes |
| `manifest.json` | Generated during build | Depends on build | Depends on build | ❌ No (gitignored) |

**How it works:**
- `manifest.json` is auto-generated from `.prod.json` or `.dev.json` depending on the build command
- The generated `manifest.json` is gitignored and recreated on each build
- This allows development testing with GameTest while keeping production builds clean

### Build Commands

| Command | Entry Point | Manifest | GameTest | Beta APIs | Use Case |
|---------|-------------|----------|----------|-----------|----------|
| `npm run build` | `main.ts` | Production | ❌ No | ❌ Not required | Production builds |
| `npm run build:dev` | `main-dev.ts` | Development | ✅ Yes | ✅ Required | Development builds |
| `npm run local-deploy` | `main-dev.ts` | Development | ✅ Yes | ✅ Required | Live development |
| `npm run mcaddon` | `main.ts` | Production | ❌ No | ❌ Not required | Distribution package |

### Entry Points

- **`scripts/main.ts`** - Production entry point (no GameTest imports)
- **`scripts/main-dev.ts`** - Development entry point (imports all GameTest files)

### Key Takeaway

✅ **Production builds (`npm run mcaddon`)** work without Beta APIs
✅ **Development builds (`npm run local-deploy`)** include GameTest for testing

## Development Workflow

### Quick Start

```bash
# Install dependencies
npm install

# Start live development (auto-rebuild on file changes)
npm run local-deploy

# In Minecraft:
# 1. Enable "GameTest Framework" experiment
# 2. Add "Minecraft Raiders (Dev)" behavior pack to world
# 3. Load world and test features
```

### Development Commands

```bash
# Watch mode - auto-rebuild and deploy on file changes
npm run local-deploy

# Build once (development version with GameTest)
npm run build:dev

# Run unit tests in watch mode
npm test:watch

# Run unit tests with UI dashboard
npm test:ui

# Lint code
npm run lint

# Fix linting issues automatically
npm run lint --fix
```

### Typical Development Cycle

1. **Start watching**: `npm run local-deploy`
2. **Edit TypeScript files** in `scripts/`
3. **Save** - automatically rebuilds and deploys
4. **Reload Minecraft world** to see changes
5. **Run tests** to validate:
   - Unit tests: `npm test:watch` (in separate terminal)
   - GameTests: `/gametest runset batch` (in-game)
   - Manual testing: Play the game!

## Testing Strategy

This project uses a **hybrid testing approach**:

1. **Unit Tests (Vitest)** - Pure TypeScript logic without Minecraft APIs
2. **GameTest Framework** - In-game integration tests for Minecraft-specific features
3. **Manual Testing** - User experience and visual validation

### Why This Approach?

Microsoft's official samples don't mock the Minecraft API because:

- **Tight Runtime Coupling** - The API is deeply integrated with Minecraft's engine
- **Mocking Defeats Purpose** - Mocks disconnect from reality; real tests validate actual behavior
- **Real Validation** - GameTest runs code IN Minecraft, proving it works
- **TypeScript Safety** - Compiler provides static type checking
- **Industry Standard** - Aligns with Microsoft's recommended approach

### Division of Responsibilities

| Test Type | What | Where | When | Example |
|-----------|------|-------|------|---------|
| **Unit** | Pure logic, message handling | Vitest, offline | Every save | `MessageProvider.test.ts` |
| **GameTest** | Minecraft interactions, entity behavior | In-game | During development | `WolfLevelingGameTest.ts` |
| **Manual** | User experience, visual feedback | Minecraft client | Before release | Wolf leveling progression |

## Unit Tests (Vitest)

### What Gets Unit Tested

✅ **MessageProvider** - Message retrieval and fallback logic
✅ **Pure business logic** - No Minecraft API dependencies
✅ **Utility functions** - Configuration parsing, formatting
✅ **Fast, isolated tests** - Run offline without Minecraft

❌ **NOT unit tested:**
- Code that imports `@minecraft/server`
- World interactions
- Entity behavior
- Chat message output to players

**Why not?** These require Minecraft's runtime. Use GameTest or manual testing instead.

### Running Unit Tests

```bash
npm test              # Run all unit tests once
npm test:watch       # Run tests in watch mode (recommended for development)
npm test:ui          # Run tests with interactive UI dashboard
```

### Example: MessageProvider Tests

The `scripts/core/messaging/MessageProvider.test.ts` file demonstrates TDD for pure logic:

```typescript
import { describe, it, expect } from "vitest";
import { MessageProvider } from "./MessageProvider";

describe("MessageProvider", () => {
  it("should retrieve existing messages", () => {
    const provider = new MessageProvider();
    const message = provider.getMessage("mc.raiders.welcome");
    expect(message.text).toBe("Welcome to Minecraft Raiders!");
  });

  it("should return fallback for missing keys", () => {
    const provider = new MessageProvider();
    const fallback = provider.getMessage("missing.key", "Fallback");
    expect(fallback).toBe("Fallback");
  });
});
```

**Benefits:**
- ⚡ Fast execution (milliseconds)
- 🚀 No Minecraft required
- 🔄 Can run in CI/CD
- 💡 Tight feedback loop during development

## GameTest Framework

### What Gets GameTest Tested

GameTests validate **Minecraft-specific functionality** that requires the runtime:

- **WelcomeGameTest** - Welcome system initialization and player spawn events
- **MessageProviderGameTest** - Message provider functionality in actual game context
- **PlayerListGameTest** - Player book UI rendering and interaction
- **RaidPartyGameTest** - Raid party system, wolf taming, and management
- **WolfLevelingGameTest** - Wolf leveling progression and stat changes
- **RecruitmentGameTest** - Unit recruitment and resource spending
- **RaidCampGameTest** - Raid camp mechanics and rewards
- **UnitPocketGameTest** - Unit pocketing and release mechanics

### Prerequisites

**1. Enable GameTest Framework Experiment**

In Minecraft Bedrock:
- Settings → Experiments → GameTest Framework → **Enable**
- This enables the `/gametest` command

**2. Deploy Development Build**

```bash
npm run local-deploy
```

This generates the **development manifest** (with GameTest dependency) and deploys to Minecraft.

**3. Create World with Pack**

- Create new world or open existing
- Add **"Minecraft Raiders (Dev)"** behavior pack
- Ensure experiments are enabled

### Running GameTests

#### Batch Execution (Recommended)

Run multiple tests at once using tag-based commands:

```bash
# Run ALL tests at once (15+ tests)
/gametest runset batch

# Run tests by suite
/gametest runset suite:default          # Core system tests
/gametest runset suite:raidparty        # Raid party & wolves tests
/gametest runset suite:wolf_leveling    # Wolf progression tests
```

#### Individual Tests

```bash
# Core tests
/gametest run MinecraftRaiders:welcomeMessage
/gametest run MinecraftRaiders:messageProvider
/gametest run MinecraftRaiders:playerBookInitializer
/gametest run MinecraftRaiders:bookNavigationMessages

# Raid party tests
/gametest run MinecraftRaiders:wolfTaming
/gametest run MinecraftRaiders:wolfQuery
/gametest run MinecraftRaiders:wolfHealth
/gametest run MinecraftRaiders:playerBookService
/gametest run MinecraftRaiders:raidPartyMessages

# Wolf leveling tests
/gametest run MinecraftRaiders:wolfStartsAtLevel1
/gametest run MinecraftRaiders:wolfCanReachLevel2
/gametest run MinecraftRaiders:wolfCanReachLevel3
/gametest run MinecraftRaiders:babyWolfStartsAtLevel1
/gametest run MinecraftRaiders:wolfLevelProgression
/gametest run MinecraftRaiders:wolfResetToLevel1
```

#### Debugging Commands

```bash
/gametest pos          # Show test position
/gametest list         # List all available tests
/gametest clearall 100 # Clear test structures in 100-block radius
/gametest showlog      # Show detailed test logs
```

#### Viewing Test Output

- **Chat messages** - Pass/fail appears in chat
- **Content Log** - Detailed output and assertions
  - Settings → Creator → Enable Content Log GUI
  - Tests use `console.warn()` for detailed logging
  - View assertions, errors, and debug output

### Understanding GameTest Structure Blocks

#### What Are Structure Blocks?

Structure blocks are special Minecraft blocks used to save and load building structures. In GameTest, structure files (`.mcstructure`) define the test environment.

**Key Concepts:**
- Each GameTest requires a structure file in the behavior pack
- Structure files are in `behavior_packs/MinecraftRaiders/structures/MinecraftRaiders/`
- Tests reference structures via `.structureName("MinecraftRaiders:simple")`
- Structure blocks can be placed in-world for proximity-based testing with `/gametest runthese`

#### Project Structure Files

This project includes pre-built structures. You don't need to create them manually:

| Structure File | Used By | Purpose |
|----------------|---------|---------|
| `simple.mcstructure` | 9 tests (default, raidparty suites) | Minimal flat platform |
| `wolfStartsAtLevel1.mcstructure` | wolfStartsAtLevel1 | Wolf spawn and level validation |
| `wolfCanReachLevel2.mcstructure` | wolfCanReachLevel2 | Level 2 progression test |
| `wolfCanReachLevel3.mcstructure` | wolfCanReachLevel3 | Level 3 (max level) test |
| `babyWolfStartsAtLevel1.mcstructure` | babyWolfStartsAtLevel1 | Wolf breeding test |
| `wolfLevelProgression.mcstructure` | wolfLevelProgression | Multi-level progression |
| `wolfResetToLevel1.mcstructure` | wolfResetToLevel1 | Level reset test |

#### Using `/gametest runthese` (Proximity-Based)

If you want to use proximity-based testing:

1. **Enable Education Edition** in world settings (for structure block access)
2. **Get structure block**: `/give @s structure_block`
3. **Place and configure**:
   - Set mode to "Load"
   - Reference structure: `MinecraftRaiders:simple`
4. **Run nearby tests**: `/gametest runthese` (runs tests within ~100 blocks)

**Note:** For comprehensive testing without manual structure placement, use `/gametest runset batch` instead.

### Common GameTest Patterns

- **Behavior pack events vs API state** - Key distinction that prevents test failures
- **Entity initialization** - Why `test.spawn()` needs `entity_spawned` event
- **Taming entities** - Use `tameable.tame(player)`, NOT `triggerEvent("minecraft:on_tame")`
- **SimulatedPlayer** - When and how to spawn test players
- **Common pitfalls** - Troubleshooting table

This guidance is **essential** for writing correct entity tests.

### Example: WolfLevelingGameTest

The wolf leveling system includes comprehensive GameTests:

```typescript
import * as gametest from "@minecraft/server-gametest";
import { EntityComponentTypes } from "@minecraft/server";

export function wolfCanReachLevel2(test: gametest.Test) {
  // Spawn and initialize wolf
  const wolf = test.spawn("minecraft:wolf", { x: 1, y: 0, z: 0 });
  wolf.triggerEvent("minecraft:entity_spawned");

  // Tame with simulated player
  const player = test.spawnSimulatedPlayer({ x: 0, y: 0, z: 0 }, "TestPlayer");
  const tameable = wolf.getComponent(EntityComponentTypes.Tameable);
  tameable.tame(player);

  // Simulate 5 kills to reach level 2
  const wolfLevelingService = new WolfLevelingService(messageProvider);
  for (let i = 0; i < 5; i++) {
    wolfLevelingService.recordKill(wolf, player);
  }

  // Verify level 2 stats
  const health = wolf.getComponent(EntityComponentTypes.Health);
  test.assert(health.defaultValue === 30, "Level 2 should have 30 HP");

  test.succeed();
}

gametest.register("MinecraftRaiders", "wolfCanReachLevel2", wolfCanReachLevel2)
  .structureName("MinecraftRaiders:wolfCanReachLevel2")
  .tag("suite:wolf_leveling")
  .tag("batch");
```

**Run it:**
```bash
/gametest run MinecraftRaiders:wolfCanReachLevel2
```

## Manual Testing

Manual testing validates **user experience** and **visual feedback** that automated tests can't cover.

### Primary Testing Method

```bash
npm run local-deploy
```

This command:
- Watches for TypeScript changes
- Recompiles automatically
- Generates development manifest (with GameTest)
- Deploys to Minecraft's development pack folder
- Allows rapid iteration

### Testing in Minecraft

1. **Launch Minecraft Bedrock**
2. **Create/Load World**
   - Add "Minecraft Raiders (Dev)" behavior pack
   - Enable experiments if needed
3. **Verify Core Functionality**
   - Welcome message appears on spawn
   - Player receives book and compass
   - Check Content Log for errors
4. **Test Features**
   - Open player book (right-click)
   - Navigate UI sections
   - Test recruitment system
   - Test raid camps

### Manual Wolf Leveling Testing

**Complete test sequence:**

#### 1. Tame a Wolf

```bash
# Optionally spawn one for quick testing
/summon wolf
```

- Find/summon a wolf
- Right-click with bones to tame
- Verify collar appears (colored)

#### 2. Verify Level 1 (Base Stats)

- Wolf should have normal size (1.0x scale)
- 20 HP, 4 damage (not visible, but baseline)

#### 3. Test Level 1 → 2 Progression

```bash
# Spawn 5 hostile mobs
/summon zombie
/summon skeleton
/summon creeper
/summon spider
/summon zombie
```

- Let wolf kill all 5 mobs (auto-attacks nearby hostiles)
- Watch for chat: **"Your wolf leveled up to Level 2!"**
- **Visual check**: Wolf should grow larger (1.15x scale)
- **Stats check**: 30 HP, 6 damage

#### 4. Test Level 2 → 3 Progression

```bash
# Spawn 10 more hostile mobs (15 total needed for level 3)
/summon skeleton
/summon zombie
/summon creeper
/summon spider
/summon enderman
/summon phantom
/summon pillager
/summon blaze
/summon witch
/summon ravager
```

- Let wolf kill all 10 mobs
- Watch for chat: **"Your wolf leveled up to Level 3!"**
- **Visual check**: Wolf should be noticeably larger (1.3x scale)
- **Stats check**: 40 HP, 8 damage

#### 5. Test Persistence

- Level up a wolf to Level 3
- Save and quit world
- Reload world
- **Verify**: Wolf retains level and size (dynamic properties persist)

#### 6. Test Passive Mobs Don't Count

```bash
/summon chicken
/summon cow
/summon pig
```

- Have wolf kill passive mobs
- **Verify**: Kill count does NOT increase (only hostile mobs count)

#### 7. Test Owner Notifications

- Stand near wolf when it levels up
- **Verify**: You receive chat notification with level number and kill count

#### 8. Test Baby Wolves (Breeding)

- Breed two tamed wolves with meat
- Wait for baby to grow
- Have it kill hostile mobs
- **Verify**: Baby wolf starts at Level 1 and can progress normally

### Using Content Log

Monitor pack errors and debug output:

- Settings → Creator → Enable Content Log GUI
- View errors, warnings, and console output
- Essential for debugging complex behaviors

## Release Process

### Creating a Distribution Package

When you're ready to release:

```bash
npm run mcaddon
```

**What this does:**
1. ✅ Generates **production manifest** (no GameTest, no Beta APIs)
2. ✅ Builds with production entry point (`main.ts`)
3. ✅ Creates `.mcaddon` file in `dist/packages/`

**Output:**
- `dist/packages/MinecraftRaiders.mcaddon` - Installable package
- `dist/packages/MinecraftRaiders_bp.mcpack` - Behavior pack only
- `dist/packages/MinecraftRaiders_rp.mcpack` - Resource pack only

### Pre-Release Checklist

Before running `npm run mcaddon`:

```bash
# 1. Run linter and fix issues
npm run lint
npm run lint --fix

# 2. Run all unit tests
npm test

# 3. Test in development mode
npm run local-deploy

# 4. Run all GameTests in-game
/gametest runset batch

# 5. Manual testing
# - Test all major features
# - Verify welcome messages
# - Test wolf leveling
# - Test recruitment system
# - Test raid camps
# - Check for visual bugs

# 6. Build production package
npm run mcaddon
```

### Installing the .mcaddon

1. Locate `dist/packages/MinecraftRaiders.mcaddon`
2. **Double-click** the file (Windows) or open with Minecraft
3. Minecraft imports the pack automatically
4. Create new world or add to existing world
5. **No Beta APIs required!** ✅

### Distribution

Share the `.mcaddon` file via:
- GitHub releases
- Minecraft marketplace submission
- Direct file sharing
- Community platforms (MCPEDL, etc.)

**Users don't need:**
- Node.js
- TypeScript
- Build tools
- Beta APIs enabled ✅

## Troubleshooting

### Unit Test Errors

#### Error: Failed to resolve entry for "@minecraft/server"

```
Failed to resolve entry for package "@minecraft/server"
```

**Cause:** Test file imports Minecraft APIs (can't be unit tested)

**Solution:**
- Convert to GameTest, OR
- Refactor to extract pure logic without Minecraft imports

**Example:**
```typescript
// ❌ Can't unit test - imports @minecraft/server
import { Player } from "@minecraft/server";
export function sendMessage(player: Player) { ... }

// ✅ Can unit test - pure logic
export function formatMessage(playerName: string): string { ... }
```

### GameTest Not Running

#### 1. GameTest Framework Disabled

**Symptom:** `/gametest` command not available

**Solution:**
- Settings → Experiments → GameTest Framework → Enable
- Restart Minecraft
- Reload world

#### 2. Pack Not Deployed

**Symptom:** Test not found or old code running

**Solution:**
```bash
npm run local-deploy
# Reload world in Minecraft
```

#### 3. Test Not Registered

**Symptom:** Test doesn't appear in `/gametest list`

**Solution:**
- Ensure test file is imported in `scripts/main-dev.ts`
- Rebuild: `npm run build:dev`
- Reload world

#### 4. Wrong Manifest (Production instead of Dev)

**Symptom:** GameTest dependency missing

**Solution:**
```bash
# Use development build (includes GameTest)
npm run local-deploy

# NOT production build
# npm run build  ❌
```

### GameTest Failures

#### GameTest Says "Failed"

1. **Check chat** for error message
2. **Run** `/gametest showlog` for details
3. **Check Content Log** (Settings → Creator)
4. **Add assertions** with descriptive messages:
   ```typescript
   test.assert(condition, "Descriptive error message explaining what failed");
   ```

#### Entity State Assertions Failing

**Symptom:** Component exists but `isTamed`, `isDying`, etc. is wrong

**Cause:** Confusing component groups (behavior pack) with API state (TypeScript)

**Solution:** Use script API methods, NOT events

```typescript
// ❌ WRONG - event doesn't set API state
wolf.triggerEvent("minecraft:on_tame");
test.assert(tameable.isTamed === true, "FAILS - still false!");

// ✅ CORRECT - API method sets API state
const player = test.spawnSimulatedPlayer({ x: 0, y: 0, z: 0 }, "Player");
tameable.tame(player);
test.assert(tameable.isTamed === true, "PASSES!");
```

#### Entity Components Missing After Spawn

**Symptom:** NullReferenceError when calling `getComponent()`

**Cause:** `test.spawn()` doesn't auto-trigger `entity_spawned` event

**Solution:** Manually trigger initialization

```typescript
const wolf = test.spawn("minecraft:wolf", { x: 1, y: 0, z: 0 });
wolf.triggerEvent("minecraft:entity_spawned");  // ← Add this!

const tameable = wolf.getComponent(EntityComponentTypes.Tameable);  // Now safe
```

### Build Errors

#### TypeScript Compilation Errors

```bash
# Check for type errors
npm run build

# Common fixes:
npm install          # Reinstall dependencies
npm run clean        # Clean build artifacts
npm run build        # Rebuild
```

#### Bundle Errors

**Symptom:** Build succeeds but pack doesn't work

**Solution:**
- Check `dist/scripts/main.js` was created
- Verify external modules listed in `just.config.ts`
- Check source maps in `dist/debug/`

### Production Package Issues

#### .mcaddon Requires Beta APIs

**Symptom:** After installing `.mcaddon`, Minecraft says Beta APIs required

**Cause:** Used wrong build command

**Solution:**
```bash
# ✅ CORRECT - Production build
npm run mcaddon

# ❌ WRONG - Development build
# npm run local-deploy
```

Verify the production manifest was used:
```bash
# Check manifest dependencies
cat behavior_packs/MinecraftRaiders/manifest.json
# Should NOT include "@minecraft/server-gametest"
```

#### Book or Compass Not Given

**Symptom:** Welcome message appears but no items given

**Possible causes:**
1. **Inventory full** - Clear inventory space
2. **Script error** - Check Content Log
3. **Wrong manifest** - Ensure production manifest is active

**Debug:**
```bash
# Check Content Log for errors
# Settings → Creator → Content Log GUI

# Manually give items for testing
/give @s minecraft_raids:player_list_book
/give @s minecraft_raids:raid_compass
```

### Local Deploy Issues

#### Files Not Updating

**Symptom:** Code changes don't appear in-game

**Solution:**
1. Check `npm run local-deploy` is still running
2. Wait for "finished" message after saving
3. **Reload world** in Minecraft (required!)
4. Check output directory has updated files

#### Manifest Keeps Reverting

**Symptom:** `manifest.json` changes unexpectedly

**Explanation:** This is expected behavior!
- `manifest.json` is auto-generated (gitignored)
- Edit `manifest.prod.json` or `manifest.dev.json` instead
- Build tasks regenerate `manifest.json` from templates

## Adding New Tests

### For Pure Logic (Unit Test)

1. **Create test file** alongside source:
   ```
   scripts/core/myModule/myModule.ts
   scripts/core/myModule/myModule.test.ts  ← Add this
   ```

2. **Write test**:
   ```typescript
   import { describe, it, expect } from "vitest";
   import { myFunction } from "./myModule";

   describe("myFunction", () => {
     it("should do something", () => {
       expect(myFunction(input)).toBe(expected);
     });
   });
   ```

3. **Run**:
   ```bash
   npm test:watch
   ```

### For Minecraft Features (GameTest)

1. **Create GameTest file**:
   ```typescript
   // scripts/gametests/MyFeatureGameTest.ts
   import * as gametest from "@minecraft/server-gametest";

   export function myFeatureTest(test: gametest.Test) {
     // Test your feature
     test.assert(condition, "Error message");
     test.succeed();
   }

   gametest.register("MinecraftRaiders", "myFeature", myFeatureTest)
     .structureName("MinecraftRaiders:simple")
     .tag("suite:default")
     .tag("batch");
   ```

2. **Import in dev entry point**:
   ```typescript
   // scripts/main-dev.ts
   import "./gametests/MyFeatureGameTest";
   ```

3. **Deploy and run**:
   ```bash
   npm run local-deploy
   ```

   In-game:
   ```bash
   /gametest run MinecraftRaiders:myFeature
   ```

## Continuous Integration

Current CI setup (for future `.github/workflows/` configuration):

1. **Lint** - Check code style
   ```bash
   npm run lint
   ```

2. **Build** - Compile and bundle
   ```bash
   npm run build
   ```

3. **Unit Tests** - Run Vitest
   ```bash
   npm test
   ```

4. **Package** - Create .mcaddon
   ```bash
   npm run mcaddon
   ```

**Note:** CI does NOT run GameTest (requires interactive Minecraft client).

## Resources

- [Microsoft Minecraft Scripting Samples](https://github.com/microsoft/minecraft-scripting-samples) - Official examples
- [Bedrock Wiki - GameTest](https://wiki.bedrock.dev/scripting/gametest/gametest-intro.html) - Community documentation
- [Vitest Documentation](https://vitest.dev/) - Unit testing framework
- [Minecraft Creator Documentation](https://learn.microsoft.com/en-us/minecraft/creator/) - Official creator docs
- [README.md](./README.md) - Project overview and features
