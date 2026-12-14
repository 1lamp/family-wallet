
import { createServerFn } from "@tanstack/react-start";
import { listAccounts } from "./accounts.server";

export const getAccounts = createServerFn({ method: "GET" }).handler(
  async () => {
    return await listAccounts();
  },
);
