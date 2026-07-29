import re

def extract_youtube_id(url):
    if not url: return None
    clean_url = url.strip()
    patterns = [
        r'(?:https?://)?(?:www\.)?youtube\.com/watch\?(?:.*&)?v=([a-zA-Z0-9_-]{11})',
        r'(?:https?://)?(?:www\.)?youtu\.be/([a-zA-Z0-9_-]{11})',
        r'(?:https?://)?(?:www\.)?youtube\.com/embed/([a-zA-Z0-9_-]{11})',
        r'(?:https?://)?(?:www\.)?youtube\.com/shorts/([a-zA-Z0-9_-]{11})'
    ]
    for pattern in patterns:
        match = re.search(pattern, clean_url)
        if match:
            return match.group(1)
    if re.match(r'^[a-zA-Z0-9_-]{11}$', clean_url):
        return clean_url
    return None

def extract_vimeo_id(url):
    if not url: return None
    clean_url = url.strip()
    patterns = [
        r'(?:https?://)?(?:www\.)?vimeo\.com/([0-9]+)',
        r'(?:https?://)?player\.vimeo\.com/video/([0-9]+)'
    ]
    for pattern in patterns:
        match = re.search(pattern, clean_url)
        if match:
            return match.group(1)
    if re.match(r'^[0-9]+$', clean_url):
        return clean_url
    return None

def detect_platform(url):
    if not url: return None
    if extract_youtube_id(url):
        return 'youtube'
    if extract_vimeo_id(url):
        return 'vimeo'
    return None

youtube_test_cases = [
    ("https://www.youtube.com/watch?v=Way9Dexny3w", "Way9Dexny3w"),
    ("https://youtu.be/Way9Dexny3w", "Way9Dexny3w"),
    ("https://www.youtube.com/embed/Way9Dexny3w", "Way9Dexny3w"),
    ("https://www.youtube.com/shorts/Way9Dexny3w", "Way9Dexny3w"),
    ("https://www.youtube.com/watch?v=Way9Dexny3w&t=120s", "Way9Dexny3w"),
    ("Way9Dexny3w", "Way9Dexny3w"),
    ("https://invalid-domain.com/video", None),
    ("abc", None)
]

vimeo_test_cases = [
    ("vimeo.com/76979871", "76979871"),
    ("https://vimeo.com/76979871", "76979871"),
    ("http://vimeo.com/76979871", "76979871"),
    ("https://www.vimeo.com/76979871", "76979871"),
    ("https://player.vimeo.com/video/76979871", "76979871"),
    ("https://vimeo.com/76979871?foo=bar", "76979871"),
    ("https://vimeo.com/1213559181?fl=ip&fe=ec", "1213559181"),
    ("76979871", "76979871"),
    ("https://invalid-domain.com/video", None),
    ("abc", None)
]

platform_test_cases = [
    ("https://www.youtube.com/watch?v=Way9Dexny3w", "youtube"),
    ("https://youtu.be/Way9Dexny3w", "youtube"),
    ("https://vimeo.com/76979871", "vimeo"),
    ("https://vimeo.com/1213559181?fl=ip&fe=ec", "vimeo"),
    ("https://player.vimeo.com/video/76979871", "vimeo"),
    ("https://invalid-domain.com/video", None),
    ("abc", None)
]

for url, expected in youtube_test_cases:
    result = extract_youtube_id(url)
    assert result == expected, f"YouTube parser failed for {url}: expected {expected}, got {result}"

for url, expected in vimeo_test_cases:
    result = extract_vimeo_id(url)
    assert result == expected, f"Vimeo parser failed for {url}: expected {expected}, got {result}"

for url, expected in platform_test_cases:
    result = detect_platform(url)
    assert result == expected, f"Platform detector failed for {url}: expected {expected}, got {result}"

print("All YouTube and Vimeo URL parser and platform detector test cases passed!")
