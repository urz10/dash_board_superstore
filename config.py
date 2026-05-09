import os

class Config:
    SQLALCHEMY_DATABASE_URI = os.environ.get(
        'DATABASE_URL',
        'postgresql://postgres:peychon10@localhost:5432/store'
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ECHO = True  # muestra queries en consola
    SQLALCHEMY_ENGINE_OPTIONS = {
        'connect_args': {'options': '-csearch_path=superstore'}
    }