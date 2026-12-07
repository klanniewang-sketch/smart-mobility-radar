#!/usr/bin/env python3
"""Sync data/ (single source of truth) into public/data/ for static frontend builds."""

from __future__ import annotations

import argparse
import shutil
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent


def sync_data_to_public(data_dir: Path, public_data_dir: Path) -> int:
    """Copy all JSON files from data_dir to public_data_dir cleanly.

    Returns the number of files copied.
    """
    if not data_dir.exists():
        raise FileNotFoundError(f"Source data directory does not exist: {data_dir}")

    if public_data_dir.exists():
        shutil.rmtree(public_data_dir)
    public_data_dir.mkdir(parents=True, exist_ok=True)

    copied = 0
    for src in sorted(data_dir.rglob("*.json")):
        rel = src.relative_to(data_dir)
        dst = public_data_dir / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dst)
        copied += 1
    return copied


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Sync data/ into public/data/.")
    parser.add_argument("--data-dir", type=Path, default=REPO_ROOT / "data")
    parser.add_argument("--public-data-dir", type=Path, default=REPO_ROOT / "public" / "data")
    args = parser.parse_args(argv)

    count = sync_data_to_public(args.data_dir, args.public_data_dir)
    print(f"[sync_public_data] Synced {count} JSON files from {args.data_dir} -> {args.public_data_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
