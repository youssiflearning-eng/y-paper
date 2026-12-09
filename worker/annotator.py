#!/usr/bin/env python3
# =============================================================================
#  y-Paper annotator
#
#  Takes the marking spec (bands, scores, cards) and draws it on the student's
#  own PDF, the way a teacher marks with a highlighter and a pen:
#
#    - light-green highlighter EXACTLY on the credited writing, light red on the
#      writing that lost a mark, painted with MULTIPLY blending, so the band
#      always shows and the ink stays black on top of it
#    - a BIG handwritten "a/m" (22 pt, Gochi Hand) beside the printed marks box
#    - handwritten feedback cards: Issue, the model answer in a GREEN BOX, Tip
#    - a BIG "Total: a/b" box at the TOP of page 1 — total only, no %, no grade
#    - a self-verifying QA report
#
#  The PDF's own properties are set explicitly: anyone who opens the file can
#  read them, so they say "Y-Paper AI" and nothing else.
# =============================================================================
import io
import json
import math
import os
import re
import sys

try:
    import pymupdf
except ImportError:  # PyMuPDF < 1.24 wheels
    import fitz as pymupdf

try:
    import numpy as np
except ImportError:
    np = None

AI_NAME = "Y-Paper AI"

SCORE_PT = 22.0
SCORE_INK_OFF = (0.10, 0.03)   # ink centre of the tilted digits below y_mid, in em
TOTAL_PT = 19.0

BRAND = {
    "hl_green": "#99E58B",
    "hl_red": "#FFA6A6",
    "score_green": "#16A34A",
    "score_red": "#DC2626",
    "card_err_fill": "#FFF6F6",
    "card_err_border": "#E5484D",
    "card_err_tag": "#B42318",
    "card_note_fill": "#F5FBF7",
    "card_note_border": "#2FBF71",
    "card_note_tag": "#0B7A3E",
    "ans_box_fill": "#E9FBF0",
    "ans_box_border": "#2FBF71",
    "ans_box_text": "#0B7A3E",
    "tip_text": "#334155",
    "ink": "#1F2937",
    "tot_fill": "#F2FAF5",
    "tot_border": "#16A34A",
}

FONT_CANDIDATES = [
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "fonts", "GochiHand-Regular.ttf"),
    "/tmp/hand_font.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
]

_FONTS = {}


# ----------------------------------------------------------------- helpers --
def rgb(h):
    h = h.lstrip("#")
    return (int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0)


def rad_rel(rect, r_pt):
    return (min(0.48, r_pt / max(1.0, rect.width)), min(0.48, r_pt / max(1.0, rect.height)))


def overlaps(a, b, pad=0.0):
    return not (a.x1 + pad <= b.x0 or a.x0 - pad >= b.x1 or a.y1 + pad <= b.y0 or a.y0 - pad >= b.y1)


def fnum(v):
    return str(int(round(v))) if abs(v - round(v)) < 1e-6 else f"{v:.1f}".rstrip("0").rstrip(".")


def resolve_font():
    for path in FONT_CANDIDATES:
        try:
            if os.path.exists(path) and os.path.getsize(path) > 8000:
                return path
        except OSError:
            continue
    return None


def hand_font_obj(path):
    key = path or "hebo"
    if key not in _FONTS:
        _FONTS[key] = pymupdf.Font(fontfile=path) if path else pymupdf.Font("hebo")
    return _FONTS[key]


def _hand_safe(s):
    extra = set("−–—…''""°±×÷≈≠≤≥µΩΔ")
    return all(ord(ch) < 0x0250 or ch in extra for ch in str(s))


class Hand:
    """Handwritten-font text: measure, wrap, draw."""

    def __init__(self, path):
        self.path = path
        self.font = hand_font_obj(path)
        self.name = "HandFont" if path else "hebo"

    def width(self, txt, size):
        try:
            return self.font.text_length(str(txt), fontsize=size)
        except Exception:
            return len(str(txt)) * size * 0.52

    def wrap(self, txt, size, max_w):
        out = []
        for para in str(txt).split("\n"):
            words, cur = para.split(), ""
            for w in words:
                t = (cur + " " + w).strip()
                if cur and self.width(t, size) > max_w:
                    out.append(cur)
                    cur = w
                else:
                    cur = t
            out.append(cur)
        return [ln for ln in out if ln != ""] or [""]

    def line(self, page, x, y_base, txt, size, color):
        txt = str(txt)
        if self.path and not _hand_safe(txt):
            page.insert_text((x, y_base), txt, fontname="hebo", fontsize=size, color=rgb(BRAND["ink"]))
            return
        page.insert_text((x, y_base), txt, fontname=self.name, fontfile=self.path or None,
                         fontsize=size, color=rgb(color))

    def score(self, page, x, y_mid, txt, size, color, rot_deg=-3.0):
        tw = self.width(txt, size)
        asc, desc = size * 0.78, size * 0.30
        px, py = x, y_mid + size * 0.30
        if self.path and not _hand_safe(txt):
            page.insert_text((px, py), txt, fontname="hebo", fontsize=size, color=rgb(color))
            return pymupdf.Rect(px - 1.2, py - asc - 1.2, px + tw + 1.2, py + desc + 1.2)
        th = math.radians(rot_deg)
        pt = pymupdf.Point(px, py)
        mat = pymupdf.Matrix(math.cos(th), math.sin(th), -math.sin(th), math.cos(th), 0, 0)
        page.insert_text(pt, txt, fontname=self.name, fontfile=self.path, fontsize=size,
                         color=rgb(color), morph=(pt, mat))
        pts = []
        for dx, dy in ((0, -asc), (tw, -asc), (0, desc), (tw, desc)):
            rx = px + dx * math.cos(th) - dy * math.sin(th)
            ry = py + dx * math.sin(th) + dy * math.cos(th)
            pts.append((rx, ry))
        xs = [p[0] for p in pts]
        ys = [p[1] for p in pts]
        return pymupdf.Rect(min(xs) - 1.2, min(ys) - 1.2, max(xs) + 1.2, max(ys) + 1.2)


# ------------------------------------------------- multiply blending bands --
def _dict_close(s, start):
    depth, i = 1, start
    while i < len(s) - 1:
        if s[i:i + 2] == "<<":
            depth += 1
            i += 2
        elif s[i:i + 2] == ">>":
            depth -= 1
            i += 2
            if depth == 0:
                return i
        else:
            i += 1
    return len(s)


def _register_gs(doc, page, name, xref):
    entry = f"/{name} {xref} 0 R"
    res = doc.xref_get_key(page.xref, "Resources")
    if res[0] == "xref":
        rx = int(res[1].split()[0])
        eg = doc.xref_get_key(rx, "ExtGState")
        if eg[0] == "xref":
            ex = int(eg[1].split()[0])
            doc.update_object(ex, doc.xref_object(ex).replace("<<", "<<" + entry, 1))
        else:
            body = doc.xref_object(rx)
            m = re.search(r"/ExtGState\s*<<", body)
            if m:
                e = _dict_close(body, m.end())
                doc.update_object(rx, body[:m.end()] + entry + body[m.end():e] + body[e:])
            else:
                doc.update_object(rx, body.replace("<<", "<< /ExtGState<<" + entry + ">>", 1))
        return
    d = res[1]
    m = re.search(r"/ExtGState\s*(\d+)\s+0\s+R", d)
    if m:
        ex = int(m.group(1))
        doc.update_object(ex, doc.xref_object(ex).replace("<<", "<<" + entry, 1))
        return
    m = re.search(r"/ExtGState\s*<<", d)
    if m:
        e = _dict_close(d, m.end())
        d = d[:m.end()] + entry + d[m.end():e] + d[e:]
    else:
        d = d.replace("<<", "<< /ExtGState<<" + entry + ">>", 1)
    doc.xref_set_key(page.xref, "Resources", d)


def multiply_state(doc, page, opacity=1.0):
    cache = getattr(doc, "_hlm_states", None)
    if cache is None:
        cache = doc._hlm_states = {}
    key = round(float(opacity), 3)
    xm = cache.get(key)
    if xm is None:
        xm = doc.get_new_xref()
        doc.update_object(xm, f"<</Type/ExtGState/BM/Multiply/ca {key}/CA {key}>>")
        cache[key] = xm
    name = "HLM" + str(int(round(key * 100))).zfill(3)
    pages = getattr(doc, "_hlm_pages", None)
    if pages is None:
        pages = doc._hlm_pages = set()
    if (page.xref, key) not in pages:
        _register_gs(doc, page, name, xm)
        pages.add((page.xref, key))
    return name


def draw_bands(page, rects, fill, opacity=1.0, radius_pt=1.8):
    """Paint the highlighter over the page with Multiply blending."""
    doc = page.parent
    sh = page.new_shape()
    for r in rects:
        sh.draw_rect(r, radius=rad_rel(r, radius_pt))
    try:
        name = multiply_state(doc, page, opacity)
    except Exception as exc:
        print(f"  [hl] multiply blending unavailable ({exc})")
        sh.finish(fill=rgb(fill), color=None, fill_opacity=opacity)
        sh.commit(overlay=True)
        return "overlay"
    sh.finish(fill=rgb(fill), color=None)
    payload = sh.totalcont.encode() if isinstance(sh.totalcont, str) else sh.totalcont
    before = set(page.get_contents())
    sh.commit(overlay=True)
    new = [x for x in page.get_contents() if x not in before]
    hit = [x for x in new if doc.xref_stream(x).strip() == payload.strip()]
    if not hit and len(new) == 1:
        hit = new
    for x in hit:
        st = doc.xref_stream(x)
        m = re.match(rb"\s*q\b", st)
        if m:
            doc.update_stream(x, st[:m.end()] + b"\n/" + name.encode() + b" gs\n" + st[m.end():])
        else:
            doc.update_stream(x, b"q\n/" + name.encode() + b" gs\n" + st + b"\nQ\n")
    return "multiply" if hit else "overlay"


# --------------------------------------------------------------- annotate ---
def annotate(pdf_bytes, spec, paper_name="Paper"):
    """Draw the spec on the paper. Returns (pdf_bytes, qa_report)."""
    doc = pymupdf.open(stream=pdf_bytes, filetype="pdf")
    font = resolve_font()
    hand = Hand(font)
    spec_page = spec.get("page") or {}
    spec_w = float(spec_page.get("width") or 0)
    spec_h = float(spec_page.get("height") or 0)

    placed = [[] for _ in range(len(doc))]
    band_rects = [[] for _ in range(len(doc))]
    scores = []
    cards = 0

    for item in spec.get("items", []):
        page_no = int(item.get("page") or 1)
        if page_no < 1 or page_no > len(doc):
            continue
        page = doc[page_no - 1]
        scale_x = page.rect.width / spec_w if spec_w else 1.0
        scale_y = page.rect.height / spec_h if spec_h else 1.0
        wrong = item.get("verdict") == "wrong"

        # 1. the highlighter
        rects = []
        for band in item.get("bands") or []:
            r = pymupdf.Rect(
                float(band["x0"]) * scale_x,
                float(band["y0"]) * scale_y,
                float(band["x1"]) * scale_x,
                float(band["y1"]) * scale_y,
            )
            if r.width > 0.5 and r.height > 0.5:
                rects.append(r)
        if rects:
            fill = BRAND["hl_red"] if wrong else BRAND["hl_green"]
            draw_bands(page, rects, fill, 1.0)
            band_rects[page_no - 1].extend(rects)

        # 2. the handwritten score
        score = item.get("score")
        if score:
            text = str(score.get("text") or "")
            size = SCORE_PT
            color = BRAND["score_red"] if score.get("color") == "red" else BRAND["score_green"]
            rot = 2.5 if wrong else -3.0
            off = SCORE_INK_OFF[1 if wrong else 0]
            x = float(score["x"]) * scale_x
            y_mid = float(score["y"]) * scale_y - off * size
            box = hand.score(page, x, y_mid, text, size, color, rot_deg=rot)
            placed[page_no - 1].append(box)
            scores.append({
                "qid": item.get("qid", ""),
                "page": page_no,
                "text": text,
                "rect": [round(v, 1) for v in box],
                "on_answer": any(overlaps(box, r, 0.5) for r in rects),
            })

        # 3. the feedback card
        card = item.get("card")
        if card:
            cards += 1
            draw_card(page, hand, card, scale_x, scale_y, wrong, placed[page_no - 1])

    # 4. the total box at the top of page 1
    total = spec.get("total") or {}
    if total.get("max"):
        draw_total(doc, hand, total, scale_x, scale_y, placed[0])

    # 5. the QA report
    collisions = 0
    for page_placed in placed:
        for i in range(len(page_placed)):
            for j in range(i + 1, len(page_placed)):
                if overlaps(page_placed[i], page_placed[j], -0.6):
                    collisions += 1

    visibility = band_visibility(doc, band_rects)

    doc.set_metadata({
        "title": f"{paper_name} — Marked paper",
        "author": AI_NAME,
        "subject": "Marked exam paper",
        "keywords": AI_NAME,
        "creator": AI_NAME,
        "producer": AI_NAME,
    })
    out = doc.tobytes(garbage=3, deflate=True)
    doc.close()

    qa = {
        "collisions": collisions,
        "cards": cards,
        "scores": scores,
        "scores_on_answer": sum(1 for s in scores if s["on_answer"]),
        "bands_visible": f"{visibility[0]}/{visibility[1]}",
        "hl_visible_perfect": visibility[0] == visibility[1],
        "qa": "PASS" if collisions == 0 and visibility[0] == visibility[1] else "REVIEW NEEDED",
    }
    return out, qa


def draw_card(page, hand, card, scale_x, scale_y, wrong, registry):
    x = float(card["x"]) * scale_x
    y = float(card["y"]) * scale_y
    width = float(card["width"]) * scale_x

    pad, inner, gap = 8.0, 5.5, 4.5
    lh = 1.36
    tag_sz, body_sz, ans_sz = 9.4, 8.6, 8.9
    fill = BRAND["card_err_fill"] if wrong else BRAND["card_note_fill"]
    border = BRAND["card_err_border"] if wrong else BRAND["card_note_border"]
    tag_c = BRAND["card_err_tag"] if wrong else BRAND["card_note_tag"]

    tag = str(card.get("tag") or "")
    issue = str(card.get("issue") or "")
    correction = str(card.get("correction") or "")
    tip = str(card.get("tip") or "")

    def layout(card_w):
        w_txt = card_w - 2 * pad
        blocks = []
        blocks.append({"kind": "tag", "lines": [tag], "size": tag_sz, "h": tag_sz * lh, "color": tag_c})
        total = tag_sz * lh + gap
        if issue:
            lines = hand.wrap("Issue:  " + issue, body_sz, w_txt)
            blocks.append({"kind": "text", "lines": lines, "size": body_sz,
                           "h": len(lines) * body_sz * lh, "color": tag_c if wrong else BRAND["ink"]})
            total += len(lines) * body_sz * lh + gap
        if correction:
            lines = hand.wrap(correction, ans_sz, w_txt - 2 * inner)
            blocks.append({"kind": "answer", "lines": lines, "size": ans_sz,
                           "h": len(lines) * ans_sz * lh + 2 * inner, "color": BRAND["ans_box_text"]})
            total += len(lines) * ans_sz * lh + 2 * inner + gap
        if tip:
            lines = hand.wrap("Tip:  " + tip, body_sz, w_txt)
            blocks.append({"kind": "text", "lines": lines, "size": body_sz,
                           "h": len(lines) * body_sz * lh, "color": BRAND["tip_text"]})
            total += len(lines) * body_sz * lh
        return blocks, total - gap + 2 * pad

    blocks, height = layout(width)
    rect = pymupdf.Rect(x, y, x + width, y + height)

    sh = page.new_shape()
    sh.draw_rect(rect, radius=rad_rel(rect, 3.6))
    sh.finish(fill=rgb(fill), color=rgb(border), width=0.9, fill_opacity=0.97)
    bar = pymupdf.Rect(x + 1.2, y + 2.6, x + 3.2, y + height - 2.6)
    sh.draw_rect(bar, radius=rad_rel(bar, 1.0))
    sh.finish(fill=rgb(border), color=None, fill_opacity=0.98)
    sh.commit()

    yy = y + pad
    for block in blocks:
        if block["kind"] == "answer":
            box = pymupdf.Rect(x + pad, yy, x + width - pad, yy + block["h"])
            sh2 = page.new_shape()
            sh2.draw_rect(box, radius=rad_rel(box, 3.0))
            sh2.finish(fill=rgb(BRAND["ans_box_fill"]), color=rgb(BRAND["ans_box_border"]),
                       width=0.9, fill_opacity=0.98)
            sh2.commit()
            ty = yy + inner + block["size"] * 0.92
            for line in block["lines"]:
                hand.line(page, x + pad + inner, ty, line, block["size"], block["color"])
                ty += block["size"] * lh
        else:
            ty = yy + block["size"] * 0.92
            for line in block["lines"]:
                hand.line(page, x + pad, ty, line, block["size"], block["color"])
                ty += block["size"] * lh
        yy += block["h"] + gap

    registry.append(rect)


def draw_total(doc, hand, total, scale_x, scale_y, registry):
    page = doc[0]
    txt = f"Total:  {fnum(float(total.get('awarded', 0)))}/{fnum(float(total.get('max', 0)))}"
    size = TOTAL_PT
    tw = hand.width(txt, size)
    width = min(tw + 20, page.rect.width - 16)
    height = size * 1.83
    rect = pymupdf.Rect(page.rect.width - width - 8, 8, page.rect.width - 8, 8 + height)

    sh = page.new_shape()
    sh.draw_rect(rect, radius=rad_rel(rect, 5))
    sh.finish(fill=rgb(BRAND["tot_fill"]), color=rgb(BRAND["tot_border"]), width=1.1, fill_opacity=0.97)
    sh.commit()
    hand.line(page, rect.x0 + (rect.width - tw) / 2.0, rect.y0 + height / 2.0 + size * 0.33,
              txt, size, BRAND["ink"])
    registry.append(rect)


def band_visibility(doc, band_rects):
    """How many bands really show on the rendered page."""
    if np is None:
        return (0, 0)
    ok = 0
    total = 0
    z = 100.0 / 72.0
    for index, rects in enumerate(band_rects):
        if not rects:
            continue
        pix = doc[index].get_pixmap(matrix=pymupdf.Matrix(z, z), alpha=False)
        img = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, 3).astype(np.int16)
        for r in rects:
            c0, c1 = max(0, int(r.x0 * z) + 1), min(pix.width, int(r.x1 * z) - 1)
            r0, r1 = max(0, int(r.y0 * z) + 1), min(pix.height, int(r.y1 * z) - 1)
            if c1 <= c0 or r1 <= r0:
                continue
            sub = img[r0:r1, c0:c1]
            total += 1
            # the band tints the paper: look for a coloured, non-white pixel
            colored = ((sub.max(2) - sub.min(2)) > 12).mean()
            if colored >= 0.25:
                ok += 1
    return (ok, total)


def main(argv):
    if len(argv) < 2:
        print("usage: annotator.py <paper.pdf> <spec.json> [out.pdf]")
        return 1
    paper, spec_path = argv[1], argv[2]
    out = argv[3] if len(argv) > 3 else paper.replace(".pdf", "") + "_ANNOTATED.pdf"
    with open(paper, "rb") as fh:
        pdf_bytes = fh.read()
    with open(spec_path) as fh:
        spec = json.load(fh)
    data, qa = annotate(pdf_bytes, spec, paper_name=os.path.basename(paper))
    with open(out, "wb") as fh:
        fh.write(data)
    print(json.dumps(qa, indent=1))
    print(f"OK: {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
