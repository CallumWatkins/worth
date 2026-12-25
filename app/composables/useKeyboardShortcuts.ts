import type { ComputedRef } from "vue";

export interface KeyboardShortcutDefinition {
  label: string
  combos: string[][]
  handler: () => void | Promise<void>
  usingInput?: boolean | string
  enabledWhenShortcutsOpen?: boolean
  order?: number
}

const sources = new Set<ComputedRef<KeyboardShortcutDefinition[]>>();

function registerKeyboardShortcuts(available: ComputedRef<KeyboardShortcutDefinition[]>) {
  sources.add(available);
  onScopeDispose(() => {
    sources.delete(available);
  });

  const bindings = computed(() => {
    const byKey: Record<string, KeyboardShortcutDefinition> = {};
    for (const shortcut of available.value) {
      for (const combo of shortcut.combos) {
        byKey[combo.join("_").toLowerCase()] = shortcut;
      }
    }
    return byKey;
  });
  defineShortcuts(bindings);
}

export function useGlobalKeyboardShortcuts(definitions: (toggleHelp: () => void) => KeyboardShortcutDefinition[]) {
  const keyboardShortcutsOpen = ref(false);
  const shortcuts = shallowRef<Pick<KeyboardShortcutDefinition, "label" | "combos">[]>([]);

  function toggleHelp() {
    if (!keyboardShortcutsOpen.value) {
      // Capture the available shortcuts before opening help disables page actions.
      shortcuts.value = [...sources]
        .flatMap((source) => source.value)
        .sort((a, b) => (a.order ?? 100) - (b.order ?? 100))
        .map(({ label, combos }) => ({ label, combos }));
    }
    keyboardShortcutsOpen.value = !keyboardShortcutsOpen.value;
  }

  const actions = definitions(toggleHelp).map((shortcut) => ({ order: 0, ...shortcut }));
  registerKeyboardShortcuts(computed(() => keyboardShortcutsOpen.value
    ? actions.filter((action) => action.enabledWhenShortcutsOpen)
    : actions));

  return { keyboardShortcutsOpen, shortcuts };
}

export function useContextualKeyboardShortcuts(definitions: KeyboardShortcutDefinition[]) {
  const { hasOpenLayers } = useNavigationLayers();
  registerKeyboardShortcuts(computed(() => isConfirmDialogOpen.value || hasOpenLayers() ? [] : definitions));
}
