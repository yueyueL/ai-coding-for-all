#!/usr/bin/env python3
"""Plan and apply a small, collision-safe batch rename.

This learning example only works inside a folder containing the marker file
`.safe-renamer`. It skips subdirectories, hidden files, and symbolic links.
Without `--apply`, it prints a dry run and changes nothing.
"""

from __future__ import annotations

import argparse
from dataclasses import dataclass
from pathlib import Path
import re
import sys
import unicodedata


MARKER = ".safe-renamer"
WINDOWS_RESERVED_STEMS = {
    "aux",
    "con",
    "nul",
    "prn",
    *(f"com{number}" for number in range(1, 10)),
    *(f"lpt{number}" for number in range(1, 10)),
}


@dataclass(frozen=True)
class Rename:
    source: Path
    target: Path


def clean_stem(stem: str) -> str:
    """Make a readable lowercase stem while preserving non-Latin letters."""
    normalized = unicodedata.normalize("NFC", stem).casefold()
    words = [part for part in re.split(r"[\W_]+", normalized) if part]
    cleaned = "-".join(words).strip("-_")
    return cleaned or "untitled"


def normalized_name(name: str) -> str:
    path = Path(name)
    stem = clean_stem(path.stem)
    if stem in WINDOWS_RESERVED_STEMS:
        stem = f"{stem}-file"
    return f"{stem}{path.suffix.casefold()}"


def build_plan(folder: Path) -> list[Rename]:
    folder = folder.resolve()
    if not folder.is_dir():
        raise ValueError(f"Folder does not exist: {folder}")

    marker = folder / MARKER
    if not marker.is_file() or marker.is_symlink():
        raise ValueError(
            f"Refusing to work without the {MARKER} marker in {folder}"
        )

    entries = sorted(folder.iterdir(), key=lambda item: item.name.casefold())
    existing_by_name: dict[str, list[Path]] = {}
    for entry in entries:
        existing_by_name.setdefault(entry.name.casefold(), []).append(entry)

    planned_targets: dict[str, Path] = {}
    plan: list[Rename] = []
    for source in entries:
        if (
            source.name.startswith(".")
            or source.is_symlink()
            or not source.is_file()
        ):
            continue

        target = source.with_name(normalized_name(source.name))
        if target.name == source.name:
            continue

        target_key = target.name.casefold()
        blockers = [
            entry
            for entry in existing_by_name.get(target_key, [])
            if entry != source
        ]
        if blockers:
            raise ValueError(
                f"Collision: {source.name!r} would become {target.name!r}, "
                f"but {blockers[0].name!r} already exists"
            )

        earlier_source = planned_targets.get(target_key)
        if earlier_source is not None:
            raise ValueError(
                f"Collision: {earlier_source.name!r} and {source.name!r} "
                f"would both become {target.name!r}"
            )

        planned_targets[target_key] = source
        plan.append(Rename(source=source, target=target))

    return plan


def apply_plan(plan: list[Rename]) -> None:
    """Recheck the complete plan, then apply it.

    The preflight prevents known collisions. Keep using a copied practice
    folder: another process could still change the directory after this check.
    """
    for change in plan:
        if (
            not change.source.is_file()
            or change.source.is_symlink()
            or change.target.parent != change.source.parent
        ):
            raise RuntimeError(f"Source changed or left scope: {change.source}")

        if change.target.exists():
            try:
                same_file = change.source.samefile(change.target)
            except OSError:
                same_file = False
            if not same_file:
                raise RuntimeError(f"Target appeared after planning: {change.target}")

    for change in plan:
        change.source.rename(change.target)


def make_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description=(
            "Normalize visible filenames in one marker-limited folder. "
            "The default is a dry run."
        )
    )
    parser.add_argument("folder", type=Path, help=f"folder containing {MARKER}")
    parser.add_argument(
        "--apply",
        action="store_true",
        help="apply the displayed plan; omit this flag for a dry run",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    args = make_parser().parse_args(argv)
    try:
        plan = build_plan(args.folder)
        if not plan:
            print("No changes needed.")
            return 0

        verb = "RENAME" if args.apply else "WOULD RENAME"
        for change in plan:
            print(f"{verb}: {change.source.name!r} -> {change.target.name!r}")

        if not args.apply:
            print("Dry run only. Check every line, then add --apply if it is right.")
            return 0

        apply_plan(plan)
        print(f"Renamed {len(plan)} file(s).")
        return 0
    except (OSError, RuntimeError, ValueError) as error:
        print(f"Error: {error}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
