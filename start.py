"""Desktop entry. All private settings stay in the candidate installation folder."""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from launch import run

run()
