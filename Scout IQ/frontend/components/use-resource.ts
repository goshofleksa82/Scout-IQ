"use client";
import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { useAuth } from "./auth";
export function useResource<T>(path: string | null) {
  const { user } = useAuth();
  const privatePath =
    !!path &&
    /^\/(watchlists|reports|admin|product|feedback)(\/|\?|$)/.test(path);
  const identity = privatePath ? user?.id : null;
  const key = privatePath ? JSON.stringify([path, identity]) : path;
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<{
    path: string | null;
    data: T | null;
    error: string | null;
    loading: boolean;
  }>({ path: key, data: null, error: null, loading: !!path });
  useEffect(() => {
    if (!path || (privatePath && !identity)) {
      setState({ path: key, data: null, error: null, loading: false });
      return;
    }
    const controller = new AbortController();
    setState({ path: key, data: null, error: null, loading: true });
    api<T>(path, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted)
          setState({ path: key, data, error: null, loading: false });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setState({
            path: key,
            data: null,
            error: error.message,
            loading: false,
          });
      });
    return () => controller.abort();
  }, [path, key, identity, privatePath, revision]);
  return {
    ...(state.path === key
      ? state
      : { path: key, data: null, error: null, loading: !!path }),
    reload: () => setRevision((value) => value + 1),
  };
}
