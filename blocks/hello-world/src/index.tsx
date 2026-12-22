import '@notionhq/custom-blocks/nds.css'
import { openPage } from '@notionhq/custom-blocks/navigation'
import { NotionDataSource } from '@notionhq/custom-blocks/data-sources'
import type { NotionPageData } from '@notionhq/custom-blocks/pages'
import { NotionCustomBlock, useQuerySubscription } from '@notionhq/custom-blocks/react'
import { useState } from 'react'
import ReactDOM from 'react-dom/client'
import './index.css'

const val = (r: NotionPageData, key: string) => {const p=r.getPropertyByKey(key); return p?.type==='number' && typeof p.number==='number' && Number.isFinite(p.number) ? p.number : null}
const sel = (r: NotionPageData, key: string) => {const p=r.getPropertyByKey(key); return p?.type==='select' ? p.select?.name || 'Unspecified' : 'Unspecified'}
const text = (r: NotionPageData, key: string) => {const p=r.getPropertyByKey(key); return p?.type==='title' ? (p.title ?? []).map(t=>t.plainText ?? '').join('') : p?.type==='rich_text' ? (p.richText ?? []).map(t=>t.plainText ?? '').join('') : ''}
const sum = (xs: (number|null)[]) => {const present=xs.filter((v): v is number=>v!==null); return present.length ? present.reduce((a,b)=>a+b,0) : null}
const dollars = (v:number|null) => v===null?'—':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(v)
const compact = (v:number|null) => v===null?'—':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',notation:'compact',maximumFractionDigits:1}).format(v)
const STAGES=['Lead','Discovery','Proof of Concept','Negotiation/Contract Review','Contract Sent','At-Risk','Closed Lost','Closed Won']
const FORECAST=['Pipeline','Best Case','Commit','Omitted','Unspecified']
type Group = {name:string; value:number|null; count:number}
function groups(rows:NotionPageData[], key:string, measure:string, order?:string[]):Group[] {const names=Array.from(new Set(rows.map(r=>sel(r,key)))); if(order) names.sort((a,b)=>{const ai=order.indexOf(a),bi=order.indexOf(b); return (ai<0?999:ai)-(bi<0?999:bi)||a.localeCompare(b)}); return names.map(name=>{const rr=rows.filter(r=>sel(r,key)===name); return {name,count:rr.length,value:sum(rr.map(r=>val(r,measure)))}})}
function Metric({label,value,detail,tone}:{label:string;value:string;detail:string;tone?:string}) {return <div className={'metric '+(tone||'')}><div className="metric-label">{label}</div><div className="metric-value">{value}</div><div className="metric-detail">{detail}</div></div>}
function Bars({rows,kind}:{rows:Group[];kind:'money'|'count'}) {const values=rows.map(r=>kind==='money'?r.value:r.count); const max=Math.max(0,...values.map(x=>x??0)); return <div className="bars">{rows.length===0?<p className="empty">No matching records.</p>:rows.map((r,i)=>{const v=values[i];return <div className="bar-row" key={r.name}><div className="bar-label"><span>{r.name}</span><strong title={kind==='money'?dollars(v):String(v)}>{kind==='money'?compact(v):v}</strong></div><div className="track" aria-hidden="true"><div className="fill" style={{width:`${max && v!==null ? Math.max(0,v/max)*100 : 0}%`}} /></div></div>})}</div>}

function App(){
  const oppResult=useQuerySubscription(NotionDataSource.fromKey('opportunities').createQuery(),{limit:999}); const accResult=useQuerySubscription(NotionDataSource.fromKey('accounts').createQuery(),{limit:999});
  const [tab,setTab]=useState<'opps'|'accounts'>('opps'); const [expanded,setExpanded]=useState(false)
  if(oppResult.status==='loading'||accResult.status==='loading') return <main><div className="notice">Loading your dashboard…</div></main>
  if(oppResult.status==='error'||accResult.status==='error') return <main><div className="notice error"><strong>Unable to load dashboard data.</strong><br/>Check access to both bound data sources. {oppResult.status==='error'?oppResult.error.message:accResult.status==='error'?accResult.error.message:''}</div></main>
  const refs = new Map([...oppResult.items, ...accResult.items].map(i => [i.data, i.page]));
  const open = (row: NotionPageData) => { const ref=refs.get(row); if(ref) void openPage(ref,{mode:'side_peek'}) };
  const opp={...oppResult,items:oppResult.items.map(i=>i.data)}; const acc={...accResult,items:accResult.items.map(i=>i.data)};
  const usd=opp.items.filter(r=>text(r,'currency').trim().toUpperCase()==='USD'); const excluded=opp.items.length-usd.length
  const sumForecast=(s:string)=>sum(usd.filter(r=>sel(r,'forecast')===s).map(r=>val(r,'value')))
  const won=usd.filter(r=>sel(r,'stage')==='Closed Won'); const riskAccounts=acc.items.filter(r=>sel(r,'health')==='At Risk');
  const riskOpps=opp.items.filter(r=>sel(r,'stage')==='At-Risk').sort((a,b)=>(val(b,'value')??-Infinity)-(val(a,'value')??-Infinity))
  const riskAccSorted=[...riskAccounts].sort((a,b)=>(val(b,'arr')??-Infinity)-(val(a,'arr')??-Infinity))
  const tableRows=tab==='opps'?riskOpps:riskAccSorted; const visible=expanded?tableRows:tableRows.slice(0,6)
  return <main className="dashboard">
    <header className="top"><div><div className="eyebrow"><span className="dot"/> SALES INTELLIGENCE <span className="divider">/</span> EXECUTIVE OVERVIEW</div><h1>Revenue at a glance</h1><p>A live view of pipeline and account health.</p></div><div className="live"><span className="dot"/> Live data</div></header>
    {(opp.hasMore||acc.hasMore||excluded>0)&&<div className="notice warning">{opp.hasMore||acc.hasMore?'Some records exceed the 999-row query limit; displayed totals and lists are incomplete. ':''}{excluded>0?`${excluded} opportunities with missing or non-USD currency are excluded from dollar totals and breakdowns.`:''}</div>}
    <section className="metrics" aria-label="Executive metrics"><Metric label="PIPELINE" value={compact(sumForecast('Pipeline'))} detail="Forecast category · USD"/><Metric label="COMMIT" value={compact(sumForecast('Commit'))} detail="Forecast category · USD"/><Metric label="CLOSED WON" value={compact(sum(won.map(r=>val(r,'value'))))} detail={`${won.length} USD opportunities`} tone="success"/><Metric label="AT-RISK ACCOUNTS" value={String(riskAccounts.length)} detail={`${acc.items.length} total accounts`} tone="risk"/></section>
    <div className="section-heading"><div><div className="eyebrow">OPPORTUNITIES</div><h2>Pipeline composition</h2></div><span className="subtle">All time · USD values</span></div>
    <section className="grid two"><article className="panel"><div className="panel-head"><div><h3>Value by stage</h3><p>Includes closed and at-risk stages</p></div><span className="pill">{usd.length} deals</span></div><Bars rows={groups(usd,'stage','value',STAGES)} kind="money"/></article><article className="panel"><div className="panel-head"><div><h3>Value by forecast</h3><p>Categories as recorded in Salesforce</p></div></div><Bars rows={groups(usd,'forecast','value',FORECAST)} kind="money"/></article></section>
    <div className="section-heading"><div><div className="eyebrow">CUSTOMER PORTFOLIO</div><h2>Accounts &amp; attention</h2></div><span className="subtle">All accounts · all time</span></div>
    <section className="grid accounts"><article className="panel"><div className="panel-head"><div><h3>Account health</h3><p>Distribution by account count</p></div><span className="pill">{acc.items.length} accounts</span></div><Bars rows={groups(acc.items,'health','arr',['Healthy','At Risk','Cold','Unspecified'])} kind="count"/><div className="arr-line"><span>Total ARR · USD</span><strong title={dollars(sum(acc.items.map(r=>val(r,'arr'))))}>{compact(sum(acc.items.map(r=>val(r,'arr'))))}</strong></div></article><article className="panel"><div className="panel-head"><div><h3>Accounts by segment</h3><p>Distribution by account count</p></div></div><Bars rows={groups(acc.items,'segment','arr',['Enterprise','Mid Market','Commercial','SMB','Unspecified'])} kind="count"/></article></section>
    <section className="panel attention"><div className="panel-head"><div><h3>Needs attention</h3><p>At-risk records, sorted by value</p></div><div className="tabs" aria-label="At-risk record type"><button aria-pressed={tab==='opps'} onClick={()=>{setTab('opps');setExpanded(false)}}>Opportunities <span>{riskOpps.length}</span></button><button aria-pressed={tab==='accounts'} onClick={()=>{setTab('accounts');setExpanded(false)}}>Accounts <span>{riskAccounts.length}</span></button></div></div><div className="table-head"><span>{tab==='opps'?'OPPORTUNITY':'ACCOUNT'}</span><span>{tab==='opps'?'FORECAST':'SEGMENT'}</span><span>{tab==='opps'?'VALUE':'ARR'}</span></div>{visible.length?visible.map(r=><button className="table-row" key={refs.get(r)?.target.pageId} onClick={()=>open(r)}><span className="row-name">{text(r,'name')||'Untitled'} <span aria-hidden="true">↗</span></span><span className="row-sub">{sel(r,tab==='opps'?'forecast':'segment')}</span><strong>{tab==='opps' && text(r,'currency').trim().toUpperCase()!=='USD' ? '—' : dollars(val(r,tab==='opps'?'value':'arr'))}</strong></button>):<p className="empty">No at-risk {tab==='opps'?'opportunities':'accounts'}.</p>}{tableRows.length>6&&<button className="show-more" onClick={()=>setExpanded(!expanded)}>{expanded?'Show less':`Show all ${tableRows.length} records`} <span aria-hidden="true">{expanded?'↑':'↓'}</span></button>}</section>
    <footer>Data from Salesforce Opportunities and Accounts in Notion · Dollar totals exclude missing values{excluded>0?' and non-USD opportunities':''}. Select a record to open it.</footer>
  </main>
}
const root=document.getElementById('root'); if(!root) throw new Error('Missing root')
ReactDOM.createRoot(root).render(<NotionCustomBlock><App/></NotionCustomBlock>)
