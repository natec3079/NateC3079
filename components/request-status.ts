import type { RequestStatus } from "@prisma/client";

export const STATUS_TONE: Record<RequestStatus, "green" | "amber" | "red" | "gray"> = {
  SENT: "gray",
  ACCEPTED: "green",
  ADJUSTED: "amber",
  DECLINED: "red",
};
