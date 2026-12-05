import { apiClient } from "@/lib/api/client";
import { authClient } from "@/lib/auth/auth-client";
import { AdminUser, ApiResponse } from "../types";

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface LoginResponseData {
  user: AdminUser;
  token?: string;
}

export const adminAuthService = {
  async login(credentials: LoginCredentials): Promise<AdminUser> {
    // 1. Try Next.js server-side proxy first (sets HttpOnly first-party cookies)
    try {
      const response = await fetch("/api/admin-auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(credentials),
      });

      const data = await response.json().catch(() => ({}));

      if (response.ok && data.success) {
        const token = data.data?.token;
        if (token) {
          authClient.setToken(token);
        }
        return data.data?.user || (data.data as unknown as AdminUser);
      }

      // Surface real client/auth errors (400/401/403/429) without fallback
      if (response.status < 500) {
        throw new Error(data.message || "Invalid email or password");
      }
    } catch (err) {
      // Only fall back when proxy failed with a network error or 5xx gateway error
      if (err instanceof Error && !err.message.toLowerCase().includes("fetch")) {
        throw err;
      }
    }

    // 2. Fallback to direct backend login when Next.js server proxy cannot reach backend (500/network)
    const direct = await apiClient<ApiResponse<LoginResponseData>>("/auth/login", {
      method: "POST",
      body: JSON.stringify(credentials),
    });
    const directToken = direct.data?.token;
    if (directToken) {
      authClient.setToken(directToken);
      if (typeof document !== "undefined") {
        const secure = window.location.protocol === "https:" ? "; Secure" : "";
        document.cookie = `admin_token=${directToken}; path=/; max-age=604800; SameSite=Lax${secure}`;
      }
    }
    return direct.data?.user || (direct.data as unknown as AdminUser);
  },

  async getMe(): Promise<AdminUser> {
    const response = await apiClient<ApiResponse<AdminUser>>("/auth/me", {
      method: "GET",
    });
    return response.data;
  },

  async logout(): Promise<void> {
    try {
      await fetch("/api/admin-auth/logout", { method: "POST" });
    } catch {
      // Best effort
    }

    try {
      await apiClient<ApiResponse<unknown>>("/auth/logout", {
        method: "POST",
      });
    } catch {
      // Best effort
    } finally {
      authClient.clearToken();
    }
  },
};
