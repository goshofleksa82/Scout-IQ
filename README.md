# ScoutIQ

ScoutIQ is a local football scouting and analytics platform. It combines player and club discovery, comparisons, private watchlists and versioned scouting reports with an attributed historical event archive and local video review.

## Run on Windows

Use the existing PostgreSQL, Python and Node environments described in [the Windows run guide](Scout%20IQ/README-RUN.md). The FastAPI backend serves the data and the Vinext frontend runs separately. Once the frontend is running, use **Historical archive** for the licensed event dataset, **Match studio** to code, draw on and export local footage, and **Tactical board** for animated set-ups.

- [Demo guide](DEMO_GUIDE.md)
- [Audit and implementation progress](PROGRESS.md)
- [Architecture](ARCHITECTURE.md) and [API documentation](API_DOCUMENTATION.md)
- [Deployment and data import](DEPLOYMENT.md) · [Free hosting plan](FREE_HOSTING.md)
- [Data sources and licensing](DATA_SOURCES.md) · [Third-party software](THIRD_PARTY_LICENSES.md)
- [Security](SECURITY.md) · [Technical debt](TECHNICAL_DEBT.md) · [Due diligence](DUE_DILIGENCE.md)

The repository carries the [MIT licence](LICENSE). Provider datasets and footage have separate permissions. See [data licences](DATA_LICENSES.md) for exact releases and attribution.
