"""
CaseTwin 2.0 - X-ray Quality Assessment Service.
Computes objective image quality metrics using NumPy and SciPy before retrieval:
blur (Laplacian variance), contrast (dynamic range & std), brightness/exposure,
clipping, resolution, aspect ratio, and orientation checks.
"""

from __future__ import annotations

from typing import Any

import numpy as np
from PIL import Image
from scipy import ndimage


def assess_xray_quality(image: Image.Image) -> dict[str, Any]:
    """
    Evaluate an uploaded chest X-ray image for technical suitability.
    Returns status ('pass' | 'warning' | 'reject'), score (0-100), metrics, issues, and recommendations.
    """
    rgb = image.convert("RGB")
    width, height = rgb.size
    gray_img = rgb.convert("L")
    arr = np.asarray(gray_img, dtype=np.float32)

    # 1. Resolution check
    min_dim = min(width, height)
    max_dim = max(width, height)
    aspect_ratio = round(width / max(height, 1), 3)

    # 2. Brightness & exposure clipping
    mean_brightness = float(np.mean(arr))
    std_contrast = float(np.std(arr))
    p1, p50, p99 = [float(x) for x in np.percentile(arr, [1, 50, 99])]
    dynamic_range = p99 - p1
    dark_clip_ratio = float(np.mean(arr <= 3.0))
    bright_clip_ratio = float(np.mean(arr >= 252.0))

    # 3. Blur detection via Laplacian variance on a standardized working scale
    work = gray_img.copy()
    work.thumbnail((512, 512))
    work_arr = np.asarray(work, dtype=np.float32)
    lap = ndimage.laplace(work_arr)
    blur_variance = float(np.var(lap))

    # 4. Color / grayscale check (chest X-rays should have low chroma)
    rgb_arr = np.asarray(rgb, dtype=np.float32)
    chroma_spread = float(
        np.mean(np.max(rgb_arr, axis=2) - np.min(rgb_arr, axis=2))
    )

    # 5. Orientation heuristic: most standard PA/AP CXRs are roughly square or portrait
    #    Extreme wide landscape images may be rotated sideways or cropped screenshots.
    orientation_flag = "normal"
    if aspect_ratio > 1.45:
        orientation_flag = "wide_landscape"
    elif aspect_ratio < 0.55:
        orientation_flag = "extreme_portrait"

    # 6. Scoring & issue reporting
    issues: list[dict[str, str]] = []
    recommendations: list[str] = []
    score = 100

    # Resolution
    if min_dim < 160:
        score -= 40
        issues.append({
            "code": "LOW_RESOLUTION_CRITICAL",
            "severity": "critical",
            "message": f"Image resolution ({width}×{height}) is far too low for reliable feature extraction.",
        })
        recommendations.append("Upload an original radiograph with at least 512×512 resolution.")
    elif min_dim < 320:
        score -= 18
        issues.append({
            "code": "LOW_RESOLUTION",
            "severity": "warning",
            "message": f"Image resolution ({width}×{height}) is below recommended 512×512 minimum.",
        })
        recommendations.append("Use a higher-resolution PNG/DICOM export for better matching accuracy.")

    # Blur
    if blur_variance < 15.0:
        score -= 35
        issues.append({
            "code": "SEVERE_BLUR",
            "severity": "critical",
            "message": f"Image appears severely blurred or out of focus (Laplacian variance: {blur_variance:.1f}).",
        })
        recommendations.append("Re-capture or export the radiograph directly without compression artifacts.")
    elif blur_variance < 45.0:
        score -= 15
        issues.append({
            "code": "MODERATE_BLUR",
            "severity": "warning",
            "message": f"Image shows mild softness or motion blur (Laplacian variance: {blur_variance:.1f}).",
        })
        recommendations.append("Verify image sharpness before clinical interpretation.")

    # Contrast
    if std_contrast < 18.0 or dynamic_range < 55.0:
        score -= 30
        issues.append({
            "code": "POOR_CONTRAST",
            "severity": "critical",
            "message": f"Very low contrast detected (std: {std_contrast:.1f}, dynamic range: {dynamic_range:.1f}).",
        })
        recommendations.append("Adjust DICOM window center/width or upload a properly windowed image.")
    elif std_contrast < 32.0 or dynamic_range < 100.0:
        score -= 12
        issues.append({
            "code": "LOW_CONTRAST",
            "severity": "warning",
            "message": f"Below-optimal contrast (std: {std_contrast:.1f}, range: {dynamic_range:.1f}).",
        })

    # Brightness
    if mean_brightness < 25.0 or mean_brightness > 235.0:
        score -= 30
        issues.append({
            "code": "EXTREME_EXPOSURE",
            "severity": "critical",
            "message": f"Extreme brightness/exposure detected (mean intensity: {mean_brightness:.1f}/255).",
        })
        recommendations.append("Check exposure settings or MONOCHROME1/MONOCHROME2 inversion.")
    elif mean_brightness < 50.0 or mean_brightness > 205.0:
        score -= 12
        issues.append({
            "code": "SUBOPTIMAL_EXPOSURE",
            "severity": "warning",
            "message": f"Image is {'underexposed (dark)' if mean_brightness < 50 else 'overexposed (bright)'} (mean: {mean_brightness:.1f}/255).",
        })

    # Clipping
    if dark_clip_ratio > 0.55 or bright_clip_ratio > 0.55:
        score -= 20
        issues.append({
            "code": "HIGH_CLIPPING",
            "severity": "warning",
            "message": f"Large clipped region (dark: {dark_clip_ratio*100:.1f}%, bright: {bright_clip_ratio*100:.1f}%).",
        })

    # Orientation
    if orientation_flag != "normal":
        score -= 12
        issues.append({
            "code": "ORIENTATION_WARNING",
            "severity": "warning",
            "message": f"Unusual aspect ratio ({aspect_ratio}:1) for a chest X-ray — verify orientation or cropping.",
        })
        recommendations.append("Confirm the chest X-ray is upright and not rotated or heavily cropped.")

    # Chroma warning (likely a photo/annotated screenshot or non-X-ray)
    if chroma_spread > 25.0:
        score -= 15
        issues.append({
            "code": "COLOR_CONTENT_DETECTED",
            "severity": "warning",
            "message": f"Significant color content detected (chroma spread: {chroma_spread:.1f}). Standard X-rays are grayscale.",
        })
        recommendations.append("Avoid uploading heavily annotated screenshots or photos of screens.")

    score = max(0, min(100, score))
    has_critical = any(i["severity"] == "critical" for i in issues)
    if has_critical or score < 45:
        status = "reject"
    elif issues or score < 78:
        status = "warning"
    else:
        status = "pass"

    if status == "pass" and not recommendations:
        recommendations.append("Image quality meets technical thresholds for retrieval and review.")

    return {
        "status": status,
        "suitable_for_retrieval": status != "reject",
        "quality_score": score,
        "metrics": {
            "width": width,
            "height": height,
            "min_dimension": min_dim,
            "max_dimension": max_dim,
            "aspect_ratio": aspect_ratio,
            "mean_brightness": round(mean_brightness, 2),
            "median_brightness": round(p50, 2),
            "contrast_std": round(std_contrast, 2),
            "dynamic_range": round(dynamic_range, 2),
            "blur_variance": round(blur_variance, 2),
            "dark_clip_ratio": round(dark_clip_ratio, 4),
            "bright_clip_ratio": round(bright_clip_ratio, 4),
            "chroma_spread": round(chroma_spread, 2),
            "orientation": orientation_flag,
        },
        "issues": issues,
        "recommendations": recommendations,
        "disclaimer": (
            "Automated technical quality check only; does not assess diagnostic positioning, "
            "inspiration depth, or clinical adequacy."
        ),
    }
