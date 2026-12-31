import { ERROR_MESSAGES } from "@/shared/constants/messages";

import { useAdminAnalyticsQuery } from "../../infrastructure/adminApi";

export function useAdminScreen() {
  const query = useAdminAnalyticsQuery();

  return {
    data: query.data,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isError: query.isError,
    errorMessage:
      query.error instanceof Error ? query.error.message : ERROR_MESSAGES.unexpectedError,
    refetch: query.refetch,
  };
}

