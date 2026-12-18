# Edgeveil website, local only

Status: not deployed in this redo. No push, no deploy, no update to any existing site was made.

## Run locally

```bash
cd anomapay
python3 -m http.server 4173
```

Open http://localhost:4173

A local server is needed because app.js is an ES module importing core.js.

## Local references checked

index.html references, verified present in this folder:

- style.css, stylesheet link
- app.js, module script, which imports ./core.js
- core.js, present

No other local file is referenced. The only external link is https://anomapay.app/ and the only network call target allowed by the page Content Security Policy is the public BSC RPC https://bsc-dataseed.bnbchain.org for the read only exposure scan and anchor check.

## Files to deploy, after approval only

Static hosting, no build step:

- index.html
- style.css
- app.js
- core.js

Optional alongside: README.md, docs/PAY-ADDRESS-VECTORS.md, video/edgeveil-pitch.mp4.

## URL

Live URL: [SESUDAH APPROVAL]

## Old site note

A previous public repo and website named edgeveil-anomapay exist from the earlier Edgeveil submission that the user withdrew because it was sent without approval and posted from the wrong account. That old public presence holds v1. It must not be linked as this v2 redo, and nothing in this package updates, pushes to, or redeploys it. Any decision about the old repo or site is the user decision, separate from this approval.
