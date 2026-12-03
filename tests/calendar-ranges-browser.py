"""Run with Python Playwright and Chromium. Set CHROMIUM_PATH for a system browser."""

import mimetypes
import os
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
CONTRACT = "CALENDAR_OBSERVATION_STREAM_V3"


def sample():
    def meeting(name, start, end, status):
        return dict(event_id=name, title=name, event_type="CENTRAL_BANK", source_id="FED_FOMC",
                    start_at=start, end_at=end, all_day=True, status=status)

    items = [meeting("Revised meeting", "2030-12-30", "2031-01-02", "CORRECTED"),
             meeting("Cancelled meeting", "2030-12-31", "2031-01-01", "CANCELLED")]
    refs = [dict(id=str(i), title=f"Reference {i}", date_start="2031-01-01",
                 date_end="2031-01-02" if i == 0 else "2031-01-01",
                 source_url="https://example.test/", source_tier="OFFICIAL_PRIMARY",
                 event_status="PENDING", time_precision="SOURCE_LOCAL_DATE_ONLY",
                 source_id="TEST_REFERENCE") for i in range(5)]
    stamp = "2030-12-01T12:00:00Z"
    return dict(schema="QTY_INSIGHT_PUBLIC_CALENDAR_V1", source_contract=CONTRACT,
                publication_approved=True, published_at=stamp,
                coverage=dict(start="2030-12-01", end="2031-01-31"),
                payload=dict(items=items, count=len(items), automatic_action=False, order_execution=False,
                             canonical=dict(contract_id=CONTRACT, publish_id="1"*64, manifest_sha256="2"*64,
                                            as_of=stamp, freshness="UNVERIFIED")),
                references=dict(c01=dict(publication_approved=True,
                                         payload=dict(schema="QTY_C01_OFFICIAL_SCHEDULE_REFERENCE_V1",
                                                      canonical_authority=False, auto_update=False, events=refs,
                                                      verified_as_of_kst_date="2030-12-01"))))


def verify(browser):
    feed = sample()
    context = browser.new_context(service_workers="block")
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))

    def route(request):
        url = urlsplit(request.request.url)
        if url.netloc != "calendar.test":
            return request.abort()
        if url.path == "/workspace/publication-calendar.json":
            return request.fulfill(json=feed)
        path = (ROOT / url.path.lstrip("/")).resolve()
        if ROOT not in path.parents or not path.is_file():
            return request.fulfill(status=404, body="")
        return request.fulfill(body=path.read_bytes(), content_type=mimetypes.guess_type(path.name)[0])

    context.route("**/*", route)
    page.goto("https://calendar.test/workspace/calendar.html?date=2030-12-31")

    def ready():
        page.wait_for_function("()=>document.querySelector('[data-qcal-status]').textContent.includes('자세한 근거')")

    def titles():
        return page.locator("[data-qcal-list] .qcal-native-event strong").all_text_contents()

    ready()
    assert titles() == ["Revised meeting", "Cancelled meeting"]
    page.locator("[data-qcal-next]").click()
    ready()
    assert len(titles()) == 7
    view = page.get_by_label("캘린더 보기")
    view.select_option("week")
    day = page.locator('[data-date="2031-01-01"]')
    assert day.evaluate("(x)=>Array.from(x.parentElement.children).indexOf(x)") % 7 == 3
    page.locator('[data-date="2031-01-02"]').click()
    assert titles() == ["Revised meeting", "Reference 0"]
    page.locator('[data-qcal-list] .qcal-native-event').first.click()
    assert "2030-12-30 ~ 2031-01-02" in page.locator("[data-qcal-detail]").inner_text()
    page.locator('[data-date="2031-01-03"]').click()
    assert titles() == []
    view.select_option("list")
    assert len(titles()) == 8
    assert titles().count("Revised meeting") == 1 and titles().count("Reference 0") == 2
    page.get_by_label("상태 선택").select_option("CANCELLED")
    assert titles() == ["Cancelled meeting"]
    page.get_by_label("상태 선택").select_option("CHANGED")
    assert titles() == ["Revised meeting"]
    page.get_by_label("상태 선택").select_option("ALL")
    page.locator("[data-qcal-prev]").click()
    ready()
    assert titles() == ["Revised meeting", "Cancelled meeting"]
    assert not errors, errors
    context.close()


if __name__ == "__main__":
    with sync_playwright() as driver:
        browser = driver.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        verify(browser)
        browser.close()
    print("Calendar range browser checks passed.")
