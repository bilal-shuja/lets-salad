import { API_BASE_URL } from "./config";

export interface ApiResponse<T = any> {
  code: number;
  message: string;
  data?: T;
  user?: T;
  token?: string;
  errors?: Record<string, string[]>;
  subscription_types?: T;
  subscription_package?: T;
  meals?: T;
  meal?: T;
  categories?: T;
  delivery_zones?: T;
  delivery_zone?: T;
  boundary?: T;
  meal_plans?: T;
  meal_plan?: T;
  meal_option_groups?: T;
  meal_option_group?: T;
  meal_option_value?: T;
  pagination?: { current_page: number; last_page: number; per_page: number; total: number };
  date?: string;
}

export async function apiRequest<T = any>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  const url = `${API_BASE_URL}${endpoint}`;

  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  // Handle non-JSON responses (e.g. 404/500 HTML error pages)
  const contentType = response.headers.get("content-type");
  if (!contentType || !contentType.includes("application/json")) {
    const message =
      response.status === 404
        ? "Resource not found"
        : response.status >= 500
          ? "Server error. Please try again later."
          : `HTTP ${response.status}`;
    return { code: response.status, message } as ApiResponse<T>;
  }

  try {
    const data = await response.json();
    return data;
  } catch {
    // Body claimed to be JSON but failed to parse (e.g. malformed UTF-8, HTML error page)
    if (response.ok) {
      return { code: response.status, message: "Success" } as ApiResponse<T>;
    }
    const message =
      response.status === 404
        ? "Resource not found"
        : response.status >= 500
          ? "Server error. Please try again later."
          : `HTTP ${response.status}`;
    return { code: response.status, message } as ApiResponse<T>;
  }
}
