import * as React from 'react';

type LazyComponentLoader = () => Promise<{ default: React.ComponentType }>;

/**
 * Vite automatic module discovery matching backend Menu.Component paths (e.g. `logging/audit-logs/index`).
 */
const discoveredModules = import.meta.glob<{ default: React.ComponentType }>('../modules/**/index.tsx');

const lazyCache = new Map<string, React.LazyExoticComponent<React.ComponentType>>();

export function resolveModuleComponent(componentPath?: string | null): React.LazyExoticComponent<React.ComponentType> | null {
  if (!componentPath) return null;

  const canonical = componentPath
    .trim()
    .replace(/^\/+/, '')
    .replace(/\.(tsx|ts|jsx|js)$/, '');

  const existing = lazyCache.get(canonical);
  if (existing) return existing;

  const candidates = [
    `../modules/${canonical}.tsx`,
    `../modules/${canonical}/index.tsx`,
  ];

  for (const key of candidates) {
    const loader = discoveredModules[key] as LazyComponentLoader | undefined;
    if (loader) {
      const lazyComp = React.lazy(loader);
      lazyCache.set(canonical, lazyComp);
      return lazyComp;
    }
  }

  return null;
}
