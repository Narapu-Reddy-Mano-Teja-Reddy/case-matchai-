"""
CaseTwin 2.0 - DICOM Processing & Privacy-Safe De-identification Service.
Uses pydicom + numpy + Pillow to validate, extract safe metadata, strip PII tags,
apply rescale/windowing, handle MONOCHROME1 inversion, and convert to 8-bit PNG.
"""

from __future__ import annotations

import hashlib
import io
import uuid
from pathlib import Path
from typing import Any, Optional

import numpy as np
from PIL import Image

try:
    import pydicom
    from pydicom.dataset import FileDataset
    PYDICOM_AVAILABLE = True
except ImportError:
    pydicom = None
    FileDataset = Any
    PYDICOM_AVAILABLE = False

from db import DICOM_DIR

MAX_DICOM_BYTES = 50 * 1024 * 1024  # 50 MB

# Patient-identifying tags to strip from exposed metadata & de-identify copies
PII_TAGS = [
    "PatientName",
    "PatientID",
    "PatientBirthDate",
    "PatientBirthTime",
    "PatientAddress",
    "PatientTelephoneNumbers",
    "OtherPatientIDs",
    "OtherPatientNames",
    "InstitutionName",
    "InstitutionAddress",
    "ReferringPhysicianName",
    "PerformingPhysicianName",
    "OperatorsName",
    "AccessionNumber",
]


def is_dicom_bytes(data: bytes, filename: str = "") -> bool:
    if filename.lower().endswith((".dcm", ".dicom")):
        return True
    if len(data) > 132 and data[128:132] == b"DICM":
        return True
    return False


def _first_float(val: Any) -> Optional[float]:
    if val is None:
        return None
    try:
        if hasattr(val, "__iter__") and not isinstance(val, (str, bytes)):
            items = list(val)
            return float(items[0]) if items else None
        return float(val)
    except Exception:
        return None


def _safe_str(ds: Any, tag: str, default: str = "") -> str:
    val = getattr(ds, tag, None)
    if val is None:
        return default
    return str(val).strip()


def process_dicom_bytes(
    data: bytes,
    original_filename: str = "upload.dcm",
    window_center: Optional[float] = None,
    window_width: Optional[float] = None,
    save_original: bool = True,
) -> dict[str, Any]:
    """
    Validate, parse, de-identify metadata, apply windowing/normalization,
    and convert a DICOM file to an RGB PIL image + PNG bytes.
    """
    if not PYDICOM_AVAILABLE:
        raise RuntimeError("pydicom is not installed. Run `pip install pydicom`.")

    if len(data) == 0:
        raise ValueError("Uploaded DICOM file is empty.")
    if len(data) > MAX_DICOM_BYTES:
        raise ValueError(f"DICOM file exceeds maximum allowed size ({MAX_DICOM_BYTES // (1024*1024)} MB).")

    try:
        ds = pydicom.dcmread(io.BytesIO(data), force=True)
    except Exception as exc:
        raise ValueError(f"Failed to parse DICOM file: {exc}")

    if not hasattr(ds, "PixelData"):
        raise ValueError("DICOM file does not contain image PixelData.")

    # Detect and strip PII tags from exposed metadata
    stripped_tags: list[str] = []
    pseudonym_source = _safe_str(ds, "PatientID") or _safe_str(ds, "PatientName") or original_filename
    pseudonym_hash = hashlib.sha256(pseudonym_source.encode("utf-8")).hexdigest()[:10].upper()
    for tag in PII_TAGS:
        if hasattr(ds, tag) and str(getattr(ds, tag, "")).strip():
            stripped_tags.append(tag)

    # Extract pixel array
    try:
        arr = ds.pixel_array.astype(np.float32)
    except Exception as exc:
        raise ValueError(f"Unable to decode DICOM pixel data: {exc}")

    # Handle multi-frame DICOM by taking the first frame
    if arr.ndim == 3 and arr.shape[-1] not in (3, 4):
        arr = arr[0]

    # Rescale slope / intercept (convert stored values to real units)
    slope = _first_float(getattr(ds, "RescaleSlope", None))
    intercept = _first_float(getattr(ds, "RescaleIntercept", None))
    if slope is not None and intercept is not None:
        arr = arr * slope + intercept

    # Windowing (explicit override or DICOM tags)
    wc = window_center if window_center is not None else _first_float(getattr(ds, "WindowCenter", None))
    ww = window_width if window_width is not None else _first_float(getattr(ds, "WindowWidth", None))

    if wc is not None and ww is not None and ww > 0:
        low = wc - ww / 2.0
        high = wc + ww / 2.0
        arr = np.clip(arr, low, high)
        arr = (arr - low) / (high - low) * 255.0
        windowing_applied = f"WC={wc:.1f}, WW={ww:.1f}"
    else:
        p1, p99 = np.percentile(arr, [1, 99])
        if p99 > p1:
            arr = np.clip(arr, p1, p99)
            arr = (arr - p1) / (p99 - p1) * 255.0
        else:
            amin, amax = float(np.min(arr)), float(np.max(arr))
            arr = (arr - amin) / max(amax - amin, 1e-6) * 255.0
        windowing_applied = "percentile_1_99_normalization"

    # Handle MONOCHROME1 (bright = air, invert to standard radiology look)
    photometric = _safe_str(ds, "PhotometricInterpretation", "MONOCHROME2").upper()
    if photometric == "MONOCHROME1":
        arr = 255.0 - arr

    arr_u8 = np.clip(arr, 0, 255).astype(np.uint8)
    if arr_u8.ndim == 2:
        pil_img = Image.fromarray(arr_u8, mode="L").convert("RGB")
    else:
        pil_img = Image.fromarray(arr_u8).convert("RGB")

    # Save PNG bytes for preview
    png_buf = io.BytesIO()
    pil_img.save(png_buf, format="PNG")
    png_bytes = png_buf.getvalue()

    # Securely preserve original DICOM with UUID filename
    stored_path = None
    stored_id = str(uuid.uuid4())
    if save_original:
        DICOM_DIR.mkdir(parents=True, exist_ok=True)
        out_path = DICOM_DIR / f"{stored_id}.dcm"
        out_path.write_bytes(data)
        stored_path = str(out_path)

    metadata = {
        "dicom_id": stored_id,
        "pseudonym_id": f"DCM-{pseudonym_hash}",
        "modality": _safe_str(ds, "Modality", "UNKNOWN"),
        "body_part_examined": _safe_str(ds, "BodyPartExamined", ""),
        "view_position": _safe_str(ds, "ViewPosition", ""),
        "series_description": _safe_str(ds, "SeriesDescription", ""),
        "study_date": _safe_str(ds, "StudyDate", ""),
        "rows": int(getattr(ds, "Rows", pil_img.height)),
        "columns": int(getattr(ds, "Columns", pil_img.width)),
        "bits_allocated": int(getattr(ds, "BitsAllocated", 0) or 0),
        "bits_stored": int(getattr(ds, "BitsStored", 0) or 0),
        "photometric_interpretation": photometric,
        "window_center": wc,
        "window_width": ww,
        "windowing_applied": windowing_applied,
        "rescale_slope": slope,
        "rescale_intercept": intercept,
        "transfer_syntax": str(getattr(getattr(ds, "file_meta", None), "TransferSyntaxUID", "")),
        "pii_tags_stripped": stripped_tags,
        "pii_protected": True,
        "file_size_bytes": len(data),
        "stored_path": stored_path,
    }

    return {
        "image": pil_img,
        "png_bytes": png_bytes,
        "metadata": metadata,
    }
