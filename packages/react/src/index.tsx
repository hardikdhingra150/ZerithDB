import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { createApp } from "zerithdb-sdk";
import type { Document, QueryFilter, ZerithDBApp, ZerithDBConfig } from "zerithdb-sdk";

const ZerithContext = createContext<ZerithDBApp | null>(null);

export interface ZerithProviderProps {
  config: ZerithDBConfig;
  children: React.ReactNode;
}

/**
 * Global provider for ZerithDB.
 * Initializes the P2P client and makes it available via hooks.
 */
export const ZerithProvider: React.FC<ZerithProviderProps> = ({ config, children }) => {
  const client = useMemo(() => createApp(config), [JSON.stringify(config)]);

  return <ZerithContext.Provider value={client}>{children}</ZerithContext.Provider>;
};

/**
 * Access the underlying ZerithDB client directly.
 */
export const useZerith = (): ZerithDBApp => {
  const context = useContext(ZerithContext);
  if (!context) {
    throw new Error("useZerith must be used within a ZerithProvider");
  }
  return context;
};

/**
 * Hook to query and mutate a collection.
 * Refreshes local state after mutations.
 */
export function useQuery<T extends Record<string, any> = Record<string, any>>(
  collectionName: string
) {
  const app = useZerith();
  const [data, setData] = useState<Document<T>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const refresh = useCallback(async (): Promise<void> => {
    setLoading(true);
    setError(null);

    try {
      const docs = await app.db<T>(collectionName).find({});
      setData(docs);
    } catch (err) {
      setError(err instanceof Error ? err : new Error("Failed to query collection"));
    } finally {
      setLoading(false);
    }
  }, [app, collectionName]);

  useEffect(() => {
    let cancelled = false;

    const load = async (): Promise<void> => {
      setLoading(true);
      setError(null);

      try {
        const docs = await app.db<T>(collectionName).find({});
        if (!cancelled) {
          setData(docs);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err : new Error("Failed to query collection"));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [app, collectionName]);

  const insert = async (item: T) => {
    const result = await app.db<T>(collectionName).insert(item);
    await refresh();
    return result;
  };

  const remove = async (id: string) => {
    const count = await app.db<T>(collectionName).delete({ _id: id } as unknown as QueryFilter<T>);
    await refresh();
    return count;
  };

  return { data, loading, error, refresh, insert, remove };
}
