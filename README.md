# O:OD Public Landing Site (`ood.jgoneit.dev`)

Public static site for **O:OD (오늘의 OOTD)**, deployed via GitHub Actions to GitHub Pages at **https://ood.jgoneit.dev**.

- Core Android & Backend monorepo: private `ood-app/ood`
- Validation: `python3 tools/site/check_site.py`
- Update API base URL: `python3 tools/site/set_api_base.py "https://<ood-api-url>"`
