export interface ExtensionModule {
  id: string;
  additionalModules?: unknown[];
  moddleExtensions?: Record<string, unknown>;
}

export interface ExtensionRegistry {
  modules: ExtensionModule[];
}

export function createExtensionRegistry(
  modules: ExtensionModule[] = [],
): ExtensionRegistry {
  return { modules };
}

