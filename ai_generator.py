import requests
import json

from datetime import date, timedelta

OLLAMA_URL = "http://127.0.0.1:11434/api/generate"

MODEL = "qwen2.5:1.5b"


def generate_calendar(niche, platform, tone, days, start):

    start_date = date.fromisoformat(start)

    posts = []

    # Generate in small batches

    for offset in range(0, days, 5):

        count = min(5, days - offset)

        previous = [post["title"] for post in posts]

        prompt = f"""
        Generate exactly {count} unique social media posts.

        Topic: {niche}
        Platform: {platform}
        Tone: {tone}

        Avoid these previous titles: {previous}

        Each post must include:
        - Title
        - Content format
        - Caption
        - Hashtags
        - Suggested posting time

        Return only JSON in this format:

        {{
            "posts": [
                {{
                    "title": "Post title",
                    "format": "Carousel",
                    "caption": "Creative caption",
                    "hashtags": ["#Topic", "#Creative"],
                    "time": "10:00 AM"
                }}
            ]
        }}
        """

        response = requests.post(
            OLLAMA_URL,
            json={
                "model": MODEL,
                "prompt": prompt,
                "stream": False,
                "format": "json",
                "options": {
                    "temperature": 0.8
                }
            },
            timeout=180
        )

        response.raise_for_status()

        result = response.json()

        data = json.loads(result["response"])

        generated = data["posts"]

        if not isinstance(generated, list):
            raise ValueError("Invalid AI response")

        if len(generated) < count:
            raise ValueError("AI returned too few posts")

        for item in generated[:count]:

            for key in ["title", "format", "caption", "time"]:
                if not isinstance(item.get(key), str):
                    raise ValueError("Invalid post format")

            if not isinstance(item.get("hashtags"), list):
                raise ValueError("Invalid hashtags")

            item["date"] = (
                start_date + timedelta(days=len(posts))
            ).isoformat()

            item["platform"] = platform

            posts.append(item)

    return posts


# Test AI connection

if __name__ == "__main__":

    try:

        calendar = generate_calendar(
            "Digital Marketing",
            "Instagram",
            "Creative",
            3,
            date.today().isoformat()
        )

        print("AI connected successfully!")

        print(json.dumps(calendar, indent=4))

    except Exception as error:

        print("AI connection failed:", error)