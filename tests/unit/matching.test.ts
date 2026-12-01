import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  generateSecretSantaMatching,
  verifyMatchingInvariants,
} from "@/lib/domain/matching";

function makeParticipants(count: number): string[] {
  return Array.from({ length: count }, (_, i) => `member-${i + 1}`);
}

describe("Secure Secret Santa Matching Engine (BRD Section 22.2)", () => {
  for (const size of [3, 5, 10, 25, 100, 500]) {
    it(`produces a valid bijective derangement without reciprocal pairs for ${size} participants`, () => {
      const participants = makeParticipants(size);
      const result = generateSecretSantaMatching(participants, [], {
        preventReciprocal: true,
        minParticipants: 3,
      });

      assert.equal(result.feasible, true);
      assert.equal(result.sampleAssignments?.length, size);

      const check = verifyMatchingInvariants(
        participants,
        [],
        result.sampleAssignments!,
        true
      );
      assert.equal(check.valid, true, check.error);
    });
  }

  it("rejects groups smaller than minimum size (3)", () => {
    const res = generateSecretSantaMatching(["m1", "m2"], [], {
      minParticipants: 3,
    });
    assert.equal(res.feasible, false);
    assert.match(res.reason ?? "", /At least 3/);
  });

  it("respects directional and bidirectional exclusions", () => {
    const participants = ["a", "b", "c", "d", "e"];
    const exclusions = [
      { giverId: "a", excludedRecipientId: "b" },
      { giverId: "b", excludedRecipientId: "a" },
      { giverId: "c", excludedRecipientId: "d" },
      { giverId: "d", excludedRecipientId: "c" },
    ];

    for (let run = 0; run < 20; run++) {
      const res = generateSecretSantaMatching(participants, exclusions, {
        preventReciprocal: true,
      });
      assert.equal(res.feasible, true);
      const check = verifyMatchingInvariants(
        participants,
        exclusions,
        res.sampleAssignments!,
        true
      );
      assert.equal(check.valid, true);
    }
  });

  it("detects impossible exclusion constraints without publishing partial assignments", () => {
    const participants = ["a", "b", "c", "d"];
    const impossible = [
      { giverId: "a", excludedRecipientId: "b" },
      { giverId: "a", excludedRecipientId: "c" },
      { giverId: "a", excludedRecipientId: "d" },
    ];

    const res = generateSecretSantaMatching(participants, impossible);
    assert.equal(res.feasible, false);
    assert.equal(res.sampleAssignments, undefined);
    assert.ok(res.problematicMemberIds?.includes("a"));
  });

  it("detects Hall-marriage infeasible bottlenecks where 2 givers compete for 1 recipient", () => {
    const participants = ["a", "b", "c", "d"];
    const bottleneck = [
      { giverId: "a", excludedRecipientId: "b" },
      { giverId: "a", excludedRecipientId: "d" },
      { giverId: "b", excludedRecipientId: "a" },
      { giverId: "b", excludedRecipientId: "d" },
    ];
    const res = generateSecretSantaMatching(participants, bottleneck);
    assert.equal(res.feasible, false);
    assert.equal(res.sampleAssignments, undefined);
  });
});
