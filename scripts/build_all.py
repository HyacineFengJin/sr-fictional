#!/usr/bin/env python3
"""Rebuild all offline source artifacts in dependency order."""
import argparse
from pathlib import Path
import subprocess
import sys

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--version',required=True)
    args=parser.parse_args()
    folder=Path(__file__).resolve().parent
    for script in ('build_corpus.py','build_characters.py','build_terms.py'):
        subprocess.run([sys.executable,str(folder/script),'--version',args.version],check=True)

if __name__=='__main__':
    main()
