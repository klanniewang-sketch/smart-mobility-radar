#!/usr/bin/env python3
"""CLI tool to validate all JSON data files against the Smart Mobility Radar schema.

Usage:
    python schemas/validate_data.py [--data-dir data] [--no-strict-counts]
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

# Allow running directly as `python schemas/validate_data.py` from repo root
REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from schemas.models import HAS_PYDANTIC, validate_all_data  # noqa: E402


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Validate Smart Mobility Investment Radar JSON datasets."
    )
    parser.add_argument(
        "--data-dir",
        type=Path,
        default=REPO_ROOT / "data",
        help="Path to the data/ directory (default: <repo>/data)",
    )
    parser.add_argument(
        "--no-strict-counts",
        action="store_true",
        help="Treat system_status.json count mismatches as warnings instead of errors.",
    )
    args = parser.parse_args(argv)

    result = validate_all_data(args.data_dir, strict_counts=not args.no_strict_counts)
    engine = "pydantic-v2 + rules" if HAS_PYDANTIC else "stdlib-rules"
    print(f"[validate_data] engine={engine} checked_files={len(result.checked_files)}")

    if result.warnings:
        print(f"\nWarnings ({len(result.warnings)}):")
        for warn in result.warnings:
            print(f"  [WARN] {warn}")

    if result.errors:
        print(f"\nErrors ({len(result.errors)}):")
        for err in result.errors:
            print(f"  [ERR]  {err}")
        return 1

    print("[validate_data] PASS: All JSON files match schema and integrity rules.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
