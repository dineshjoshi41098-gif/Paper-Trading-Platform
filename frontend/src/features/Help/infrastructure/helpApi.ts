import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { httpFetch } from "@/shared/api/HttpClient";
import { ENDPOINTS } from "@/shared/api/endpoints";
import { QUERY_KEYS } from "@/shared/utils/cacheInvalidation";

import type { DeskMessageItem } from "../domain/types";

interface MessagesApiResponse {
  messages: DeskMessageItem[];
}

export function useMessagesQuery(enabled: boolean) {
  return useQuery<DeskMessageItem[]>({
    queryKey: QUERY_KEYS.messages,
    queryFn: async () => {
      const res = await httpFetch<MessagesApiResponse>(ENDPOINTS.trading.messages);
      return res.messages ?? [];
    },
    enabled,
    refetchOnMount: true,
  });
}

export function usePostMessageMutation() {
  const client = useQueryClient();
  return useMutation<{ ok: boolean }, Error, string>({
    mutationFn: (body) =>
      httpFetch<{ ok: boolean }>(ENDPOINTS.trading.messages, {
        method: "POST",
        body: JSON.stringify({ body }),
      }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: QUERY_KEYS.messages });
    },
  });
}

