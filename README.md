# 📅 Social Calendar AI

Social Calendar AI is an AI-powered web application that generates social media content calendars using Qwen AI and Ollama.

## ✨ Features

- AI-powered content calendar generation
- 7-day, 15-day and 30-day calendars
- Multiple social media platforms
- Automatic captions and hashtags
- Suggested posting times
- Regenerate calendars
- Saved posts and history
- Supabase database integration

## 🛠️ Technologies Used

- Frontend: HTML, CSS, JavaScript
- Backend: Python, Flask
- AI Model: Qwen 2.5 1.5B
- AI Provider: Ollama
- Database: Supabase
- API Testing: Postman

## 📁 Project Structure

```
SocialCalendar-AI/
├── static/
├── templates/
├── app.py
├── ai_generator.py
├── database.py
├── schema.sql
├── requirements.txt
├── .gitignore
└── README.md
```

## ⚙️ Installation

```
pip install -r requirements.txt
ollama pull qwen2.5:1.5b
```

## 🗄️ Database Configuration

Execute `schema.sql` in Supabase and enable anonymous sign-ins.

Create a `.env` file:

```
SUPABASE_URL=your_project_url
SUPABASE_KEY=your_publishable_key
```

Do not upload `.env` to GitHub.

## ▶️ Run the Project

Start Ollama and run:

```
python app.py
```

Open: http://127.0.0.1:5001

## 🔄 Workflow

User Input → Flask → Qwen AI → Supabase → Calendar Output

## 🎯 Conclusion

Social Calendar AI simplifies social media content planning using artificial intelligence and cloud database storage.