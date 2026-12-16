#!/usr/bin/env python3
"""Build a private CHGIS V6 research index directly from the two WGS84 ZIPs.

No third-party packages required. CHGIS is licensed for academic research;
do not commit the resulting database or its exported records to a public repo.
"""
import argparse
import csv
import hashlib
import json
import math
import os
from collections import Counter
from pathlib import Path
import sqlite3
import struct
import unicodedata
from zipfile import ZipFile

SUFFIX = {
    '县': ('县','縣'), '郡': ('郡',), '国': ('国','國'),
    '侯国': ('侯国','侯國'), '公国': ('公国','公國'),
    '州': ('州',), '道': ('道',), '府': ('府',),
    '邑': ('邑',), '尹': ('尹',), '典农都尉': ('典农都尉','典農都尉'),
}
CITATION = 'CHGIS, Version: 6. (c) Fairbank Center for Chinese Studies of Harvard University and the Center for Historical Geographical Studies at Fudan University, 2016.'
LICENCE = 'Free for academic research, no commercial use, resale, or redistribution permitted.'
SCHEMA = """
CREATE TABLE metadata(key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE source_files(
 layer TEXT PRIMARY KEY, filename TEXT NOT NULL, sha256 TEXT NOT NULL,
 dbf_records INTEGER NOT NULL, shp_records INTEGER NOT NULL, crs TEXT NOT NULL
);
CREATE TABLE places(
 record_key TEXT PRIMARY KEY,
 layer TEXT NOT NULL REFERENCES source_files(layer),
 source_row INTEGER NOT NULL,
 sys_id TEXT NOT NULL,
 name TEXT NOT NULL, traditional_name TEXT NOT NULL, pinyin TEXT NOT NULL,
 feature_type TEXT NOT NULL, type_pinyin TEXT NOT NULL, level_rank TEXT NOT NULL,
 start_year INTEGER NOT NULL, end_year INTEGER NOT NULL,
 begin_rule TEXT NOT NULL, end_rule TEXT NOT NULL,
 begin_change TEXT NOT NULL, end_change TEXT NOT NULL,
 modern_location TEXT NOT NULL, geo_source TEXT NOT NULL,
 attribute_longitude REAL, attribute_latitude REAL,
 shape_longitude REAL NOT NULL, shape_latitude REAL NOT NULL,
 coordinate_difference_km REAL,
 coordinate_status TEXT NOT NULL,
 candidate_longitude REAL, candidate_latitude REAL,
 raw_attributes_json TEXT NOT NULL,
 UNIQUE(layer,source_row)
);
CREATE INDEX places_dates ON places(start_year,end_year);
CREATE INDEX places_sysid ON places(sys_id);
CREATE INDEX places_type ON places(layer,feature_type);
CREATE TABLE aliases (
 alias TEXT NOT NULL, record_key TEXT NOT NULL REFERENCES places(record_key),
 alias_type TEXT NOT NULL,
 PRIMARY KEY(alias, record_key, alias_type)
);
CREATE INDEX aliases_by_record ON aliases(record_key);
CREATE TABLE project_mentions (
 mention_id TEXT PRIMARY KEY, name TEXT NOT NULL,
 body_count INTEGER NOT NULL, annotation_count INTEGER NOT NULL,
 existing_place_id TEXT, previous_match_status TEXT
);
CREATE TABLE project_mention_candidates (
 mention_id TEXT NOT NULL REFERENCES project_mentions(mention_id),
 record_key TEXT NOT NULL REFERENCES places(record_key),
 PRIMARY KEY(mention_id,record_key)
);
CREATE VIEW three_kingdoms AS SELECT * FROM places
 WHERE start_year <= 280 AND end_year >= 184 AND start_year <= end_year
 AND start_year != 0 AND end_year != 0;
CREATE VIEW three_kingdoms_coordinate_review AS SELECT * FROM three_kingdoms
 WHERE coordinate_status != 'agreement_within_1km';
CREATE VIEW three_kingdoms_plot_candidates AS SELECT * FROM three_kingdoms
 WHERE coordinate_status = 'agreement_within_1km';
CREATE VIEW historical_year_issues AS SELECT * FROM places
 WHERE start_year > end_year OR start_year = 0 OR end_year = 0;
CREATE VIEW project_mention_summary AS
 SELECT m.*, COUNT(c.record_key) AS chgis_candidate_count
 FROM project_mentions m LEFT JOIN project_mention_candidates c USING(mention_id)
 GROUP BY m.mention_id;
"""
def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def record_file(z, suffix):
    members = [n for n in z.namelist() if n.lower().endswith(suffix)]
    if len(members) != 1:
        raise ValueError(f'Expected exactly one {suffix} in {z.filename}')
    return z.read(members[0])

def dbf_records(data):
    count, header_size, record_size = struct.unpack_from('<IHH', data, 4)
    if header_size < 33 or len(data) < header_size + count * record_size:
        raise ValueError('Truncated or invalid DBF')
    fields = []
    pos = 32
    while data[pos] != 0x0d:
        descriptor = data[pos:pos+32]
        if len(descriptor) != 32 or pos >= header_size:
            raise ValueError('Invalid DBF descriptor')
        fields.append((descriptor[:11].split(b'\0')[0].decode('ascii'),descriptor[16]))
        pos += 32
    if sum(width for _,width in fields) + 1 != record_size:
        raise ValueError('DBF field widths do not match record length')
    rows = []
    for i in range(count):
        raw = data[header_size+i*record_size:header_size+(i+1)*record_size]
        if raw[:1] == b'*':
            rows.append(None)
            continue
        if raw[:1] != b' ':
            raise ValueError(f'Invalid DBF deletion flag on row {i+1}')
        row = {}
        offset = 1
        for field,width in fields:
            row[field] = raw[offset:offset+width].decode('utf-8').strip()
            offset += width
        rows.append(row)
    return rows

def shp_records(data, shx):
    if (struct.unpack_from('>i', data, 0)[0] != 9994 or
        struct.unpack_from('<i', data, 32)[0] != 1 or
        struct.unpack_from('>i', data, 24)[0] * 2 != len(data)):
        raise ValueError('Expected complete Point shapefile')
    if (len(shx)-100)%8 or struct.unpack_from('>i',shx,24)[0]*2 != len(shx):
        raise ValueError('Invalid SHX index')
    pos = 100
    rows = []
    while pos < len(data):
        row_id,words = struct.unpack_from('>ii',data,pos)
        if row_id != len(rows)+1 or words != 10 or struct.unpack_from('<i',data,pos+8)[0] != 1:
            raise ValueError(f'Unexpected shape record {row_id}')
        index_pos,index_words = struct.unpack_from('>ii',shx,100+8*len(rows))
        if index_pos*2 != pos or words != index_words:
            raise ValueError(f'SHX offset mismatch at {row_id}')
        rows.append(struct.unpack_from('<dd',data,pos+12))
        pos += 8 + words*2
    if len(rows) != (len(shx)-100)//8:
        raise ValueError('SHP and SHX counts differ')
    return rows

def safe_number(value):
    try:
        x = float(value)
        return x if math.isfinite(x) else None
    except (ValueError,TypeError):
        return None

def valid_coord(x,y):
    return x is not None and y is not None and -180 <= x <= 180 and -90 <= y <= 90 and (x,y) != (0,0)

def distance_km(lon1,lat1,lon2,lat2):
    lon1,lat1,lon2,lat2 = map(math.radians,(lon1,lat1,lon2,lat2))
    t = math.sin((lat2-lat1)/2)**2 + math.cos(lat1)*math.cos(lat2)*math.sin((lon2-lon1)/2)**2
    return 12742 * math.asin(min(1,math.sqrt(max(0,t))))

def norm(s):
    return unicodedata.normalize('NFKC', s).strip().lower()

def alias_forms(row):
    seen = set()
    for form,kind in [(row['NAME_CH'],'simplified_source'),(row['NAME_FT'],'traditional_source'),(row['NAME_PY'],'pinyin_source')]:
        if not form:
            continue
        a = norm(form)
        if a:
            seen.add((a,kind))
        if kind != 'pinyin_source':
            for suffix in SUFFIX.get(row['TYPE_CH'],()):
                if a.endswith(suffix) and len(a) > len(suffix):
                    seen.add((a[:-len(suffix)],'administrative_suffix_stripped'))
    return sorted(seen)

def ingest(con,layer,path):
    with ZipFile(path) as z:
        crs = record_file(z,'.prj').decode('ascii')
        if 'WGS_1984' not in crs:
            raise ValueError(f'{path.name}: expected WGS84')
        if 'utf-8' not in record_file(z,'.cpg').decode('ascii').lower().replace('utf8','utf-8'):
            raise ValueError(f'{path.name}: expected UTF-8 attributes')
        attrs = dbf_records(record_file(z,'.dbf'))
        points = shp_records(record_file(z,'.shp'),record_file(z,'.shx'))
    if len(attrs)!=len(points):
        raise ValueError('SHP and DBF record counts differ')
    con.execute('INSERT INTO source_files VALUES (?,?,?,?,?,?)',(layer,path.name,sha(path),len(attrs),len(points),crs))
    counts = Counter(row['SYS_ID'] for row in attrs if row)
    for i,(r,(sx,sy)) in enumerate(zip(attrs,points),1):
        if r is None:
            continue
        sys_id = r['SYS_ID']
        key = f'{layer}:{sys_id}' if counts[sys_id] == 1 else f'{layer}:{sys_id}:row{i}'
        ax,ay = safe_number(r['X_COOR']),safe_number(r['Y_COOR'])
        dist = distance_km(ax,ay,sx,sy) if valid_coord(ax,ay) and valid_coord(sx,sy) else None
        status = ('attribute_or_shape_invalid' if dist is None else
                  'coordinate_conflict_gt_1km' if dist > 1 else 'agreement_within_1km')
        # Preserve both supplied positions. A non-conflicting point is a
        # provisional research candidate, NOT a historically verified site.
        lon,lat = (ax,ay) if status == 'agreement_within_1km' else (None,None)
        values = (key,layer,i,sys_id,r['NAME_CH'],r['NAME_FT'],r['NAME_PY'],r['TYPE_CH'],
                  r['TYPE_PY'],r['LEV_RANK'],int(r['BEG_YR']),int(r['END_YR']),r['BEG_RULE'],r['END_RULE'],
                  r['BEG_CHG_TY'],r['END_CHG_TY'],r['PRES_LOC'],r['GEO_SRC'],ax,ay,sx,sy,dist,status,lon,lat,
                  json.dumps(r,ensure_ascii=False,separators=(',',':')))
        con.execute('INSERT INTO places VALUES ('+','.join('?'*len(values))+')',values)
        con.executemany('INSERT INTO aliases VALUES (?,?,?)',((alias,key,kind) for alias,kind in alias_forms(r)))
    return len(attrs)

def link_mentions(con,path):
    mentions = json.loads(path.read_text(encoding='utf-8'))
    for m in mentions:
        con.execute('INSERT INTO project_mentions VALUES (?,?,?,?,?,?)',
                    (m['id'],m['name'],m['bodyCount'],m['annotationCount'],m.get('placeId'),m.get('matchStatus')))
        forms = sorted({norm(v) for v in [m['name'],*m['forms']] if v})
        matches = con.execute(
            'SELECT DISTINCT a.record_key FROM aliases a JOIN three_kingdoms t USING(record_key) '
            'WHERE a.alias IN ('+','.join('?'*len(forms))+')',forms).fetchall()
        con.executemany('INSERT INTO project_mention_candidates VALUES (?,?)',((m['id'],r[0]) for r in matches))

def summary(con):
    layers = []
    for layer,count,distinct_names in con.execute('SELECT layer,COUNT(*),COUNT(DISTINCT name) FROM three_kingdoms GROUP BY layer'):
        layers.append(dict(layer=layer,records=count,distinct_names=distinct_names,
                           coordinate_conflicts=con.execute("SELECT COUNT(*) FROM three_kingdoms WHERE layer=? AND coordinate_status!='agreement_within_1km'",(layer,)).fetchone()[0]))
    mentions = dict(con.execute("""SELECT CASE WHEN chgis_candidate_count=0 THEN 'no_exact_candidate'
      WHEN chgis_candidate_count=1 THEN 'single_temporal_record' ELSE 'multiple_temporal_records' END, COUNT(*)
      FROM project_mention_summary GROUP BY 1"""))
    return dict(total_records=con.execute('SELECT COUNT(*) FROM places').fetchone()[0],
                overlap_records=con.execute('SELECT COUNT(*) FROM three_kingdoms').fetchone()[0],
                unique_names=con.execute('SELECT COUNT(DISTINCT name) FROM three_kingdoms').fetchone()[0],
                date_issues_all_years=con.execute('SELECT COUNT(*) FROM historical_year_issues').fetchone()[0],
                layers=layers, project_mention_exact_alias_candidates=mentions)

def export_csv(con,path):
    cursor = con.execute("""
    SELECT record_key, layer, sys_id, name, traditional_name, pinyin, feature_type,
           level_rank, start_year, end_year, begin_rule, end_rule, begin_change, end_change,
           modern_location, geo_source, attribute_longitude, attribute_latitude,
           shape_longitude, shape_latitude, coordinate_difference_km, coordinate_status,
           candidate_longitude, candidate_latitude FROM three_kingdoms
    ORDER BY layer,name,start_year,sys_id""")
    with path.open('w',encoding='utf-8-sig',newline='') as handle:
        writer=csv.writer(handle)
        writer.writerow([d[0] for d in cursor.description])
        writer.writerows(cursor)

def outside_repo(path):
    resolved = path.resolve()
    # Also works when this standalone script is run from Downloads rather
    # than placed below the ChronoAtlas scripts/ directory.
    for ancestor in resolved.parents:
        if (ancestor/'package.json').is_file() and (ancestor/'data'/'gazetteer').is_dir():
            raise ValueError(f'Private CHGIS output must be outside the repository: {path}')

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--county',required=True,type=Path)
    parser.add_argument('--prefecture',required=True,type=Path)
    parser.add_argument('--readme',required=True,type=Path)
    parser.add_argument('--output',required=True,type=Path)
    parser.add_argument('--csv',type=Path)
    parser.add_argument('--mentions',type=Path,help='Optional ChronoAtlas mentions.json; name matching only, not verified entity associations')
    args=parser.parse_args()
    for path in [args.output,args.csv]:
        if path:
            outside_repo(path)
            if path.exists():parser.error(f'Refusing to overwrite {path}')
            path.parent.mkdir(parents=True,exist_ok=True)
    if args.csv and args.csv.resolve()==args.output.resolve():
        parser.error('Database and CSV paths must differ')
    tmp = args.output.with_name(args.output.name+'.tmp')
    if tmp.exists():
        parser.error(f'Remove stale temporary output first: {tmp}')
    try:
        with sqlite3.connect(tmp) as con:
            con.execute('PRAGMA foreign_keys=ON')
            con.executescript(SCHEMA)
            metadata = {
                'dataset':'CHGIS V6','citation':CITATION,'licence':LICENCE,
                'source_readme':args.readme.read_text(encoding='utf-8-sig'),
                'source_readme_sha256':sha(args.readme),
                'time_filter':'valid inclusive year intervals intersecting 184–280, not a census at a single date',
                'coordinate_policy':'both DBF and SHP supplied coordinates preserved; provisional candidate only if <=1 km separation; no archaeological verification',
                'date_policy':'original year rules preserved verbatim; invalid or zero bounds excluded from period view',
                'parent_policy':'no parent jurisdiction field in these two supplied point layers; do not infer parent from name or rank',
            }
            con.executemany('INSERT INTO metadata VALUES (?,?)',metadata.items())
            ingest(con,'county',args.county)
            ingest(con,'prefecture',args.prefecture)
            if args.mentions:
                link_mentions(con,args.mentions)
                con.execute('INSERT INTO metadata VALUES (?,?)',('mentions_sha256',sha(args.mentions)))
            if con.execute('PRAGMA foreign_key_check').fetchall():
                raise RuntimeError('Database failed foreign-key validation')
            if con.execute('PRAGMA integrity_check').fetchone()[0]!='ok':
                raise RuntimeError('Database integrity check failed')
            stats=summary(con)
            if args.csv:export_csv(con,args.csv)
        os.replace(tmp,args.output)
    except Exception:
        if tmp.exists():tmp.unlink()
        raise
    print(json.dumps(stats,ensure_ascii=False,indent=2))

if __name__=='__main__':
    main()
