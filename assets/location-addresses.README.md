# Public offline street lookup
Source: Overture Maps Foundation, release 2026-12-16.0, transportation / segment
(<https://docs.overturemaps.org/guides/transportation/>).
© OpenStreetMap contributors; includes data from TomTom. The source and derived street-index database are licensed under ODbL 1.0
(<https://opendatacommons.org/licenses/odbl/1-0/>); source credits: <https://docs.overturemaps.org/attribution/#transportation>.
Metro Manila public street geometry only. This is not a verified household address database, and it does not contain private Tao Po data. A pin stays on-device for lookup. Customers confirm and correct the suggested street, building, floor and unit.
Rebuild: obtain the public transportation segments GeoJSON for bbox 120.90,14.35,121.18,14.82 using Overture's documented CLI, then run `python tools/build_location_addresses.py INPUT.geojson assets`. The index is lazy-loaded as a manifest and small shards, and is distributed independently under ODbL.
