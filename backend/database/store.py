import json
import os
from pathlib import Path
from sqlalchemy import create_engine, Column, Integer, String, Text, select
from sqlalchemy.orm import DeclarativeBase, Session

Path('data').mkdir(exist_ok=True)
engine = create_engine(os.getenv('DATABASE_URL', 'sqlite:///./data/warroom.db'), connect_args={'check_same_thread': False})
class Base(DeclarativeBase):
    pass
class State(Base):
    __tablename__ = 'player_state'
    id = Column(Integer, primary_key=True)
    body = Column(Text, nullable=False)
class Analysis(Base):
    __tablename__ = 'analysis'
    id = Column(String, primary_key=True)
    created = Column(String, nullable=False, index=True)
    body = Column(Text, nullable=False)
Base.metadata.create_all(engine)

def get_state():
    with Session(engine) as session:
        row = session.get(State, 1)
        return json.loads(row.body) if row else None
def save_state(value):
    with Session(engine) as session:
        session.merge(State(id=1, body=json.dumps(value)))
        session.commit()
def save_analysis(value):
    with Session(engine) as session:
        session.add(Analysis(id=value['id'], created=value['createdAt'], body=json.dumps(value)))
        session.commit()
def history():
    with Session(engine) as session:
        rows = session.scalars(select(Analysis).order_by(Analysis.created.desc()).limit(30)).all()
        return [json.loads(row.body) for row in rows]
