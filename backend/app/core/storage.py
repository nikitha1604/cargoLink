import os
import shutil
import uuid
from pathlib import Path
from typing import Optional
from fastapi import UploadFile
from app.core.config import settings


class StorageService:
    """Local storage provider exposing an S3-compatible interface."""
    def __init__(self, base_dir: Optional[str] = None):
        self.base_dir = Path(base_dir or settings.STORAGE_LOCAL_DIR)
        self.base_dir.mkdir(parents=True, exist_ok=True)

    async def save_file(
        self,
        file: UploadFile,
        subfolder: str = "documents"
    ) -> tuple[str, str, int, str]:
        """
        Save an uploaded file to storage.
        Returns: (file_name, file_path, file_size_bytes, mime_type)
        """
        folder_path = self.base_dir / subfolder
        folder_path.mkdir(parents=True, exist_ok=True)

        # Generate unique filename with preserved extension
        ext = Path(file.filename or "").suffix
        unique_name = f"{uuid.uuid4().hex}{ext}"
        destination = folder_path / unique_name

        size = 0
        with open(destination, "wb") as buffer:
            while chunk := await file.read(1024 * 1024):  # 1MB chunks
                size += len(chunk)
                buffer.write(chunk)

        # Return relative or absolute storage path
        return (
            file.filename or unique_name,
            str(destination.as_posix()),
            size,
            file.content_type or "application/octet-stream"
        )

    def get_file_path(self, stored_path: str) -> Optional[Path]:
        p = Path(stored_path)
        return p if p.exists() else None

    def delete_file(self, stored_path: str) -> bool:
        p = Path(stored_path)
        if p.exists():
            p.unlink()
            return True
        return False


storage_service = StorageService()
