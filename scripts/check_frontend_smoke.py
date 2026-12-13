#!/usr/bin/env python3
"""Lightweight frontend smoke test for static pages.

Requires Python Playwright and a local Chrome/Chromium.
It uses the system Chrome channel by default, so no browser download is needed.

Setup (one time):
  python3 -m venv /tmp/ftb-pw-venv
  /tmp/ftb-pw-venv/bin/pip install playwright

Usage:
  /tmp/ftb-pw-venv/bin/python scripts/check_frontend_smoke.py \
      --base-url http://127.0.0.1:8765 \
      --pages /about/ /en/about/

Exit codes:
  0  all checked pages passed
  1  one or more pages failed
  2  Playwright is not available
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

try:
    from playwright.sync_api import sync_playwright
except ModuleNotFoundError:
    print(
        "Playwright is not installed for this Python.\n"
        "Run:\n"
        "  python3 -m venv /tmp/ftb-pw-venv\n"
        "  /tmp/ftb-pw-venv/bin/pip install playwright\n"
        "Then re-run with /tmp/ftb-pw-venv/bin/python.",
        file=sys.stderr,
    )
    sys.exit(2)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--base-url", default="http://127.0.0.1:8765")
    parser.add_argument("--pages", nargs="+", required=True)
    parser.add_argument("--out-dir", default="quality/frontend-smoke")
    parser.add_argument("--timeout-ms", type=int, default=45000)
    args = parser.parse_args()

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    results = []
    failed = False

    with sync_playwright() as p:
        try:
            browser = p.chromium.launch(headless=True, channel="chrome")
            browser_name = "chrome"
        except Exception:
            browser = p.chromium.launch(headless=True)
            browser_name = "chromium"

        for path in args.pages:
            url = args.base_url.rstrip("/") + "/" + path.lstrip("/")
            page = browser.new_page(viewport={"width": 1440, "height": 1000})
            page_errors = []
            console_warnings = []
            http_errors = []
            page.on("pageerror", lambda exc: page_errors.append(str(exc)))
            page.on(
                "console",
                lambda msg: console_warnings.append(f"{msg.type}: {msg.text}")
                if msg.type in ("error", "warning")
                else None,
            )
            page.on(
                "response",
                lambda resp: http_errors.append({"status": resp.status, "url": resp.url})
                if resp.status >= 400 and resp.url.startswith(args.base_url.rstrip("/"))
                else None,
            )

            checks = {}
            failures = []
            try:
                response = page.goto(url, wait_until="networkidle", timeout=args.timeout_ms)
                page.wait_for_timeout(300)
                checks["http_status"] = response.status if response else None
                if not response or response.status >= 400:
                    failures.append(f"HTTP status {checks['http_status']}")

                title = page.title().strip()
                h1 = page.locator("h1").first.inner_text().strip() if page.locator("h1").count() else ""
                checks["title"] = title
                checks["h1"] = h1
                if not title:
                    failures.append("empty title")
                if not h1:
                    failures.append("empty h1")

                feedback = page.locator(".ftb-fb-btn")
                checks["feedback_visible"] = feedback.is_visible() if feedback.count() else False
                if not checks["feedback_visible"]:
                    failures.append("feedback widget not visible")

                faq = page.locator("details.faq-item")
                checks["faq_count"] = faq.count()
                if faq.count():
                    first = faq.first
                    first.locator("summary").click()
                    page.wait_for_timeout(120)
                    checks["faq_expands"] = first.get_attribute("open") is not None
                    if not checks["faq_expands"]:
                        failures.append("FAQ does not expand")

                checks["page_errors"] = page_errors
                if page_errors:
                    failures.append("JS page error")

                checks["same_origin_http_errors"] = http_errors
                if http_errors:
                    failures.append(
                        "same-origin HTTP error: "
                        + ", ".join(f"{e['status']} {e['url']}" for e in http_errors[:5])
                    )

                # Third-party analytics/ad network failures are environment-specific.
                # They are reported but do not fail the page check.
                checks["console_warnings"] = console_warnings[:10]

                desktop_shot = out_dir / f"{path.strip('/').replace('/', '-') or 'home'}-desktop.png"
                page.screenshot(path=str(desktop_shot), full_page=False)
                checks["desktop_screenshot"] = str(desktop_shot)

                page.set_viewport_size({"width": 375, "height": 812})
                page.reload(wait_until="networkidle", timeout=args.timeout_ms)
                page.wait_for_timeout(300)
                scroll_width = page.evaluate("document.documentElement.scrollWidth")
                inner_width = page.evaluate("window.innerWidth")
                checks["mobile_scroll_width"] = scroll_width
                checks["mobile_inner_width"] = inner_width
                checks["mobile_no_horizontal_scroll"] = scroll_width <= inner_width + 1
                if not checks["mobile_no_horizontal_scroll"]:
                    failures.append("horizontal scroll at 375px")

                mobile_shot = out_dir / f"{path.strip('/').replace('/', '-') or 'home'}-mobile.png"
                page.screenshot(path=str(mobile_shot), full_page=True)
                checks["mobile_screenshot"] = str(mobile_shot)
            except Exception as exc:
                failures.append(f"exception: {exc}")
            finally:
                page.close()

            ok = not failures
            failed = failed or not ok
            results.append(
                {
                    "url": url,
                    "ok": ok,
                    "checks": checks,
                    "failures": failures,
                }
            )

        browser.close()

    report_path = out_dir / "report.json"
    report = {
        "browser": browser_name,
        "results": results,
        "ok": not failed,
    }
    report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))
    print(f"\nReport: {report_path}")
    return 0 if not failed else 1


if __name__ == "__main__":
    raise SystemExit(main())
