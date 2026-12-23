import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  APP_CONFIG,
  type AppModuleId,
  type VisibilityMode,
} from '../config/appConfig.ts';

export type AppTheme = 'light' | 'dark';

interface AppPreferencesState {
  theme: AppTheme;
  isRailCollapsed: boolean;
  enabledModules: Record<AppModuleId, boolean>;
  defaultVisibility: VisibilityMode;
  privacyMask: boolean;
  isCommandPaletteOpen: boolean;
  isQuickCaptureOpen: boolean;

  setTheme: (theme: AppTheme) => void;
  toggleRailCollapsed: () => void;
  setModuleEnabled: (id: AppModuleId, enabled: boolean) => void;
  setDefaultVisibility: (mode: VisibilityMode) => void;
  togglePrivacyMask: () => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setQuickCaptureOpen: (open: boolean) => void;
  replacePreferences: (partial: {
    theme?: AppTheme;
    defaultVisibility?: VisibilityMode;
    enabledModules?: Partial<Record<AppModuleId, boolean>>;
    privacyMask?: boolean;
  }) => void;
}

const DEFAULT_ENABLED_MODULES: Record<AppModuleId, boolean> = {
  home: true,
  tasks: true,
  calendar: true,
  habits: true,
  reader: true,
  ailab: true,
  finance: false,
  settings: true,
};

export const useAppStore = create<AppPreferencesState>()(
  persist(
    (set) => ({
      theme: 'light',
      isRailCollapsed: false,
      enabledModules: { ...DEFAULT_ENABLED_MODULES },
      defaultVisibility: APP_CONFIG.defaultVisibility,
      privacyMask: false,
      isCommandPaletteOpen: false,
      isQuickCaptureOpen: false,

      setTheme: (theme) => set({ theme }),
      toggleRailCollapsed: () =>
        set((s) => ({ isRailCollapsed: !s.isRailCollapsed })),
      setModuleEnabled: (id, enabled) =>
        set((s) => {
          if (id === 'home' || id === 'settings') return s;
          return {
            enabledModules: { ...s.enabledModules, [id]: enabled },
          };
        }),
      setDefaultVisibility: (defaultVisibility) => set({ defaultVisibility }),
      togglePrivacyMask: () => set((s) => ({ privacyMask: !s.privacyMask })),
      setCommandPaletteOpen: (isCommandPaletteOpen) =>
        set({ isCommandPaletteOpen }),
      setQuickCaptureOpen: (isQuickCaptureOpen) => set({ isQuickCaptureOpen }),
      replacePreferences: (partial) =>
        set((s) => ({
          theme: partial.theme ?? s.theme,
          defaultVisibility: partial.defaultVisibility ?? s.defaultVisibility,
          privacyMask: partial.privacyMask ?? s.privacyMask,
          enabledModules: partial.enabledModules
            ? {
                ...s.enabledModules,
                ...partial.enabledModules,
                home: true,
                settings: true,
              }
            : s.enabledModules,
        })),
    }),
    {
      name: 'personal-hub-prefs-v1',
      partialize: (s) => ({
        theme: s.theme,
        isRailCollapsed: s.isRailCollapsed,
        enabledModules: s.enabledModules,
        defaultVisibility: s.defaultVisibility,
        privacyMask: s.privacyMask,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        const rawTheme = state.theme as string;
        if (rawTheme !== 'light' && rawTheme !== 'dark') {
          state.setTheme('light');
        }
        if (typeof state.enabledModules.ailab !== 'boolean') {
          state.setModuleEnabled('ailab', true);
        }
      },
    }
  )
);
