"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "./auth";
import { recordFeature, type Feature } from "../lib/product";
export function FeatureEvent({
  event,
  enabled = true,
}: {
  event: Feature;
  enabled?: boolean;
}) {
  const { user } = useAuth(),
    path = usePathname();
  useEffect(() => {
    if (user && enabled) void recordFeature(event);
  }, [user?.id, path, event, enabled]);
  return null;
}
