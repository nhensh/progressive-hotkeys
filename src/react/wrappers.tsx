import { type ReactNode, type ButtonHTMLAttributes } from "react";

type HotkeyActionBase = {
  scope?: string;
  active?: boolean;
  target?: string;
  allowRepeat?: boolean;
  once?: boolean;
  capture?: boolean;
  allowInInput?: boolean;
  hint?: string;
};

type HotkeyActionProps = HotkeyActionBase & {
  hotkey: string;
  children: ReactNode;
  className?: string;
};

type HotkeyDataAttributes = {
  "data-hotkey-scope"?: string;
  "data-hotkey-active"?: string;
  "data-hotkey-target"?: string;
  "data-hotkey-allow-repeat"?: string;
  "data-hotkey-once"?: string;
  "data-hotkey-capture"?: string;
  "data-hotkey-allow-in-input"?: string;
  "data-hotkey-hint"?: string;
};

function buildDataAttributes(options: HotkeyActionBase): HotkeyDataAttributes {
  const attributes: HotkeyDataAttributes = {};

  if (options.scope) attributes["data-hotkey-scope"] = options.scope;
  if (options.active) attributes["data-hotkey-active"] = "";
  if (options.target) attributes["data-hotkey-target"] = options.target;
  if (options.allowRepeat) attributes["data-hotkey-allow-repeat"] = "true";
  if (options.once) attributes["data-hotkey-once"] = "true";
  if (options.capture) attributes["data-hotkey-capture"] = "";
  if (options.allowInInput) attributes["data-hotkey-allow-in-input"] = "true";
  if (options.hint) attributes["data-hotkey-hint"] = options.hint;

  return attributes;
}

export function HotkeyAction({
  hotkey,
  children,
  className,
  ...options
}: HotkeyActionProps) {
  return (
    <span
      data-hotkey={hotkey.toLowerCase()}
      className={className}
      {...buildDataAttributes(options)}
    >
      {children}
    </span>
  );
}

type HotkeyButtonProps = HotkeyActionBase &
  ButtonHTMLAttributes<HTMLButtonElement> & {
    hotkey: string;
  };

export function HotkeyButton({
  hotkey,
  children,
  ...props
}: HotkeyButtonProps) {
  const {
    scope,
    active,
    target,
    allowRepeat,
    once,
    capture,
    allowInInput,
    hint,
    ...buttonProps
  } = props;

  return (
    <button
      data-hotkey={hotkey.toLowerCase()}
      {...buildDataAttributes({
        scope,
        active,
        target,
        allowRepeat,
        once,
        capture,
        allowInInput,
        hint,
      })}
      {...buttonProps}
    >
      {children}
    </button>
  );
}
