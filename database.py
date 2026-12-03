import os

from dotenv import load_dotenv
from supabase import create_client

load_dotenv(override=True)

SUPABASE_URL = os.getenv("SUPABASE_URL", "").strip()
SUPABASE_KEY = os.getenv("SUPABASE_KEY", "").strip()


def get_supabase(token=None):

    if not SUPABASE_URL or not SUPABASE_KEY:
        raise ValueError("Supabase credentials missing.")

    client = create_client(
        SUPABASE_URL,
        SUPABASE_KEY
    )

    if token:
        client.postgrest.auth(token)

    return client


if __name__ == "__main__":

    try:
        client = get_supabase()

        print("Supabase client initialized successfully!")

    except Exception as error:

        print("Connection failed:", error)