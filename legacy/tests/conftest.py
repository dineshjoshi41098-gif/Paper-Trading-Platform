from __future__ import annotations

import os
import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient


@pytest.fixture()
def client():
    with tempfile.TemporaryDirectory() as tmpdir:
        db_file = Path(tmpdir) / "test_tradedesk.db"
        os.environ["DB_PATH"] = str(db_file)

        # Reload config/db modules cleanly to pick up isolated temp DB path
        import importlib

        import app.config as cfg
        import app.db as db_mod
        import app.main as main_mod

        importlib.reload(cfg)
        importlib.reload(db_mod)
        importlib.reload(main_mod)

        with TestClient(main_mod.app) as c:
            yield c
