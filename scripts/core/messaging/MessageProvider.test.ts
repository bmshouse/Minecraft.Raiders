import { describe, it, expect, beforeEach } from "vitest";
import { MessageProvider } from "./MessageProvider";
import type { IMessageProvider } from "./IMessageProvider";

describe("MessageProvider", () => {
  let provider: IMessageProvider;

  beforeEach(() => {
    provider = new MessageProvider();
  });

  describe("getMessage", () => {
    it("should return RawMessage with translate property for valid keys", () => {
      const message = provider.getMessage("mc.raiders.welcome");
      expect(message).toEqual({ translate: "mc.raiders.welcome" });
    });

    it("should return RawMessage with translate for all standard message keys", () => {
      expect(provider.getMessage("mc.raiders.welcome")).toEqual({
        translate: "mc.raiders.welcome",
      });
      expect(provider.getMessage("mc.raiders.initialized")).toEqual({
        translate: "mc.raiders.initialized",
      });
      expect(provider.getMessage("mc.raiders.version")).toEqual({
        translate: "mc.raiders.version",
      });
      expect(provider.getMessage("mc.raiders.description")).toEqual({
        translate: "mc.raiders.description",
      });
    });

    it("should return RawMessage with translate for missing keys without fallback", () => {
      const message = provider.getMessage("non.existent.key");
      expect(message).toEqual({ translate: "non.existent.key" });
    });

    it("should ignore fallback parameter and use translate for non-overridden keys", () => {
      const message = provider.getMessage("non.existent.key", "Default message");
      // Fallback parameter is not used with .lang file translation
      expect(message).toEqual({ translate: "non.existent.key" });
    });

    it("should return RawMessage with translate even if fallback provided for valid key", () => {
      const message = provider.getMessage("mc.raiders.welcome", "Fallback");
      expect(message).toEqual({ translate: "mc.raiders.welcome" });
    });
  });

  describe("setMessage", () => {
    it("should add a runtime override and return it as RawMessage with text property", () => {
      provider.setMessage("custom.key", "Custom message");
      const message = provider.getMessage("custom.key");
      expect(message).toEqual({ text: "Custom message" });
    });

    it("should override a standard key with runtime value", () => {
      // Before override: should use .lang file translation
      const originalMessage = provider.getMessage("mc.raiders.welcome");
      expect(originalMessage).toEqual({ translate: "mc.raiders.welcome" });

      // After override: should use the override text
      provider.setMessage("mc.raiders.welcome", "Updated welcome");
      const updatedMessage = provider.getMessage("mc.raiders.welcome");
      expect(updatedMessage).toEqual({ text: "Updated welcome" });
    });

    it("should support adding multiple runtime overrides", () => {
      provider.setMessage("key1", "Message 1");
      provider.setMessage("key2", "Message 2");
      provider.setMessage("key3", "Message 3");

      expect(provider.getMessage("key1")).toEqual({ text: "Message 1" });
      expect(provider.getMessage("key2")).toEqual({ text: "Message 2" });
      expect(provider.getMessage("key3")).toEqual({ text: "Message 3" });
    });

    it("should distinguish between translate (no override) and text (override)", () => {
      // No override - uses translate
      const noOverride = provider.getMessage("mc.raiders.initialized");
      expect(noOverride).toEqual({ translate: "mc.raiders.initialized" });

      // With override - uses text
      provider.setMessage("mc.raiders.initialized", "Custom initialized");
      const withOverride = provider.getMessage("mc.raiders.initialized");
      expect(withOverride).toEqual({ text: "Custom initialized" });
    });
  });
});
