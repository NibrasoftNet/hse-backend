"""Mark nullable DTO properties as nullable in the OpenAPI schema.

Swagger infers `object` for a `string | null` property that has no explicit
type, which makes the generated API client type the field as `unknown`. This
script rewrites the matching `@ApiPropertyOptional()` decorators so the client
sees the real type.
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

TARGETS = {
    "src/findings/dto/finding.dto.ts": {
        "lineageParentId": "String",
        "contractorId": "String",
        "supervisorAvailable": "Boolean",
        "safetyOfficerAvailable": "Boolean",
        "consequenceExplanation": "String",
        "immediateRectification": "String",
        "environmentalCategoryId": "String",
        "submittedAt": "String",
        "closedAt": "String",
        "fromStatus": "String",
        "toStatus": "String",
        "comment": "String",
        "decisionComment": "String",
        "decidedById": "String",
        "decidedAt": "String",
        "checksum": "String",
        "uploadedById": "String",
        "subcategoryId": "String",
        "originalName": "String",
        "annotations": "Object",
    },
    "src/findings-categories/serialization/finding-category.dto.ts": {
        "parentId": "String",
    },
    "src/master-data/dto/area.dto.ts": {
        "parentId": "String",
    },
    "src/findings-lifecycle/dto/finding-lifecycle.dto.ts": {
        "action": "String",
        "fromStatus": "String",
        "toStatus": "String",
        "correctiveAction": "String",
        "preventiveAction": "String",
        "completionTime": "String",
        "supervisorSignature": "String",
        "investigationReportFileId": "String",
        "comment": "String",
    },
    "src/files/dto/file.dto.ts": {
        "originalName": "String",
    },
    "src/projects/dto/project.dto.ts": {
        "description": "String",
        "location": "String",
    },
    "src/auth/dto/organization.dto.ts": {
        "logo": "String",
        "metadata": "String",
    },
}


def patch(path: Path, properties: dict[str, str]) -> int:
    text = path.read_text()
    changed = 0
    for name, swagger_type in properties.items():
        pattern = re.compile(
            r"@ApiPropertyOptional\(\)\n(?P<middle>(?:[ \t]*@[^\n]*\n)*)"
            r"[ \t]*(?P<name>" + re.escape(name) + r")\??:",
        )

        def replace(match: re.Match[str]) -> str:
            nonlocal changed
            changed += 1
            return (
                f"@ApiPropertyOptional({{ type: {swagger_type}, nullable: true }})\n"
                f"{match.group('middle')}{match.group('name')}?:"
            )

        text = pattern.sub(replace, text, count=1)
    if changed:
        path.write_text(text)
    return changed


def main() -> int:
    total = 0
    for relative, properties in TARGETS.items():
        path = Path(relative)
        if not path.exists():
            print(f"skip {relative}: not found", file=sys.stderr)
            continue
        total += patch(path, properties)
    print(f"updated {total} properties")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
