import os
import struct
import zlib

def make_png(width, height, get_pixel_rgba):
    # PNG signature
    png = bytearray(b'\x89PNG\r\n\x1a\n')
    
    # IHDR
    ihdr_data = struct.pack('>IIBBBBB', width, height, 8, 6, 0, 0, 0)
    ihdr_crc = zlib.crc32(b'IHDR' + ihdr_data)
    png.extend(struct.pack('>I', len(ihdr_data)) + b'IHDR' + ihdr_data + struct.pack('>I', ihdr_crc))
    
    # IDAT
    raw_rows = bytearray()
    for y in range(height):
        raw_rows.append(0) # Filter type 0 (None)
        for x in range(width):
            r, g, b, a = get_pixel_rgba(x, y)
            raw_rows.extend([r, g, b, a])
            
    compressed = zlib.compress(bytes(raw_rows), 9)
    idat_crc = zlib.crc32(b'IDAT' + compressed)
    png.extend(struct.pack('>I', len(compressed)) + b'IDAT' + compressed + struct.pack('>I', idat_crc))
    
    # IEND
    iend_crc = zlib.crc32(b'IEND')
    png.extend(struct.pack('>I', 0) + b'IEND' + struct.pack('>I', iend_crc))
    
    return bytes(png)

os.makedirs('assets', exist_ok=True)

# 1. Generate Favicon SVG
svg_content = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">
  <rect width="32" height="32" fill="#000000" rx="4"/>
  <!-- Corner Brackets -->
  <!-- Top Left -->
  <path d="M 7 12 V 7 H 12" stroke="#FFFFFF" stroke-width="2" stroke-linecap="square" fill="none"/>
  <!-- Top Right -->
  <path d="M 25 12 V 7 H 20" stroke="#FFFFFF" stroke-width="2" stroke-linecap="square" fill="none"/>
  <!-- Bottom Left -->
  <path d="M 7 20 V 25 H 12" stroke="#FFFFFF" stroke-width="2" stroke-linecap="square" fill="none"/>
  <!-- Bottom Right -->
  <path d="M 25 20 V 25 H 20" stroke="#FFFFFF" stroke-width="2" stroke-linecap="square" fill="none"/>
</svg>'''

with open('assets/favicon.svg', 'w', encoding='utf-8') as f:
    f.write(svg_content)

# 2. Generate 16x16 PNG Favicon
def favicon_pixel_16(x, y):
    # Black bg, 1px padding
    # Corner brackets in 14x14 box (x:1..14, y:1..14)
    # TL: (2,2) to (5,2) and (2,2) to (2,5)
    # TR: (13,2) to (10,2) and (13,2) to (13,5)
    # BL: (2,13) to (5,13) and (2,13) to (2,10)
    # BR: (13,13) to (10,13) and (13,13) to (13,10)
    is_white = False
    # TL
    if (y == 2 and 2 <= x <= 5) or (x == 2 and 2 <= y <= 5): is_white = True
    # TR
    if (y == 2 and 10 <= x <= 13) or (x == 13 and 2 <= y <= 5): is_white = True
    # BL
    if (y == 13 and 2 <= x <= 5) or (x == 2 and 10 <= y <= 13): is_white = True
    # BR
    if (y == 13 and 10 <= x <= 13) or (x == 13 and 10 <= y <= 13): is_white = True

    if is_white:
        return (255, 255, 255, 255)
    return (0, 0, 0, 255)

png_16 = make_png(16, 16, favicon_pixel_16)
with open('assets/favicon-16x16.png', 'wb') as f:
    f.write(png_16)

# 3. Generate 32x32 PNG Favicon
def favicon_pixel_32(x, y):
    is_white = False
    # 2px stroke
    # TL
    if (5 <= y <= 6 and 5 <= x <= 12) or (5 <= x <= 6 and 5 <= y <= 12): is_white = True
    # TR
    if (5 <= y <= 6 and 19 <= x <= 26) or (25 <= x <= 26 and 5 <= y <= 12): is_white = True
    # BL
    if (25 <= y <= 26 and 5 <= x <= 12) or (5 <= x <= 6 and 19 <= y <= 26): is_white = True
    # BR
    if (25 <= y <= 26 and 19 <= x <= 26) or (25 <= x <= 26 and 19 <= y <= 26): is_white = True

    if is_white:
        return (255, 255, 255, 255)
    return (0, 0, 0, 255)

png_32 = make_png(32, 32, favicon_pixel_32)
with open('assets/favicon-32x32.png', 'wb') as f:
    f.write(png_32)

print("Generated Favicons successfully.")
