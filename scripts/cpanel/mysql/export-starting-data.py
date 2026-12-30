"""Builds database/2_data.sql: public site settings and games only.

Never exports members, balances, orders, messages, provider keys or licence keys."""
import json
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent
QUERIES = {
    'payment_types': 'select * from payment_types', 'reward_settings': 'select * from reward_settings',
    'turnover_settings': 'select * from turnover_settings', 'turnover_contributions': 'select * from turnover_contributions',
    'promotion_announcements': "select * from promotion_announcements where target_uid=''",
    'promotion_message_settings': 'select * from promotion_message_settings',
    'vip_control': 'select id,enabled,levels,version,updated_at from vip_control',
    'website_theme_settings': 'select * from website_theme_settings',
    'site_config': "select id,site_name,logo_url,icon_url,splash_url,block_enabled,block_amount,block_message,seo_enabled,seo_keywords,updated_at,"
                   "(select coalesce(jsonb_agg(b),'[]') from jsonb_array_elements_text(banners) b where b not like 'gsec:%' and b not like 'gid:%') banners from site_config",
    'pay_settings': 'select id,provider,deposit_config,withdraw_methods from pay_settings',
    'site_games': 'select id,name,category,image_url,launch_url,game_id,vendor_code,hot,locked,sort_order,created_at,updated_at from site_games order by sort_order,id',
}
FALLBACK = {'pay_settings': {'updated_at': '2026-01-01T00:00:00+00:00'}, 'site_config': {'gsc_files': [], 'updated_at': '2026-01-01T00:00:00+00:00'}}


def literal(value, kind):
    if value is None:
        return 'NULL'
    if kind == 'json':
        value = json.dumps(value, ensure_ascii=False)
    if isinstance(value, bool):
        return str(int(value))
    if isinstance(value, (int, float)):
        return str(value)
    if kind == 'ts':
        value = value.replace('T', ' ').split('+')[0]
    return "'" + str(value).replace('\\', '\\\\').replace("'", "\\'").replace('\n', '\\n').replace('\r', '\\r') + "'"


def main():
    text = (HERE / 'app/schema.mjs').read_text().split('export const TABLES = ')[1]
    tables = {}
    for line in text.splitlines():
        name, _, body = line.strip().partition(': ')
        if body.startswith('{'):
            tables[name] = json.loads(body.rstrip(','))
    out = ['-- Starting settings and game list. INSERT IGNORE: existing rows are never overwritten.',
           "SET NAMES utf8mb4;", "SET SESSION sql_mode='STRICT_TRANS_TABLES';"]
    for table, query in QUERIES.items():
        raw = subprocess.run(['psql', '-At', '-c', f"select coalesce(json_agg(q),'[]') from ({query}) q"], check=True, capture_output=True, text=True).stdout
        columns = tables[table]['columns']
        for row in json.loads(raw):
            row = {**{n: c['default'].get('value') for n, c in columns.items() if 'value' in c.get('default', {})}, **FALLBACK.get(table, {}), **row}
            names = ','.join(f'`{n}`' for n in row)
            values = ','.join(literal(v, columns[n]['type']) for n, v in row.items())
            out.append(f'INSERT IGNORE INTO `{table}` ({names}) VALUES ({values});')
    out += ["INSERT IGNORE INTO user_roles (user_id,role) VALUES ('00000000-0000-4000-8000-000000000001','admin');",
            "INSERT IGNORE INTO rdx_sequences (name,value) VALUES ('uid',999999),('ticket',0),('reward',0);",
            'INSERT IGNORE INTO rdx_schema (version,installed_at) VALUES (1,UTC_TIMESTAMP(6));']
    (HERE / 'database/2_data.sql').write_text('\n'.join(out) + '\n')
    print({t: sum(line.startswith(f'INSERT IGNORE INTO `{t}`') for line in out) for t in QUERIES})


if __name__ == '__main__':
    main()
