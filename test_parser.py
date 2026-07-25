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

test_cases = [
    ("https://www.youtube.com/watch?v=Way9Dexny3w", "Way9Dexny3w"),
    ("https://youtu.be/Way9Dexny3w", "Way9Dexny3w"),
    ("https://www.youtube.com/embed/Way9Dexny3w", "Way9Dexny3w"),
    ("https://www.youtube.com/shorts/Way9Dexny3w", "Way9Dexny3w"),
    ("https://www.youtube.com/watch?v=Way9Dexny3w&t=120s", "Way9Dexny3w"),
    ("Way9Dexny3w", "Way9Dexny3w"),
    ("https://invalid-domain.com/video", None),
    ("abc", None)
]

all_passed = True
for url, expected in test_cases:
    result = extract_youtube_id(url)
    assert result == expected, f"Failed for {url}: expected {expected}, got {result}"

print("All YouTube URL parser test cases passed!")
