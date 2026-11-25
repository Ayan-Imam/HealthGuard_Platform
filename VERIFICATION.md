# Verification report — 25 November 2026

## Dependency checks

- Python 3.13.7, dedicated local venv; original Heart environment not reused.
- Binary-wheel dry run completed before install.
- pip check: no broken requirements.
- requirements-lock.txt captures all 25 installed packages.
- JavaScript syntax check passed.

## Functional checks

- Seven unittest cases passed (including many malformed-input subcases).
- Kidney and Cancer API predictions match direct model inference, including the correct disease-class probability index and Cancer's 10-to-30 mapping.
- Missing artifacts return 503; malformed bodies, unknown fields, invalid categories, nonfinite numbers, and oversized requests are rejected.
- Five pages and assets return 200. Local live HTTP checks passed on ports 8000 and 5000.
- Copied Heart model trained and returned a valid prediction (98.54% on its unchanged original split; not independently validated).
- Original and copied Heart source/data files are byte-identical. Original folder was not modified.

## Browser checks

- Home and both predictor pages inspected in the in-app browser.
- Demo Kidney prediction: CKD, 83% model score, 24 submitted-value rows; result charts rendered.
- Demo Cancer prediction: Benign, 25% malignancy model score, 10 submitted-value rows; result charts rendered.
- Browser error log empty during Cancer flow.
- Mobile viewport 390×844: responsive navigation tested; homepage width did not overflow.
- Shared desktop styling, result gauge and radar visually inspected.
- Temporary test servers stopped after verification. Launch commands are in README.md.

## Git audit

- One file per commit; staged page and shared-code sections committed as implemented.
- Explicitly labelled module commits: Heart 27, Kidney 30, Cancer 23; additional platform/shared and model-artifact commits also present.
- Existing Heart work is attributed as an import, without backdating.
- Origin configured to the user-supplied repository. No push or public deployment performed.

## Scope and limits

Educational local application only. Dataset bands are not clinical normal ranges; model scores are not calibrated medical probabilities. Cancer's simplified interface is evaluated separately from full-feature inference. Chart.js and Google Fonts require CDN access. Full cross-browser coverage, external validation, and production deployment are outside these checks.
