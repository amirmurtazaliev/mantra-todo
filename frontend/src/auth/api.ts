import { request } from "../http";

export type Account = { id: string; email: string };
export type Credentials = { email: string; password: string };

export const auth = {
  me: () => request<Account>("/auth/me"),
  login: (data: Credentials) => request<Account>("/auth/login", "POST", data),
  register: (data: Credentials) => request<Account>("/auth/register", "POST", data),
  logout: () => request<void>("/auth/logout", "POST"),
};
