import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { httpFetch } from "@/shared/api/HttpClient";
import { ENDPOINTS } from "@/shared/api/endpoints";
import { TokenManager } from "@/shared/api/TokenManager";
import { initGa4IfConfigured } from "@/shared/utils/analytics";
import { QUERY_KEYS } from "@/shared/utils/cacheInvalidation";

import type {
  AuthSessionState,
  AuthUser,
  ChangePasswordPayload,
  LoginPayload,
  SignupPayload,
} from "../domain/types";

interface MeApiResponse {
  user: AuthUser | null;
  brand_name: string;
  practice_mode: boolean;
  ga4_measurement_id: string;
}

interface AuthSessionApiResponse {
  token: string;
  user: AuthUser;
}

export function useAuthSessionQuery() {
  return useQuery<AuthSessionState>({
    queryKey: QUERY_KEYS.authMe,
    queryFn: async () => {
      const res = await httpFetch<MeApiResponse>(ENDPOINTS.auth.me);
      if (res.ga4_measurement_id) {
        initGa4IfConfigured(res.ga4_measurement_id);
      }
      return {
        user: res.user,
        brandName: res.brand_name,
        practiceMode: res.practice_mode,
        ga4MeasurementId: res.ga4_measurement_id,
      };
    },
    refetchOnWindowFocus: true,
    retry: 0,
  });
}

export function useSignupMutation() {
  const client = useQueryClient();
  return useMutation<AuthSessionApiResponse, Error, SignupPayload>({
    mutationFn: (payload) =>
      httpFetch<AuthSessionApiResponse>(ENDPOINTS.auth.signup, {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: async (data) => {
      TokenManager.setToken(data.token);
      await client.invalidateQueries({ queryKey: QUERY_KEYS.authMe });
    },
  });
}

export function useLoginMutation() {
  const client = useQueryClient();
  return useMutation<AuthSessionApiResponse, Error, LoginPayload>({
    mutationFn: (payload) =>
      httpFetch<AuthSessionApiResponse>(ENDPOINTS.auth.login, {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: async (data) => {
      TokenManager.setToken(data.token);
      await client.invalidateQueries({ queryKey: QUERY_KEYS.authMe });
    },
  });
}

export function useDemoLoginMutation() {
  const client = useQueryClient();
  return useMutation<AuthSessionApiResponse, Error, void>({
    mutationFn: () =>
      httpFetch<AuthSessionApiResponse>(ENDPOINTS.auth.demo, {
        method: "POST",
        body: JSON.stringify({ visitor_id: TokenManager.getVisitorId() }),
      }),
    onSuccess: async (data) => {
      TokenManager.setToken(data.token);
      await client.invalidateQueries({ queryKey: QUERY_KEYS.authMe });
    },
  });
}

export function useLogoutMutation() {
  const client = useQueryClient();
  return useMutation<{ ok: boolean }, Error, void>({
    mutationFn: () =>
      httpFetch<{ ok: boolean }>(ENDPOINTS.auth.logout, {
        method: "POST",
      }),
    onSuccess: async () => {
      TokenManager.clearToken();
      client.clear();
      await client.invalidateQueries({ queryKey: QUERY_KEYS.authMe });
    },
  });
}

export function useChangePasswordMutation() {
  return useMutation<{ ok: boolean }, Error, ChangePasswordPayload>({
    mutationFn: (payload) =>
      httpFetch<{ ok: boolean }>(ENDPOINTS.auth.changePassword, {
        method: "POST",
        body: JSON.stringify(payload),
      }),
  });
}

