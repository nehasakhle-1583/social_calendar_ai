# Social Calendar AI
Open this folder in VS Code. In PowerShell run:

    python -m venv .venv
    Set-ExecutionPolicy -Scope Process -ExecutionPolicy RemoteSigned
    .\.venv\Scripts\Activate.ps1
    python -m pip install -r requirements.txt
    Copy-Item .env.example .env

Open .env and enter your own Gemini API key. The default model is the one previously used in TopicGenerator AI; change it if unavailable. Then run:

    python app.py

Open http://127.0.0.1:5000. Stop other Flask apps on port 5000 first.
Generate a calendar, regenerate, save posts, view history and export CSV. Posting times are AI suggestions, not verified analytics. No automatic publishing. Regeneration requests previous titles be avoided, but duplicates are possible. Favorites and history are stored in your browser. Never commit .env. Flask debug mode is for local development only.
