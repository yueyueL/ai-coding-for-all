from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
import tempfile
import unittest

from safe_rename import (
    MARKER,
    build_plan,
    main,
    normalized_name,
)


class SafeRenameTests(unittest.TestCase):
    def make_folder(self, root: str, names: list[str]) -> Path:
        folder = Path(root) / "practice-files"
        folder.mkdir()
        (folder / MARKER).write_text("practice folder\n", encoding="utf-8")
        for name in names:
            (folder / name).write_text(f"contents of {name}\n", encoding="utf-8")
        return folder

    def test_normalization_preserves_non_latin_letters(self) -> None:
        self.assertEqual(normalized_name("Meeting Notes.TXT"), "meeting-notes.txt")
        self.assertEqual(normalized_name("résumé FINAL.PDF"), "résumé-final.pdf")
        self.assertEqual(normalized_name("旅行 写真.JPG"), "旅行-写真.jpg")
        self.assertEqual(normalized_name("CON.txt"), "con-file.txt")

    def test_marker_is_required(self) -> None:
        with tempfile.TemporaryDirectory() as root:
            with self.assertRaisesRegex(ValueError, "marker"):
                build_plan(Path(root))

    def test_dry_run_changes_nothing(self) -> None:
        with tempfile.TemporaryDirectory() as root:
            folder = self.make_folder(root, ["Meeting Notes.TXT"])
            output = StringIO()
            with redirect_stdout(output):
                result = main([str(folder)])

            self.assertEqual(result, 0)
            self.assertIn("WOULD RENAME", output.getvalue())
            self.assertTrue((folder / "Meeting Notes.TXT").exists())
            self.assertFalse((folder / "meeting-notes.txt").exists())

    def test_collision_aborts_before_any_rename(self) -> None:
        with tempfile.TemporaryDirectory() as root:
            folder = self.make_folder(
                root,
                ["Meeting Notes.TXT", "meeting_notes.txt"],
            )
            with self.assertRaisesRegex(ValueError, "Collision"):
                build_plan(folder)

            self.assertTrue((folder / "Meeting Notes.TXT").exists())
            self.assertTrue((folder / "meeting_notes.txt").exists())
            self.assertFalse((folder / "meeting-notes.txt").exists())

    def test_apply_preserves_contents_and_second_run_is_empty(self) -> None:
        with tempfile.TemporaryDirectory() as root:
            folder = self.make_folder(
                root,
                [
                    "Meeting Notes.TXT",
                    "旅行 写真.JPG",
                    "already-clean.txt",
                    ".private.txt",
                ],
            )
            expected_contents = (folder / "Meeting Notes.TXT").read_text(
                encoding="utf-8"
            )

            plan = build_plan(folder)
            self.assertEqual(len(plan), 2)
            output = StringIO()
            with redirect_stdout(output):
                result = main([str(folder), "--apply"])
            self.assertEqual(result, 0)
            self.assertIn("Renamed 2 file(s).", output.getvalue())

            self.assertEqual(
                (folder / "meeting-notes.txt").read_text(encoding="utf-8"),
                expected_contents,
            )
            self.assertTrue((folder / "旅行-写真.jpg").exists())
            self.assertTrue((folder / "already-clean.txt").exists())
            self.assertTrue((folder / ".private.txt").exists())
            self.assertEqual(build_plan(folder), [])


if __name__ == "__main__":
    unittest.main()
