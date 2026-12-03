import hashlib
import json
import requests

from flask import Flask, render_template, request, jsonify
from datetime import date
from database import get_supabase
from ai_generator import generate_calendar

app = Flask(__name__)


# Authenticate guest user

def get_user():

    token = request.headers.get(
        "Authorization", ""
    ).removeprefix("Bearer ").strip()

    if not token:
        raise ValueError("Guest session missing.")

    client = get_supabase(token)

    user = client.auth.get_user(token).user

    if user is None:
        raise ValueError("Invalid guest session.")

    return client, str(user.id)


# Home page

@app.get("/")
def home():

    return render_template("index.html")


# Guest authentication

@app.post("/api/guest")
def guest():

    try:

        client = get_supabase()

        data = request.get_json(silent=True) or {}

        refresh_token = data.get("refresh_token")

        if refresh_token:

            result = client.auth.refresh_session(
                refresh_token
            )

        else:

            result = client.auth.sign_in_anonymously()

        return jsonify(
            token=result.session.access_token,
            refresh_token=result.session.refresh_token
        )

    except Exception:

        app.logger.exception("Guest connection failed")

        return jsonify(
            error="Unable to connect guest session."
        ), 401


# Check AI connection

@app.get("/api/ai-status")
def ai_status():

    try:

        response = requests.get(
            "http://127.0.0.1:11434/api/tags",
            timeout=10
        )

        response.raise_for_status()

        models = response.json().get("models", [])

        available = any(
            model.get("name") == "qwen2.5:1.5b"
            for model in models
        )

        return jsonify(
            connected=available,
            provider="Ollama",
            model="qwen2.5:1.5b"
        ), 200 if available else 503

    except Exception:

        return jsonify(
            connected=False,
            error="Ollama is not running."
        ), 503


# Generate calendar using Qwen AI

@app.post("/api/generate")
def generate():

    try:

        client, user_id = get_user()

    except Exception:

        app.logger.exception("Authentication failed")

        return jsonify(
            error="Guest session expired. Refresh the page."
        ), 401

    data = request.get_json(silent=True) or {}

    niche = str(data.get("niche", "")).strip()
    platform = data.get("platform")
    tone = data.get("tone")
    days = data.get("days")

    try:

        start = date.fromisoformat(
            data.get("start", "")
        )

    except (ValueError, TypeError):

        return jsonify(
            error="Choose a valid start date."
        ), 400

    if (
        not niche
        or len(niche) > 120
        or platform not in [
            "Instagram", "Facebook",
            "LinkedIn", "YouTube", "X"
        ]
        or tone not in [
            "Creative", "Professional",
            "Casual", "Informative"
        ]
        or type(days) is not int
        or days not in [7, 15, 30]
    ):

        return jsonify(
            error="Check your calendar settings."
        ), 400


    # Generate actual AI content

    try:

        print("Generating calendar using Qwen AI...")

        result = generate_calendar(
            niche,
            platform,
            tone,
            days,
            start.isoformat()
        )

        if not isinstance(result, list):
            raise ValueError("Invalid AI response.")

        if len(result) != days:
            raise ValueError("Incomplete calendar.")

        for post in result:

            required = [
                "title", "caption", "format",
                "time", "date", "platform"
            ]

            if not isinstance(post, dict):
                raise ValueError("Invalid post.")

            if not all(
                isinstance(post.get(key), str)
                and post[key].strip()
                for key in required
            ):
                raise ValueError("Invalid post fields.")

            if not isinstance(post.get("hashtags"), list):
                raise ValueError("Invalid hashtags.")

            if not all(
                isinstance(tag, str)
                for tag in post["hashtags"]
            ):
                raise ValueError("Invalid hashtags.")

        print("AI calendar generated successfully!")

    except requests.exceptions.ConnectionError:

        return jsonify(
            error="Ollama is not running. Start Ollama."
        ), 503

    except requests.exceptions.Timeout:

        return jsonify(
            error="AI generation timed out. Try again."
        ), 504

    except Exception:

        app.logger.exception("AI generation failed")

        return jsonify(
            error="AI generation failed. Check VS Code terminal."
        ), 500


    # Save calendar to Supabase

    try:

        client.table("social_calendars").insert({

            "user_id": user_id,
            "niche": niche,
            "platform": platform,
            "tone": tone,
            "days": days,
            "start_date": start.isoformat(),
            "posts": result,
            "history_hidden": False

        }).execute()

        print("Calendar saved to Supabase successfully!")

        return jsonify(
            posts=result,
            model="qwen2.5:1.5b",
            provider="Ollama",
            generated_count=len(result)
        )

    except Exception as error:

        app.logger.exception("Supabase insert failed")

        code = getattr(error, "code", "")

        messages = {

            "PGRST204":
                "Database column missing. Run updated SQL.",

            "42501":
                "Database permission denied. Check RLS.",

            "23502":
                "Required database column is missing a value.",

            "42P01":
                "Database table not found. Run schema.sql.",

            "PGRST301":
                "Guest session expired. Refresh the page."

        }

        return jsonify(
            error=messages.get(
                code,
                "Database save failed. Check VS Code terminal."
            )
        ), 500


# Load calendar history

@app.get("/api/history")
def history():

    try:

        client, user_id = get_user()

        response = client.table(
            "social_calendars"
        ).select("*").eq(
            "user_id", user_id
        ).eq(
            "history_hidden", False
        ).order(
            "created_at", desc=True
        ).limit(20).execute()

        entries = []

        for row in response.data:

            if not row.get("posts"):
                continue

            entries.append({

                "id": row["id"],

                "settings": {

                    "niche": row["niche"],
                    "platform": row["platform"],
                    "tone": row["tone"],
                    "days": row["days"],
                    "start": row["start_date"]

                },

                "posts": row["posts"]

            })

        return jsonify(history=entries)

    except Exception:

        app.logger.exception("History loading failed")

        return jsonify(
            error="Unable to load history."
        ), 500


# Load saved posts

@app.get("/api/saved")
def saved():

    try:

        client, user_id = get_user()

        response = client.table(
            "social_saved_posts"
        ).select("*").eq(
            "user_id", user_id
        ).order(
            "created_at", desc=True
        ).execute()

        posts = [
            row["post"]
            for row in response.data
        ]

        return jsonify(posts=posts)

    except Exception:

        app.logger.exception("Saved posts loading failed")

        return jsonify(
            error="Unable to load saved posts."
        ), 500


# Save or remove posts

@app.post("/api/save")
def save_post():

    try:

        client, user_id = get_user()

        data = request.get_json(silent=True) or {}

        post = data.get("post")
        status = data.get("status")

        if (
            not isinstance(post, dict)
            or type(status) is not bool
        ):

            return jsonify(
                error="Invalid post."
            ), 400

        required = [
            "title", "date", "platform",
            "format", "caption", "time"
        ]

        if not all(
            isinstance(post.get(key), str)
            for key in required
        ):

            return jsonify(
                error="Invalid post fields."
            ), 400

        if not isinstance(post.get("hashtags"), list):

            return jsonify(
                error="Invalid hashtags."
            ), 400

        if not all(
            isinstance(tag, str)
            for tag in post["hashtags"]
        ):

            return jsonify(
                error="Invalid hashtags."
            ), 400

        identity = json.dumps([
            post["title"],
            post["date"],
            post["platform"]
        ])

        post_key = hashlib.sha256(
            identity.encode()
        ).hexdigest()

        if status:

            client.table(
                "social_saved_posts"
            ).upsert({

                "user_id": user_id,
                "post_key": post_key,
                "post": post

            }, on_conflict="user_id,post_key").execute()

        else:

            client.table(
                "social_saved_posts"
            ).delete().eq(
                "user_id", user_id
            ).eq(
                "post_key", post_key
            ).execute()

        return jsonify(success=True)

    except Exception:

        app.logger.exception("Saving post failed")

        return jsonify(
            error="Unable to update saved post."
        ), 500


# Clear calendar history

@app.delete("/api/history")
def clear_history():

    try:

        client, user_id = get_user()

        client.table(
            "social_calendars"
        ).update({

            "history_hidden": True

        }).eq(
            "user_id", user_id
        ).execute()

        return jsonify(success=True)

    except Exception:

        app.logger.exception("Clearing history failed")

        return jsonify(
            error="Unable to clear history."
        ), 500


# Run Social Calendar AI

if __name__ == "__main__":

    app.run(
        host="127.0.0.1",
        port=5001,
        debug=False
    )