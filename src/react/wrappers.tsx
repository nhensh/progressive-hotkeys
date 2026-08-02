import {
  type ReactNode,
  type ButtonHTMLAttributes,
  cloneElement,
  isValidElement,
} from "react";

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

function getAccessKey(hotkey: string): string | undefined {
  const firstBinding = hotkey.split(",")[0]?.trim() ?? "";
  const binding = firstBinding.replace(/^(mac|win|linux):/, "");
  const tokens = binding.split(/[\s+]+/).filter(Boolean);
  const lastToken = tokens[tokens.length - 1];

  if (lastToken && /^[a-z0-9]$/i.test(lastToken)) {
    return lastToken.toLowerCase();
  }

  return undefined;
}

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
  const accessKey = getAccessKey(hotkey);

  return (
    <span
      data-hotkey={hotkey.toLowerCase()}
      className={className}
      {...buildDataAttributes(options)}
    >
      {isValidElement(children) && accessKey
        ? cloneElement(children, { accessKey })
        : children}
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

  const accessKey = getAccessKey(hotkey);

  return (
    <button
      data-hotkey={hotkey.toLowerCase()}
      accessKey={accessKey}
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
