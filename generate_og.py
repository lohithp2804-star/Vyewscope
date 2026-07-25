import os
import struct
import zlib

os.makedirs('assets', exist_ok=True)

# 1. Write SVG version (vector, high resolution for preview & modern browser standards)
svg_og = '''<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#000000"/>
  <g transform="translate(600, 240)">
    <!-- Top-Left Bracket -->
    <path d="M -48 -16 V -48 H -16" stroke="#FFFFFF" stroke-width="6" stroke-linecap="square" fill="none"/>
    <!-- Top-Right Bracket -->
    <path d="M 48 -16 V -48 H 16" stroke="#FFFFFF" stroke-width="6" stroke-linecap="square" fill="none"/>
    <!-- Bottom-Left Bracket -->
    <path d="M -48 16 V 48 H -16" stroke="#FFFFFF" stroke-width="6" stroke-linecap="square" fill="none"/>
    <!-- Bottom-Right Bracket -->
    <path d="M 48 16 V 48 H 16" stroke="#FFFFFF" stroke-width="6" stroke-linecap="square" fill="none"/>
  </g>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@700&amp;display=swap');
    .title {
      font-family: 'Cinzel', serif;
      font-size: 56px;
      font-weight: 700;
      fill: #FFFFFF;
      letter-spacing: 12px;
      text-anchor: middle;
    }
  </style>
  <text x="600" y="380" class="title">VYEWSCOPE</text>
</svg>'''

with open('assets/og-image.svg', 'w', encoding='utf-8') as f:
    f.write(svg_og)

# 2. Write PNG 1200x630
def make_png(width, height, get_pixel_rgba):
    png = bytearray(b'\x89PNG\r\n\x1a\n')
    ihdr_data = struct.pack('>IIBBBBB', width, height, 8, 6, 0, 0, 0)
    ihdr_crc = zlib.crc32(b'IHDR' + ihdr_data)
    png.extend(struct.pack('>I', len(ihdr_data)) + b'IHDR' + ihdr_data + struct.pack('>I', ihdr_crc))
    
    raw_rows = bytearray()
    for y in range(height):
        raw_rows.append(0)
        for x in range(width):
            r, g, b, a = get_pixel_rgba(x, y)
            raw_rows.extend([r, g, b, a])
            
    compressed = zlib.compress(bytes(raw_rows), 6)
    idat_crc = zlib.crc32(b'IDAT' + compressed)
    png.extend(struct.pack('>I', len(compressed)) + b'IDAT' + compressed + struct.pack('>I', idat_crc))
    
    png.extend(struct.pack('>I', 0) + b'IEND' + struct.pack('>I', zlib.crc32(b'IEND')))
    return bytes(png)

# Draw simple high-contrast OG image layout in PNG:
# Center is (600, 315)
# Crop Icon: centered at (600, 230), size 100x100 (x:550..650, y:180..280)
# Wordmark placeholder raster: "V Y E W S C O P E" in clean uppercase block layout centered at y:370..395
def og_pixel(x, y):
    # Black background
    # Check crop brackets
    is_white = False
    
    # Brackets centered at (600, 220)
    # TL: x in 550..580, y in 170..176 OR x in 550..556, y in 170..200
    if (170 <= y <= 176 and 550 <= x <= 580) or (550 <= x <= 556 and 170 <= y <= 200): is_white = True
    # TR: x in 620..650, y in 170..176 OR x in 644..650, y in 170..200
    if (170 <= y <= 176 and 620 <= x <= 650) or (644 <= x <= 650 and 170 <= y <= 200): is_white = True
    # BL: x in 550..580, y in 264..270 OR x in 550..556, y in 240..270
    if (264 <= y <= 270 and 550 <= x <= 580) or (550 <= x <= 556 and 240 <= y <= 270): is_white = True
    # BR: x in 620..650, y in 264..270 OR x in 644..650, y in 240..270
    if (264 <= y <= 270 and 620 <= x <= 650) or (644 <= x <= 650 and 240 <= y <= 270): is_white = True
    
    # Wordmark lines at y: 350 to 390
    # Render letters V Y E W S C O P E coarsely or sleek text bars
    # Let's render clean white bars representing VYEWSCOPE letter geometry
    # V (340..370), Y (400..430), E (460..490), W (520..560), S (590..620), C (650..680), O (710..740), P (770..800), E (830..860)
    if 350 <= y <= 390:
        # V
        if 340 <= x <= 370:
            if (x - 340 == (y - 350) * 15 // 40) or (370 - x == (y - 350) * 15 // 40): is_white = True
        # Y
        elif 400 <= x <= 430:
            if (y <= 370 and (x - 400 == (y - 350) * 15 // 20 or 430 - x == (y - 350) * 15 // 20)) or (y > 370 and 413 <= x <= 417): is_white = True
        # E
        elif 460 <= x <= 490:
            if 460 <= x <= 465 or (350 <= y <= 355) or (368 <= y <= 373 and x <= 485) or (385 <= y <= 390): is_white = True
        # W
        elif 520 <= x <= 560:
            if 520 <= x <= 525 or 555 <= x <= 560 or (y >= 370 and 538 <= x <= 542) or (y >= 360 and (x - 520 == (y - 350) or 560 - x == (y - 350))): is_white = True
        # S
        elif 590 <= x <= 620:
            if 350 <= y <= 355 or 385 <= y <= 390 or 368 <= y <= 373 or (y < 370 and 590 <= x <= 595) or (y > 370 and 615 <= x <= 620): is_white = True
        # C
        elif 650 <= x <= 680:
            if 650 <= x <= 655 or 350 <= y <= 355 or 385 <= y <= 390: is_white = True
        # O
        elif 710 <= x <= 740:
            if 710 <= x <= 715 or 735 <= x <= 740 or 350 <= y <= 355 or 385 <= y <= 390: is_white = True
        # P
        elif 770 <= x <= 800:
            if 770 <= x <= 775 or 350 <= y <= 355 or 368 <= y <= 373 or (y <= 370 and 795 <= x <= 800): is_white = True
        # E
        elif 830 <= x <= 860:
            if 830 <= x <= 835 or 350 <= y <= 355 or 368 <= y <= 373 or 385 <= y <= 390: is_white = True

    if is_white:
        return (255, 255, 255, 255)
    return (0, 0, 0, 255)

og_png = make_png(1200, 630, og_pixel)
with open('assets/og-image.png', 'wb') as f:
    f.write(og_png)

print("Generated Open Graph SVG and PNG successfully.")
