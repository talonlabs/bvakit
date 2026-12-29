export interface CollectedField {
  name: string;
  id: string;
  type: string;
  placeholder: string;
  autocomplete: string;
  label: string;
  ariaLabel: string;
}

export function fillActiveElement(value: string): boolean {
  const dispatch = (node: Element, type: string): void => {
    node.dispatchEvent(new Event(type, { bubbles: true }));
  };
  const el = document.activeElement;
  if (!el) {
    return false;
  }
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    if (el.disabled || el.readOnly || el.matches(":disabled")) {
      return false;
    }
    const proto =
      el instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
    const descriptor = Object.getOwnPropertyDescriptor(proto, "value");
    if (descriptor?.set) {
      descriptor.set.call(el, value);
    } else {
      el.value = value;
    }
    dispatch(el, "input");
    dispatch(el, "change");
    return true;
  }
  if (el instanceof HTMLElement && el.isContentEditable) {
    el.textContent = value;
    dispatch(el, "input");
    dispatch(el, "change");
    return true;
  }
  return false;
}

export function collectVisibleFields(): CollectedField[] {
  const skipInputTypes = new Set([
    "hidden",
    "submit",
    "button",
    "reset",
    "image",
    "file",
    "checkbox",
    "radio",
    "range",
    "color",
  ]);
  const isVisible = (el: HTMLElement): boolean => {
    if (el.hidden) {
      return false;
    }
    const style = getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  };
  const labelFor = (el: HTMLElement): string => {
    const aria = el.getAttribute("aria-label") ?? "";
    if (el.id) {
      const escaped = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(el.id) : el.id;
      const labelled = document.querySelector(`label[for="${escaped}"]`);
      if (labelled?.textContent) {
        return `${labelled.textContent} ${aria}`.trim();
      }
    }
    const parent = el.closest("label");
    if (parent?.textContent) {
      return `${parent.textContent} ${aria}`.trim();
    }
    return aria;
  };
  const nodes = [
    ...document.querySelectorAll<HTMLElement>(
      "input, textarea, [contenteditable='true'], [contenteditable='']",
    ),
  ].filter((el) => {
    if (el instanceof HTMLInputElement && skipInputTypes.has(el.type)) {
      return false;
    }
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
      if (el.disabled || el.readOnly || el.matches(":disabled")) {
        return false;
      }
    }
    return isVisible(el);
  });
  return nodes.map((el) => {
    const input = el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement ? el : null;
    return {
      name: input?.name ?? el.getAttribute("name") ?? "",
      id: el.id ?? "",
      type:
        input instanceof HTMLInputElement
          ? input.type
          : el instanceof HTMLTextAreaElement
            ? "textarea"
            : "contenteditable",
      placeholder: input?.placeholder ?? "",
      autocomplete: input?.autocomplete ?? "",
      label: labelFor(el),
      ariaLabel: el.getAttribute("aria-label") ?? "",
    };
  });
}

export function applySmartFill(assignments: Array<{ index: number; value: string }>): number {
  const skipInputTypes = new Set([
    "hidden",
    "submit",
    "button",
    "reset",
    "image",
    "file",
    "checkbox",
    "radio",
    "range",
    "color",
  ]);
  const dispatch = (node: Element, type: string): void => {
    node.dispatchEvent(new Event(type, { bubbles: true }));
  };
  const fillElement = (el: Element | null, value: string): boolean => {
    if (!el) {
      return false;
    }
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
      if (el.disabled || el.readOnly || el.matches(":disabled")) {
        return false;
      }
      const proto =
        el instanceof HTMLTextAreaElement
          ? HTMLTextAreaElement.prototype
          : HTMLInputElement.prototype;
      const descriptor = Object.getOwnPropertyDescriptor(proto, "value");
      if (descriptor?.set) {
        descriptor.set.call(el, value);
      } else {
        el.value = value;
      }
      dispatch(el, "input");
      dispatch(el, "change");
      return true;
    }
    if (el instanceof HTMLElement && el.isContentEditable) {
      el.textContent = value;
      dispatch(el, "input");
      dispatch(el, "change");
      return true;
    }
    return false;
  };
  const isVisible = (el: HTMLElement): boolean => {
    if (el.hidden) {
      return false;
    }
    const style = getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  };
  const nodes = [
    ...document.querySelectorAll<HTMLElement>(
      "input, textarea, [contenteditable='true'], [contenteditable='']",
    ),
  ].filter((el) => {
    if (el instanceof HTMLInputElement && skipInputTypes.has(el.type)) {
      return false;
    }
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
      if (el.disabled || el.readOnly || el.matches(":disabled")) {
        return false;
      }
    }
    return isVisible(el);
  });
  let filled = 0;
  for (const item of assignments) {
    const node = nodes[item.index];
    if (node && fillElement(node, item.value)) {
      filled += 1;
    }
  }
  return filled;
}
