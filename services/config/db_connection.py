import os
from pathlib import Path
from dotenv import load_dotenv
from sqlalchemy import create_engine
import psycopg2

root_dir = Path(__file__).resolve().parent.parent.parent
env_local = root_dir / ".env.local"
env_default = root_dir / ".env"

if env_local.exists():
    load_dotenv(dotenv_path=env_local)
elif env_default.exists():
    load_dotenv(dotenv_path=env_default)

DATABASE_URL = os.getenv("DATABASE_URL")
DB_HOST = os.getenv("DB_HOST", "localhost")
DB_PORT = os.getenv("DB_PORT", "5432")
DB_NAME = os.getenv("DB_NAME", "db_ksu_sidi_mart_dw")
DB_USER = os.getenv("DB_USER", "postgres")
DB_PASSWORD = os.getenv("DB_PASSWORD", "")


def get_db_url() -> str:
    """Mengembalikan connection string PostgreSQL dengan dialek psycopg2."""
    url = DATABASE_URL if DATABASE_URL else f"postgresql://{DB_USER}:{DB_PASSWORD}@{DB_HOST}:{DB_PORT}/{DB_NAME}"
    if url.startswith("postgresql://"):
        url = url.replace("postgresql://", "postgresql+psycopg2://", 1)
    return url


def get_sqlalchemy_engine():
    """Mengembalikan instance SQLAlchemy Engine untuk pemrosesan pandas DataFrame."""
    return create_engine(get_db_url())


def get_psycopg2_connection():
    """Mengembalikan raw connection psycopg2 untuk eksekusi kueri batch copy/bulk insert."""
    if DATABASE_URL:
        return psycopg2.connect(DATABASE_URL)
    return psycopg2.connect(
        host=DB_HOST,
        port=DB_PORT,
        dbname=DB_NAME,
        user=DB_USER,
        password=DB_PASSWORD
    )
