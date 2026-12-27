"""Run with python3 server.py. Use python3 server.py list to see appointments."""

import argparse
import json
import os
import re
import sqlite3
from contextlib import closing
from datetime import date, datetime, timedelta
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent
PUBLIC = (ROOT / "public").resolve()
DATABASE = Path(os.environ.get("BOOKING_DB", ROOT / "bookings.sqlite3")).resolve()
MOSCOW = ZoneInfo("Europe/Moscow")


def appointment_times(day):
    now = datetime.now(MOSCOW)
    if not isinstance(day, str) or not re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", day):
        raise ValueError
    requested = date.fromisoformat(day)
    if not now.date() <= requested < now.date() + timedelta(days=30):
        raise ValueError
    return [
        f"{hour:02d}:00" for hour in range(9, 21)
        if requested > now.date() or hour > now.hour
    ]


def clean_field(data, key, limit):
    value = data.get(key)
    if not isinstance(value, str):
        raise ValueError
    value = value.strip()
    if not value.isprintable() or not 1 <= len(value) <= limit:
        raise ValueError
    return value


class Handler(SimpleHTTPRequestHandler):
    timeout = 15

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def send_head(self):
        # Only the landing page and its public assets are served.
        path = Path(self.translate_path(self.path))
        if path.is_dir():
            path = path / "index.html"
        resolved = path.resolve()
        is_home = resolved == ROOT / "index.html"
        is_public = resolved.is_relative_to(PUBLIC) and not any(
            part.startswith(".") for part in resolved.relative_to(PUBLIC).parts
        )
        if not (is_home or is_public) or not resolved.is_file():
            self.send_error(404)
            return None
        return super().send_head()

    def reply(self, status, **data):
        body = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        url = urlsplit(self.path)
        if url.path != "/api/slots":
            return super().do_GET()
        try:
            day = parse_qs(url.query).get("date", [None])[0]
            times = appointment_times(day)
            with closing(sqlite3.connect(DATABASE)) as db:
                taken = {row[0] for row in db.execute(
                    "SELECT time FROM bookings WHERE date = ?", (day,)
                )}
            self.reply(200, slots=[time for time in times if time not in taken])
        except ValueError:
            self.reply(400, error="Выберите дату в ближайшие 30 дней.")
        except sqlite3.Error:
            self.reply(503, error="Расписание временно недоступно. Попробуйте позже.")

    def do_POST(self):
        if urlsplit(self.path).path != "/api/book":
            return self.reply(404, error="Страница не найдена.")
        if self.headers.get_content_type() != "application/json":
            return self.reply(415, error="Ожидается запрос в формате JSON.")
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= 8192:
                raise ValueError
            data = json.loads(self.rfile.read(size).decode())
            if not isinstance(data, dict):
                raise ValueError
            name = clean_field(data, "name", 100)
            service = clean_field(data, "service", 250)
            phone = re.sub(r"[() +\-]", "", clean_field(data, "phone", 40))
            if not re.fullmatch(r"[78]?[0-9]{10}", phone):
                return self.reply(400, error="Проверьте номер телефона.")
            phone = "+7" + phone[-10:]
            day, time = data.get("date"), data.get("time")
            if time not in appointment_times(day):
                return self.reply(409, error="Выберите другое время.")
            with closing(sqlite3.connect(DATABASE)) as db, db:
                booking = db.execute(
                    "INSERT INTO bookings (name, phone, service, date, time) VALUES (?, ?, ?, ?, ?)",
                    (name, phone, service, day, time),
                )
            self.reply(201, ok=True, id=booking.lastrowid)
        except (ValueError, RecursionError):
            self.reply(400, error="Проверьте данные для записи и выбранную дату.")
        except sqlite3.IntegrityError:
            self.reply(409, error="Это время уже занято. Выберите другое.")
        except sqlite3.Error:
            self.reply(503, error="Не удалось оформить запись. Попробуйте позже.")


def main():
    parser = argparse.ArgumentParser(description="Сервис онлайн-записи")
    parser.add_argument("command", nargs="?", choices=("serve", "list"), default="serve")
    args = parser.parse_args()
    if DATABASE.is_relative_to(PUBLIC):
        parser.error("Храните базу данных за пределами папки public.")
    os.umask(0o077)
    with closing(sqlite3.connect(DATABASE)) as db:
        db.execute("""CREATE TABLE IF NOT EXISTS bookings (
            id INTEGER PRIMARY KEY,
            name TEXT NOT NULL, phone TEXT NOT NULL, service TEXT NOT NULL,
            date TEXT NOT NULL, time TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            UNIQUE (date, time)
        )""")
        if args.command == "list":
            print("№", "Дата", "Время (МСК)", "Имя", "Телефон", "Услуга", sep="\t")
            for row in db.execute("SELECT id, date, time, name, phone, service FROM bookings ORDER BY date, time"):
                print(*row, sep="\t")
            return
    with ThreadingHTTPServer(("0.0.0.0", int(os.getenv("PORT", "3000"))), Handler) as server:
        server.serve_forever()


if __name__ == "__main__":
    main()
