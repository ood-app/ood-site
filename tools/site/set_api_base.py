#!/usr/bin/env python3
"""Updates <meta name="ood-api-base"> in site/index.html safely and validates site/.

Usage:
    python3 tools/site/set_api_base.py https://odo-api-xxxx.asia-northeast3.run.app
    python3 tools/site/set_api_base.py --clear
"""

from __future__ import annotations

import argparse
import re
import subprocess
import sys
from pathlib import Path
from urllib.parse import urlsplit

REPO_ROOT = Path(__file__).resolve().parents[2]
INDEX_HTML = REPO_ROOT / "site" / "index.html"
CHECK_SITE = REPO_ROOT / "tools" / "site" / "check_site.py"
FORBIDDEN = re.compile(rb"O:DO|jgoneit/odo|odo-app-1205|google-services")
META_RE = re.compile(r'(<meta\s+name="ood-api-base"\s+content=")([^"]*)("\s*/>)')


def validate_public_api_origin(raw: str) -> str:
    cleaned = raw.strip().rstrip("/")
    if any(ch in cleaned for ch in ('*', '"', "'", "<", ">", "\\")) or any(ch.isspace() for ch in cleaned):
        raise ValueError("공개 API 주소에 허용되지 않는 문자가 들어 있습니다.")
    parsed = urlsplit(cleaned)
    if (
        parsed.scheme != "https"
        or parsed.username is not None
        or parsed.password is not None
        or not parsed.hostname
        or parsed.path not in ("", "/")
        or parsed.query
        or parsed.fragment
    ):
        raise ValueError("공개 API 주소는 경로·쿼리·사용자정보 없는 https://<호스트>[:포트] 형식이어야 합니다.")
    try:
        port = parsed.port
    except ValueError:
        raise ValueError("공개 API 주소의 포트 번호가 올바르지 않습니다.") from None
    host = parsed.hostname.lower()
    host_part = f"[{host}]" if ":" in host else host
    origin = f"https://{host_part}{f':{port}' if port is not None else ''}"
    if FORBIDDEN.search(origin.encode("utf-8")):
        raise ValueError("공개 사이트에 포함할 수 없는 문자열(check_site.py 금지 패턴)이 들어 있습니다.")
    return origin


def update_index_html(origin: str, *, index_path: Path = INDEX_HTML) -> None:
    content = index_path.read_text(encoding="utf-8")
    updated, count = META_RE.subn(lambda m: f"{m.group(1)}{origin}{m.group(3)}", content, count=1)
    if count != 1:
        raise RuntimeError(f'{index_path}에서 <meta name="ood-api-base" ... /> 태그를 찾을 수 없습니다.')
    index_path.write_text(updated, encoding="utf-8")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="site/index.html의 출시 알림 API 주소를 설정합니다.")
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("origin", nargs="?", help="공개 Cloud Run odo-api HTTPS Origin (예: https://odo-api-xxxx.run.app)")
    group.add_argument("--clear", action="store_true", help="API 주소를 빈 값으로 초기화")
    args = parser.parse_args(argv)

    if args.clear:
        origin = ""
    else:
        assert args.origin is not None
        try:
            origin = validate_public_api_origin(args.origin)
        except ValueError as exc:
            print(str(exc), file=sys.stderr)
            return 2

    update_index_html(origin)
    print(f'갱신 완료: site/index.html ood-api-base="{origin}"')
    proc = subprocess.run([sys.executable, str(CHECK_SITE)], cwd=str(REPO_ROOT))
    return proc.returncode


if __name__ == "__main__":
    raise SystemExit(main())
