"""Untrusted image handling: size cap, magic-byte check, decompression-bomb guard, re-encode.

The upload is never written to disk. Re-encoding to PNG drops EXIF/GPS metadata and any
trailing bytes (polyglot files) before the image goes anywhere else.
"""
import io
import warnings

from PIL import Image

from app.errors import ApiError

# Pillow may only use these decoders. Bugs in its other readers (TIFF, PSD, ...) then can't be reached
# from an upload, for example CVE-2026-137940, which needs a TIFF and had no fixed release on 24 Dec 2026.
FORMATS = ("PNG", "JPEG", "WEBP")
MAGIC = {b"\x89PNG\r\n\x1a\n": "image/png", b"\xff\xd8\xff": "image/jpeg"}


def sniff(data: bytes) -> str | None:
    for sig, mime in MAGIC.items():
        if data.startswith(sig):
            return mime
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


def sanitize_image(data: bytes, max_pixels: int) -> bytes:
    if sniff(data) is None:
        raise ApiError(415, message="Upload a PNG, JPEG or WebP screenshot.")
    Image.MAX_IMAGE_PIXELS = max_pixels
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(io.BytesIO(data), formats=FORMATS) as probe:
                if probe.width * probe.height > max_pixels:
                    raise ApiError(413, message="The image is too large.")
                probe.verify()
            with Image.open(io.BytesIO(data), formats=FORMATS) as img:
                img.load()
                img = img.convert("RGB")
                if max(img.size) > 2000:
                    img.thumbnail((2000, 2000))
                out = io.BytesIO()
                img.save(out, format="PNG", optimize=True)
                return out.getvalue()
    except ApiError:
        raise
    except (Image.DecompressionBombError, Image.DecompressionBombWarning):
        raise ApiError(413, message="The image is too large.")
    except Exception:
        raise ApiError(415, message="We could not open that image.")
