"""
CaseTwin 2.0 - Explainable AI (Grad-CAM) Service.
Implements genuine PyTorch Grad-CAM hook logic for compatible CNN/vision models.
Honesty rule: NEVER generates fake, random, or edge-based placeholder heatmaps.
If PyTorch or compatible local model weights are not installed/configured,
this service transparently reports unavailability, limitations, and setup steps.
"""

from __future__ import annotations

import base64
import io
import os
from typing import Any, Optional

import numpy as np
from PIL import Image

try:
    import torch
    import torch.nn.functional as F
    TORCH_AVAILABLE = True
except ImportError:
    torch = None
    F = None
    TORCH_AVAILABLE = False

try:
    import torchvision.models as tv_models
    import torchvision.transforms as T
    TORCHVISION_AVAILABLE = True
except ImportError:
    tv_models = None
    T = None
    TORCHVISION_AVAILABLE = False


def _apply_jet_colormap(cam_01: np.ndarray) -> np.ndarray:
    """Pure NumPy jet-like colormap mapping [0,1] float array -> (H,W,3) uint8 RGB."""
    x = np.clip(cam_01, 0.0, 1.0)
    r = np.clip(1.5 - np.abs(4.0 * x - 3.0), 0.0, 1.0)
    g = np.clip(1.5 - np.abs(4.0 * x - 2.0), 0.0, 1.0)
    b = np.clip(1.5 - np.abs(4.0 * x - 1.0), 0.0, 1.0)
    rgb = np.stack([r, g, b], axis=-1)
    return (rgb * 255.0).astype(np.uint8)


def _image_to_data_url(img: Image.Image) -> str:
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    b64 = base64.b64encode(buf.getvalue()).decode("utf-8")
    return f"data:image/png;base64,{b64}"


def generate_gradcam(
    image: Image.Image,
    target_class_index: Optional[int] = None,
    alpha: float = 0.45,
) -> dict[str, Any]:
    """
    Attempt genuine Grad-CAM using a configured PyTorch chest X-ray model.
    By default, checks CASETWIN_GRADCAM_WEIGHTS env var for a local DenseNet/ResNet
    checkpoint. Never fabricates heatmaps when no compatible model is available.
    """
    original_rgb = image.convert("RGB")
    original_data_url = _image_to_data_url(original_rgb)

    weights_path = os.getenv("CASETWIN_GRADCAM_WEIGHTS", "").strip()
    arch = os.getenv("CASETWIN_GRADCAM_ARCH", "densenet121").strip().lower()

    if not TORCH_AVAILABLE or not TORCHVISION_AVAILABLE:
        return {
            "gradcam_available": False,
            "method": "unavailable",
            "model_name": None,
            "original_image_url": original_data_url,
            "heatmap_image_url": None,
            "overlay_image_url": None,
            "predictions": [],
            "confidence_info": None,
            "reason": (
                "PyTorch/torchvision are not installed in this runtime environment. "
                "Genuine Grad-CAM requires differentiable activations and gradients from a loaded vision model."
            ),
            "limitations": [
                "Remote embedding APIs (e.g., MedSigLIP HTTP inference endpoints) do not expose intermediate convolutional feature maps or gradients required for Grad-CAM.",
                "No synthetic, random, or edge-based heatmap has been generated to avoid misleading clinical localization claims.",
                "Even when enabled, Grad-CAM highlights image regions influencing a model score — it is NOT validated anatomical or clinical localization.",
            ],
            "setup_instructions": (
                "Install `torch` and `torchvision`, then set `CASETWIN_GRADCAM_WEIGHTS=/path/to/chexpert_densenet121.pt` "
                "(or a compatible fine-tuned chest X-ray model) and optionally `CASETWIN_GRADCAM_ARCH=densenet121`."
            ),
            "disclaimer": "Explainability output is research decision support only and requires clinician verification.",
        }

    if not weights_path or not os.path.exists(weights_path):
        return {
            "gradcam_available": False,
            "method": "unavailable",
            "model_name": None,
            "original_image_url": original_data_url,
            "heatmap_image_url": None,
            "overlay_image_url": None,
            "predictions": [],
            "confidence_info": None,
            "reason": (
                "PyTorch is installed, but no domain-trained chest X-ray Grad-CAM checkpoint was found. "
                "Set CASETWIN_GRADCAM_WEIGHTS to a valid chest X-ray model checkpoint to avoid running "
                "unvalidated ImageNet weights on medical radiographs."
            ),
            "limitations": [
                "Using general ImageNet weights for chest X-ray Grad-CAM produces clinically meaningless saliency maps.",
                "Set CASETWIN_GRADCAM_WEIGHTS to a validated chest X-ray classifier (e.g., DenseNet-121 trained on CheXpert/NIH ChestX-ray14).",
                "No fake heatmap was generated.",
            ],
            "setup_instructions": "Configure CASETWIN_GRADCAM_WEIGHTS in backend/.env and restart the server.",
            "disclaimer": "Explainability output is research decision support only and requires clinician verification.",
        }

    # Genuine PyTorch Grad-CAM computation when valid weights are provided
    try:
        device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        if arch == "resnet50":
            model = tv_models.resnet50(weights=None)
            target_layer = model.layer4[-1]
        else:
            model = tv_models.densenet121(weights=None)
            target_layer = model.features.denseblock4

        state = torch.load(weights_path, map_location=device)
        if isinstance(state, dict) and "state_dict" in state:
            state = state["state_dict"]
        model.load_state_dict(state, strict=False)
        model.to(device).eval()

        activations: list[Any] = []
        gradients: list[Any] = []

        fwd_handle = target_layer.register_forward_hook(lambda m, inp, out: activations.append(out.detach()))
        bwd_handle = target_layer.register_full_backward_hook(lambda m, gi, go: gradients.append(go[0].detach()))

        transform = T.Compose([
            T.Resize((224, 224)),
            T.ToTensor(),
            T.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
        ])
        x = transform(original_rgb).unsqueeze(0).to(device)
        x.requires_grad_(True)

        logits = model(x)
        probs = torch.softmax(logits, dim=-1)[0]
        pred_idx = int(target_class_index if target_class_index is not None else torch.argmax(probs).item())
        score = logits[0, pred_idx]

        model.zero_grad()
        score.backward()

        fwd_handle.remove()
        bwd_handle.remove()

        acts = activations[0]
        grads = gradients[0]
        weights = grads.mean(dim=(2, 3), keepdim=True)
        cam = (weights * acts).sum(dim=1, keepdim=True)
        cam = F.relu(cam)
        cam = F.interpolate(cam, size=(original_rgb.height, original_rgb.width), mode="bilinear", align_corners=False)
        cam_np = cam.squeeze().cpu().numpy()
        cmin, cmax = float(cam_np.min()), float(cam_np.max())
        cam_01 = (cam_np - cmin) / max(cmax - cmin, 1e-8)

        heat_rgb = _apply_jet_colormap(cam_01)
        orig_np = np.asarray(original_rgb, dtype=np.float32)
        overlay_np = np.clip((1.0 - alpha) * orig_np + alpha * heat_rgb.astype(np.float32), 0, 255).astype(np.uint8)

        top_vals, top_idxs = torch.topk(probs, k=min(5, probs.numel()))
        predictions = [
            {"class_index": int(i.item()), "probability": round(float(v.item()), 4)}
            for v, i in zip(top_vals, top_idxs)
        ]

        return {
            "gradcam_available": True,
            "method": "grad_cam_pytorch",
            "model_name": f"{arch} ({os.path.basename(weights_path)})",
            "target_class_index": pred_idx,
            "original_image_url": original_data_url,
            "heatmap_image_url": _image_to_data_url(Image.fromarray(heat_rgb)),
            "overlay_image_url": _image_to_data_url(Image.fromarray(overlay_np)),
            "predictions": predictions,
            "confidence_info": {
                "top_probability": round(float(probs[pred_idx].item()), 4),
                "note": "Model probability reflects uncalibrated softmax/output score, not clinical certainty.",
            },
            "limitations": [
                "Grad-CAM visualizes coarse gradient sensitivity of the target layer, not exact pixel-level pathology boundaries.",
                "Always correlate highlighted regions with the original radiograph and clinical context.",
            ],
            "disclaimer": "Explainability output is research decision support only and requires clinician verification.",
        }
    except Exception as exc:
        return {
            "gradcam_available": False,
            "method": "error",
            "model_name": arch,
            "original_image_url": original_data_url,
            "heatmap_image_url": None,
            "overlay_image_url": None,
            "predictions": [],
            "confidence_info": None,
            "reason": f"Grad-CAM execution failed: {exc}",
            "limitations": ["Unable to compute genuine gradients from the configured checkpoint."],
            "disclaimer": "Explainability output is research decision support only and requires clinician verification.",
        }
