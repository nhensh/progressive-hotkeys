type Modifier = "cmd" | "ctrl" | "shift" | "alt";

const MODIFIER_ORDER: Modifier[] = ["cmd", "ctrl", "shift", "alt"];

const MODIFIER_ALIASES: Record<string, Modifier> = {
  cmd: "cmd",
  command: "cmd",
  meta: "cmd",
  win: "cmd",
  ctrl: "ctrl",
  control: "ctrl",
  shift: "shift",
  alt: "alt",
  option: "alt",
};

const MODIFIERS = new Set(Object.keys(MODIFIER_ALIASES));

const MODIFIER_KEYS = new Set(["control", "shift", "alt", "meta", "os", ""]);

const KEY_ALIASES: Record<string, string> = {
  esc: "escape",
};

type EventPhase = "capture" | "bubble";

type HotkeyDefinition =
  | { type: "chord"; combo: string }
  | { type: "sequence"; keys: string[] };

type HotkeyMatch = {
  element: HTMLElement;
  definition: HotkeyDefinition;
};

type SequenceMatch = HotkeyMatch & {
  definition: { type: "sequence"; keys: string[] };
};

let isInitialised = false;
let sequenceBuffer: string[] = [];
let sequenceTimer: ReturnType<typeof setTimeout> | undefined;
let captureHandler: ((event: KeyboardEvent) => void) | undefined;
let bubbleHandler: ((event: KeyboardEvent) => void) | undefined;

const SEQUENCE_TIMEOUT = 1000;

function normaliseKey(key: string): string {
  const lower = key.toLowerCase();

  if (lower === " ") {
    return "space";
  }

  return KEY_ALIASES[lower] ?? lower;
}

function isModifierKey(key: string): boolean {
  return MODIFIER_KEYS.has(key);
}

function parseHotkey(raw: string): HotkeyDefinition | undefined {
  const tokens = raw
    .toLowerCase()
    .split(/[\s+]+/)
    .filter(Boolean);

  if (tokens.length === 0) {
    return undefined;
  }

  const modifierTokens = tokens.slice(0, -1);
  const keyToken = tokens[tokens.length - 1];

  const allModifiers = modifierTokens.every((token) => MODIFIERS.has(token));

  if (allModifiers && tokens.length > 1) {
    const canonicalModifiers = modifierTokens
      .map((token) => MODIFIER_ALIASES[token] ?? token)
      .filter((value, index, self) => self.indexOf(value) === index);

    const sortedModifiers = canonicalModifiers.sort(
      (a, b) => MODIFIER_ORDER.indexOf(a) - MODIFIER_ORDER.indexOf(b),
    );

    return {
      type: "chord",
      combo: [...sortedModifiers, normaliseKey(keyToken)].join("+"),
    };
  }

  if (tokens.length === 1) {
    return { type: "chord", combo: normaliseKey(keyToken) };
  }

  return { type: "sequence", keys: tokens.map(normaliseKey) };
}

function isMac(): boolean {
  if (typeof navigator === "undefined") {
    return false;
  }

  const platform = (navigator.platform ?? "").toLowerCase();
  const userAgent = (navigator.userAgent ?? "").toLowerCase();

  return platform.includes("mac") || userAgent.includes("mac");
}

function isWindows(): boolean {
  if (typeof navigator === "undefined") {
    return false;
  }

  const platform = (navigator.platform ?? "").toLowerCase();
  const userAgent = (navigator.userAgent ?? "").toLowerCase();

  return platform.includes("win") || userAgent.includes("win");
}

function isLinux(): boolean {
  if (typeof navigator === "undefined") {
    return false;
  }

  const platform = (navigator.platform ?? "").toLowerCase();
  const userAgent = (navigator.userAgent ?? "").toLowerCase();

  return platform.includes("linux") || userAgent.includes("linux");
}

function getCurrentPlatforms(): string[] {
  const platforms: string[] = [];

  if (isMac()) platforms.push("mac");
  if (isWindows()) platforms.push("win");
  if (isLinux()) platforms.push("linux");

  return platforms;
}

function parseHotkeys(raw: string): HotkeyDefinition[] {
  const currentPlatforms = getCurrentPlatforms();

  return raw
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const colon = part.indexOf(":");

      if (colon !== -1) {
        const platform = part.slice(0, colon).toLowerCase();

        if (["mac", "win", "linux"].includes(platform)) {
          if (!currentPlatforms.includes(platform)) {
            return undefined;
          }

          return parseHotkey(part.slice(colon + 1).trim());
        }
      }

      return parseHotkey(part);
    })
    .filter(
      (definition): definition is HotkeyDefinition => definition !== undefined,
    );
}

function buildChord(event: KeyboardEvent): string | undefined {
  const key = normaliseKey(event.key);

  if (isModifierKey(key)) {
    return undefined;
  }

  const parts: string[] = [];

  if (event.metaKey) parts.push("cmd");
  if (event.ctrlKey) parts.push("ctrl");
  if (event.shiftKey) parts.push("shift");
  if (event.altKey) parts.push("alt");

  parts.push(key);

  return parts.join("+");
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  const editableTags = ["INPUT", "TEXTAREA", "SELECT"];

  if (editableTags.includes(target.tagName)) {
    return true;
  }

  return target.isContentEditable;
}

function hasInputModifier(event: KeyboardEvent): boolean {
  return event.metaKey || event.ctrlKey || event.altKey;
}

function isDisabled(element: HTMLElement): boolean {
  if (element.hasAttribute("disabled")) {
    return true;
  }

  if (element.getAttribute("aria-disabled") === "true") {
    return true;
  }

  if (element.getAttribute("data-hotkey-disabled") !== null) {
    return true;
  }

  return false;
}

function isActionable(element: Element): element is HTMLElement {
  if (!(element instanceof HTMLElement)) {
    return false;
  }

  const tag = element.tagName;
  const role = element.getAttribute("role");
  const type = element.getAttribute("type");

  return (
    tag === "A" ||
    tag === "BUTTON" ||
    (tag === "INPUT" && type === "submit") ||
    role === "button"
  );
}

function isInActiveScope(element: HTMLElement): boolean {
  const scope = element.getAttribute("data-hotkey-scope");

  if (scope === null) {
    return true;
  }

  const active = element.closest("[data-hotkey-active]");

  if (!(active instanceof HTMLElement)) {
    return false;
  }

  return active.getAttribute("data-hotkey-scope") === scope;
}

function isRepeatAllowed(element: HTMLElement): boolean {
  return element.getAttribute("data-hotkey-allow-repeat") === "true";
}

function isInputAllowed(
  match: HotkeyMatch,
  event: KeyboardEvent,
  isEditing: boolean,
): boolean {
  if (!isEditing) {
    return true;
  }

  if (hasInputModifier(event)) {
    return true;
  }

  return match.element.getAttribute("data-hotkey-allow-in-input") === "true";
}

function isCaptureMatch(match: HotkeyMatch, phase: EventPhase): boolean {
  const wantsCapture =
    match.element.getAttribute("data-hotkey-capture") !== null;
  return (phase === "capture") === wantsCapture;
}

function findActionableElement(root: Element): HTMLElement | undefined {
  if (isActionable(root)) {
    return root;
  }

  const child = root.querySelector(
    'a, button, input[type="submit"], [role="button"]',
  );

  if (child instanceof HTMLElement) {
    return child;
  }

  return undefined;
}

function resolveTarget(element: HTMLElement): HTMLElement | undefined {
  const explicit = element.getAttribute("data-hotkey-target");

  if (explicit !== null) {
    const found =
      document.getElementById(explicit) ?? document.querySelector(explicit);

    if (found instanceof HTMLElement) {
      return found;
    }

    return undefined;
  }

  return findActionableElement(element) ?? element;
}

function clearSequenceTimeout(): void {
  if (sequenceTimer !== undefined) {
    clearTimeout(sequenceTimer);
    sequenceTimer = undefined;
  }
}

function clearSequenceBuffer(): void {
  clearSequenceTimeout();
  sequenceBuffer = [];
}

function getAllHotkeys(): HotkeyMatch[] {
  const matches: HotkeyMatch[] = [];

  const elements = document.querySelectorAll("[data-hotkey]");

  Array.from(elements).forEach((element) => {
    const raw = element.getAttribute("data-hotkey");

    if (raw === null) {
      return;
    }

    if (!(element instanceof HTMLElement)) {
      return;
    }

    parseHotkeys(raw).forEach((definition) => {
      matches.push({ element, definition });
    });
  });

  return matches;
}

function isSequenceMatch(match: HotkeyMatch): match is SequenceMatch {
  return match.definition.type === "sequence";
}

function isChordMatch(
  match: HotkeyMatch,
): match is HotkeyMatch & { definition: { type: "chord"; combo: string } } {
  return match.definition.type === "chord";
}

function getAllActiveHotkeys(phase: EventPhase): HotkeyMatch[] {
  return getAllHotkeys().filter((match) => {
    if (isDisabled(match.element)) {
      return false;
    }

    if (!isInActiveScope(match.element)) {
      return false;
    }

    return isCaptureMatch(match, phase);
  });
}

function handleOnce(element: HTMLElement): void {
  if (element.getAttribute("data-hotkey-once") === "true") {
    element.removeAttribute("data-hotkey");
  }
}

function trigger(element: HTMLElement): void {
  const target = resolveTarget(element);

  if (!target || isDisabled(target)) {
    return;
  }

  if (isActionable(target) && !isDisabled(target)) {
    target.click();
    handleOnce(element);
    return;
  }

  const child = findActionableElement(target);

  if (child && !isDisabled(child)) {
    child.click();
    handleOnce(element);
    return;
  }

  if (target.tabIndex !== -1) {
    target.focus();
    handleOnce(element);
  }
}

function handleKeydown(event: KeyboardEvent, phase: EventPhase): void {
  const isEditing = isEditableTarget(event.target);
  const activeMatches = getAllActiveHotkeys(phase);

  if (event.repeat) {
    const chord = buildChord(event);

    if (!chord) {
      return;
    }

    const chordMatch = activeMatches
      .filter(isChordMatch)
      .filter((match) => isInputAllowed(match, event, isEditing))
      .find((match) => match.definition.combo === chord);

    if (chordMatch && isRepeatAllowed(chordMatch.element)) {
      event.preventDefault();
      trigger(chordMatch.element);
    }

    return;
  }

  const chord = buildChord(event);

  if (chord) {
    const chordMatch = activeMatches
      .filter(isChordMatch)
      .filter((match) => isInputAllowed(match, event, isEditing))
      .find((match) => match.definition.combo === chord);

    if (chordMatch) {
      event.preventDefault();
      trigger(chordMatch.element);
      return;
    }
  }

  const pressed = normaliseKey(event.key);

  if (isModifierKey(pressed)) {
    return;
  }

  const activeSequences = activeMatches
    .filter(isSequenceMatch)
    .filter((match) => isInputAllowed(match, event, isEditing));

  if (activeSequences.length === 0) {
    if (phase === "bubble") {
      clearSequenceBuffer();
    }
    return;
  }

  sequenceBuffer.push(pressed);

  const fullMatch = activeSequences.find((match) => {
    const keys = match.definition.keys;

    return (
      keys.length === sequenceBuffer.length &&
      keys.every((key, index) => key === sequenceBuffer[index])
    );
  });

  if (fullMatch) {
    event.preventDefault();
    trigger(fullMatch.element);
    clearSequenceBuffer();
    return;
  }

  const hasPrefix = activeSequences.some((match) => {
    const keys = match.definition.keys;

    return (
      keys.length > sequenceBuffer.length &&
      keys
        .slice(0, sequenceBuffer.length)
        .every((key, index) => key === sequenceBuffer[index])
    );
  });

  if (hasPrefix) {
    clearSequenceTimeout();
    sequenceTimer = setTimeout(clearSequenceBuffer, SEQUENCE_TIMEOUT);
    return;
  }

  clearSequenceBuffer();
}

export function initHotkeys(): { destroy: () => void } {
  if (typeof document === "undefined" || isInitialised) {
    return { destroy: () => {} };
  }

  captureHandler = (event) => {
    handleKeydown(event, "capture");
  };

  bubbleHandler = (event) => {
    handleKeydown(event, "bubble");
  };

  document.addEventListener("keydown", captureHandler, true);
  document.addEventListener("keydown", bubbleHandler, false);
  isInitialised = true;

  return {
    destroy: () => {
      if (captureHandler) {
        document.removeEventListener("keydown", captureHandler, true);
      }

      if (bubbleHandler) {
        document.removeEventListener("keydown", bubbleHandler, false);
      }

      clearSequenceBuffer();
      isInitialised = false;
      captureHandler = undefined;
      bubbleHandler = undefined;
    },
  };
}
