from pathlib import Path

from PIL import Image, ImageDraw


ROOT = Path(__file__).resolve().parents[1]
ASSET_DIR = ROOT / "assets" / "images"
RES_DIR = ROOT / "android" / "app" / "src" / "main" / "res"

RESAMPLE = Image.Resampling.LANCZOS
BG = "#F6F8F1"
GREEN = "#DDEFE2"
DEEP = "#1E473B"
ACCENT = "#F27F46"


def load_transparent_logo() -> Image.Image:
    logo = Image.open(ASSET_DIR / "NutriVision_Logo.png").convert("RGBA")
    pixels = logo.load()
    for y in range(logo.height):
        for x in range(logo.width):
            r, g, b, a = pixels[x, y]
            avg = (r + g + b) / 3
            if avg >= 247 and max(r, g, b) - min(r, g, b) <= 10:
                pixels[x, y] = (r, g, b, 0)
            elif avg >= 235 and max(r, g, b) - min(r, g, b) <= 18:
                alpha = int(max(0, min(255, (247 - avg) * 21)))
                pixels[x, y] = (r, g, b, min(a, alpha))

    bbox = logo.getbbox()
    return logo.crop(bbox) if bbox else logo


LOGO = load_transparent_logo()


def make_bg(size: int) -> Image.Image:
    img = Image.new("RGBA", (size, size), BG)
    draw = ImageDraw.Draw(img)
    draw.polygon(
        [(0, 0), (size, 0), (size, int(size * 0.32)), (0, int(size * 0.50))],
        fill=GREEN,
    )
    draw.polygon(
        [(0, int(size * 0.78)), (size, int(size * 0.60)), (size, size), (0, size)],
        fill="#EAF4EA",
    )
    draw.rectangle((int(size * 0.62), int(size * 0.10), size, int(size * 0.14)), fill=ACCENT)
    draw.rectangle((0, int(size * 0.88), int(size * 0.42), int(size * 0.91)), fill=DEEP)
    return img


def logo_layer(size: int, scale: float = 0.76) -> Image.Image:
    layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    max_w = int(size * scale)
    max_h = int(size * scale)
    ratio = min(max_w / LOGO.width, max_h / LOGO.height)
    resized = LOGO.resize((int(LOGO.width * ratio), int(LOGO.height * ratio)), RESAMPLE)
    pos = ((size - resized.width) // 2, (size - resized.height) // 2)
    layer.alpha_composite(resized, pos)
    return layer


def compose_icon(size: int, scale: float = 0.72) -> Image.Image:
    img = make_bg(size)
    img.alpha_composite(logo_layer(size, scale))
    return img


def monochrome(size: int) -> Image.Image:
    fg = logo_layer(size, 0.76)
    alpha = fg.getchannel("A")
    mono = Image.new("RGBA", (size, size), (255, 255, 255, 0))
    mono.putalpha(alpha)
    return mono


def main() -> None:
    compose_icon(1024, 0.72).convert("RGB").save(ASSET_DIR / "icon.png")
    make_bg(512).save(ASSET_DIR / "android-icon-background.png")
    logo_layer(512, 0.76).save(ASSET_DIR / "android-icon-foreground.png")
    monochrome(512).save(ASSET_DIR / "android-icon-monochrome.png")
    logo_layer(1024, 0.62).save(ASSET_DIR / "splash-icon.png")
    compose_icon(48, 0.72).save(ASSET_DIR / "favicon.png")

    densities = {
        "mipmap-mdpi": (48, 108),
        "mipmap-hdpi": (72, 162),
        "mipmap-xhdpi": (96, 216),
        "mipmap-xxhdpi": (144, 324),
        "mipmap-xxxhdpi": (192, 432),
    }
    for folder, (icon_size, layer_size) in densities.items():
        out = RES_DIR / folder
        compose_icon(icon_size, 0.72).save(out / "ic_launcher.webp", "WEBP", quality=95)
        compose_icon(icon_size, 0.72).save(out / "ic_launcher_round.webp", "WEBP", quality=95)
        make_bg(layer_size).save(out / "ic_launcher_background.webp", "WEBP", quality=95)
        logo_layer(layer_size, 0.76).save(out / "ic_launcher_foreground.webp", "WEBP", quality=95)
        monochrome(layer_size).save(out / "ic_launcher_monochrome.webp", "WEBP", quality=95)

    splash_sizes = {
        "drawable-mdpi": 288,
        "drawable-hdpi": 432,
        "drawable-xhdpi": 576,
        "drawable-xxhdpi": 864,
        "drawable-xxxhdpi": 1152,
    }
    for folder, size in splash_sizes.items():
        (RES_DIR / folder).mkdir(parents=True, exist_ok=True)
        logo_layer(size, 0.62).save(RES_DIR / folder / "splashscreen_logo.png")


if __name__ == "__main__":
    main()
