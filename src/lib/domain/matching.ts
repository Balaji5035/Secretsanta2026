import crypto from "crypto";

// ============================================================================
// Secure Secret Santa Matching Engine (FR-006)
// - Cryptographically secure randomness (crypto.randomInt)
// - Handles 3 to 500+ participants efficiently
// - Enforces: bijective 1-to-1 derangement, no self-assignment, directional &
//   bidirectional exclusions, and optional anti-reciprocity (no 2-cycles)
// - Validates all invariants before returning; never emits partial assignments
// ============================================================================

export interface MatchingExclusionInput {
  giverId: string;
  excludedRecipientId: string;
}

export interface MatchingOptions {
  preventReciprocal?: boolean;
  minParticipants?: number;
}

export interface MatchingPair {
  santaMemberId: string;
  recipientMemberId: string;
}

export interface MatchingValidationResult {
  feasible: boolean;
  reason?: string;
  problematicMemberIds?: string[];
  sampleAssignments?: MatchingPair[];
}

function secureShuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function buildAllowedMap(
  participants: string[],
  exclusions: MatchingExclusionInput[]
): Map<string, string[]> {
  const blocked = new Map<string, Set<string>>();
  for (const id of participants) {
    blocked.set(id, new Set([id])); // Never self-assign
  }
  for (const ex of exclusions) {
    const set = blocked.get(ex.giverId);
    if (set) set.add(ex.excludedRecipientId);
  }

  const allowed = new Map<string, string[]>();
  for (const giver of participants) {
    const disallowed = blocked.get(giver)!;
    const candidates = participants.filter((r) => !disallowed.has(r));
    allowed.set(giver, candidates);
  }
  return allowed;
}

/**
 * Maximum bipartite matching via Hopcroft-Karp on randomly shuffled adjacency lists.
 * Runs in O(E * sqrt(V)) — easily handles 500+ participants in milliseconds.
 */
function findPerfectMatching(
  participants: string[],
  allowed: Map<string, string[]>
): Map<string, string> | null {
  const n = participants.length;
  const givers = secureShuffle(participants);
  const adj = new Map<string, string[]>();
  for (const g of givers) {
    adj.set(g, secureShuffle(allowed.get(g) ?? []));
  }

  const matchLeft = new Map<string, string>();
  const matchRight = new Map<string, string>();
  const dist = new Map<string, number>();

  const bfs = (): boolean => {
    const queue: string[] = [];
    let foundAugmentingPath = false;

    for (const u of givers) {
      if (!matchLeft.has(u)) {
        dist.set(u, 0);
        queue.push(u);
      } else {
        dist.set(u, Infinity);
      }
    }

    let head = 0;
    while (head < queue.length) {
      const u = queue[head++];
      const du = dist.get(u)!;
      for (const v of adj.get(u)!) {
        const matchedU = matchRight.get(v);
        if (!matchedU) {
          foundAugmentingPath = true;
        } else if (dist.get(matchedU) === Infinity) {
          dist.set(matchedU, du + 1);
          queue.push(matchedU);
        }
      }
    }
    return foundAugmentingPath;
  };

  const dfs = (u: string): boolean => {
    const du = dist.get(u)!;
    for (const v of adj.get(u)!) {
      const matchedU = matchRight.get(v);
      if (!matchedU || (dist.get(matchedU) === du + 1 && dfs(matchedU))) {
        matchLeft.set(u, v);
        matchRight.set(v, u);
        return true;
      }
    }
    dist.set(u, Infinity);
    return false;
  };

  let matched = 0;
  while (bfs()) {
    for (const u of givers) {
      if (!matchLeft.has(u) && dfs(u)) {
        matched++;
      }
    }
  }

  return matched === n ? matchLeft : null;
}

/**
 * Eliminates 2-cycles (A -> B and B -> A) by merging them with another edge (C -> D)
 * into a longer cycle: A -> D, C -> B (or B -> D, C -> A).
 */
function eliminateReciprocalPairs(
  matching: Map<string, string>,
  allowedSets: Map<string, Set<string>>
): boolean {
  const keys = Array.from(matching.keys());

  for (let pass = 0; pass < keys.length * 2; pass++) {
    const reciprocalNode = keys.find((a) => {
      const b = matching.get(a);
      return b && matching.get(b) === a;
    });

    if (!reciprocalNode) return true;

    const a = reciprocalNode;
    const b = matching.get(a)!;
    const otherNodes = secureShuffle(keys.filter((k) => k !== a && k !== b));

    let fixed = false;
    for (const c of otherNodes) {
      const d = matching.get(c)!;
      // Option 1: A -> D and C -> B (requires D != A, B != C, and neither creates new 2-cycle)
      if (
        allowedSets.get(a)!.has(d) &&
        allowedSets.get(c)!.has(b) &&
        matching.get(d) !== a &&
        matching.get(b) !== c
      ) {
        matching.set(a, d);
        matching.set(c, b);
        fixed = true;
        break;
      }
      // Option 2: B -> D and C -> A
      if (
        allowedSets.get(b)!.has(d) &&
        allowedSets.get(c)!.has(a) &&
        matching.get(d) !== b &&
        matching.get(a) !== c
      ) {
        matching.set(b, d);
        matching.set(c, a);
        fixed = true;
        break;
      }
    }

    if (!fixed) return false;
  }

  return !keys.some((a) => matching.get(matching.get(a)!) === a);
}

/**
 * Exact MRV (Minimum Remaining Values) randomized backtracking solver for small
 * tightly-constrained graphs (N <= 35) when anti-reciprocity needs exact search.
 */
function exactBacktrackNoReciprocal(
  participants: string[],
  allowed: Map<string, string[]>
): Map<string, string> | null {
  const assigned = new Map<string, string>();
  const usedRecipients = new Set<string>();
  let steps = 0;
  const maxSteps = 50000;

  const solve = (): boolean => {
    if (++steps > maxSteps) return false;
    if (assigned.size === participants.length) return true;

    // Pick unassigned giver with fewest valid candidates (MRV heuristic)
    let bestGiver: string | null = null;
    let bestCandidates: string[] = [];

    for (const giver of participants) {
      if (assigned.has(giver)) continue;
      const candidates = (allowed.get(giver) ?? []).filter((r) => {
        if (usedRecipients.has(r)) return false;
        // Anti-reciprocity check
        if (assigned.get(r) === giver) return false;
        return true;
      });
      if (candidates.length === 0) return false;
      if (bestGiver === null || candidates.length < bestCandidates.length) {
        bestGiver = giver;
        bestCandidates = candidates;
        if (candidates.length === 1) break;
      }
    }

    if (!bestGiver) return false;

    for (const recipient of secureShuffle(bestCandidates)) {
      assigned.set(bestGiver, recipient);
      usedRecipients.add(recipient);
      if (solve()) return true;
      assigned.delete(bestGiver);
      usedRecipients.delete(recipient);
    }
    return false;
  };

  return solve() ? assigned : null;
}

export function verifyMatchingInvariants(
  participantIds: string[],
  exclusions: MatchingExclusionInput[],
  assignments: MatchingPair[],
  preventReciprocal: boolean
): { valid: boolean; error?: string } {
  const uniqueParticipants = new Set(participantIds);
  if (assignments.length !== uniqueParticipants.size) {
    return { valid: false, error: "Assignment count does not match eligible participant count." };
  }

  const blocked = new Set(
    exclusions.map((e) => `${e.giverId}::${e.excludedRecipientId}`)
  );
  const givers = new Set<string>();
  const recipients = new Set<string>();
  const pairMap = new Map<string, string>();

  for (const a of assignments) {
    if (!uniqueParticipants.has(a.santaMemberId) || !uniqueParticipants.has(a.recipientMemberId)) {
      return { valid: false, error: "Assignment references an unknown or ineligible member." };
    }
    if (a.santaMemberId === a.recipientMemberId) {
      return { valid: false, error: "Self-assignment invariant violated." };
    }
    if (givers.has(a.santaMemberId)) {
      return { valid: false, error: "Duplicate Santa invariant violated." };
    }
    if (recipients.has(a.recipientMemberId)) {
      return { valid: false, error: "Duplicate recipient invariant violated." };
    }
    if (blocked.has(`${a.santaMemberId}::${a.recipientMemberId}`)) {
      return { valid: false, error: "Matching exclusion invariant violated." };
    }
    givers.add(a.santaMemberId);
    recipients.add(a.recipientMemberId);
    pairMap.set(a.santaMemberId, a.recipientMemberId);
  }

  if (preventReciprocal) {
    for (const [santa, recipient] of pairMap.entries()) {
      if (pairMap.get(recipient) === santa) {
        return { valid: false, error: "Reciprocal pairing invariant violated." };
      }
    }
  }

  return { valid: true };
}

/**
 * Generates a cryptographically random, verified Secret Santa matching or explains
 * clearly why the current exclusions are infeasible.
 */
export function generateSecretSantaMatching(
  participantIds: string[],
  exclusions: MatchingExclusionInput[] = [],
  options: MatchingOptions = {}
): MatchingValidationResult {
  const minParticipants = options.minParticipants ?? 3;
  const preventReciprocal = options.preventReciprocal ?? false;
  const uniqueIds = Array.from(new Set(participantIds));

  if (uniqueIds.length < minParticipants) {
    return {
      feasible: false,
      reason: `At least ${minParticipants} confirmed participants are required before running the draw (currently ${uniqueIds.length}).`,
    };
  }

  if (preventReciprocal && uniqueIds.length < 3) {
    return {
      feasible: false,
      reason: "Preventing reciprocal pairs requires at least 3 participants.",
    };
  }

  const allowed = buildAllowedMap(uniqueIds, exclusions);
  const allowedSets = new Map<string, Set<string>>();
  const incomingCount = new Map<string, number>();

  for (const id of uniqueIds) {
    incomingCount.set(id, 0);
  }

  const zeroOut: string[] = [];
  for (const [giver, recipients] of allowed.entries()) {
    allowedSets.set(giver, new Set(recipients));
    if (recipients.length === 0) zeroOut.push(giver);
    for (const r of recipients) {
      incomingCount.set(r, (incomingCount.get(r) ?? 0) + 1);
    }
  }

  if (zeroOut.length > 0) {
    return {
      feasible: false,
      reason:
        "One or more participants have no eligible recipients left due to the configured exclusions.",
      problematicMemberIds: zeroOut,
    };
  }

  const zeroIn = uniqueIds.filter((id) => (incomingCount.get(id) ?? 0) === 0);
  if (zeroIn.length > 0) {
    return {
      feasible: false,
      reason:
        "One or more participants cannot be assigned a Santa because all other members exclude them.",
      problematicMemberIds: zeroIn,
    };
  }

  // Attempt randomized Hopcroft-Karp (+ reciprocal elimination if enabled)
  const attempts = preventReciprocal ? 20 : 5;
  let solvedMap: Map<string, string> | null = null;

  for (let i = 0; i < attempts; i++) {
    const candidate = findPerfectMatching(uniqueIds, allowed);
    if (!candidate) {
      return {
        feasible: false,
        reason:
          "No valid matching arrangement exists with the current exclusions. Please relax one or more exclusions and try again.",
      };
    }

    if (!preventReciprocal) {
      solvedMap = candidate;
      break;
    }

    if (eliminateReciprocalPairs(candidate, allowedSets)) {
      solvedMap = candidate;
      break;
    }
  }

  // Fallback exact MRV backtracking for small tight graphs with anti-reciprocity
  if (!solvedMap && preventReciprocal && uniqueIds.length <= 35) {
    solvedMap = exactBacktrackNoReciprocal(uniqueIds, allowed);
  }

  if (!solvedMap) {
    return {
      feasible: false,
      reason: preventReciprocal
        ? "No valid matching exists without reciprocal pairs under the current exclusions. Relax an exclusion or disable reciprocal pairing restriction."
        : "No valid matching arrangement exists with the current exclusions.",
    };
  }

  const pairs: MatchingPair[] = Array.from(solvedMap.entries()).map(
    ([santaMemberId, recipientMemberId]) => ({
      santaMemberId,
      recipientMemberId,
    })
  );

  const invariantCheck = verifyMatchingInvariants(
    uniqueIds,
    exclusions,
    pairs,
    preventReciprocal
  );

  if (!invariantCheck.valid) {
    return {
      feasible: false,
      reason: invariantCheck.error ?? "Matching invariant verification failed.",
    };
  }

  return {
    feasible: true,
    sampleAssignments: pairs,
  };
}

