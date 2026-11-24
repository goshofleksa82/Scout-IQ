"use client";
import { useEffect, useState } from "react";
import { api } from "../lib/api";
export function useResources<T>(paths: string[] | null) {
  const key = paths ? JSON.stringify(paths) : null;
  const [revision, setRevision] = useState(0),
    [state, setState] = useState<{
      key: string | null;
      data: T[] | null;
      error: string | null;
      loading: boolean;
    }>({ key: null, data: null, error: null, loading: false });
  useEffect(() => {
    if (!key) {
      setState({ key, data: null, error: null, loading: false });
      return;
    }
    const controller = new AbortController();
    setState({ key, data: null, error: null, loading: true });
    Promise.all(
      (JSON.parse(key) as string[]).map((path) =>
        api<T>(path, { signal: controller.signal }),
      ),
    )
      .then((data) => {
        if (!controller.signal.aborted)
          setState({ key, data, error: null, loading: false });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setState({ key, data: null, error: error.message, loading: false });
      });
    return () => controller.abort();
  }, [key, revision]);
  return {
    ...(state.key === key
      ? state
      : { key, data: null, error: null, loading: !!key }),
    reload: () => setRevision((n) => n + 1),
  };
}
