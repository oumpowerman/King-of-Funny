import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

export type WorkspaceThemeId = 'ios-glass' | 'studio-wood';

export const WORKSPACE_THEME_STORAGE_KEY = 'rrl_workspace_theme_v1';
export const DEFAULT_WORKSPACE_THEME: WorkspaceThemeId = 'ios-glass';

const THEME_META_COLOR: Record<WorkspaceThemeId, string> = {
  'ios-glass': '#F5F7FD',
  'studio-wood': '#EAE0D0',
};

export function normalizeWorkspaceTheme(raw: unknown): WorkspaceThemeId {
  return raw === 'studio-wood' ? 'studio-wood' : DEFAULT_WORKSPACE_THEME;
}

export function readStoredWorkspaceTheme(): WorkspaceThemeId {
  if (typeof window === 'undefined') {
    return DEFAULT_WORKSPACE_THEME;
  }
  try {
    return normalizeWorkspaceTheme(
      window.localStorage.getItem(WORKSPACE_THEME_STORAGE_KEY)
    );
  } catch {
    return DEFAULT_WORKSPACE_THEME;
  }
}

export function applyWorkspaceThemeToDocument(theme: WorkspaceThemeId): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.theme = theme;
  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  if (metaThemeColor) {
    metaThemeColor.setAttribute('content', THEME_META_COLOR[theme]);
  }
}

interface WorkspaceThemeContextValue {
  theme: WorkspaceThemeId;
  isWoodTheme: boolean;
  setTheme: (next: WorkspaceThemeId) => void;
  toggleTheme: () => void;
}

const WorkspaceThemeContext = createContext<WorkspaceThemeContextValue>({
  theme: DEFAULT_WORKSPACE_THEME,
  isWoodTheme: false,
  setTheme: () => undefined,
  toggleTheme: () => undefined,
});

export const WorkspaceThemeProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [theme, setThemeState] = useState<WorkspaceThemeId>(() =>
    readStoredWorkspaceTheme()
  );

  useEffect(() => {
    applyWorkspaceThemeToDocument(theme);
  }, [theme]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== WORKSPACE_THEME_STORAGE_KEY) return;
      setThemeState(normalizeWorkspaceTheme(event.newValue));
    };
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const setTheme = useCallback((next: WorkspaceThemeId) => {
    const normalized = normalizeWorkspaceTheme(next);
    setThemeState(normalized);
    applyWorkspaceThemeToDocument(normalized);
    try {
      window.localStorage.setItem(WORKSPACE_THEME_STORAGE_KEY, normalized);
    } catch {
      // Ignore storage quota / private mode restrictions
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: WorkspaceThemeId =
        prev === 'studio-wood' ? 'ios-glass' : 'studio-wood';
      applyWorkspaceThemeToDocument(next);
      try {
        window.localStorage.setItem(WORKSPACE_THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage quota / private mode restrictions
      }
      return next;
    });
  }, []);

  const value = useMemo<WorkspaceThemeContextValue>(
    () => ({
      theme,
      isWoodTheme: theme === 'studio-wood',
      setTheme,
      toggleTheme,
    }),
    [theme, setTheme, toggleTheme]
  );

  return (
    <WorkspaceThemeContext.Provider value={value}>
      {children}
    </WorkspaceThemeContext.Provider>
  );
};

export function useWorkspaceTheme(): WorkspaceThemeContextValue {
  return useContext(WorkspaceThemeContext);
}
