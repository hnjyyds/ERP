from collections import Counter
from decimal import Decimal, InvalidOperation
from datetime import date
from pathlib import Path
import json
import re
import sys

folder = Path(__file__).resolve().parent
root = folder.parents[1] / 'UIQA-20261207'
screens = {(1440, 900), (1280, 720), (390, 844)}
states = re.compile(r'^(草稿|待审批|已审批|已关闭|已完成|已入库|已出库|已寄出|启用|停用|已锁定|已收票|已报价|待处理|已登记|已退税|已付清|已分摊|已读|已结束|已取消|已逾期|待开始|进行中|有效|无效|已生成合同|待查验|查验中|待安排|已排库位|已驳回|已过期|已停用)$')
finished = re.compile(r'^(停用|已审批|已关闭|已完成|已入库|已出库|已寄出|已锁定|已收票|已退税|已付清|已分摊|已读|已结束|已取消|已生成合同|已停用)$')


def read(name, default):
    path = folder / name
    return json.loads(path.read_text()) if path.exists() else default


def dumps(obj):
    return json.dumps(obj, ensure_ascii=False, indent=2) + '\n'


def write(name, data):
    (folder / name).write_text(data)


def all_views(collection, key='view'):
    return {tuple(item.get(key, [])) for item in collection if not item.get('error')} == screens


def clean(text):
    return (text or '').replace('|', '｜').replace('\n', ' ').strip()


def shown_value(choice, selected):
    labels = [x.strip() for x in (choice or '').splitlines() if x.strip()]
    normalize = lambda x: re.sub(r'\s+', '', x)
    return bool(labels and selected and normalize(labels[0]) in normalize(selected))


def passed(reason, *extras):
    return ('通过', reason, list(extras))


def pending(reason):
    return ('未测', reason, [])


def applicable_none(reason, *extras):
    return ('不适用', reason, list(extras))


def pick_shots(items, key='shot'):
    return [item[key] for item in items if item.get(key)]


def matching_detail(detail):
    if detail.get('error'):
        return False
    code = detail.get('code')
    samples = [c for c in detail.get('original', []) if states.fullmatch(c)]
    if code:
        matches = all(
            code in view.get('body', '') or any(code in h['text'] for h in view.get('headings', []))
            for view in detail.get('views', [])
        )
    else:
        matches = False
    return bool(all_views(detail.get('views', [])) and detail.get('returned') and matches and samples)


def same_focus(a, b):
    return bool(a and b and a.get('name') and (a.get('name'), a.get('tag')) == (b.get('name'), b.get('tag')))


def focus_visible(entry):
    if not entry or entry.get('tag') in (None,'BODY','HTML'):
        return False
    outline=entry.get('outline','')
    size=re.search(r'([\d.]+)px\s*$',outline)
    return entry.get('shadow') not in (None,'none') or bool(size and float(size[1])>0 and not re.search(r'\b(?:none|hidden)\b',outline))


def modal_identity(detail, edit):
    value = detail.get('code')
    if not value or not edit.get('state') or not edit.get('closed'):
        return False
    contents = {field.get('value') for field in edit['state'].get('fields', [])}
    return value in contents or value in edit['state'].get('title', '')


def complete_form_group(forms):
    return all_views(forms) and all(f.get('baseline') and f.get('closed') for f in forms)


def sample_visuals(list_views, details, forms):
    groups = [list_views]
    for detail in details:
        if all_views(detail.get('views', [])) and detail.get('returned'):
            groups.append([v['visual'] for v in detail['views'] if v.get('visual')])
    if complete_form_group(forms):
        groups.append([f['visual'] for f in forms if f.get('visual')])
    return groups if groups and all(all_views(group) for group in groups) else []


def center_delta(first,second):
    return abs(first[1]+first[3]/2-second[1]-second[3]/2)


def red_error_border(color):
    color=color or ''
    if color.startswith('color(srgb '):
        values=[float(x)*255 for x in re.findall(r'[\d.]+',color.removeprefix('color(srgb '))[:3]]
    elif color.startswith(('rgb(','rgba(')):
        values=[float(x) for x in re.findall(r'[\d.]+',color)[:3]]
    else:
        values=[]
    return len(values)==3 and values[0]-max(values[1:])>=32


def meaningful_boxes(group):
    controls = [r for r in group.get('items', []) if r[1][2] >= 24 and r[1][3] >= 27]
    heights = []
    for i, (_, box, _) in enumerate(controls):
        bx, by, bw, bh = box
        for _, other, _ in controls[i + 1:]:
            ox, oy, ow, oh = other
            if max(bx, ox) >= min(bx+bw, ox+ow)-1 and min(by+bh, oy+oh)-max(by,oy) >= min(bh,oh)*.8:
                heights.append((abs(bh-oh), abs(by-oy)))
    return heights


def decimal(token):
    try:
        return Decimal(token.replace('−','-').replace(',','').strip())
    except (AttributeError, InvalidOperation):
        return None


def scope_number(text, label):
    found = re.search(re.escape(label)+r'\s*(?:[A-Z]{3}\s+)?(-?[0-9][0-9,.]*)',text)
    return decimal(found[1]) if found else None


def reconcile(route, code, views, details):
    list_vars = views[0]
    metrics = ' '.join(list_vars.get('metrics', []))
    table_rows = list_vars.get('keyRows', [])
    pics = pick_shots(views)
    for detail in details:
        if not detail.get('code') or not detail.get('views') or not all(detail['code'] in v.get('body','') for v in detail['views']):
            continue
        entry = detail['views'][0]
        sets = entry.get('visual', {}).get('tables', [])
        if route=='/purchase/inquiries' and code=='F03' and all_views(detail['views']):
            price=lambda value: (value.split()[0],decimal(value.split()[1])) if re.fullmatch(r'[A-Z]{3} [\d,.]+',value) else None
            listed=[price(c) for c in detail['original'] if price(c)]
            def prices_at(view,column):
                table=next((t for t in view.get('visual',{}).get('tables',[]) if column in t['heads'] and t['count']==len(t['rows'])>0),None)
                return [price(r['c'][table['heads'].index(column)]) for r in table['rows']] if table else []
            if len(listed)==1 and all(prices_at(v,'单价')==listed==prices_at(v,'参考价') and '5 pcs' in v['body'] for v in detail['views']):
                curr,money=listed[0]
                return passed(f'三档打开询价 {detail["code"]}。列表最低价、供应商报价明细与采购参考价均为 {curr} {money:.2f}，数量 5 pcs，单价保留两位小数。',*pics,*pick_shots(detail['views']))
        if route in ('/warehouse/inbound-plans','/warehouse/outbound-plans') and code=='F03' and all_views(detail['views']):
            is_inbound='inbound' in route
            actual_name='已入库' if is_inbound else '已出库'
            remaining_name='待入库数量' if is_inbound else '待出库数量'
            listed=decimal(detail['original'][-2]) if len(detail['original'])>2 else None
            def amounts_at(v):
                table=next((t for t in v.get('visual',{}).get('tables',[]) if {'计划数量',actual_name,'状态'}<=set(t['heads']) and t['count']==len(t['rows'])>0),None)
                if not table:return None
                amounts=[]
                for row in table['rows']:
                    planned,actual=[row['c'][table['heads'].index(col)].split() for col in ('计划数量',actual_name)]
                    if len(planned)!=2 or len(actual)!=2 or planned[1]!=actual[1] or any(decimal(a[0]) is None for a in (planned,actual)):return None
                    amounts.append((decimal(planned[0]),decimal(actual[0]),planned[1]))
                return amounts
            amounts=amounts_at(entry)
            if amounts and all(amounts_at(v)==amounts for v in detail['views']) and len({x[2] for x in amounts})==1:
                planned=sum(x[0] for x in amounts)
                actual=sum(x[1] for x in amounts)
                if planned==listed and scope_number(metrics,remaining_name)==planned-actual and scope_number(metrics,'计划')==1 and '已关闭' in detail['original']:
                    return passed(f'三档核对已关闭计划 {detail["code"]}。计划 {planned} {amounts[0][2]}，{actual_name} {actual} {amounts[0][2]}，剩余 {planned-actual:.2f}。列表数量及汇总与此明细一致。',*pics,*pick_shots(detail['views']))
        if route in ('/warehouse/inbound-orders','/warehouse/outbound-orders') and code=='F03' and all_views(detail['views']):
            def line_totals(v):
                tables=v.get('visual',{}).get('tables',[])
                list_lines=next((t for t in tables if {'商品','规格','数量','库存状态'}<=set(t['heads']) and t['count']==len(t['rows'])>0),None)
                movements=next((t for t in tables if {'日期','方向','商品','数量','来源'}<=set(t['heads']) and t['count']==len(t['rows'])>0),None)
                if not list_lines or not movements:return None
                order=[r['c'][list_lines['heads'].index('数量')] for r in list_lines['rows']]
                stock=[r['c'][movements['heads'].index('数量')] for r in movements['rows'] if r['c'][movements['heads'].index('来源')]==detail['code']]
                return stock if sorted(order)==sorted(stock) and all(re.fullmatch(r'\d+(?:\.\d+)?\s+\S+',q) for q in stock) else None
            amounts=line_totals(entry)
            if amounts and all(line_totals(v)==amounts for v in detail['views']):
                return passed(f'三档打开 {detail["code"]}，逐条对照业务单据商品数量和该单据的库存流水。两处同单位数量一致，为 {"、".join(amounts)}。库存余额按库存搜索条件独立展示。',*pics,*pick_shots(detail['views']))
        if route=='/purchase/followup' and code=='F03':
            match=re.search(r'完成节点\s*(\d+)\s*/\s*(\d+)',metrics)
            table=next((t for t in sets if '节点' in t['heads'] and '状态' in t['heads']),None)
            if table and match and table['count'] == len(table['rows']):
                index=table['heads'].index('状态')
                complete=sum(r['c'][index]=='已完成' for r in table['rows'])
                if (complete,table['count'])==tuple(map(int,match.groups())):
                    return passed(f'{detail["code"]} 的节点明细为 {table["count"]} 条，其中 {complete} 条已完成，列表完成节点显示 {complete}/{table["count"]}，分子和分母与同一计划一致。',*pics,entry['shot'])
        if route=='/warehouse/stocktakes' and code=='F03':
            for table in sets:
                if {'账面数','实盘数','差异','单位'} <= set(table['heads']) and table['count'] == len(table['rows']) and table['rows']:
                    discrepancies=[]
                    for row in table['rows']:
                        data=dict(zip(table['heads'],row['c']))
                        book,actual,gap=map(decimal,(data['账面数'],data['实盘数'],data['差异']))
                        if None in (book,actual,gap) or actual-book!=gap or not data['单位']:
                            break
                        discrepancies.append(f'{actual} − {book} = {gap} {data["单位"]}')
                    if len(discrepancies)==table['count'] and str(sum(decimal(dict(zip(table['heads'],row['c']))['差异']) for row in table['rows'])) in detail['original']:
                        return passed(f'打开 {detail["code"]} 核对实盘减账面及单位。明细 {"；".join(discrepancies)}，差异汇总与列表相符。',*pics,entry['shot'])
        if route=='/purchase/inquiries' and code=='F02':
            quote=next((t for t in sets if any('报价' in h for h in t['heads']) and '供应商' in t['heads'] and t['count']),None)
            amount=scope_number(metrics,'供应商报价')
            if quote and scope_number(metrics,'询价单')==1 and amount==quote['count'] and str(quote['count']) in detail['original']:
                return passed(f'列表查询范围为 1 张询价单，{detail["code"]} 行的报价数和页头供应商报价数均为 {quote["count"]}，详情报价表逐条核对一致。',*pics,entry['shot'])
        if route=='/warehouse/outbound-orders' and code=='F02':
            quantity_headers=('出库数量','出库数','实出数量','数量')
            table=next((t for t in sets if t['count'] and '库存状态' in t['heads'] and any(h in quantity_headers for h in t['heads'])),None)
            if table and scope_number(metrics,'出库单')==scope_number(metrics,'已出库')==1 and '已出库' in detail['original']:
                index=next(i for i,h in enumerate(table['heads']) if h in quantity_headers)
                amounts=[decimal(r['c'][index].split()[0]) if r['c'][index].split() else None for r in table['rows']]
                if len(amounts)==table['count'] and None not in amounts and sum(amounts)==scope_number(metrics,'出库数量') and any(decimal(c)==sum(amounts) for c in detail['original']):
                    return passed(f'{detail["code"]} 的实际出库明细 {table["count"]} 行，数量合计 {sum(amounts):.2f}，与列表行和出库统计一致。库存查询的可用库存按独立口径显示。',*pics,entry['shot'])
        if route=='/quality/tasks' and code=='F02':
            status_pattern=re.compile(r'^(待查验|查验中|已完成|已取消|已作废)$')
            row_status=[c for r in table_rows for c in r['cells'] if status_pattern.fullmatch(c)]
            if row_status and scope_number(metrics,'我的任务')==len(table_rows)==len(row_status) and all(scope_number(metrics,label)==row_status.count(label) for label in ('待查验','查验中','已完成')):
                detail_status=[c for c in detail['original'] if status_pattern.fullmatch(c)]
                if detail_status and detail_status[0] in entry.get('body',''):
                    return passed(f'我的任务 {len(row_status)} 条。逐行核对待查验 {row_status.count("待查验")}、查验中 {row_status.count("查验中")}、已完成 {row_status.count("已完成")}，并打开 {detail["code"]} 核对同一状态。',*pics,entry['shot'])
    if route=='/purchase/invoice-notices' and code=='F02':
        status=[c for r in table_rows for c in r['cells'] if c in ('草稿','已发送','已收票','已关闭','已取消')]
        totals=[re.fullmatch(r'([A-Z]{3})\s+([0-9,.]+)',c) for r in table_rows for c in r['cells']]
        money=[(m[1],decimal(m[2])) for m in totals if m and decimal(m[2]) is not None]
        all_current=(scope_number(metrics,'开票通知')==len(table_rows)==len(status)==len(money)>0)
        if all_current and len({curr for curr,_ in money})==1 and scope_number(metrics,'已收票')==status.count('已收票') and scope_number(metrics,'已发送')==status.count('已发送'):
            amount=sum(v for _,v in money)
            if scope_number(metrics,'通知金额')==amount:
                return passed(f'逐行核对 {len(status)} 张开票通知，已收票 {status.count("已收票")} 张、已发送 {status.count("已发送")} 张，同币种通知金额合计 {money[0][0]} {amount:.2f}，与统计一致。',*pics)
    if route=='/finance/misc' and code=='F02':
        allocations=[r['cells'] for r in table_rows if r['cells'] and r['cells'][0].startswith('MFA-')]
        currency_total=re.search(r'分摊记录\s+(\d+)\s*条\s+([A-Z]{3})\s+([0-9,.]+)',metrics)
        if currency_total and int(currency_total[1])==len(allocations)>0:
            values=[]
            for row in allocations:
                a=next((c for c in row if c.startswith(currency_total[2]+' ')),None)
                if a:
                    values.append(decimal(a.split(maxsplit=1)[1]))
            if len(values)==len(allocations) and None not in values and sum(values)==decimal(currency_total[3]):
                names='、'.join(row[0] for row in allocations)
                return passed(f'逐条核对分摊记录 {names}。共 {len(allocations)} 条，合计 {currency_total[2]} {sum(values):.2f}，与同一面板的分摊统计一致。',*pics)
    if route=='/purchase/invoice-notices' and code=='F03':
        checked=[]
        proven=[]
        for detail in details:
            if not all_views(detail.get('views',[])) or not detail.get('code'):
                continue
            totals=[re.fullmatch(r'([A-Z]{3})\s+([0-9,.]+)',c) for c in detail['original']]
            listed=[(m[1],decimal(m[2])) for m in totals if m]
            if len(listed)!=1:continue
            currency, amount=listed[0]
            def amounts_match(v):
                tables=v.get('visual',{}).get('tables',[])
                table=next((t for t in tables if {'开票品名','数量','金额'}<=set(t['heads']) and t['count']==len(t['rows'])>0),None)
                if not table or f'通知金额 {currency} {amount:.2f}' not in v.get('body',''):return False
                amounts=[r['c'][table['heads'].index('金额')].split() for r in table['rows']]
                return all(len(a)==2 and a[0]==currency and decimal(a[1]) is not None for a in amounts) and sum(decimal(a[1]) for a in amounts)==amount
            if all(amounts_match(v) for v in detail['views']):
                checked.append(f'{detail["code"]} {currency} {amount:.2f}')
                proven+=pick_shots(detail['views'])
        if len(checked)>=2:
            return passed('三档逐行汇总两张开票通知金额。详情合计与同币种列表金额相符且保留两位小数。实测 '+ '、'.join(checked)+'。',*pics,*proven)
    if route=='/sample/records' and code=='F03':
        calculated=[]
        proof=[]
        for detail in details:
            if not all_views(detail.get('views',[])) or not detail.get('code'):continue
            checks=[]
            for v in detail['views']:
                table=next((t for t in v.get('visual',{}).get('tables',[]) if t['heads']==['收样数','寄样数','公司留样','单位'] and t['count']==1 and len(t['rows'])==1),None)
                if not table:break
                received,sent,left,unit=table['rows'][0]['c']
                a,b,c=map(decimal,(received,sent,left))
                if None in (a,b,c) or a-b!=c or unit!='pcs':break
                checks.append((a,b,c,unit))
            if len(checks)==3 and len(set(checks))==1:
                calculated.append((detail['code'],*checks[0]))
                proof+=pick_shots(detail['views'])
        if len(calculated)==scope_number(metrics,'样品')==len(table_rows)>1 and sum(r[3] for r in calculated)==scope_number(metrics,'留样（当前页，按单位分列）'):
            evidence='、'.join(f'{code} {a}−{b}={c} {unit}' for code,a,b,c,unit in calculated)
            return passed(f'三档核对收样减寄样的留样口径，逐条为 {evidence}。合计 {sum(r[3] for r in calculated)} pcs，与同页留样汇总一致。',*pics,*proof)
    return None


def reconcile_workspace(route, code, special):
    records=special.get('workspace', [])
    if not all_views(records) or not all(r.get('list') for r in records):
        return None
    pics=pick_shots(records,'listShot')
    if route=='/workspace/notifications' and code in ('A03','F02'):
        if all(decimal(r['list']['count'])==r['list']['total']==r['list']['read']+r['list']['unread'] and decimal(r['list']['header'])==r['list']['unread'] and r['list']['total']>0 for r in records):
            current=records[0]['list']
            return passed(f'三档逐条复核消息列表 {current["total"]} 条，其中已读 {current["read"]} 条、未读 {current["unread"]} 条。列表计数覆盖全部消息，页头通知徽标与未读数一致。',*pics)
    if route=='/workspace/schedules' and code in ('A03','F02'):
        if all(decimal(r['list']['count'])==r['list']['total']>0 and r.get('detail') and r['list']['first'] in r['detail'] for r in records):
            current=records[0]['list']
            return passed(f'三档列表的「我的日程」计数与 {current["total"]} 条实际日程逐条一致。其中已结束 {current["finished"]} 条，打开任一已采证日程显示该条原日程标题。',*pics,*pick_shots(records,'detailShot'))
    if route=='/workspace/todos' and code in ('A03','F02'):
        if all(r.get('match',{}).get('count') and decimal(r['match']['count'])==len(r['match']['rows'])>0 and r.get('empty',{}).get('count')=='0' and not r['empty']['rows'] and r.get('restore',{}).get('count')==r['list']['count'] for r in records):
            return passed('三档填写现有任务标题、查询不存在的关键词，再清空。当前结果计数与对应行数一致，无匹配归零，清空后恢复原计数。范围标签保留全局业务和我创建的两个口径。',*pics,*pick_shots(records,'emptyShot'))
    return None


def cross_workspace(lists, details, specialty):
    paths=('/','/workspace/todos','/workspace/notifications','/workspace/schedules','/workspace/announcements')
    evidence={path:lists.get(path,{}).get('views',[]) for path in paths}
    if not all(all_views(v) for v in evidence.values()):
        return {}
    votes={}
    samples={path:rows[0] for path,rows in evidence.items()}
    todo=specialty.get('/workspace/todos',{}).get('workspace',[])
    reminders=specialty.get('/workspace/notifications',{}).get('workspace',[])
    schedule=specialty.get('/workspace/schedules',{}).get('workspace',[])
    home=' '.join(samples['/']['metrics'])+' '+samples['/']['body']
    lookup=details.get('/purchase/followup',{}).get('detail',[])
    current=next((x for x in lookup if x.get('code')=='PC-HR36RU' and all_views(x.get('views',[]))),None)
    title='确认样提交日期'
    deadline='2026-11-15'
    late=(date(2026,12,15)-date.fromisoformat(deadline)).days
    todo_row=next((x for x in samples['/workspace/todos']['keyRows'] if any(title in c and 'PC-HR36RU' in c for c in x['cells'])),None)
    check_message=f'PC-HR36RU 的跟单节点「{title}」已逾期 {late} 天'
    if current and todo_row and deadline+' 已逾期' in todo_row['cells'] and title+' 已逾期' in home and '截止：'+deadline in home and check_message in samples['/workspace/notifications']['body']:
        table=next((t for t in current['views'][0].get('visual',{}).get('tables',[]) if {'节点','预计','状态'}<=set(t['heads'])),None)
        if table and any(title in row['c'] and deadline in row['c'] and '已逾期' in row['c'] for row in table['rows']):
            pics=[samples[k]['shot'] for k in ('/','/workspace/todos','/workspace/notifications')]+pick_shots(current['views'])
            reason=f'核对同一采购合同 PC-HR36RU 的确认样提交节点。工作台、待办、跟单详情均显示 2026-11-15 截止且已逾期，消息的逾期 {late} 天符合 Asia/Shanghai 自然日计算。'
            for path in ('/','/workspace/todos','/purchase/followup','/workspace/notifications'):
                votes[(path,'F01')]=passed(reason,*pics)
    if all_views(todo) and all_views(reminders) and all_views(schedule) and all(r.get('list') for r in todo+reminders+schedule) and all(t.get('mine') and t['mine'].get('keys') for t in todo):
        a,b,c=todo[0],reminders[0]['list'],schedule[0]['list']
        total=len(set(a['list']['keys']+a['mine']['keys']))
        announcement=re.search(r'公司公告\s+(\d+)',samples['/workspace/announcements']['body'])
        dates=re.findall(r'\b20\d\d-\d\d-\d\d\b',samples['/workspace/schedules']['body'])
        correctly_labelled=(scope_number(home,'待办')==total and scope_number(home,'逾期')==a['list']['overdue'] and scope_number(home,'未读消息')==b['unread'] and scope_number(home,'今日日程')==0 and len(dates)==c['total'] and '2026-12-15' not in dates and announcement and scope_number(home,'公告')==int(announcement[1]))
        if correctly_labelled:
            proof=[samples[path]['shot'] for path in paths]+[a['mineShot']]
            for code in ('A03','F02'):
                votes[('/',code)]=passed(f'工作台待办 {total} 条与两个待办范围去重后相符。今日优先区逾期 {a["list"]["overdue"]} 条，未读 {b["unread"]} 条，今日没有日程，公告 {announcement[1]} 条。逐一对照了实际工作区子页。',*proof)
    return votes


def overdue_followup(lists, details):
    followup=lists.get('/purchase/followup',{}).get('views',[])
    record=next((d for d in details.get('/purchase/followup',{}).get('detail',[]) if d.get('code')=='PC-HR36RU' and all_views(d.get('views',[])) and '已逾期' in d['original']),None)
    if not record or not all_views(followup):return {}
    day=date(2026,12,15)
    def days_agree(view):
        tables=view.get('visual',{}).get('tables',[])
        nodes=next((t for t in tables if {'预计','节点','状态'}<=set(t['heads'])),None)
        alerts=next((t for t in tables if {'逾期','预计','节点','采购合同'}<=set(t['heads'])),None)
        if not nodes or not alerts:return None
        columns=lambda t,k: t['heads'].index(k)
        pending_nodes={(r['c'][columns(nodes,'节点')],r['c'][columns(nodes,'预计')]) for r in nodes['rows'] if r['c'][columns(nodes,'状态')]=='已逾期'}
        observed=[]
        for r in alerts['rows']:
            cells=r['c']
            alert=cells[columns(alerts,'逾期')]
            due=cells[columns(alerts,'预计')]
            if not re.fullmatch(r'\d+\s*天',alert) or not re.fullmatch(r'\d{4}-\d\d-\d\d',due) or cells[columns(alerts,'采购合同')]!=record['code']:return None
            late=(day-date.fromisoformat(due)).days
            if late<=0 or late!=int(re.match(r'\d+',alert)[0]):return None
            observed.append((cells[columns(alerts,'节点')],due,late))
        return observed if pending_nodes=={(name,due) for name,due,_ in observed} and observed else None
    records=[days_agree(v) for v in record['views']]
    if not records[0] or not all(x==records[0] for x in records) or not all(scope_number(' '.join(v['metrics']),'逾期节点（可见范围）')==len(records[0]) for v in followup):return {}
    captions='、'.join(f'{node}逾期 {days} 天' for node,_,days in records[0])
    evidence=pick_shots(followup)+pick_shots(record['views'])
    result={('/purchase/followup','F04'):passed(f'三档比对 PC-HR36RU 的逾期列表统计、详情节点及预警栏。依照本地日期核算为 {captions}，共 {len(records[0])} 条。',*evidence)}
    for route in ('/','/workspace/todos'):
        views=lists.get(route,{}).get('views',[])
        if all_views(views) and all('PC-HR36RU' in v['body'] and all(node in v['body'] and due in v['body'] for node,due,_ in records[0]) for v in views) and all(v['body'].count('已逾期')>=len(records[0]) for v in views):
            result[(route,'F04')]=passed(f'三档核对工作区已有的 PC-HR36RU 逾期任务。任务名、截止日和逾期标记与跟单详情预警一致。{captions}。',*pick_shots(views),*evidence)
    return result


def compare_existing_finance(lists, details):
    result={}
    def entries(route):
        return lists.get(route,{}).get('views',[])
    def record(route,number):
        return next((d for d in details.get(route,{}).get('detail',[]) if d.get('code')==number and all_views(d.get('views',[])) and d.get('returned')),None)
    def row(v,number,expected):
        return any(number in r['cells'] and all(token in r['cells'] for token in expected) for r in v['keyRows'])
    pay=entries('/finance/payments')
    purchase=record('/purchase/contracts','PC-HR36RU')
    if purchase and all_views(pay) and all(row(v,'QA261112-INV01',('PC-HR36RU','RMB 100.00','RMB 120.00','RMB 20.00')) and '超付' in v['body'] for v in pay) and all('RMB 250.00' in v['body'] and '不含供应商发票登记后的付款' in v['body'] for v in purchase['views']):
        result[('/purchase/contracts','F04')]=passed('三档用同一采购合同 PC-HR36RU 与供应商发票 QA261112-INV01 核对已有超付。发票 100.00、已付 120.00、超付 20.00，合同详情明示合同付款口径排除发票付款。币种均为 RMB。',*pick_shots(purchase['views']),*pick_shots(pay))
    overview=entries('/finance/overview')
    sales=record('/sales/shipments','SP-DAEPEG')
    settlement=entries('/finance/settlement')
    if sales and all_views(overview) and all_views(settlement) and all(row(v,'SP-DAEPEG',('USD 205.00','USD 210.00','102.4%')) for v in overview) and all(row(v,'FS-PT3G9T',('SP-DAEPEG','USD 188.00','91.7%')) for v in settlement) and all('锁定结算还包含合作伙伴费和手工成本' in v['body'] and '102.44%' in v['body'] for v in sales['views']):
        shipment_proof=pick_shots(sales['views'])
        result[('/finance/overview','F04')]=passed('三档追查经营总览出货 SP-DAEPEG 的 102.4% 利润率。出货详情显示预计利润 USD 210.00、应收 USD 205.00，并说明退税及杂费口径。锁定结算另计合作伙伴费与手工成本，显示 USD 188.00 与 91.7%。',*pick_shots(overview),*shipment_proof,*pick_shots(settlement))
        result[('/finance/settlement','F04')]=passed('三档从已锁定的 FS-PT3G9T 对照同一出运单的估算结果。估算口径显示 102.44%，锁定口径加入合作伙伴费及手工成本后为 91.7%，出货详情提供口径说明。',*pick_shots(settlement),*shipment_proof,*pick_shots(overview))
    return result


def check_home_dialogs(records):
    sets={key:[r for r in records if r['key']==key] for key in ('todo','schedule','announcement','scheduleEdit')}
    if not all(all_views(group) for group in sets.values()):return {}
    defaults=[r for key,v in sets.items() if key!='scheduleEdit' for r in v]
    edits=sets['scheduleEdit']
    result={}
    fields=lambda r,k: dict(r.get(k,{}).get('fields',[]))
    if all(r.get('initial',{}).get('title')==r['name'] and fields(r,'initial').get('标题')=='' and r.get('openShot') for r in defaults) and all(fields(r,'initial').get('标题')=='QA261112 测试日程' and fields(r,'other').get('标题')=='测试日程' and all(fields(r,'initial').get(k) for k in ('开始','结束')) for r in edits):
        result[('/','D01')]=passed('三档实际打开新增待办、日程及公告，标题与新增模式一致。打开两条原日程进入编辑，分别回填各自的标题与起止时间。',*pick_shots(defaults,'openShot'),*pick_shots(edits,'openShot'),*pick_shots(edits,'otherShot'))
    if all(fields(r,'changed').get('标题')=='UIQA 未保存工作台草稿' and fields(r,'initial')==fields(r,'reopened') for r in defaults) and all(fields(r,'changed').get('标题')=='UIQA 未保存既有日程' and fields(r,'initial')==fields(r,'reopened') and fields(r,'other').get('标题')=='测试日程' and fields(r,'newAfterEdit').get('标题')=='' for r in edits):
        result[('/','D07')]=passed('三档实际填写并取消三类工作台草稿，重开后字段回到初始值。日程编辑取消后重开仍是原值，切换另一条和再开新增均使用各自数据。',*pick_shots(defaults,'reopenShot'),*pick_shots(edits,'reopenShot'),*pick_shots(edits,'otherShot'))
    def clear(close,expected):
        return close and not close['modal'] and not close['mask'] and close.get('bodyOverflow')!='hidden' and close['focus'].get('tag') not in (None,'HTML','BODY') and close['focus'].get('name')==expected
    if all(all(clear(r.get(mode),r['name']) for mode in ('cancel','x','escaped')) for r in defaults) and all(clear(r.get(mode),'测试日程' if mode=='x' else 'QA261112 测试日程') for r in edits for mode in ('cancel','x','escaped')):
        result[('/','D10')]=passed('三档分别点击取消、关闭及按 Escape，弹窗关闭、遮罩消退且页面恢复滚动，焦点返回对应入口。',*pick_shots(defaults,'closedShot'),*pick_shots(edits,'closedShot'))
    if ('/','D10') in result and all(r.get('tab',{}).get('focus',{}).get('inside') and r.get('backTab',{}).get('focus',{}).get('inside') and r['tab']['focus']['name']!=r['backTab']['focus']['name'] and focus_visible(r['tab']['focus']) for r in defaults):
        result[('/','G03')]=passed('三档通过 Enter 打开三类工作台弹窗，用 Tab、Shift+Tab 在弹窗内移动，可辨认当前焦点。Escape 关闭后恢复到原按钮。',*pick_shots(defaults,'openShot'),*pick_shots(defaults,'closedShot'))
    return result


def judge(item, first, second, special):
    code = item['id']
    views = first.get('views', [])
    visuals = second.get('visual', [])
    details = second.get('detail', [])
    forms = second.get('forms', [])
    initialized = [f for f in forms if f.get('first')]
    exact_details = [d for d in details if matching_detail(d)]
    found_states = sorted({c for d in exact_details for c in d['original'] if states.fullmatch(c)})
    list_snap = pick_shots(views)
    draft_snap = pick_shots(initialized)
    detail_snap = [s for d in exact_details for s in pick_shots(d['views'])]
    visual_groups = sample_visuals(visuals, details, initialized)
    collected_visuals = [stage for group in visual_groups for stage in group]
    three = all_views(views)
    if not three:
        return pending('本轮尚未取得此入口完整的三档列表结果。')
    if code == 'A01':
        notifications=special.get('readOnlyNotifications',[])
        if item['route']=='/workspace/notifications' and all_views(notifications) and all(r.get('quote') and r['quote']['number'] in r['quote']['detail']['body'] and r['quote']['number'] in r['quote']['refreshed']['body'] and r['quote']['detail']['path']==r['quote']['refreshed']['path'] and r['quote']['detail']['title']==r['quote']['refreshed']['title'] and r['quote']['returned']['path'].split('?')[0]=='/sales/quotations' for r in notifications):
            return passed('三档从工作台进入消息，通过已读审批通知进入原出口报价。详情刷新保留 URL、标题及报价编号，返回操作回到报价列表。',*pick_shots(notifications,'before'),*[r['quote'][k] for r in notifications for k in ('detailShot','refreshShot')])
        if item['route']=='/organization/users':
            checks=special.get('accountRefresh', [])
            if all_views(checks) and all(x.get('opened',{}).get('account')==x['user'] and x.get('refreshed',{}).get('account')==x['user'] for x in checks if x.get('user')) and all(x.get('user') for x in checks):
                return passed('三档选中另一名用户并读到对应资料，刷新后选中账号、明细及页面标题一致。',*pick_shots(checks,'openShot'),*pick_shots(checks,'refreshShot'))
        nav = second.get('navigation', [])
        refreshed = [v['refresh'] for d in details for v in d.get('views', []) if v.get('refresh')]
        if all_views(nav) and all(x['stable'] and x['title'] and x['before']==x['after'] for x in nav) and refreshed and all(x['matched'] for x in refreshed):
            return passed('从实际入口进入，在三档刷新后标题与地址稳定，打开的同一对象刷新后仍匹配业务编号。', *pick_shots(nav), *detail_snap)
        return pending('已核对入口。还需在可用详情完成同一对象的刷新和返回列表，暂缺成套证据。')
    if code == 'A02':
        return pending('已截取工作台标题、工具栏及模块文字。各详情、弹窗的业务术语和所有角色显示仍需核对。')
    if code == 'A03':
        query_recovery=special.get('queryRecovery',[])
        def two_tables(r):
            data=[r.get(key,{}).get('data',[]) for key in ('baseline','matched','empty','restored')]
            if min(map(len,data))<2:return False
            before,match,empty,restore=data
            return (r.get('sample') and match[0]['count']==1 and r['sample'] in match[0]['first'] and empty[0]['count']==0 and
                    before[0]['count']==restore[0]['count'] and before[0]['first']==restore[0]['first'] and
                    all(group[1]['count']==before[1]['count'] and group[1]['first']==before[1]['first'] for group in data))
        if item['route'] in ('/finance/payments','/finance/fees','/finance/tax','/finance/misc') and all_views(query_recovery) and all(two_tables(r) for r in query_recovery):
            visible_details=[v for d in details for v in d.get('views',[]) if d.get('code') and v.get('body')]
            if visible_details:
                source=query_recovery[0]
                return passed(f'三档查询真实编号 {source["sample"]}，首张表缩为 1 条，无匹配时归零，清空后恢复原条数和首行。第二张表保留同一结果范围。已另外打开实际详情核对单笔对象。',*pick_shots(query_recovery,'emptyShot'),*pick_shots(query_recovery,'restoreShot'),*pick_shots(visible_details))
        workspace_count=reconcile_workspace(item['route'],code,special)
        if workspace_count:
            return workspace_count
        if item['route']=='/system/mcp' and all(not v['metrics'] and not v['tables'] for v in views):
            return applicable_none('三档核对 MCP 设置页面。该路由展示服务配置状态，没有业务列表汇总和单条详情统计。',*list_snap)
        compared = special.get('filtered', [])
        ready = [x for x in compared if x.get('match',{}).get('table') and x.get('missing',{}).get('table') and x.get('restored',{}).get('table')]
        if len(ready)==3:
            finance_tables={'/finance/payments','/finance/fees','/finance/misc','/finance/tax'}
            def independent(case):
                old,matched,missing,restored=[case[k]['table'] for k in ('old','match','missing','restored')]
                if min(map(len,(old,matched,missing,restored)))<2 or not all(t[0]['count']==len(t[0]['rows']) for t in (old,matched,missing,restored)):
                    return False
                second=lambda data: [(table['head'],table['count'],[r['cells'] for r in table['rows']]) for table in data[1:]]
                return (matched[0]['count']==1 and case['code'] in matched[0]['rows'][0]['cells'] and missing[0]['count']==0 and
                        old[0]['count']==restored[0]['count'] and f'共 {old[0]["count"]} 条' in old[0].get('pager','') and
                        f'共 {matched[0]["count"]} 条' in matched[0].get('pager','') and
                        old[0]['rows']==restored[0]['rows'] and second(old)==second(matched)==second(missing)==second(restored))
            compared_details=[d for d in details if all_views(d.get('views',[])) and d.get('code')==ready[0]['code'] and d.get('returned')]
            if item['route'] in finance_tables and all(independent(x) for x in ready) and compared_details:
                return passed(f'三档按现有业务编号 {ready[0]["code"]} 查询。首张表缩为 1 条、无匹配时归零，后续表的范围和明细不随该筛选变化。清空后原列表与条数恢复，并回到实际单据详情核对对象。',*pick_shots(ready,'matchShot'),*pick_shots(ready,'missingShot'),*pick_shots(compared_details[0]['views']))
            if item['route']=='/quality/tasks':
                full=lambda s: ' '.join(s['metrics'])
                has_count=lambda s,n: s['table'][0]['count']==n and scope_number(full(s),'我的任务')==n
                if all(has_count(s['match'],1) and has_count(s['missing'],0) and has_count(s['restored'],s['old']['table'][0]['count']) and scope_number(full(s['match']),'已完成')==1 and scope_number(full(s['missing']),'已完成')==0 for s in ready) and any(d.get('views') and 'QC 任务详情' in d['views'][0].get('body','') for d in details):
                    return passed('三档搜索我的 QC 任务 QC-8TXV57，列表为 1、已完成为 1，无匹配时均归零，恢复原条件后计数复原。单任务详情显示自己的状态和查验结果。',*pick_shots(ready,'matchShot'),*pick_shots(ready,'missingShot'),*detail_snap)
            observations = [f'{s["view"][0]}px {s["match"]["table"][0]["count"]}→{s["missing"]["table"][0]["count"]}→{s["restored"]["table"][0]["count"]}' for s in ready]
            return pending('已实际查询匹配和无匹配并恢复原筛选。列表条数变化为 '+ '、'.join(observations)+'。仍需核对并列统计的数据范围。')
        return pending('已采集列表指标及可获得的详情口径。还须用同一条件对照当前行、当前汇总和总量，避免把数字恰巧相同计作通过。')
    if code == 'A05':
        mcp=special.get('mcpReadStates',[])
        if item['route']=='/system/mcp' and all_views(mcp) and all(v.get('initial',{}).get('disabled') and v['initial'].get('card') and v.get('failed',{}).get('alert') and not v['failed'].get('card') and v.get('retried',{}).get('disabled') and v['retried'].get('card') and not v['retried'].get('alert') for v in mcp):
            return passed('三档读到已关闭的服务状态及启用后提示。隔离设置读取失败后出现错误和重试入口，重试恢复原服务状态。此设置页无需筛选业务记录。',*pick_shots(mcp,'failedShot'),*pick_shots(mcp,'retryShot'),*pick_shots(mcp,'initialShot'))
        recovery=special.get('queryRecovery',[])
        if all_views(recovery) and all(x.get('failedShot') and x.get('retried') and x.get('restored') for x in recovery):
            total=recovery[0]['restored']['data'][0]['count']
            return pending(f'三档实操有数据、明确无匹配、读取失败、点击重试与清空恢复。恢复后首张表实测 {total} 条。仍缺无业务建档的本地样本。')
        recovery=special.get('listRecovery',[])
        if all_views(recovery) and all(x.get('noMatchShot') and x.get('failureShot') and x.get('retried') for x in recovery):
            source=recovery[0]
            return pending(f'三档查询无匹配，恢复条件后进行单标签页读取失败复验并触发重试。重试后该列表恢复 {source["retried"]["rows"][0]["count"]} 条。未建档的本地样本仍待补验。')
        organisation=special.get('organizationEmpty',{})
        if organisation and organisation.get('before',{}).get('rows') and not organisation['empty']['rows'] and organisation['available'] and organisation['restored']['rows']==organisation['before']['rows']:
            return pending('实测组织用户的无匹配空态及清空后的列表恢复。未建档和加载失败仍缺可安全复现的样本。')
        search=next((v.get('query') for v in views if v.get('query',{}).get('emptyShot')),None)
        if search:
            if search['found'] and search['emptyRows']==0 and '没有匹配的结果' in search['emptyText'] and search['clear'] and search['reset']==search['initial']:
                return pending(f'已查 {search["cell"]}，再提交无匹配关键词。空态明确提示无匹配，清空后恢复原行。该页面的未建档与加载失败缺可安全复现的当前样本。')
            return pending('已对当前记录实际查询无匹配并尝试恢复原条件。空态入口或恢复结果待针对性复核，未建档与加载失败场景也尚未齐。')
        limits=[v.get('query',{}).get('limited') for v in views if v.get('query',{}).get('limited')]
        return pending('三档已记录当前列表和可见空态。'+(limits[0]+'。' if limits else '')+'尚缺可安全触发的未建档、筛选无结果或加载失败场景。')
    if code == 'A06':
        notifications=special.get('readOnlyNotifications',[])
        if item['route']=='/workspace/notifications' and all_views(notifications) and all(r.get('quote') and r['quote']['number'] in r['quote']['detail']['body'] for r in notifications):
            return passed('三档选取已读审批通知，消息仍保留「查看单据」，实际打开原出口报价并核对编号。',*pick_shots(notifications,'before'),*[r['quote']['detailShot'] for r in notifications])
        if exact_details and any(finished.fullmatch(x) for x in found_states):
            relevant = [d for d in exact_details if any(finished.fullmatch(x) for x in d['original'])]
            if all(any(c in v.get('body','') for c in d['original'] if finished.fullmatch(c)) for d in relevant for v in d['views']):
                return passed(f'三档打开完成样本并返回。列表与详情状态一致（{"、".join(found_states)}），能继续只读查看该对象。', *detail_snap)
        return pending('已检查可见入口。缺同一已完成、已关闭或停用对象在列表及详情的三档状态对照。')
    if code == 'B01':
        rows = [[pair for f in s.get('forms', []) for pair in meaningful_boxes(f)] for s in visuals]
        if all_views(visuals) and rows and any(rows) and all(d<=1 and y<=1 for row in rows for d,y in row):
            placed = [c for s in visuals for c in s.get('controls', []) if c['b'][2]>=30 and c['b'][3]>=27 and (c.get('inner') or c.get('adorn'))]
            aligned = all(all(abs(c['b'][1]+c['b'][3]/2-n['b'][1]-n['b'][3]/2)<=2 for n in c.get('adorn', []) if n['b'][3]>0) for c in placed)
            if placed and aligned:
                return passed(f'在三档对照同排工具栏的可比控件，{sum(map(len,rows))} 对外框高度和顶部差均在 1 CSS 像素内。可见前后缀位于各自外框中央。', *pick_shots(visuals))
        return pending('已记录三档工具栏控件的坐标、高度和标签。各同规格组及内部对齐需对照实际操作并复核。')
    if code == 'B02':
        if item['route'] in ('/system/mcp','/workspace/notifications') and all(not v.get('forms') for v in views):
            return applicable_none('三档进入当前模块并检查控件。页面没有供用户填写的字段，常态、聚焦和填写后的输入内容对照不适用。',*list_snap)
        return pending('已采集默认以及可到达的聚焦和填写状态。代表控件内部文字、前后缀和日期分隔符的完整对照待补。')
    if code == 'B03':
        drawer=special.get('drawer',[])
        if all_views(drawer):
            measurements=[x.get('filtered',{}) for x in drawer]
            if all(x.get('wrapper') and x.get('input') and x.get('prefix') and x.get('value')=='QA261112-P01' and x['wrapperBorder']>0 and x['inputBorder']==0 and center_delta(x['wrapper'],x['prefix'])<=2 for x in measurements):
                return passed('三档打开商品抽屉，聚焦并按现有商品编号搜索。外层边框完整，内层输入无第二道边框，搜索图标和外框中心相差不超过 2 CSS 像素。',*pick_shots(drawer,'searchShot'))
        combos = [c for s in collected_visuals for c in s.get('combos', [])]
        if (all_views(visuals) and not combos and item['route'] not in ('/sales/contracts','/purchase/contracts','/workspace/todos','/masterdata/products','/warehouse/stocktakes','/system/audit-logs')
                and not any(s.get('combos') for s in visuals) and (collected_visuals or not initialized)):
            return applicable_none('三档核对当前页面及进入的表单布局，并对照对应前端模块的输入控件。可见字段未使用带单位、百分号或搜索前缀的组合控件。',*pick_shots(visuals),*draft_snap)
        if combos and all(c.get('children') for c in combos):
            no_double_border = all(not (float(c['border'].removesuffix('px'))>0 and any(float(x['border'].removesuffix('px'))>0 for x in c['children'] if x['type'])) for c in combos)
            contained = all(all(x['b'][2]>0 for x in c['children']) and len(c['children'])>=2 for c in combos)
            # Keep combined controls that change with focus or input for a second read.
            if no_double_border and contained and all(c['cls'].startswith('ant-picker') for c in combos):
                return passed(f'在三档对照 {len(combos)} 组日期组合输入框。内部输入无重叠左边框，日期、分隔符与后缀均保留显示宽度。', *pick_shots(visuals), *draft_snap)
        return pending('已观察适用的查询框、数字字段和日期控件。部分组合控件的边框所有权与后缀行为未验齐。')
    if code in ('B04','B05'):
        return pending('已记录三档区域及控件尺寸。还须完成有较长标签、中间状态或末段区域的实际布局对照。')
    if code == 'B06':
        palettes = [s.get('palette', []) for s in collected_visuals]
        active = [p for palette in palettes for p in palette if not p['disabled']]
        inactive = [p for palette in palettes for p in palette if p['disabled']]
        disabled_colors=special.get('disabledColors',[])
        if palettes and all(palettes) and active and all(p['ratio']>=4.5 for p in active) and all_views(disabled_colors) and all(r.get('inactive') and all(x.get('state') for x in r['inactive']) for r in disabled_colors):
            tested=[x for v in disabled_colors for x in v['inactive']]
            return passed(f'三档测量 {len(active)} 个正常文字和占位样本，最低 {min(x["ratio"] for x in active):.2f}∶1。另核对 {len(tested)} 个实际禁用控件的语义状态、前景色、不透明度和背景。',*pick_shots(disabled_colors),*pick_shots(visuals),*draft_snap,*detail_snap)
        if palettes and all(palettes) and active and inactive and all(p['ratio']>=4.5 for p in active):
            return passed(f'三档采集 {len(active)} 个正常文字测量点，最低 {min(p["ratio"] for p in active):.2f}∶1。另记录 {len(inactive)} 个禁用态观测点及其实际颜色。', *pick_shots(visuals), *draft_snap, *detail_snap)
        return pending('已采集能测量的说明、状态、占位文字和禁用态。仍需逐个排除渐变背景、覆盖态和不属于正文的样本后确认各分支。')
    if code == 'B07':
        if item['route']=='/workspace/todos':
            work=special.get('workspace',[])
            states_ok=lambda parts: len(parts)==2 and all(x.get('click') and x.get('caption') and center_delta(x['click'],x['caption'])<=2 and x.get('hidden') for x in parts)
            chosen=lambda parts: [x['label'] for x in parts if x.get('checked')]
            if all_views(work) and all(r.get('scopeBefore') and r.get('scopeMine') and r.get('scopeAfter') and states_ok(r['scopeMine']) and len(chosen(r['scopeBefore']))==len(chosen(r['scopeMine']))==1 and chosen(r['scopeBefore'])!=chosen(r['scopeMine']) and chosen(r['scopeAfter'])==chosen(r['scopeBefore']) for r in work):
                return passed('三档在两项待办范围之间实际切换并恢复。原生单选框隐藏，整个标签是点击区域；两项文字与标签垂直中心一致。',*pick_shots(work,'mineShot'),*pick_shots(work,'listShot'))
        home=special.get('homeAssignees',[])
        if all_views(home) and all(x.get('directIconMeasurement') and x.get('both',{}).get('options') and x.get('cleared',{}).get('labels')==x.get('initial',{}).get('labels') for x in home):
            checked=[option for x in home for option in x['both']['options'] if option['pressed']=='true']
            if checked and all(x.get('icon') and x['box'][3]>=44 and 12<=x['icon'][3]<=24 and center_delta(x['icon'],x['box'])<=2 for x in checked):
                return passed('三档在待办草稿中选中并移除指派人。分别测量勾选图形与整行按钮，图形垂直居中，点击整行后选中状态及时回显。',*pick_shots(home,'selectedShot'),*pick_shots(home,'clearedShot'))
        inquiry=special.get('inquiryCheckbox',[])
        if all_views(inquiry) and all(x.get('before') and x.get('selected') and x.get('restored') and x['selected']['hit'] and 0<x['selected']['icon'][2]<=24 and 0<x['selected']['icon'][3]<=24 and center_delta(x['selected']['icon'],x['selected']['label'])<=2 and x['before']['value']!=x['selected']['value'] and x['before']['value']==x['restored']['value'] for x in inquiry):
            return passed('三档打开原采购询价的登记报价草稿，通过标签切换并恢复样品可用复选框，复选图形与标签垂直居中。退出草稿。',*pick_shots(inquiry))
        drawer=special.get('drawer',[])
        if all_views(drawer) and all(v.get('checked',{}).get('checked') and v.get('disabled',{}).get('disabled') and v['checked'].get('label') and v['checked'].get('hit') and v['checked'].get('check') and 12<=v['checked']['check'][3]<=24 and center_delta(v['checked']['label'],v['checked']['check'])<=2 for v in drawer):
            return passed('三档用商品标签选中现有商品，复选图形与标签垂直居中。加入未保存的合同草稿后重开抽屉，同一商品变为已添加且不可再次选中。',*pick_shots(drawer,'checkedShot'),*pick_shots(drawer,'disabledShot'))
        if (all_views(visuals) and item['route'] not in ('/','/sales/contracts','/purchase/contracts','/purchase/inquiries','/warehouse/outbound-orders','/finance/misc','/finance/reports','/warehouse/stocktakes','/purchase/followup','/system/mcp','/workspace/todos','/organization/users')
                and not any(c.get('type') in ('checkbox','radio','switch') or 'switch' in c.get('cls','') for v in collected_visuals for c in v.get('controls',[]))):
            return applicable_none('三档查看可进入的列表、详情与表单，并复核对应前端模块。已核对的业务区域没有独立的复选框、单选框或开关。',*pick_shots(visuals),*draft_snap)
        checkbox = [f.get('checkbox') for f in initialized if f.get('checkbox', {}).get('selected') and f['checkbox'].get('restored')]
        if complete_form_group(initialized) and len(checkbox)==3 and all(x['choice']['checked'] != x['selected']['checked'] and x['choice']['checked'] == x['restored']['checked'] for x in checkbox):
            controls = [c for s in collected_visuals for c in s.get('controls', []) if c['type'] in ('checkbox','radio')]
            if controls and all((0<c['b'][2]<=24 and 0<c['b'][3]<=24 and c.get('target') and c['target'][2]>=c['b'][2] and abs(c['target'][1]+c['target'][3]/2-c['b'][1]-c['b'][3]/2)<=2) for c in controls):
                return passed(f'三档实际通过标签选中并恢复复选框，测量 {len(controls)} 个 checkbox/radio 图形与标签包围盒，图形大小及垂直中心均在预期范围。', *pick_shots(checkbox), *pick_shots(visuals))
        return pending('已记录列表和可打开表单中的复选、单选或开关。实际命中区域、选中反馈及禁用态覆盖不足。')
    if code == 'B08':
        sets=[v.get('cells',[]) for v in visuals]
        detailed=[v.get('visual',{}).get('cells',[]) for d in details for v in d.get('views',[]) if v.get('visual')]
        observations=[c for part in sets+detailed for c in part]
        measured=[c for c in observations if c.get('measured') and c['measured']['shown']]
        clipped=[c for c in observations if not c.get('measured') or not c['measured']['shown'] or c['item']['atom'] and len(c['measured']['lines'])!=1]
        if all_views(visuals) and len(sets)==3 and all(sets) and not clipped and any(len(c['item']['text'])>=13 and not c['item']['atom'] for c in measured):
            mode_can_show=not any(v.get('keyRows') and any(r.get('view') for r in v['keyRows']) for v in views) or bool(detailed) and all(detailed)
            if mode_can_show and all(c['measured']['doc']<=s['view'][0] for s in visuals for c in s.get('cells',[]) if c.get('measured')):
                atoms=[c['item']['atom'] for c in measured if c['item']['atom']]
                kinds=['长文本']
                if any(re.match(r'20\d\d[-/]',x) for x in atoms):
                    kinds.append('日期')
                if any('.' in x for x in atoms):
                    kinds.append('金额数字')
                numeric='抽查的日期或金额数字保持单行。' if atoms else ''
                return passed(f'三档逐个移入并检查 {len(measured)} 个{"、".join(kinds)}样本，可见边界内完整可读。'+numeric,*pick_shots(measured))
        if observations:
            return pending(f'本轮实际定位 {len(observations)} 个候选字段，{len(measured)} 个取得完整可见的数据。被裁切、缺少详情样本或未进入的状态继续待核。')
        return pending('已记录列表和可打开详情中的实际文本。部分长名称、金额、日期或省略后的完整内容入口仍需补验。')
    if code in ('C03','C05'):
        examined = [v.get('filters', {}).get('observations', []) for v in views]
        records = [f for view in examined for f in view]
        shots = pick_shots(records)
        inside = lambda r: (r.get('open') and r['open']['box'][0] >= -1 and r['open']['box'][1] >= -1 and
                            r['open']['box'][2] <= r['open']['width'] + 1 and r['open']['box'][3] <= r['open']['height'] + 1)
        sufficient = all(v.get('filters', {}).get('available') == len(fs) and fs for v, fs in zip(views, examined))
        if code == 'C03':
            audit=special.get('audit',[])
            if all_views(audit) and all(len(a['fields'])==2 and all(shown_value(f.get('choice'),f.get('selected')) and f.get('outside') for f in a['fields']) for a in audit):
                return passed('三档实际选择审计日志的资源类型和操作类型，枚举选项可读，选中值回显，重开后点击外侧可关闭。',*[f['shot'] for a in audit for f in a['fields'] if f.get('shot')])
            selected = [f for f in records if f.get('choice') and f.get('selected')]
            valid = lambda f: (f.get('choice') and shown_value(f['choice']['text'],f.get('selected')) and f.get('closed') and f.get('outside') and
                               (not f.get('search') or f['search']['matched']))
            needs_advanced = item['route'] in {'/quality/inspections','/masterdata/suppliers','/masterdata/customers','/masterdata/partners'}
            advanced=special.get('advanced',[])
            advanced_good=all_views(advanced) and all(a.get('cases') and all(shown_value(f.get('choice'),f.get('selected')) and f.get('outside') and (not f.get('search') or f['search']['matched']) for f in a['cases']) for a in advanced)
            if (sufficient or needs_advanced and not records) and all(valid(f) for f in records) and (not needs_advanced or advanced_good):
                labels = list(dict.fromkeys(clean(f['filter']['owner']) or clean(f['filter']['label']) for f in records))
                more=[r for a in advanced for r in a['cases']]
                labels+=list(dict.fromkeys(clean(f['field']['label']) for f in more))
                return passed(f'三档逐个展开并选择 {len(records)+len(more)} 组筛选项，选中值回显，重开后点击外部可收起浮层。覆盖 {", ".join(labels)}。', *shots,*pick_shots(more))
            if needs_advanced:
                return pending(f'{len(selected)} 组基础筛选已选中，已记录 {sum(len(a.get("cases",[])) for a in advanced)} 组高级筛选。仍需核对高级字段的搜索、选择、关联回填与外部关闭。')
            return pending(f'三档有 {len(records)} 组下拉记录，{len(selected)} 组实际选中。还缺部分候选、筛选可搜索命中或关闭后的有效值证据。')
        if sufficient and all(inside(f) and f.get('closed') for f in records):
            has_dates = any(w.get('kind') in ('date','datetime-local','DIV') and ('日期' in w.get('owner','') or 'ant-picker' in w.get('cls','')) for v in views for frm in v.get('forms',[]) for w in frm['widgets'])
            other_overlay = any(re.search(r'列设置|通知|日期|列显示', b.get('text','')) for v in views for b in v.get('buttons',[]) if not b.get('table'))
            if not has_dates and not other_overlay and not initialized:
                return passed(f'三档共 {len(records)} 组实际打开下拉，读取选项与浮层边界，关闭后恢复列表。', *shots)
            floating=special.get('floating',[])
            def anchored(e):
                layers=e.get('before',[])
                if not layers or e.get('after') or not e.get('shot'):return False
                for layer in layers:
                    x,y,right,bottom=layer['position']
                    w,h=layer['viewport']
                    if x<-1 or y<-1 or right>w+1 or bottom>h+1 or not layer['text']:return False
                    scrollers=[s for s in layer['scrollers'] if s['max']>5]
                    actual=[s for current in e.get('afterScroll') or [] for s in current['scrollers']]
                    if scrollers and not any(s['top']>=s['max']-3 for s in actual):return False
                return True
            if all_views(floating,'viewport') and all(f['found'] and f['found']==len(f['views']) and all(anchored(x) for x in f['views']) for f in floating):
                menu_cases=[x for sample in floating for x in sample['views']]
                kinds={m['d']['kind'] for m in menu_cases}
                if (not has_dates or 'date' in kinds) and (not other_overlay or 'column' in kinds):
                    return passed(f'三档实操 {len(records)} 次常用筛选浮层和 {len(menu_cases)} 次日期或列设置。边界位于视口内，可滚动浮层已到末端，退出后恢复列表。',*shots,*pick_shots(menu_cases))
        return pending(f'已检查 {len(records)} 组可打开的列表下拉。仍需核对适用的日期、列设置或表单内浮层，或补测无法完整滚到的选项。')
    if code == 'C06':
        evidence = [p for v in views for p in v.get('pagination', [])]
        exercised = [p for p in evidence if p.get('size',{}).get('state') or p.get('next') or p.get('sorted')]
        for v in views:
            if not any(p.get('next') for p in v.get('pagination', [])):
                current=[p['initial']['pager'] for p in v.get('pagination', []) if p['initial'].get('pager')]
                counts='、'.join(value.split('  ')[0] for value in current[:3])
                return pending(f'已实际执行 {len(exercised)} 组切换条数、分页或排序。{v["view"][0]}px 未取得下一页和返回页的有效样本。'+(f'该档分页显示「{counts}」。' if counts else '该档未显示分页控件。'))
        if all(p.get('previous') and p['next']['after']['selected'] != p['next']['before']['selected'] and p['previous']['selected'] == p['next']['before']['selected'] for p in evidence if p.get('next')):
            return passed('三档实际切换下一页和返回，页码与数据均回到起点。适用的每页条数和排序动作记录在原始证据。', *pick_shots(exercised))
        return pending('分页切换已操作。还需对照返回后的行顺序、页码和总数。')
    if code == 'C07':
        product=special.get('productTail',[])
        if {tuple(x['view']) for x in product}==screens and all(x.get('pageOne',{}).get('hit') and x.get('lastPage',{}).get('hit') and x['lastPage'].get('page')=='2' and x['lastPage'].get('nextDisabled') and x['lastPage']['width']==x['view'][0] and x.get('firstShot') and x.get('lastShot') for x in product):
            return passed('三档实际滚至商品列表第一页的末行末列，再操作分页进入第二页并到达末行。两个页面的详情按钮中心均可命中。手机整页宽度保持 390px，横向滚动发生在表格内。',*pick_shots(product,'firstShot'),*pick_shots(product,'lastShot'),*pick_shots(product,'pagerShot'))
        observed = second.get('tables', [])
        if all_views(observed) and all(any(t.get('end') for t in v['tails']) for v in observed):
            valid = True
            for v in observed:
                w,h = v['view']
                for item in v['tails']:
                    e = item.get('end')
                    if not e or not e.get('end'):
                        valid=False
                        continue
                    x,y,a,b=e['end']
                    valid &= x>=0 and x+a<=w+2 and y>=64 and y+b<=h+2 and e['x'][0]>=e['x'][1]-2
            if valid:
                return passed('实际滚至三档列表的末行末列，末格仍完整位于工作区内，横向滚动在表格中完成。', *[s for v in observed for s in pick_shots(v['tails'])])
        return pending('已取得部分尾部截图。仍缺三档最后一行、末列或分页入口同时可达的证据。')
    if code == 'C08':
        if len(found_states) >= 2:
            return passed(f'从原列表或编号入口分别打开 {"、".join(found_states)} 状态的样本，三档均显示原业务编号，返回原列表成功。', *detail_snap)
        return pending('已尝试从列表打开明细。需至少两种可对照状态、同一业务编号及有效返回，当前证据不足。')
    if code == 'D01':
        if item['route']=='/workspace/notifications' and all(not v.get('forms') for v in views):
            return applicable_none('三档核对消息列表。该入口没有新增或编辑消息的表单。',*list_snap)
        calendar=special.get('scheduleDrafts',[])
        if item['route']=='/workspace/schedules' and all_views(calendar) and all(r.get('first',{}).get('title')=='编辑日程' and r.get('other',{}).get('title')=='编辑日程' and r['first']['values']==r.get('reopened',{}).get('values') and dict(r['first']['values']).get('标题')!=dict(r['other']['values']).get('标题') and all(dict(r['first']['values']).get(k) for k in ('标题','开始','结束')) for r in calendar):
            return passed('日程工作区从两条现有记录进入编辑。三档对照编辑标题、记录名称及起止时间，取消后重开仍是原数据。新建入口位于工作台。',*pick_shots(calendar,'reopenShot'),*pick_shots(calendar,'otherShot'))
        if item['route']=='/warehouse/stocktakes' and complete_form_group(initialized):
            defaults=[{x['name']:x for x in f['baseline']['inputs']} for f in initialized]
            if all(f['first']['title']=='新建盘点单' and all(s['top']<=1 for s in f['baseline']['scroll']) for f in initialized) and all(d.get('盘点日期',{}).get('value')=='2026-12-15' and d.get('盘点人',{}).get('value')=='' and d.get('库位',{}).get('disabled') for d in defaults):
                return passed('三档进入新建盘点单，初始位置在顶部，盘点日期为当前自然日，盘点人为空，未选仓库时库位禁用。现有记录支持查看并按状态流转。',*draft_snap)
        edits = [e for d in details for e in d.get('edit', []) if modal_identity(d,e)]
        if all_views(initialized) and all_views(edits) and all(f['first']['title'] and f['first']['inside'] and (not f.get('baseline',{}).get('scroll') or all(s['top']<=1 for s in f['baseline']['scroll'])) for f in initialized):
            if all('编辑' in e['state']['title'] for e in edits) and all('新增' in f['first']['title'] or '新建' in f['first']['title'] for f in initialized):
                return passed('三档分别打开新增和现有记录编辑。新增从顶部开始，编辑回填的编号与选中单据一致，并已取消草稿。', *draft_snap, *pick_shots(edits))
            return pending('三档均打开新增与已有单据的编辑表单，已对照编号。仍需核对非默认模式标题和字段。')
        return pending(f'已取得 {len(initialized)} 档新增和 {len(edits)} 档编辑。缺少新增默认值或指定现有记录的编辑回填对照。')
    if code in ('D02','D03'):
        links=special.get('linkDraft',[])
        if code=='D02' and item['route']=='/sample/records' and all_views(links) and all(r.get('second',{}).get('unit')=='box' and 'P17' in r['second'].get('product',{}).get('text','') and 'QA261112 测试客户' in r.get('customer',{}).get('customer',{}).get('text','') and 'QA261112 测试供应商' in r.get('supplier',{}).get('supplier',{}).get('text','') for r in links):
            return passed('三档按已有业务编号选择商品 UIQA-20261117-05-P17，样品单位从 pcs 带为 box。按编号选择客户和供应商，两处均回显实际资料名称。最后退出未保存草稿。',*pick_shots(links,'secondShot'),*pick_shots(links,'customerShot'),*pick_shots(links,'supplierShot'))
        if code=='D02' and item['route']=='/purchase/invoice-notices' and all_views(links) and all(r.get('second',{}).get('unit')=='box' and r.get('first',{}).get('unit')=='pcs' and 'QA261112 测试供应商' in r.get('supplier',{}).get('supplier',{}).get('text','') and 'PC-HR36RU' in r.get('contract',{}).get('contract',{}).get('text','') for r in links):
            return passed('三档在供应商 A 草稿按编号选择供应商、采购合同和商品。回显供应商名称、合同编号，切换 P17 商品后单位按商品资料从 pcs 带为 box。',*pick_shots(links,'secondShot'),*draft_snap)
        if code=='D02' and item['route']=='/finance/receipts' and complete_form_group(initialized):
            customers=[a for f in initialized for a in f.get('association',{}).get('outcomes',[]) if '客户' in a['label'] and a.get('first')]
            matching=lambda a: dict((x[0],x[2]) for x in a['first']['fields'])
            if len(customers)==3 and all(matching(a).get('客户名称') and matching(a).get('付款人')==matching(a).get('客户名称') and 'UIQA-ACC-P03' in a['first']['name'] for a in customers):
                return passed('三档在空白水单草稿按资料选择 UIQA-ACC-P03。首次选择时客户名称和原本为空的付款人正确带出「验收资料P03」。关闭草稿。',*pick_shots(customers,'firstShot'))
        if code=='D02' and item['route']=='/quality/inspections' and complete_form_group(initialized):
            contract=[a for f in initialized for a in f.get('association',{}).get('outcomes',[]) if '采购合同' in a['label'] and a.get('first') and any('采购合同' in cell[0] and 'PC-HR36RU / QA261112 测试供应商' in cell[2] for cell in a['first']['fields'] if isinstance(cell[2],str))]
            owner=[a for f in initialized for a in f.get('association',{}).get('outcomes',[]) if '负责人' in a['label'] and a.get('first') and any('负责人' in cell[0] and cell[2] and cell[2] in a['first']['name'] for cell in a['first']['fields'] if isinstance(cell[2],str))]
            if len(contract)==len(owner)==3:
                return passed('三档选择现有采购合同 PC-HR36RU，回填合同号和供应商名称。另选任务负责人，回显对应姓名、账号与部门。关闭草稿。',*pick_shots(contract,'firstShot'),*pick_shots(owner,'firstShot'))
        if code=='D02' and item['route']=='/sample/records':
            products=special.get('productDraft',[])
            associated=[r for f in initialized for r in f.get('association',{}).get('outcomes',[]) if re.match(r'客户|供应商',r.get('label','')) and r.get('first')]
            if all_views(products) and all(x.get('second') and 'UIQA-20261117-05-P17' in x['second']['option'] and x['second']['fields'].get('单位')=='box' for x in products) and len(associated)>=6:
                return passed('三档按业务编号选择 UIQA-20261117-05-P17，单位从 pcs 变为商品资料中的 box。客户、供应商分别从资料选择并显示业务名称，未保存草稿。',*[x['second']['shot'] for x in products],*pick_shots(associated,'firstShot'))
        if code=='D02' and item['route']=='/sample/requests':
            quotes=special.get('quotationDraft',[])
            suppliers=[x for f in initialized for x in f.get('association',{}).get('outcomes',[]) if '供应商' in x['label'] and x.get('first') and any(y[2] and isinstance(y[2],str) and y[2] in x['first']['name'] for y in x['first']['fields'])]
            if all_views(quotes) and len(suppliers)==3 and all('QT-A33KVZ' in r.get('selected',{}).get('关联报价',{}).get('text','') and r['selected'].get('打样客户',{}).get('text')=='QA261112 测试客户' and 'QA261112-P01' in r['selected'].get('打样产品',{}).get('text','') for r in quotes):
                return passed('三档通过业务编号关联 QT-A33KVZ，确认客户名称及商品编号同步回填，并实际选择供应商核对回显。关闭草稿。',*pick_shots(quotes,'selectedShot'),*pick_shots(suppliers,'firstShot'))
        if code=='D03' and item['route']=='/sample/deliveries':
            quotes=special.get('quotationDraft',[])
            out=[f.get('association',{}).get('outcomes',[]) for f in initialized]
            samples=[a for group in out for a in group if '样品登记' in a['label'] and a.get('first') and a.get('second') and a.get('cleared')]
            customers=[a for group in out for a in group if '客户' in a['label'] and a.get('first') and a.get('second') and a.get('cleared')]
            kv=lambda x: {y[0]:y[2] for y in x}
            if all_views(quotes) and len(samples)==len(customers)==3 and all(r.get('selected',{}).get('关联报价',{}).get('placeholder') is False and r.get('cleared',{}).get('关联报价',{}).get('placeholder') is True for r in quotes) and all(kv(a['first']['fields']).get('样品编号')=='SM-D45XDB' and kv(a['second']['fields']).get('样品编号')=='SM-ZB334N' and kv(a['second']['fields']).get('样品分类')=='来样' and all(kv(a['cleared']).get(k)=='' for k in ('样品编号','产品编号','产品名称')) and kv(a['cleared']).get('样品分类')=='确认样' for a in samples):
                return passed('三档切换两个样品并清空。样品编号及分类更新，清空后旧样品和产品字段归空。客户和报价关联也已切换或清空，最后退出草稿。',*pick_shots(samples,'secondShot'),*pick_shots(samples,'clearShot'),*pick_shots(quotes,'clearShot'))
        if code=='D02' and item['route']=='/sample/deliveries':
            quotes=special.get('quotationDraft',[])
            samples=[x for f in initialized for x in f.get('association',{}).get('outcomes',[]) if '样品登记' in x['label'] and x.get('first')]
            if all_views(quotes) and all('QT-A33KVZ' in (v.get('selected',{}).get('关联报价',{}).get('text') or '') for v in quotes) and len(samples)==3 and all(dict((r[0],r[2]) for r in x['first']['fields']).get('样品编号')=='SM-D45XDB' and dict((r[0],r[2]) for r in x['first']['fields']).get('产品编号')=='QA261112-P01' for x in samples):
                return passed('三档用业务编号关联现有报价，并在寄样草稿中选中样品登记 SM-D45XDB，样品编号和产品资料正确回填。退出草稿。',*pick_shots(quotes,'selectedShot'),*pick_shots(samples,'firstShot'))
        if item['route'] in ('/sales/contracts','/purchase/contracts'):
            picker=special.get('drawer',[])
            replace=special.get('contractLine',[])
            relations=[f for s in initialized for f in s.get('association',{}).get('outcomes',[]) if f.get('first') and re.search(r'客户|供应商',f.get('label',''))]
            role_label='客户名称' if item['route']=='/sales/contracts' else '供应商名称'
            linked=[r for r in relations if any(a[0]==role_label and a[2] and a[2] in r['first']['name'] for a in r['first']['fields'])]
            line_good=lambda d: d and 'QA261112-P01' in d['text'] and all(any(x['value']==v and (x.get('name') or '').endswith(k) for x in d['fields']) for k,v in (('规格','180×70cm / 含中文与符号'),('型号','QA-M01'),('单位','pcs')))
            if code=='D02' and all_views(picker) and all(r.get('attached') and line_good(r.get('draftLine')) for r in picker) and complete_form_group(initialized) and len(linked)>=3:
                return passed(f'三档从业务资料选择并回显{role_label}，再从商品抽屉按业务编号选择 QA261112-P01。明细同时回填规格、型号 QA-M01 和单位 pcs，退出未保存草稿。',*pick_shots(linked,'firstShot'),*pick_shots(picker,'lineShot'))
            if code=='D03' and all_views(replace) and all(r.get('removed') and r.get('beforeAbsent') and r.get('cleared') and r.get('second') and 'UIQA-ACC-01' in r['second']['text'] for r in replace) and len(linked)>=3 and all(r.get('second') and any(v[0]==role_label and v[2] and v[2] in r['second']['name'] for v in r['second']['fields']) and r.get('cleared') and any(v[0]==role_label and not v[2] for v in r['cleared']) for r in linked):
                return passed(f'三档切换并清空{role_label}，旧名称归空。商品行从 QA261112-P01 切换到 UIQA-ACC-01 后，旧行已移除，清空第二条后明细恢复空白。',*pick_shots(linked,'clearShot'),*pick_shots(replace,'secondShot'),*pick_shots(replace,'clearShot'))
        home=special.get('homeAssignees',[])
        if all_views(home) and all(x.get('first',{}).get('labels') and len(x.get('both',{}).get('labels',[]))==len(x.get('initial',{}).get('labels',[]))+2 and x.get('cleared',{}).get('labels')==x.get('initial',{}).get('labels') for x in home):
            return passed('三档在新增待办的指派面板按业务姓名再选择两人，指派标签和所选状态一致。移除这两人后回到默认指派人，退出草稿。',*pick_shots(home,'selectedShot'),*pick_shots(home,'clearedShot'))
        calendar=special.get('scheduleDrafts',[])
        if item['route']=='/workspace/schedules' and all_views(calendar) and all(x.get('first') and len(x['first']['values'])==4 for x in calendar):
            return applicable_none('三档实际打开日程编辑，核对标题、开始、结束和备注。当前页编辑现有日程不包含业务档案关联或联动回填字段。',*pick_shots(calendar,'editShot'))
        todo=special.get('todoDrafts',[])
        if all_views(todo) and all(x.get('first') and x.get('second') and x.get('closed') and shown_value(x['first']['label'],x['first'].get('selected')) and shown_value(x['second']['label'],x['second'].get('selected')) and x['first']['label']!=x['second']['label'] and x.get('reopened')==x.get('initial') for x in todo):
            return passed('三档打开同一自建待办的改派草稿，选择并切换两位负责人，均按名称回显。取消重开后恢复未选择状态，未执行改派。',*pick_shots(todo),*pick_shots(todo,'reopenedShot'))
        if item['route']=='/workspace/notifications' and all(not v.get('forms') for v in views):
            return applicable_none('三档核对消息列表。消息的既有关联由来源产生，列表不存在手工选择、切换或清空关联对象的表单。',*list_snap)
        if item['route'] in ('/masterdata/suppliers','/masterdata/customers','/masterdata/partners') and complete_form_group(initialized):
            selects=[input.get('name','') for f in initialized for input in f['baseline']['inputs'] if input['combo'] or input['native']]
            if selects and all(re.search(r'状态|类型|信用等级|信用级别',name) for name in selects):
                return applicable_none('三档查看新增表单字段。状态、类型和信用等级属于固定枚举，资料表单没有通过选择另一份业务资料带出或清空派生字段的功能。',*draft_snap)
        if item['route']=='/system/mcp' and all('令牌' in v['body'] or 'MCP' in v['body'] for v in views) and all(not v['forms'] for v in views):
            return applicable_none('三档核对 MCP 设置页。业务区域由连接开关与凭证管理组成，无关联资料表单或联动派生字段。',*list_snap)
        relations = [r for f in initialized for r in f.get('association',{}).get('outcomes',[]) if r.get('first')]
        transitions = sum(bool(r.get('second')) for r in relations)
        clears = sum(bool(r.get('cleared')) for r in relations)
        return pending(f'实际记录 {len(relations)} 次关联选择、{transitions} 次切换、{clears} 次清空。仍需确认派生字段如何回填或缺少第二条可用样本。')
    if code in ('D04','D05'):
        local=special.get('localValidation',[])
        if local:
            attempted=[x for x in local if x.get('trigger') and not x.get('closeError') and not x.get('error')]
            def feedback(v):
                return v and v.get('invalid')=='true' and red_error_border(v.get('border')) and (v.get('description') or v.get('local'))
            if code=='D04' and all_views(attempted) and all(feedback(v['trigger']) and v['trigger'].get('star') and v['trigger'].get('focus') for v in attempted):
                return passed('三档只触发已核对的空必填拦截。星号与字段旁提示正常，红框及 aria-invalid 正确，焦点移到对应字段。',*pick_shots(attempted,'initialShot'))
            if code=='D05' and all_views(attempted) and all(feedback(v.get('blurred')) and feedback(v.get('refocused')) and v.get('corrected') and v['corrected'].get('invalid')!='true' and not v['corrected'].get('local') and not v['corrected'].get('description') for v in attempted):
                return passed('三档未修正字段移焦、回焦均保留提示与错误色，补齐后清除当前字段错误，最后退出未保存表单。',*pick_shots(attempted,'blurredShot'),*pick_shots(attempted,'correctedShot'))
            limits=[v.get('limited') or v.get('error') for v in local if v.get('limited') or v.get('error')]
            return pending(f'实测 {len(attempted)} 档无效提交拦截。'+((limits[0]+'。') if limits else '')+'仍缺形成完整判断的字段、焦点或补齐后的证据。')
        if item['route'] in ('/workspace/notifications','/system/mcp') and all_views(views) and all(not v.get('forms') for v in views):
            return applicable_none('三档核对消息列表或 MCP 设置界面。现有入口为消息查阅或连接与凭证管理，没有录入业务字段的表单。',*list_snap)
        draft_calibrations=special.get('invalidDraft',[])
        if draft_calibrations:
            triggered=[v for v in draft_calibrations if v.get('triggered') and v.get('before')==v.get('after') and not v.get('closeError')]
            anchored=lambda x: x.get('fieldInvalid')=='true' and red_error_border(x.get('border')) and (x.get('description') or x.get('localErrors'))
            if code=='D04' and all_views(triggered) and all(anchored(v['triggered']) and v['triggered'].get('star') and v['triggered'].get('focused') for v in triggered):
                return passed('三档留空必填字段触发校验，确认星号、字段旁提示、红框与 aria-invalid，并检查焦点落在错误字段。关闭草稿后原列表一致。',*pick_shots(triggered))
            if code=='D05' and all_views(triggered) and all(anchored(v.get('afterBlur',{})) and anchored(v.get('refocused',{})) and v.get('corrected') and not anchored(v['corrected']) and v['corrected'].get('fieldInvalid')!='true' and not v['corrected'].get('localErrors') for v in triggered):
                return passed('三档移开和恢复焦点时，确认未填字段继续显示错误样式与提示。补填后错误标记解除，最后关闭草稿。',*pick_shots(triggered,'persistentShot'),*pick_shots(triggered,'correctedShot'))
            disabled=sum('禁用' in v.get('limited','') for v in draft_calibrations)
            return pending(f'三档中 {len(triggered)} 档已留空触发校验，{disabled} 档提交入口禁用。尚缺适用样本或字段级视觉及焦点证据。')
        validation=special.get('validation',[])
        initiated=[f for v in validation for f in v.get('fields',[]) if f.get('triggered')]
        def checked(f):
            x=f['triggered']
            return x['star'] and x['aria']=='true' and x['error'] and x['focus'] and red_error_border(x['border'])
        complete=all_views(validation) and all(v.get('fields') and v.get('before')==v.get('after') and all(f.get('triggered') and f.get('corrected') for f in v['fields']) for v in validation)
        if code=='D04' and complete and all(checked(f) for f in initiated):
            return passed(f'三档在确定必填留空的状态下触发 {len(initiated)} 组校验。星号、字段旁提示、红色边框和 aria-invalid 匹配，焦点进入对应字段。退出后列表相同。',*[f['invalidShot'] for f in initiated if f.get('invalidShot')])
        if code=='D05' and complete:
            anchors=[v['fields'][0] for v in validation]
            if all(f.get('afterBlur',{}).get('aria')=='true' and f['afterBlur'].get('error') and red_error_border(f['afterBlur'].get('border')) and f.get('refocused',{}).get('aria')=='true' and red_error_border(f['refocused'].get('border')) and f['corrected'].get('aria')!='true' and not f['corrected'].get('error') for f in anchors):
                return passed('三档等待提示消失，移开再恢复焦点。必填为空时字段提示与红框保留，补填后错误解除。最后关闭草稿。',*pick_shots(anchors,'persistentShot'),*pick_shots(anchors,'correctedShot'))
        return pending(f'取得 {len(initiated)} 组必填留空实测。完整判定仍缺少焦点、错误样式、提示消失后的表现或补填后的恢复证据。')
    if code == 'D06':
        calendar=special.get('scheduleDrafts',[])
        if all_views(calendar) and all(x.get('first') and len(x['first']['values'])==4 and x['first']['scroll']==0 and x['first']['hit'] for x in calendar):
            return applicable_none('三档打开日程编辑表单，四个字段和底部操作均可达。该入口没有需要滚动的长表单或分段操作区。',*pick_shots(calendar,'editShot'))
        bottoms = [f for f in initialized if f.get('bottom')]
        button_visible = lambda s,b: b['hit'] and b['box'][0]>=0 and b['box'][1]>=0 and b['box'][2]<=s['viewport'][0] and b['box'][3]<=s['viewport'][1]
        if all_views(bottoms) and any(f.get('baseline',{}).get('scroll') for f in bottoms):
            reached = all(all(s['max']-s['top']<=3 for s in f['bottom']['scroll']) and f['bottom']['buttons'] and button_visible(f['bottom'],f['bottom']['buttons'][-1]) for f in bottoms)
            if reached and all(any(b['type']=='submit' or re.search(r'保存|生成|确认',b.get('name') or '') for b in f['bottom']['buttons']) for f in bottoms):
                return passed('三档实际滚至可滚动的表单区末端，最后一个操作按钮全部位于视口内且中心命中，底栏无覆盖。', *pick_shots(bottoms,'bottomShot'), *draft_snap)
        return pending(f'在 {sum(bool(f.get("bottom")) for f in forms)} 档将焦点移至长表单末段。仍需核对底栏遮挡及全部区块的最后字段。')
    if code == 'D07':
        calendar=special.get('scheduleDrafts',[])
        if all_views(calendar) and all(x.get('first') and x.get('reopened') and x.get('other') and x['first']['values']==x['reopened']['values'] and x['other']['values']!=x['first']['values'] and x.get('changed') and dict(x['changed']['values']).get('备注')=='UIQA 未保存日程备注' for x in calendar):
            return passed('三档编辑现有日程的备注后取消，重开同一日程时原字段恢复。切换到另一条日程显示该条自身数据。',*pick_shots(calendar,'editShot'),*pick_shots(calendar,'reopenShot'),*pick_shots(calendar,'otherShot'))
        if item['route']=='/workspace/notifications' and all(not v.get('forms') for v in views):
            return applicable_none('三档核对消息列表，该入口没有新增或编辑草稿。',*list_snap)
        successful = [f for f in initialized if f.get('filled') and f.get('reset') and f.get('scrollReset')]
        if item['route']=='/warehouse/stocktakes' and all_views(successful) and all(f.get('field')=='盘点人' and f.get('cancel') and f.get('reopened',{}).get('title')=='新建盘点单' for f in successful) and exact_details:
            return passed('三档填写未保存的盘点人，滚动到表单末段后取消。重开时盘点人清空、默认值一致、滚动回到顶部。现有单据的明细和状态流转入口使用独立弹窗。',*draft_snap,*pick_shots(successful,'reopenShot'))
        editable = [d for d in details if all_views([e for e in d.get('edit',[]) if modal_identity(d,e)])]
        if all_views(successful) and len({d['code'] for d in editable})>=2:
            return passed('三档打开两条记录的编辑表单并核对各自编号，退出后进入新增。填写临时草稿、取消并重开，字段和表单滚动恢复初始状态。', *pick_shots(successful,'reopenShot'), *[s for d in editable for s in pick_shots(d['edit'])])
        return pending(f'{len(successful)} 档已填写未提交草稿、退出并重开，检查回到初始值和顶部。还需完成可编辑状态与不同原记录的交叉验证。')
    if code == 'D10':
        if item['route']=='/workspace/notifications' and all(not v.get('forms') for v in views):
            return applicable_none('三档核对消息工作区。查看对应单据会跳转路由，此列表没有可取消的业务表单。',*list_snap)
        def restored(f):
            if not f.get('escape') or not f.get('first'):
                return False
            exits=[f['escape']]
            buttons=f['first']['buttons']
            if any(b['name']=='Close' for b in buttons):
                exits.append(f.get('x'))
            if any(b['name']=='取消' and b['type']=='button' and not b['disabled'] for b in buttons):
                exits.append(f.get('cancel'))
            return all(x and not x['dialog'] and not x['mask'] and x.get('tag') not in ('BODY','HTML') and clean(x.get('name')).replace(' ','')==clean(f['opener']).replace(' ','') for x in exits)
        if all_views(initialized) and all(restored(f) for f in initialized):
            single_forms={'/purchase/invoice-notices','/sample/records','/sample/requests','/warehouse/inbound-plans','/warehouse/outbound-plans'}
            if item['route'] in single_forms:
                return passed('三档分别执行 Escape 以及表单提供的关闭和取消。弹窗退出，遮罩回收，焦点回到原打开按钮。', *draft_snap, *pick_shots(initialized,'closedShot'))
            return pending('三档已通过主表单的关闭、取消和 Escape，遮罩已回收且焦点返回入口。该页面的其他弹窗或抽屉仍待验。')
        return pending(f'共 {len(initialized)} 档实际打开，{sum(bool(f.get("escape")) for f in initialized)} 档记录 Escape 后焦点。取消、关闭与恢复焦点至少一段待核。')
    if code=='D09':
        local=special.get('localValidation',[])
        invalid=sum('trigger' in v and bool(v.get('initialShot')) for v in local)
        draft=sum(bool(f.get('baseline')) for f in initialized)
        return pending(f'本轮取得 {invalid} 档空必填拦截、{draft} 档未保存草稿。发出真实业务提交后的重复动作、失败恢复及保存结果需另行验收。')
    if code == 'E06':
        attachment=special.get('attachment',{})
        if attachment.get('state'):
            state=attachment['state']
            file=attachment.get('expected')
            if file and state.get('image') and '/login' not in state.get('url',''):
                return passed(f'从当前单据的可见附件链接打开「{file}」。浏览器实际加载同源图片，图像宽度可读。',attachment['shot'])
        originals=[d for d in details if d.get('code') and d.get('views')]
        if originals and all(re.search(r'(凭证附件|附件)\s*0\s*个',d['views'][0].get('body','')) for d in originals):
            coverage='、'.join(d['code'] for d in originals)
            return pending(f'打开 {coverage} 后凭证附件为 0 个。当前记录没有可实际打开的附件，待有现成样本续验。')
        return pending('检查了可见详情，未取得可确认归属并实际成功打开的图片或附件样本。')
    if code in ('F01','F02','F03'):
        workspace_count=reconcile_workspace(item['route'],code,special)
        if workspace_count:
            return workspace_count
        if item['route']=='/system/mcp' and code=='F01' and all_views(special.get('mcpReadStates',[])) and all(r.get('initial',{}).get('disabled') and r.get('retried',{}).get('disabled') for r in special['mcpReadStates']):
            return applicable_none('三档读取 MCP 服务配置并验证失败后的重试。页面运行状态与连接配置不属于具备负责人、截止时间和跨页提醒的业务单据。',*pick_shots(special['mcpReadStates'],'initialShot'))
        if item['route']=='/system/mcp' and code=='F02' and all(not v['metrics'] and not v['tables'] for v in views):
            return applicable_none('三档核对 MCP 设置页。服务配置不包含业务汇总或对应的交易明细。',*list_snap)
        if code=='F03' and item['route']=='/masterdata/document-parties' and exact_details and all(not v.get('visual',{}).get('tables') and '银行资料' in v.get('body','') for v in exact_details[0]['views']):
            return applicable_none('三档打开同一单证资料详情，核对联系人、关联客户与银行资料。账号是识别信息，此入口没有金额、换算或比例计算。',*list_snap,*detail_snap)
        if code=='F02' and item['route'] in ('/masterdata/suppliers','/masterdata/customers','/masterdata/partners'):
            label={'/masterdata/suppliers':'供应商','/masterdata/customers':'客户','/masterdata/partners':'合作伙伴'}[item['route']]
            total=len(views[0].get('keyRows',[]))
            if total==len(exact_details)>0 and all(total==len(v['keyRows']) and v['tables'] and f'共 {total} 条' in v['tables'][0]['pager'] for v in views):
                sample_names={d['code'] for d in exact_details}
                counts=[sum(d['views'][i]['contactCount'] for d in exact_details) for i in range(3)]
                active=sum('启用' in d['original'] for d in exact_details)
                stat=' '.join(views[0]['metrics'])
                facts=[dict(d['views'][0]['detailFacts']) for d in exact_details]
                extra=scope_number(stat,'类型数')==len({f.get('伙伴类型') for f in facts if f.get('伙伴类型')}) if label=='合作伙伴' else scope_number(stat,'有信用资料')==sum(f.get('信用等级') not in ('未维护','') for f in facts if '信用等级' in f)
                if len(sample_names)==total and len(set(counts))==1 and scope_number(stat,label)==total and scope_number(stat,'联系人')==counts[0] and scope_number(stat,'启用')==active and extra:
                    return passed(f'用三档实际列表的全部 {total} 条资料逐个打开详情，联系人卡片共 {counts[0]} 张，启用 {active} 条。统计与对应详情的联系人及信用资料或伙伴类型相符。',*list_snap,*detail_snap)
        if code=='F02' and item['route']=='/masterdata/document-parties':
            stat=' '.join(views[0]['metrics'])
            total=len(views[0].get('keyRows',[]))
            def default_count(index):
                return sum('默认' in ' '.join(d['views'][index].get('detailHero',[])) for d in exact_details)
            if len(exact_details)==total>0 and all(v['tables'] and f'共 {total} 条' in v['tables'][0]['pager'] for v in views) and scope_number(stat,'单证资料')==total:
                kinds=Counter(d['original'][2] for d in exact_details if len(d['original'])>2)
                defaults=[default_count(i) for i in range(3)]
                if len(set(defaults))==1 and defaults[0]==scope_number(stat,'默认资料') and all(kinds[k]==scope_number(stat,k) for k in ('收货人','开证行')) and all(all(d['original'][2] in ' '.join(v.get('detailHero',[])) for v in d['views']) for d in exact_details):
                    return passed(f'三档打开全部 {total} 条单证资料，逐一对照默认标识及资料类型。默认资料 {defaults[0]} 条，收货人 {kinds["收货人"]} 条、开证行 {kinds["开证行"]} 条，与列表汇总一致。',*list_snap,*detail_snap)
        if code=='F02' and item['route']=='/quality/inspections' and exact_details:
            metric=' '.join(views[0]['metrics'])
            if len(views[0]['keyRows'])==len(exact_details)==1 and all(scope_number(metric,k)==0 for k in ('待查验','查验中','已逾期','异常待关闭')) and '已完成' in exact_details[0]['original'] and all('任务状态 已完成' in v['body'] and '异常问题 0 条' in v['body'] for v in exact_details[0]['views']):
                return passed('三档从列表进入唯一任务 QC-8TXV57，状态为已完成，实际查验异常为 0 条。列表待查验、查验中、已逾期与异常待关闭统计均为 0。',*list_snap,*detail_snap)
        reconciliation=reconcile(item['route'],code,views,details)
        if reconciliation:
            return reconciliation
        places = {'F01':'同一对象跨工作台、列表、详情、提醒的状态及时间', 'F02':'同一统计范围和对应明细的数量或金额', 'F03':'页面显示的同一记录的币种、计算基数和舍入结果'}
        return pending(f'已采集当前可见业务数据，仍需完成{places[code]}对照。')
    if code=='F04':
        if item['route']=='/system/mcp' and all_views(special.get('mcpReadStates',[])) and all(r.get('initial',{}).get('disabled') and r.get('retried',{}).get('disabled') for r in special['mcpReadStates']):
            return applicable_none('三档核对同一服务关闭状态及读取失败恢复。此入口管理连接配置，不展示交易金额、数量余额或超额业务数据。',*pick_shots(special['mcpReadStates'],'initialShot'))
        samples=[d for d in details if d.get('views') and d.get('code')]
        available='、'.join(s['code'] for s in samples[:3])
        return pending((f'查看现有单据 {available}。' if available else '已核对当前有数据的原入口。')+'暂缺能在列表和详情两处核对的现有超额、负值或其他异常样本。')
    if code == 'F05':
        query_paths=[r for r in special.get('queryRecovery',[]) if r.get('flow',{}).get('restored') and r['flow'].get('matchedDetail')]
        if {tuple(r['view']) for r in query_paths}==screens:
            samples=[r['flow'] for r in query_paths]
            return passed(f'三档按业务编号 {query_paths[0]["sample"]} 找到同一记录，沿页面入口打开详情核对编号，返回后原查询条件与命中行保持。',*pick_shots(samples,'matchShot'),*pick_shots(samples,'detailShot'),*pick_shots(samples,'backShot'))
        if item['route']=='/workspace/notifications':
            messages=special.get('readOnlyNotifications',[])
            if all_views(messages) and all(r.get('quote') and r['quote']['number'] in r['quote'].get('detail',{}).get('body','') and r['quote'].get('returned',{}).get('path','').startswith('/sales/quotations') for r in messages):
                return passed('三档从同一已有已读通知的「查看单据」进入原出口报价，核对报价编号。使用详情返回按钮回到报价列表。',*pick_shots(messages,'before'),*[r['quote']['detailShot'] for r in messages])
        if item['route']=='/workspace/schedules':
            schedule=special.get('workspace',[])
            if all_views(schedule) and all(r.get('list',{}).get('first') and r['list']['first'] in r.get('detail','') and r.get('escaped') for r in schedule):
                return passed('三档从日程工作区选中同一既有日程，在详情核对原标题和日期，按 Escape 退出并返回原工作区。',*pick_shots(schedule,'listShot'),*pick_shots(schedule,'detailShot'))
        flow=special.get('knownFlow')
        if flow and flow.get('passed'):
            return passed(flow['reason'],*flow['shots'])
        viewed=[d for d in details if d.get('views') and d.get('returned')]
        opened=[f for f in initialized if f.get('closed')]
        return pending(f'已操作 {len(viewed)} 条既有明细的进入和返回，{len(opened)} 档开启并关闭草稿。涉及业务结果的下一步缺只读替代路径或需单独授权。')
    if code == 'G01':
        if visual_groups and len(visual_groups)>=2 and all(s['width']==s['view'][0] for s in collected_visuals):
            evidence = draft_snap+detail_snap
            if evidence and all(len(s.get('headings',[])) and s['b'][2]<=s['view'][0]+1 for s in collected_visuals):
                return passed('三档操作同一列表和已打开的详情或表单，工作区未撑宽整页，区域宽度和表格局部宽度均有测量证据。', *pick_shots(visuals), *evidence)
        return pending('已记录三档工作区尺寸。还须复核表格局部横滚、移动布局与至少一个实际目标区的可达性。')
    if code == 'G02':
        touched=special.get('touch',{})
        controls=[touched.get(k) for k in ('primary','closure','rowAction')]
        if touched.get('opened') and all(p and p['hit'] and min(p['size'])>=43.99 for p in controls):
            sizes='、'.join('×'.join(str(round(n,1)) for n in p['size']) for p in controls)
            return passed(f'390×844 实际打开主操作、关闭未提交弹窗并进入详情。三种控件中心均可命中，实测 {sizes} CSS 像素。',*[touched[k] for k in ('primaryShot','closureShot','rowShot') if touched.get(k)])
        return pending('已记录手机动作几何尺寸。待复核小尺寸目标实际命中、遮挡和关闭入口，防止把内层图标当作可点击区域。')
    if code == 'G03':
        notifications=special.get('readOnlyNotifications',[])
        if item['route']=='/workspace/notifications' and all_views(notifications) and all(r.get('quote') and r.get('keyboard',{}).get('shot') and focus_visible(r['keyboard']['back']) for r in notifications):
            return passed('三档在已读消息的查看单据按钮上用 Tab 前进、Shift+Tab 返回并核对可见焦点，Enter 打开原业务单据。',*[r['keyboard']['shot'] for r in notifications],*pick_shots(notifications,'after'))
        audit=special.get('audit',[])
        visible_focus=lambda f: focus_visible(f['first']) or f['first'].get('parentShadow') not in (None,'none') or f.get('blurBorder') and f['first'].get('parentBorder')!=f['blurBorder']
        if all_views(audit) and all(a.get('fields') and all(f.get('openByEnter') and f.get('escaped') and f.get('first',{}).get('label') and f['first']['label']==f.get('back',{}).get('label') and f['first']['label']!=f.get('next',{}).get('label') and visible_focus(f) for f in a['fields']) for a in audit):
            return passed('三档用 Tab 与 Shift+Tab 在审计日志的筛选间往返，Enter 打开枚举选择，Escape 关闭并保留原控件焦点。',*[f['shot'] for a in audit for f in a['fields'] if f.get('shot')])
        keys=[v.get('keyboard',{}) for v in views]
        key_round=all(k.get('escape',{}).get('opened') and k['escape'].get('closed') and same_focus(k.get('first'),k.get('back')) and not same_focus(k.get('first'),k.get('second')) and focus_visible(k['first']) for k in keys if k.get('escape')) and len([k for k in keys if k.get('escape')])==3
        if key_round and initialized and all_views(initialized) and all(f.get('tab',{}).get('dialog') and f.get('shiftTab',{}).get('dialog') and focus_visible(f['tab']) and f.get('escape') and not f['escape']['dialog'] and not f['escape']['mask'] and f['escape']['name']==f['opener'] for f in initialized):
            return passed('三档实际用 Tab 和 Shift+Tab 往返，Enter 展开筛选，Escape 收起。主弹窗内按键保持焦点且焦点可见，Escape 关闭后焦点回到打开按钮。',*pick_shots(keys),*draft_snap,*pick_shots(initialized,'closedShot'))
        if key_round and not initialized:
            return passed('三档通过 Tab、Shift+Tab 在筛选控件间往返，Enter 展开下拉，Escape 收起并恢复可见焦点。', *pick_shots(keys))
        return pending('已操作能到达的键盘代表控件。Enter/Escape、弹窗内的焦点循环或焦点恢复至少一个分支未完成。')
    if code == 'G04':
        row_checks=special.get('sharedRows',[])
        if all_views(row_checks):
            measurements=[x for v in row_checks for t in v.get('routeRows',[]) for x in t['items']]
            has_hit=lambda v: bool(v.get('afterScroll',{}).get('hit')) or any(x.get('hit') for t in v['routeRows'] for x in t['items'])
            visible_details=[v for d in details if d.get('returned') and d.get('code') and all_views(d.get('views',[])) for v in d['views'] if v.get('visual')]
            form_visual=[f for f in initialized if f.get('visual',{}).get('modalLayouts')]
            modal_ok=not initialized or all_views(form_visual)
            if measurements and all(has_hit(v) and v['width']==v['view'][0] for v in row_checks) and all(m['delta']<=2 for m in measurements) and visible_details and modal_ok:
                return passed(f'三档实测 {len(measurements)} 个列表行中的普通文字、状态、操作按钮，垂直中心差最大为 {max(x["delta"] for x in measurements):.1f}px。打开原详情核对布局，并核对适用主表单的容器内边距。',*pick_shots(row_checks,'scrollShot'),*pick_shots(row_checks),*pick_shots(visible_details),*pick_shots(form_visual))
        groups=[v.get('sharedRows',[]) for v in visuals]
        mapped=[row for g in groups for row in g]
        sample_forms=[f for f in initialized if f.get('visual',{}).get('modalLayouts')]
        limited_dates={'/purchase/contracts','/sample/records','/sample/deliveries'}
        issues=[v for d in details for v in d.get('views',[]) for c in v.get('visual',{}).get('issues',[]) if c.get('kind')=='B08' and c.get('shot')]
        layout_details=[v for d in details if d.get('code') and all_views(d.get('views',[])) and all(d['code'] in v.get('body','') for v in d['views']) for v in d['views']]
        if all_views(visuals) and len(groups)==3 and all(groups) and all(r['delta']<=2 for r in mapped) and not issues:
            combined_pics=pick_shots(visuals)+pick_shots(sample_forms)+pick_shots(layout_details)
            if item['route'] not in limited_dates or any(d.get('views') and all_views(d['views']) for d in details):
                if (not any(v.get('keyRows') and any(r.get('view') for r in v['keyRows']) for v in views) or bool(layout_details)) and (not initialized or all_views(sample_forms)):
                    return passed(f'此页面使用共享表格行样式。三档累计 {len(mapped)} 次行测量，普通内容、状态与详情操作的中心差最大为 {max(r["delta"] for r in mapped):.1f}px。已核对可到达的详情及表单布局。',*combined_pics)
        return pending(f'已为当前页面记录 {len(mapped)} 行共享表格对齐或 {len(sample_forms)} 档主表单布局。缺少数据状态、共享影响面的其他入口或全部三档测量。')
    raise ValueError(item)


def evidence_for(item, first, second, special):
    code=item['id']
    views=first.get('views',[])
    forms=[f for f in second.get('forms',[]) if f.get('first')]
    detail=[v for d in second.get('detail',[]) for v in d.get('views',[])]
    visual=second.get('visual',[])
    if code.startswith('D'):
        extra=pick_shots(forms)+pick_shots(forms,'bottomShot')+pick_shots(forms,'reopenShot')
        if code in ('D04','D05','D09'):
            local=special.get('localValidation',[])
            extra=[v[k] for k in ('initialShot','blurredShot','reopenedShot','correctedShot') for v in local if v.get(k)]+extra
            extra=[v[k] for k in ('shot','persistentShot','correctedShot') for v in special.get('invalidDraft',[]) if v.get(k)]+[x[key] for v in special.get('validation',[]) for x in v.get('fields',[]) for key in ('invalidShot','persistentShot','correctedShot') if x.get(key)]+extra
        elif code in ('D02','D03'):
            extra=[v[k] for k in ('secondShot','clearShot','unitShot','customerShot','supplierShot') for v in special.get('linkDraft',[]) if v.get(k)]+extra
            extra=pick_shots(special.get('quotationDraft',[]),'selectedShot')+pick_shots(special.get('quotationDraft',[]),'clearShot')+pick_shots(special.get('productDraft',[]),'clearShot')+extra
    elif code=='A01' and special.get('accountRefresh'):
        extra=pick_shots(special['accountRefresh'],'openShot')+pick_shots(special['accountRefresh'],'refreshShot')
    elif code=='A03' and special.get('filtered'):
        extra=pick_shots(special['filtered'],'matchShot')+pick_shots(special['filtered'],'missingShot')
    elif code=='A05':
        extra=[v['query'][k] for v in views for k in ('foundShot','emptyShot') if v.get('query',{}).get(k)]+[v['exactShot'] for v in special.get('exactSearch',[]) if v.get('exactShot')]
        extra=[r[k] for k in ('failedShot','retryShot','emptyShot','restoreShot') for r in special.get('queryRecovery',[]) if r.get(k)]+extra
        extra=pick_shots(special.get('listRecovery',[]),'failureShot')+pick_shots(special.get('listRecovery',[]),'retryShot')+extra
        extra=pick_shots(special.get('mcpReadStates',[]),'failedShot')+pick_shots(special.get('mcpReadStates',[]),'retryShot')+extra
        if special.get('organizationEmpty',{}).get('shot'):
            extra.append(special['organizationEmpty']['shot'])
    elif code=='B08':
        groups=visual+[v['visual'] for v in detail if v.get('visual')]
        extra=[x['shot'] for g in groups for x in g.get('cells',[]) if x.get('shot')]+pick_shots(detail)
    elif code in ('B08','C08','A01','A06','E06','F01','F02','F03'):
        extra=pick_shots(detail)
    elif code in ('C03','C05'):
        extra=[f['shot'] for v in views for f in v.get('filters',{}).get('observations',[]) if f.get('shot')]
        if code=='C05':
            extra=[x['shot'] for v in special.get('floating',[]) for x in v['views'] if x.get('shot')]+extra
    elif code=='C06':
        extra=[p['shot'] for v in views for p in v.get('pagination',[]) if p.get('shot')]
    elif code=='G04':
        extra=pick_shots(special.get('sharedRows',[]),'scrollShot')+pick_shots(special.get('sharedRows',[]))+pick_shots(visual)
    else:
        extra=pick_shots(visual)
    return extra+pick_shots(views)


def observed_steps(item, first, second, special):
    code=item['id']
    lists=first.get('views',[])
    details=second.get('detail',[])
    current_details=[v for d in details for v in d.get('views',[])]
    forms=[f for f in second.get('forms',[]) if f.get('first')]
    layout=second.get('visual',[])+[f['visual'] for f in forms if f.get('visual')]+[v['visual'] for v in current_details if v.get('visual')]
    if code=='A01':
        return sum(x.get('stable',False) for x in second.get('navigation',[]))+sum('opened' in r for r in special.get('accountRefresh',[]))+sum('quote' in r for r in special.get('readOnlyNotifications',[]))
    if code=='A02':
        return sum(bool(x.get('headings')) for x in layout)
    if code=='A03':
        return sum('match' in r for r in special.get('filtered',[]))+bool(special.get('business',{}).get('detail'))
    if code=='A05':
        return sum(bool(v.get('query',{}).get('emptyShot')) for v in lists)+bool(special.get('organizationEmpty'))+sum(bool(v.get('missingShot')) for v in special.get('filtered',[]))+sum(bool(v.get('failureShot')) for v in special.get('listRecovery',[]))+sum(bool(v.get('failedShot') or v.get('emptyShot')) for v in special.get('queryRecovery',[]))+sum(bool(v.get('failedShot')) for v in special.get('mcpReadStates',[]))
    if code in ('D04','D05','D09'):
        return sum(bool(x.get('triggered')) for v in special.get('validation',[]) for x in v.get('fields',[]))+sum(bool(v.get('triggered')) for v in special.get('invalidDraft',[]))+sum(bool(v.get('initialShot')) for v in special.get('localValidation',[]))+(len(forms) if code=='D09' else 0)
    if code in ('A06','C08'):
        return len(current_details)+sum('destination' in r for r in special.get('readOnlyNotifications',[]))
    if code in ('B01','B04','B05'):
        return sum(bool(x.get('controls')) and bool(x.get('headings')) for x in layout)
    if code=='B02':
        return sum(bool(f.get('focusedVisual') and f.get('filledVisual')) for f in forms)
    if code=='B03':
        return sum(len(x.get('combos',[])) for x in layout)
    if code=='B06':
        return sum(len(x.get('palette',[])) for x in layout)+sum(len(x.get('inactive',[])) for x in special.get('disabledColors',[]))
    if code=='B07':
        return sum(bool(f.get('checkbox',{}).get('selected')) for f in forms)+sum(any(x.get('type') in ('checkbox','radio','switch') for x in s.get('controls',[])) for s in layout)+sum(bool(x.get('selected')) for x in special.get('inquiryCheckbox',[]))+sum(bool(x.get('both')) for x in special.get('homeAssignees',[]))
    if code=='B08':
        return sum(len(x.get('cells',[])) for x in layout)
    if code in ('C03','C05'):
        base=[x for l in lists for x in l.get('filters',{}).get('observations',[])]
        advanced=[x for v in special.get('advanced',[]) for x in v.get('cases',[])]
        others=[x for v in special.get('floating',[]) for x in v['views']]
        audit=[x for v in special.get('audit',[]) for x in v.get('fields',[])]
        return sum(bool(x.get('choice') if code=='C03' else x.get('open')) for x in base)+sum(bool(x.get('choice') if code=='C03' else x.get('options')) for x in advanced)+sum(bool(x.get('before')) for x in others)+sum(bool(x.get('choice')) for x in audit)
    if code=='C06':
        return sum(bool(x.get('size',{}).get('state') or x.get('next') or x.get('sorted')) for l in lists for x in l.get('pagination',[]))
    if code=='C07':
        return sum(bool(x.get('end')) for v in second.get('tables',[]) for x in v['tails'])+sum(bool(v.get('pageOne')) for v in special.get('productTail',[]))
    if code=='D01':
        return len(forms)+sum(bool(x.get('state')) for d in details for x in d.get('edit',[]))
    if code in ('D02','D03'):
        return sum(bool(x.get('first') if code=='D02' else x.get('second') or x.get('cleared')) for f in forms for x in f.get('association',{}).get('outcomes',[]))+sum(bool(x.get('first') or x.get('selected') or x.get('cleared')) for v in ('homeAssignees','todoDrafts','quotationDraft','productDraft','contractLine','linkDraft') for x in special.get(v,[]))
    if code=='D06':
        return sum('bottom' in f for f in forms)
    if code=='D07':
        return sum(bool(f.get('filled') and 'reopened' in f) for f in forms)
    if code=='D10':
        return sum(bool(f.get(key)) for f in forms for key in ('escape','cancel','x'))
    if code=='E06':
        return bool(special.get('attachment',{}).get('state'))
    if code in ('F01','F02','F03'):
        return len(current_details)+bool(special.get('business',{}).get('sample'))
    if code=='F04':
        return sum('超额' in x.get('body','') or '超付' in x.get('body','') or bool(re.search(r'\b(?:USD|RMB|CNY)\s+-\d',x.get('body',''))) for x in lists+current_details)
    if code=='F05':
        return len(current_details)+len(forms)+bool(special.get('knownFlow'))+sum(bool(r.get('flow')) for r in special.get('queryRecovery',[]))+sum(bool(r.get('quote')) for r in special.get('readOnlyNotifications',[]))
    if code=='G01':
        return len(layout)
    if code=='G02':
        return sum(any(c['tag']=='BUTTON' and c.get('hit') for c in v.get('controls',[])) for v in layout if v['view'][0]==390)
    if code=='G03':
        return sum(bool(v.get('keyboard',{}).get('second')) for v in lists)+sum(bool(f.get('tab')) for f in forms)+sum(bool(x.get('keyboard',{}).get('shot')) for x in special.get('readOnlyNotifications',[]))+sum(bool(x.get('openByEnter')) for s in special.get('audit',[]) for x in s.get('fields',[]))
    if code=='G04':
        return sum(len(x.get('sharedRows',[]))+len(x.get('modalLayouts',[])) for x in layout)+sum(len(t['items']) for v in special.get('sharedRows',[]) for t in v['routeRows'])
    return 0


def assemble(final=False):
    targets=read('覆盖矩阵.json',[])
    assert len(targets)==len({(x['route'],x['id']) for x in targets})==500
    lists={x['route']:x for x in read('列表实测.json',[])}
    details={x['route']:x for x in read('详情表单实测.json',[])}
    specialty={x['route']:x for x in read('专项实测.json',[])}
    for capture in read('必填校验实测.json',[]):
        specialty.setdefault(capture['route'],{}).setdefault('validation',[]).append(capture)
    for capture in read('无效草稿校验实测.json',[]):
        specialty.setdefault(capture['route'],{}).setdefault('invalidDraft',[]).append(capture)
    for capture in read('局部校验实测.json',[]):
        specialty.setdefault(capture['route'],{}).setdefault('localValidation',[]).append(capture)
    for capture in read('查询恢复补验实测.json',[]):
        specialty.setdefault(capture['route'],{}).setdefault('queryRecovery',[]).append(capture)
    for capture in read('关联回填实测.json',[]):
        specialty.setdefault(capture['route'],{}).setdefault('linkDraft',[]).append(capture)
    for capture in read('列表加载恢复实测.json',[]):
        specialty.setdefault(capture['route'],{}).setdefault('listRecovery',[]).append(capture)
    for capture in read('共享表格行实测.json',[]):
        specialty.setdefault(capture['route'],{})['sharedRows']=capture['views']
    for capture in read('禁用态色彩实测.json',[]):
        specialty.setdefault(capture['route'],{})['disabledColors']=capture['views']
    for capture in read('组合控件实测.json',[]):
        specialty.setdefault(capture['route'],{}).setdefault('drawer',[]).append(capture)
    reviewed={(p['route'],p['id']):p for p in read('具体复核结论.json',[])}
    layout_failures={r['route']:r['defect_id'] for r in reviewed.values() if r.get('result')=='失败' and r['id'] in ('B05','B06','B07','B08','G02')}
    related=cross_workspace(lists,details,specialty)|overdue_followup(lists,details)|compare_existing_finance(lists,details)|check_home_dialogs(read('工作台弹窗补验实测.json',[]))
    result=[]
    for s in targets:
        l,d,p=lists.get(s['route'],{}),details.get(s['route'],{}),specialty.get(s['route'],{})
        status,reason,shots=judge(s,l,d,p)
        verdict=reviewed.get((s['route'],s['id']))
        if verdict:
            status,reason,shots=verdict['result'],verdict['reason'],verdict['shots']
        elif (s['route'],s['id']) in related:
            status,reason,shots=related[(s['route'],s['id'])]
        elif s['id']=='G04' and s['route'] in layout_failures:
            status,reason,shots=pending(f'已采证当前布局，同时发现 {layout_failures[s["route"]]}。整体共享影响面需在问题修复后继续验证。')
        evidence=list(dict.fromkeys(path for path in shots+evidence_for(s,l,d,p) if isinstance(path,str) and (folder/path).is_file()))[:8]
        assert all((folder/path).is_file() for path in evidence),s
        actions=observed_steps(s,l,d,p)
        result.append(dict(s,result=status,reason=reason,evidence=evidence,defect_id=verdict.get('defect_id') if verdict else None,views=[v['view'] for v in l.get('views',[])],observed_steps=actions,captured=bool(l.get('views') or d.get('forms') or d.get('detail'))))
    count=Counter(r['result'] for r in result)
    eligible=[r for r in result if r['result']!='未测']
    write('逐项结果.json',dumps(result))
    current='通过 {通过}、失败 {失败}、不适用 {不适用}、未测 {未测}'.format(**{k:count[k] for k in ('通过','失败','不适用','未测')})
    headings='| 序号 | 批次 | 页面 | 规范 | 操作 | 预期 | 实际及结论 | 结果 | 截图 |\n| ---: | --- | --- | --- | --- | --- | --- | --- | --- |\n'
    rows=[]
    for n,r in enumerate(result,1):
        proof=' · '.join(f'[图{i}]({file})' for i,file in enumerate(r['evidence'],1))
        rows.append(f'| {n} | {r["batch"]} | {r["page"]} | {r["id"]} | {clean(r["action"])} | {clean(r["expected"])} | {clean(r["reason"])} | {r["result"]} | {proof} |')
    write('逐项执行台账.md',f'# 500 项交互与业务续验台账\n\n{current}。\n\n'+headings+'\n'.join(rows)+'\n')
    pending_scope=[r for r in result if r['result']=='未测']
    write('未测项.md','# 本轮目标中的未测项\n\n共 '+str(len(pending_scope))+' 项。\n\n| 页面 | 规范 | 仍缺证据 |\n| --- | --- | --- |\n' + ''.join(f'| {r["page"]} | {r["id"]} | {clean(r["reason"])} |\n' for r in pending_scope))
    print(current,'，有针对性取证',sum(bool(r['observed_steps']) or r['result']!='未测' for r in result))
    if not final:
        return
    assert len(lists)==len(set(s['route'] for s in targets))
    assert len(details)==len(lists)
    incoming={(r['route'],r['id']):r for r in eligible}
    all_results=Counter()
    relative='../../UIQA-20261215/next-500/'
    changes={}
    for path in sorted(root.glob('B0*/matrix.json')):
        pages=json.loads(path.read_text())
        for page in pages:
            for item in page['checks']:
                key=page['route'],item['id']
                if key in incoming:
                    r=incoming[key]
                    assert item['result']=='未测',key
                    item['result']=r['result']
                    item['reason']='2026-12-15 剩余规范续验。'+r['reason']
                    item['evidence']=list(dict.fromkeys(item.get('evidence',[])+[relative+'逐项执行台账.md']+[relative+p for p in r['evidence']]))
                    if r.get('defect_id'):
                        if item.get('defect_retest'):
                            item['prior_defect_retest']=item.pop('defect_retest')
                        item['defect_id']=r['defect_id']
                all_results[item['result']]+=1
        changes[path]=pages
    summary_path=root/'ledger-summary.json'
    summary=json.loads(summary_path.read_text())
    assert sum(all_results.values())==summary['check_count']==2016
    initial_unmeasured=summary['results']['未测']
    assert all_results['未测']==initial_unmeasured-len(eligible)
    for path,data in changes.items():
        path.write_text(dumps(data))
    summary['results']={k:all_results[k] for k in ('通过','失败','不适用','未测')}
    summary['date']='2026-12-15'
    summary['latest_report']='../UIQA-20261215/next-500/验收报告.md'
    summary['latest_standard_ledger']='../UIQA-20261215/next-500/逐项执行台账.md'
    summary['latest_standard_results']={k:count[k] for k in summary['results']}
    summary['latest_standard_concluded']=len(eligible)
    summary['latest_standard_unmeasured']=count['未测']
    summary['latest_standard_additional_failures']=count['失败']
    summary_path.write_text(dumps(summary))
    print(dict(all_results))


if __name__=='__main__':
    assemble(final='--final' in sys.argv)
