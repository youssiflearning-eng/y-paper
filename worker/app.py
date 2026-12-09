#!/usr/bin/env python3
"""
The y-Paper annotator worker.

It renders the marked PDF. It holds exactly ONE secret (WORKER_TOKEN), it never
sees a database credential and it never sees a model key: it receives the
paper's bytes and a marking spec, and returns a marked PDF.
"""
import hmac
import json
import os

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import JSONResponse, Response

from annotator import annotate

app = FastAPI(title="y-paper-marker", version="1.0.0")

VERSION = "1.0.0"


def _token() -> str:
    return os.environ.get("WORKER_TOKEN", "")


@app.middleware("http")
async def guard(request, call_next):
    """The token is checked before the body is even read: a request with no
    token, or the wrong one, is a 401 with no detail."""
    if request.url.path == "/render":
        token = _token()
        if not token:
            return JSONResponse(status_code=503, content={"detail": "the worker token is not configured"})
        supplied = request.headers.get("authorization", "")
        if not hmac.compare_digest(supplied, f"Bearer {token}"):
            return JSONResponse(status_code=401, content={"detail": "unauthorized"})
    return await call_next(request)


@app.get("/health")
def health():
    return {"status": "ok", "version": VERSION}


@app.post("/render")
async def render(
    pdf: UploadFile = File(...),
    spec: str = Form(...),
    paper_name: str = Form("Paper"),
):
    data = await pdf.read()
    if not data:
        raise HTTPException(status_code=400, detail="the paper is empty")
    try:
        parsed = json.loads(spec)
    except (ValueError, TypeError):
        raise HTTPException(status_code=400, detail="the spec is not JSON")
    if not isinstance(parsed, dict) or "items" not in parsed:
        raise HTTPException(status_code=400, detail="the spec has no items")

    try:
        out, qa = annotate(data, parsed, paper_name=paper_name)
    except Exception as exc:  # noqa: BLE001 - the message goes to our own log
        print(f"[worker] render failed: {exc}")
        raise HTTPException(status_code=500, detail="the paper could not be marked")

    return Response(
        content=out,
        media_type="application/pdf",
        headers={"X-QA-Report": json.dumps(qa), "X-Worker-Version": VERSION},
    )
