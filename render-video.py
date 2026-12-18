#!/usr/bin/env python3
"""Render Edgeveil slide pitch video (PIL slides + ffmpeg).

This is a slide pitch, NOT a screen recording. Every claim on the slides
comes from README.md / SCORE.md / docs/PAY-ADDRESS-VECTORS.md in this folder.
No live SDK action is shown or claimed: that layer is blocked on Heliax
credentials and first mint funds, and the attestation is not a ZK
settlement proof. Both limits appear on slide 6.

Usage: python3 render-video.py
Output: video/edgeveil-pitch.mp4  (1280x720, h264 + aac, silent audio track
because no local TTS is available; narration text is on the slides)
"""
import os
import subprocess
import textwrap

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(HERE, "video")
SLIDE_DIR = os.path.join(OUT_DIR, "slides")
W, H = 1280, 720
SECONDS_PER_SLIDE = 9

FONT_DIR = "/usr/share/fonts/truetype/dejavu"
F_TITLE = os.path.join(FONT_DIR, "DejaVuSans-Bold.ttf")
F_BODY = os.path.join(FONT_DIR, "DejaVuSans.ttf")
F_MONO = os.path.join(FONT_DIR, "DejaVuSansMono.ttf")

BG = (13, 17, 23)
PANEL = (22, 27, 34)
FG = (230, 237, 243)
MUTED = (139, 148, 158)
ACCENT = (63, 185, 80)
WARN = (210, 153, 34)

SLIDES = [
    {
        "kicker": "BNB PRIVACY HACKATHON - ANOMAPAY TRACK",
        "title": "Edgeveil for AnomaPay",
        "lines": [
            "AnomaPay hides the middle of a payment.",
            "Edgeveil shows the edges.",
            "",
            "See exposure. Pay privately. Prove selectively.",
        ],
        "footer": "Slide pitch, not a screen recording. Local approval package only.",
    },
    {
        "kicker": "01 - THE PROBLEM IS THE EDGES",
        "title": "Who can see what?",
        "lines": [
            "Public entry: deposit address, token, amount, timing may be visible.",
            "Shielded middle: sender, receiver, amount hidden from public observers.",
            "Public exit: withdrawal address, amount, timing visible again.",
            "",
            "Edgeveil maps five observer views before you shield:",
            "public observer, client, accountant, exchange at an edge,",
            "AnomaPay services.",
        ],
        "footer": "Exact amount, date and purpose can still correlate a payment.",
    },
    {
        "kicker": "02 - SEE EXPOSURE, VALIDATE FOR REAL",
        "title": "Read only scan, real SDK format",
        "lines": [
            "Scan a public BSC wallet read only through a public RPC:",
            "balance, reuse, contract status, shielding edge, correlation.",
            "",
            "Recipient Pay Address is decoded into its four real parts and",
            "validated byte for byte against Anoma App SDK test keys.",
            "",
            "Docs say Base64URL. SDK source encodes Base58.",
            "Edgeveil follows the source and documents the evidence.",
        ],
        "footer": "Bad checksum, truncation or bad key prefix: attestation refused in core logic.",
    },
    {
        "kicker": "03 - PROVE SELECTIVELY",
        "title": "One invoice, not your history",
        "lines": [
            "Choose which invoice fields to reveal.",
            "Hidden fields become salted SHA 256 commitments.",
            "The salt never enters the receipt, so a hidden round amount",
            "cannot be brute forced from it.",
            "",
            "One field can be opened later without revealing the rest.",
            "Issuer identity persists in the browser; clients pin its fingerprint.",
        ],
        "footer": "A receipt that carries a salt is rejected by the verifier.",
    },
    {
        "kicker": "04 - BOTH SIDES SIGN",
        "title": "Countersignature and edge anchor",
        "lines": [
            "The client countersigns the exact receipt hash with their",
            "own persistent identity. Self countersignature is flagged.",
            "",
            "An optional BSC transaction hash is bound into the signed",
            "body and can be checked live against a public RPC.",
            "",
            "Tamper with the amount after signing and verification fails.",
            "Verify by paste, file upload or share link.",
        ],
        "footer": "Receipt content renders as inert text only. No innerHTML, test enforced.",
    },
    {
        "kicker": "05 - HONEST LIMITS",
        "title": "Blocked, not faked",
        "lines": [
            "BLOCKED: a live shield, transfer or burn inside Edgeveil needs",
            "AnomaPay backend, indexer and Envio credentials from Heliax,",
            "plus real funds for the first mint. There is no BSC testnet",
            "in the SDK chain list. That access is not in hand.",
            "",
            "NOT A ZK PROOF: a signed receipt plus anchor plus",
            "countersignature is edge and social evidence.",
            "It is not a zero knowledge settlement proof.",
        ],
        "footer": "Nothing in the product claims otherwise.",
        "warn": True,
    },
    {
        "kicker": "EVIDENCE",
        "title": "14 of 14 tests. Honest score 7.5 of 10.",
        "lines": [
            "Dependency free tests cover the SDK vector, checksum and",
            "prefix rejection, amount and invoice gates, salt absence,",
            "selective opening, fingerprint pinning, countersignature",
            "binding, anchor format and the no innerHTML rule.",
            "",
            "Zero funds. Zero accounts. Zero uploads.",
            "See exposure. Pay privately. Prove selectively.",
        ],
        "footer": "Edgeveil, for the AnomaPay track. Awaiting approval, not submitted.",
    },
]


def draw_slide(idx, slide):
    img = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(img)
    accent = WARN if slide.get("warn") else ACCENT
    d.rectangle([0, 0, 14, H], fill=accent)
    d.rounded_rectangle([64, 56, W - 64, H - 56], radius=18, fill=PANEL)

    kicker_f = ImageFont.truetype(F_MONO, 24)
    title_f = ImageFont.truetype(F_TITLE, 52)
    body_f = ImageFont.truetype(F_BODY, 31)
    footer_f = ImageFont.truetype(F_BODY, 24)

    x, y = 110, 96
    d.text((x, y), slide["kicker"], font=kicker_f, fill=accent)
    y += 52
    for part in textwrap.wrap(slide["title"], width=38):
        d.text((x, y), part, font=title_f, fill=FG)
        y += 62
    y += 18
    for line in slide["lines"]:
        if line:
            d.text((x, y), line, font=body_f, fill=FG)
        y += 42
    d.text((x, H - 112), slide["footer"], font=footer_f, fill=MUTED)
    d.text((W - 150, H - 112), f"{idx + 1} / {len(SLIDES)}", font=footer_f, fill=MUTED)
    return img


def main():
    os.makedirs(SLIDE_DIR, exist_ok=True)
    paths = []
    for i, slide in enumerate(SLIDES):
        p = os.path.join(SLIDE_DIR, f"slide-{i + 1:02d}.png")
        draw_slide(i, slide).save(p)
        paths.append(p)
        print("slide", p)

    list_path = os.path.join(SLIDE_DIR, "concat.txt")
    with open(list_path, "w") as f:
        for p in paths:
            f.write(f"file '{p}'\nduration {SECONDS_PER_SLIDE}\n")
        f.write(f"file '{paths[-1]}'\n")

    out = os.path.join(OUT_DIR, "edgeveil-pitch.mp4")
    total = SECONDS_PER_SLIDE * len(SLIDES)
    cmd = [
        "ffmpeg", "-y",
        "-f", "concat", "-safe", "0", "-i", list_path,
        "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100",
        "-t", str(total),
        "-vf", "fps=30,format=yuv420p",
        "-c:v", "libx264", "-preset", "medium", "-crf", "20",
        "-c:a", "aac", "-b:a", "96k",
        "-movflags", "+faststart",
        out,
    ]
    subprocess.run(cmd, check=True)
    print("video", out)


if __name__ == "__main__":
    main()
