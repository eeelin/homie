export type Principal =
  | { kind: "member"; memberId: string }
  | { kind: "delegation"; delegationId: string }
  | { kind: "device"; deviceId: string };

export type Audience =
  | { kind: "private"; memberId: string }
  | { kind: "group"; channelId: string };

export interface AccessScope {
  householdId: string;
  actor: Principal;
  audience: Audience;
}
