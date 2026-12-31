"""One-time setup: creates the MySQL database and its own login, then writes backend/.env.

Run:  .venv\\Scripts\\python setup_database.py

It asks for your MySQL root password. That password is used once and is not stored.
"""
import getpass
import os
import secrets
import sys
from pathlib import Path

import MySQLdb

ENV_FILE = Path(__file__).resolve().parent / ".env"
DB = "uol_transport"


def main():
    if ENV_FILE.exists():
        sys.exit(f"{ENV_FILE} already exists. Delete it first if you want to run setup again.")
    host = os.environ.get("DB_HOST", "127.0.0.1")
    port = int(os.environ.get("DB_PORT", "3306"))
    admin = input("MySQL administrator user [root]: ").strip() or "root"
    # getpass needs a real console; fall back to stdin when input is piped.
    ask = getpass.getpass if sys.stdin.isatty() else input
    password = ask(f"Password for {admin}: ")
    try:
        connection = MySQLdb.connect(host=host, port=port, user=admin, password=password)
    except MySQLdb.OperationalError as exc:
        sys.exit(f"\nCould not connect to MySQL: {exc.args[1]}")

    db_password = secrets.token_urlsafe(18) + "aA1!"
    cursor = connection.cursor()
    cursor.execute(f"CREATE DATABASE IF NOT EXISTS {DB} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci")
    for client in ("localhost", "127.0.0.1"):
        cursor.execute(f"CREATE USER IF NOT EXISTS '{DB}'@'{client}' IDENTIFIED BY %s", (db_password,))
        cursor.execute(f"ALTER USER '{DB}'@'{client}' IDENTIFIED BY %s", (db_password,))
        cursor.execute(f"GRANT ALL PRIVILEGES ON {DB}.* TO '{DB}'@'{client}'")
        # Lets `manage.py test` create and remove its separate test database.
        cursor.execute(f"GRANT ALL PRIVILEGES ON test_{DB}.* TO '{DB}'@'{client}'")
    connection.close()

    demo_password = f"Uol-{secrets.token_hex(4)}"
    ENV_FILE.write_text(
        f"DJANGO_SECRET_KEY={secrets.token_urlsafe(50)}\n"
        "DJANGO_DEBUG=True\n"
        "DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1\n"
        "CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173\n\n"
        f"DB_NAME={DB}\nDB_USER={DB}\nDB_PASSWORD={db_password}\nDB_HOST={host}\nDB_PORT={port}\n\n"
        f"DEMO_PASSWORD={demo_password}\n", encoding="utf-8")
    print(f"\nDatabase '{DB}' is ready and {ENV_FILE.name} has been written.")
    print("Next: python manage.py migrate, then python manage.py seed_demo")


if __name__ == "__main__":
    main()
