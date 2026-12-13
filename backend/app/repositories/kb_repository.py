"""Repository for loading curated Markdown knowledge-base documents."""

from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class KBDocument:
    """Represents a single knowledge-base Markdown article."""

    doc_id: str
    filename: str
    title: str
    content: str


class KnowledgeBaseRepository:
    """Loads knowledge-base articles from disk for baseline and RAG flows."""

    def __init__(self, kb_dir: Path) -> None:
        self._kb_dir = kb_dir

    @property
    def kb_dir(self) -> Path:
        """Return the configured knowledge-base directory path."""
        return self._kb_dir

    def load_all(self) -> list[KBDocument]:
        """Read all Markdown KB files in kb_dir (explicitly skipping directories)."""
        if not self._kb_dir.exists():
            raise FileNotFoundError(f"Knowledge base directory not found: {self._kb_dir}")

        markdown_files = sorted(
            path for path in self._kb_dir.glob("*.md") if path.is_file()
        )
        if not markdown_files:
            raise FileNotFoundError(f"No Markdown KB files found in: {self._kb_dir}")

        documents: list[KBDocument] = []
        for path in markdown_files:
            raw_text = path.read_text(encoding="utf-8").strip()
            title = self._extract_title(raw_text, fallback=path.stem)
            documents.append(
                KBDocument(
                    doc_id=path.stem,
                    filename=path.name,
                    title=title,
                    content=raw_text,
                )
            )
        return documents

    def build_full_context(self) -> tuple[str, int]:
        """Concatenate every KB article into a single prompt context string."""
        documents = self.load_all()
        sections = [
            f"=== KB DOCUMENT: {doc.filename} ({doc.title}) ===\n{doc.content}"
            for doc in documents
        ]
        return "\n\n".join(sections), len(documents)

    @staticmethod
    def _extract_title(markdown_text: str, fallback: str) -> str:
        for line in markdown_text.splitlines():
            stripped = line.strip()
            if stripped.startswith("# "):
                return stripped[2:].strip()
        return fallback
