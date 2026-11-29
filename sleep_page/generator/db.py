from pathlib import Path

from sqlalchemy import JSON, URL, String, create_engine, select
from sqlalchemy.dialects.sqlite import insert
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class SleepNight(Base):
    __tablename__ = "sleep_nights"
    date: Mapped[str] = mapped_column(String(10), primary_key=True)
    record: Mapped[dict] = mapped_column(JSON)


def restore_or_init_db(sql_file):
    Path(sql_file).parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(URL.create("sqlite", database=str(sql_file)))
    Base.metadata.create_all(engine)
    return engine


def upsert_sleep_records(connection, records):
    rows = [{"date": record["date"], "record": record} for record in records]
    if rows:
        statement = insert(SleepNight)
        connection.execute(
            statement.on_conflict_do_update(
                index_elements=[SleepNight.date],
                set_={"record": statement.excluded.record},
            ),
            rows,
        )
    return len(rows)


def export_records_to_list(connection):
    return list(connection.scalars(select(SleepNight.record).order_by(SleepNight.date)))
