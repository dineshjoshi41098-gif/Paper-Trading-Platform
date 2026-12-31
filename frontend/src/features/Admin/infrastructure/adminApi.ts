import { useQuery } from "@tanstack/react-query";

import { httpFetch } from "@/shared/api/HttpClient";
import { ENDPOINTS } from "@/shared/api/endpoints";
import { QUERY_KEYS } from "@/shared/utils/cacheInvalidation";

import type { AdminAnalyticsResponse } from "../domain/types";

export function useAdminAnalyticsQuery() {
  return useQuery<AdminAnalyticsResponse>({
    queryKey: QUERY_KEYS.adminAnalytics,
    queryFn: () => httpFetch<AdminAnalyticsResponse>(ENDPOINTS.admin.analytics),
    refetchOnMount: true,
    refetchOnWindowFocus: true,
  });
}

