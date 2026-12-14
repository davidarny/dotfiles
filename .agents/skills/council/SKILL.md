---
name: council
description: Run automatically on the plan before the first code change, including small fixes. Also use when the user asks for council on a design, decision or diff.
---

# Council

1. Define the decision and what could change it. For a plan, give the requirement sources, affected files and symbols, proposed behavior, checks, risks and exclusions. For a code audit, address known defects and run the relevant checks first, unless that code is being replaced.
2. Read and apply the [shared reviewer procedure](../cross-review/reviewers.md) every round. Send the same proposal to all available reviewers independently, including the chat's own model family. Request a verdict, the strongest concrete objection, supporting evidence, and the smallest correction. For a code audit or `council N`, also request a score out of 10. Ask which tests add little value and which realistic regression escapes the proposed checks.
3. Check objections against the requirements and source as they arrive. Collect every required verdict. Resolve disagreements on evidence. Record the disposition of each finding. A score alone never justifies broadening scope.
4. For a plan, revise for accepted objections and run **one** further round on the revision. Resolve remaining technical choices yourself. Bring product decisions to the user. For an explicit code audit, recheck fixes until each primary reviewer is satisfied or reaches the requested score. Stop and report a concrete disagreement if another round would repeat it or expand scope.
5. Report the decision, material objections and changes. For scored reviews, report each reviewer's score by round, using `no score` for an omitted score. An incomplete round stays incomplete. A council verdict covers the proposal it examined. A changed implementation still goes through [cross-review](../cross-review/SKILL.md).
