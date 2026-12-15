import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { authStatus, createMember, deactivateMember, listMembers, login, logout, setupInitialAdmin } from "./auth.server";

export const authStatusFn = createServerFn({ method: "GET" }).handler(async () => authStatus());
export const setupInitialAdminFn = createServerFn({ method: "POST" }).inputValidator(z.object({
  name: z.string().trim().min(2).max(100), username: z.string().trim().min(3).max(80), password: z.string().min(10).max(200),
})).handler(async ({ data }) => setupInitialAdmin(data));
export const loginFn = createServerFn({ method: "POST" }).inputValidator(z.object({
  username: z.string().min(3).max(80), password: z.string().min(1).max(200),
})).handler(async ({ data }) => login(data));
export const logoutFn = createServerFn({ method: "POST" }).handler(async () => logout());
export const listMembersFn = createServerFn({ method: "GET" }).handler(async () => listMembers());
export const createMemberFn = createServerFn({ method: "POST" }).inputValidator(z.object({
  name: z.string().trim().min(2).max(100), username: z.string().trim().min(3).max(80), password: z.string().min(10).max(200),
})).handler(async ({ data }) => createMember(data));
export const deactivateMemberFn = createServerFn({ method: "POST" }).inputValidator(z.object({ id: z.string().uuid() })).handler(async ({ data }) => deactivateMember(data.id));
