# Third-party software and model licences

Reviewed 24 November 2026 against the application’s development environment, npm lockfile and selected upstream licence texts. A release-specific distribution inventory must also cover the transitive packages, native libraries, fonts, artwork, operating system and exact binaries actually delivered to customers. The complete licences and applicable copyright notices accompany the relevant packages.

## Current application dependencies

| Component | Observed versions | Licence recorded by package |
| --- | --- | --- |
| API, ORM, validation, migrations, passwords and tokens | FastAPI 0.162.0, SQLAlchemy 2.1.8, Pydantic 2.14.2, Alembic 1.20.1, pwdlib 0.4.2, PyJWT 2.15.1 | MIT |
| ASGI server and environment parsing | Uvicorn 0.54.0, python-dotenv 1.2.4 | BSD-3-Clause |
| PostgreSQL driver | psycopg and psycopg-binary 3.3.8 | LGPL-3.0-only. Binary installations bundle native libraries. Preserve the accompanying licences and determine source and relinking obligations for any distributed build. [Driver packaging](https://www.psycopg.org/psycopg3/docs/basic/install.html#binary-installation) |
| Authentication and email validation extras | argon2-cffi 25.1.0 and email-validator 2.4.0 | MIT and Unlicense, respectively. Include notices for their native and Python dependencies where applicable. |
| Database server | PostgreSQL | PostgreSQL License. Record the PostgreSQL version and image digest used by the release and inventory its base OS packages. [Upstream licence](https://www.postgresql.org/about/licence/) |
| Frontend framework and build | Next 16.4.6, React and React DOM 19.3.1, Vite 8.3.8, Vinext 1.4.6 | MIT |
| Client libraries | Base UI, Hook Form resolvers, shadcn/react, clsx, cmdk, date-fns, Embla, input-otp, next-themes, Radix UI, react-day-picker, react-hook-form, react-resizable-panels, Recharts, Sonner, tailwind-merge, Vaul and Zod | MIT according to their resolved entries in the application’s `frontend/package-lock.json` |
| Other JS and build packages | class-variance-authority 0.7.1, drizzle-orm 0.45.2, TypeScript 5.9.3 | Apache-2.0 |
| Icons | lucide-react 1.31.0 | Package declares ISC. Its shipped `LICENSE` also attributes the named Feather-derived icons under MIT. Include both notices with covered artwork. [Lucide licence](https://lucide.dev/license) |
| Worker tools and type definitions | Wrangler 4.163.0, @cloudflare/workers-types 5.20261116.1 | MIT OR Apache-2.0 in the npm lockfile. A locally used tool and a runtime distributed inside an image can have different notice obligations. |

The backend requirements file and frontend lockfile identify direct dependency versions. For binaries delivered to customers, generate an inventory from the final artifact and collect the full applicable licence and NOTICE files, including those of bundled or vendored dependencies. Record the artifact hash with that inventory. Licence names alone do not satisfy a requirement to reproduce a copyright notice or licence text.

## Video processing

FFmpeg’s upstream default is LGPL-2.1-or-later. Enabling GPL components changes the applicable terms for the resulting FFmpeg build. A binary produced with `--enable-nonfree` is unredistributable under the project’s licensing guidance. Record the executable origin, checksum, configuration and linked codecs using `ffmpeg -version`, `ffmpeg -buildconf` and `ffmpeg -L`. Distribution of a bundled binary requires preserving its notices and meeting source availability and other obligations for that exact build. Codec patent issues and rights to the input/output footage are separate from the executable licence. [FFmpeg legal guidance](https://ffmpeg.org/legal.html) · [Build options and licensing](https://ffmpeg.org/doxygen/trunk/md_LICENSE.html)

## Experimental tracking candidates

| Candidate | Upstream code terms | Evidence still required to distribute or deploy |
| --- | --- | --- |
| OpenCV | Apache-2.0 from 4.5.0 onward. Releases through 4.4.0 use BSD-3-Clause. [OpenCV licence](https://opencv.org/license/) | Pin the release, inspect the chosen wheel or native build and its bundled codecs, and preserve all component notices. |
| YOLOX detector framework | Apache-2.0. [Upstream code licence](https://github.com/Megvii-BaseDetection/YOLOX/blob/main/LICENSE) | Identify the exact detector checkpoint, publisher, checksum, rights to use the weights commercially, allowed redistribution, training-data provenance and any territory or field-of-use conditions. |
| ByteTrack association implementation | MIT. [Upstream code licence](https://github.com/FoundationVision/ByteTrack/blob/main/LICENSE) | Record the exact tracker revision and required notices. Each detector, pretrained model and evaluation dataset supplied alongside it needs an independent rights record. |

This review cleared no pretrained weights. Restrict customer inference and model distribution to explicitly reviewed artifacts. Store a model’s identifier, version, file digest, source, licence evidence, permitted uses and evaluation record before enabling it. Accuracy and deployment suitability require representative annotated footage and measured results.
