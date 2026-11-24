# Licensed historical showcases

## Professional clubs: England 2017–18

`england-2017-18.json` contains 20 professional clubs, 515 observed players,
380 recorded final match results, 10,443 roster appearances and 10,277 validated
appearance-stat samples. Ages are as of 13 May 2018. Player club is the last
observed club in that season; it does not describe current contracts.

Both showcases below derive from the same Pappalardo et al. (2019) CC BY 4.0
collection and retain its attribution. The club manifest is
`england-2017-18-manifest.json`, including raw-source DOIs/checksums, transformed
dataset SHA-256 and validation counts. Reproduce it after fetching the verified
sources with `python demo/build_club_demo.py --source-dir /safe/raw-source`.

Final scores come directly from source match records. Club points use 3 for a
win and 1 for a draw, without sanctions or competition-specific tiebreaks. Club
contributions use the club represented in each match, including transfers.
Minutes derive from lineups/substitutions and dismissal tags, rounded up to a
whole dismissal minute and capped at 90; added time is excluded. Assists use
tag 301. Shot/pass definitions follow the source event labels and accuracy tags.
Tackles and progressive actions stay missing. The 166 omitted stat samples cover
source goal disagreements, unavailable substitution lists, absent attributable
events and zero reconstructable regulation minutes. Roster evidence is retained.
Observed membership spells are not claimed contract or actual transfer dates.

After migrating a reviewed ScoutIQ target and making a backup, explicitly append:

```sh
python ops/load_club_demo.py --allow-append
```

The trusted local operator command reads DATABASE_URL from environment/.env. It
does not create accounts or change permissions. Optional `--actor ADMIN_NAME`
attributes the import to an existing active administrator; otherwise its report
explicitly records a local operator import, with a nullable author and system
audit attribution. HTTP imports still require an authenticated administrator.
Only named ScoutIQ targets are accepted. The loader checks checksums and schemas,
holds an advisory lock, and appends everything in one transaction. Repeating the
same verified dataset is a no-op. It refuses conflicting existing club entities
or a changed imported dataset and never overwrites existing player records.

The existing local development workspace has already loaded this club showcase:
520 total players (five original plus 515 licensed) and 24 club records (four
original plus 20 licensed). No user account was created. Do not reset the database
or run a destructive seed to demonstrate the product.

## World Cup 2018: optional separate showcase

The included JSON contains real historical observations and explicitly derived metrics for France and Croatia at the 2018 World Cup: 42 players, 12 national teams, 13 matches and 195 appearance records. Two late-substitution samples are omitted because they have no reconstructable regulation minutes. This is a subset, not a current football database.

Source: Pappalardo et al. (2019), *A public data set of spatio-temporal match events in soccer competitions*, Scientific Data 6, 236. [Paper](https://doi.org/10.1038/s41597-019-0247-7). [Figshare collection](https://doi.org/10.6084/m9.figshare.c.4415000). Players, Teams, Matches and Events articles are licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Retain this attribution, license link, source manifest and transformation notes when redistributing the subset.

Transformations: select matches involving France or Croatia; include their reconstructable played appearances; calculate age at 15 July 2018; map broad source roles to FW/CM/CB/GK; derive minutes from lineups/substitutions capped at 90 or 120, excluding added time; exclude shoot-outs; count shot/penalty/free-kick-shot events and goal tags; use known formation assist values; count pass events and accuracy tags. Tackles and progressive actions stay null. Goals agree with every available numeric formation goal field. Names are decoded from source Unicode escapes. Unused personal fields are discarded. Team labels are historical national teams, not current professional clubs. Membership intervals represent the demo tournament window and do not claim transfer dates.

`manifest.json` records raw file checksums/DOIs, the subset SHA-256, counts and validation. Definitions differ from commercial providers; no independent official-statistics reconciliation is claimed. Preserve missing-data and small-sample limitations in any presentation.

To reproduce the subset, run `python demo/fetch_sources.py --destination /safe/raw-source`, then `python demo/build_demo.py --source-dir /safe/raw-source`. This explicitly downloads about 80 MB from the public Figshare articles and checks their declared license and checksums. Raw files are not bundled in ScoutIQ.

## World Cup loader: separate empty target only

Create a new empty PostgreSQL database named `scoutiq_demo*`. Set its DATABASE_URL in the process environment. Run Alembic through `python ops/migrate.py`, then create its administrator with `python ops/create_admin.py --username YOUR_NAME --email YOUR_EMAIL`. Its password is entered twice through a hidden terminal prompt. Finally run:

```sh
python ops/load_demo.py --actor YOUR_ADMIN_USERNAME
```

The loader refuses development/production database names and any target containing player or match data. It checks the dataset digest and validates player, match and appearance schemas. An advisory lock and one transaction cover the entire load. It never deletes or overwrites existing records. No account password is bundled. Configure the frontend dataset label as `World Cup 2018 demo · historical national teams · age as of 15 Jul 2018`.

Do not run this loader against the existing development database. The original five records have unspecified redistribution rights and are not included in this demo.
