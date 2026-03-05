import { useState, useMemo, useEffect } from "react";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Cell } from "recharts";

const STORAGE_KEY = "keiba_tracker_races";
const TICKET_TYPES = ["単勝", "複勝", "馬連", "馬単", "ワイド", "3連複", "3連単", "WIN5"];
const VENUES = ["東京", "中山", "阪神", "京都", "中京", "新潟", "福島", "札幌", "函館", "小倉"];

const initialForm = {
  date: new Date().toISOString().slice(0, 10),
  venue: "", raceName: "", raceNumber: "",
  horse: "", jockey: "", ticketType: "単勝",
  betAmount: "", payout: "", result: "", memo: "",
};

function loadRaces() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); } catch { return []; }
}

export default function KeibaTracker() {
  const [races, setRaces] = useState(loadRaces);
  const [form, setForm] = useState(initialForm);
  const [activeTab, setActiveTab] = useState("dashboard");
  const [editId, setEditId] = useState(null);
  const [filterMonth, setFilterMonth] = useState("all");

  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(races)); }, [races]);

  const handleChange = (e) => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = () => {
    if (!form.date || !form.betAmount) return;
    const bet = Number(form.betAmount) || 0;
    const payout = Number(form.payout) || 0;
    const entry = { ...form, bet, payout, profit: payout - bet, id: editId || Date.now().toString() };
    if (editId) { setRaces(r => r.map(x => x.id === editId ? entry : x)); setEditId(null); }
    else setRaces(r => [entry, ...r]);
    setForm(initialForm);
    setActiveTab("history");
  };

  const handleEdit = (race) => {
    setForm({ ...race, betAmount: race.bet });
    setEditId(race.id);
    setActiveTab("input");
  };

  const handleDelete = (id) => setRaces(r => r.filter(x => x.id !== id));

  const months = useMemo(() => [...new Set(races.map(r => r.date.slice(0, 7)))].sort().reverse(), [races]);

  const filtered = useMemo(() =>
    filterMonth === "all" ? races : races.filter(r => r.date.startsWith(filterMonth)), [races, filterMonth]);

  const stats = useMemo(() => {
    const total = filtered.length;
    const totalBet = filtered.reduce((a, r) => a + r.bet, 0);
    const totalPayout = filtered.reduce((a, r) => a + r.payout, 0);
    const hits = filtered.filter(r => r.payout > 0).length;
    return {
      total, totalBet, totalPayout,
      profit: totalPayout - totalBet,
      hitRate: total > 0 ? (hits / total * 100).toFixed(1) : "0.0",
      roi: totalBet > 0 ? (totalPayout / totalBet * 100).toFixed(1) : "0.0",
    };
  }, [filtered]);

  const chartData = useMemo(() => {
    let cum = 0;
    return [...filtered].sort((a, b) => a.date.localeCompare(b.date)).map((r, i) => {
      cum += r.profit;
      return { n: i + 1, profit: r.profit, cum, label: r.raceName || r.horse || `R${i+1}` };
    });
  }, [filtered]);

  const ticketStats = useMemo(() => {
    const m = {};
    filtered.forEach(r => {
      if (!m[r.ticketType]) m[r.ticketType] = { type: r.ticketType, count: 0, profit: 0, hit: 0 };
      m[r.ticketType].count++;
      m[r.ticketType].profit += r.profit;
      if (r.payout > 0) m[r.ticketType].hit++;
    });
    return Object.values(m).sort((a, b) => b.count - a.count);
  }, [filtered]);

  const yen = (n) => `¥${Math.abs(n).toLocaleString()}`;
  const signed = (n) => (n >= 0 ? "+" : "-") + yen(n);
  const profitClass = (n) => n > 0 ? "pos" : n < 0 ? "neg" : "zero";

  return (
    <div className="app">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Noto+Serif+JP:wght@400;500;700&family=Zen+Old+Mincho:wght@400;700;900&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        .app { min-height: 100vh; background: #080709; color: #ddd5c0; font-family: 'Noto Serif JP', serif; }
        ::-webkit-scrollbar { width: 5px; } ::-webkit-scrollbar-thumb { background: #6b500f; }

        /* Header */
        .header { background: linear-gradient(180deg, #0d0b08 0%, #080709 100%); border-bottom: 1px solid #1c1810; padding: 18px 28px; display: flex; align-items: center; justify-content: space-between; }
        .logo-sub { font-size: 10px; letter-spacing: 5px; color: #6b500f; margin-bottom: 4px; text-transform: uppercase; }
        .logo-main { font-family: 'Zen Old Mincho', serif; font-size: 26px; font-weight: 900; background: linear-gradient(135deg, #8b6508, #e8be30, #8b6508); -webkit-background-clip: text; -webkit-text-fill-color: transparent; letter-spacing: 4px; }

        /* Nav */
        .nav { display: flex; gap: 0; border-bottom: 1px solid #1c1810; padding: 0 28px; background: #080709; }
        .nav-btn { background: none; border: none; border-bottom: 2px solid transparent; color: #5a4a30; cursor: pointer; padding: 12px 22px; font-family: inherit; font-size: 13px; letter-spacing: 2px; transition: all .2s; }
        .nav-btn.active { color: #e8be30; border-bottom-color: #e8be30; }
        .nav-btn:hover:not(.active) { color: #a07820; }

        /* Layout */
        .main { padding: 28px; max-width: 1000px; margin: 0 auto; }
        .section-label { font-size: 10px; letter-spacing: 4px; color: #5a4a30; margin-bottom: 18px; text-transform: uppercase; }

        /* Cards */
        .card { background: #0e0c09; border: 1px solid #1c1810; border-radius: 3px; padding: 22px; }
        .stat-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; margin-bottom: 28px; }
        .stat-card { background: #0e0c09; border: 1px solid #1c1810; border-top: 2px solid #6b500f; border-radius: 3px; padding: 18px; }
        .stat-label { font-size: 10px; letter-spacing: 3px; color: #5a4a30; margin-bottom: 10px; }
        .stat-value { font-family: 'Zen Old Mincho', serif; font-size: 22px; font-weight: 700; color: #e8be30; }
        .stat-value.pos { color: #5ac880; } .stat-value.neg { color: #e06060; }
        .stat-sub { font-size: 11px; color: #3a3020; margin-top: 4px; }

        /* Filter */
        .filter-row { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-bottom: 22px; }
        .filter-btn { background: none; border: 1px solid #1c1810; color: #5a4a30; padding: 4px 14px; font-family: inherit; font-size: 12px; border-radius: 2px; cursor: pointer; transition: all .2s; letter-spacing: 1px; }
        .filter-btn.on { border-color: #6b500f; color: #e8be30; background: #130f08; }
        .filter-btn:hover:not(.on) { border-color: #3a3020; color: #a07820; }

        /* Table */
        .table-head { display: grid; grid-template-columns: 85px 1fr 72px 75px 75px 88px 64px; gap: 8px; padding: 10px 20px; border-bottom: 1px solid #1c1810; font-size: 10px; letter-spacing: 2px; color: #3a3020; }
        .table-row { display: grid; grid-template-columns: 85px 1fr 72px 75px 75px 88px 64px; gap: 8px; padding: 12px 20px; border-bottom: 1px solid #120f09; align-items: center; font-size: 13px; transition: background .15s; }
        .table-row:hover { background: #0d0b08; }
        .badge { display: inline-block; padding: 2px 7px; border-radius: 2px; font-size: 11px; background: #140f09; border: 1px solid #2a2010; color: #9a8060; }
        .pos { color: #5ac880; } .neg { color: #e06060; } .zero { color: #5a4a30; }

        /* Form */
        .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 14px; }
        .field-label { font-size: 10px; letter-spacing: 2px; color: #5a4a30; margin-bottom: 6px; }
        .input { width: 100%; background: #130f08; border: 1px solid #1c1810; border-radius: 2px; color: #ddd5c0; padding: 9px 12px; font-family: inherit; font-size: 13px; outline: none; transition: border .2s; }
        .input:focus { border-color: #6b500f; }
        select.input option { background: #130f08; }
        textarea.input { resize: vertical; }
        .preview { background: #0a0806; border: 1px solid #1c1810; border-radius: 3px; padding: 14px 18px; margin-bottom: 18px; display: flex; align-items: center; gap: 20px; }
        .preview-label { font-size: 11px; color: #5a4a30; letter-spacing: 1px; }
        .preview-value { font-family: 'Zen Old Mincho', serif; font-size: 22px; font-weight: 700; }

        /* Buttons */
        .btn-primary { background: linear-gradient(135deg, #6b500f, #c9a120); border: none; color: #080709; padding: 11px 28px; font-family: inherit; font-size: 14px; font-weight: 700; border-radius: 2px; cursor: pointer; letter-spacing: 2px; transition: opacity .2s; }
        .btn-primary:hover { opacity: .8; }
        .btn-ghost { background: none; border: 1px solid #1c1810; color: #5a4a30; padding: 9px 18px; font-family: inherit; font-size: 12px; border-radius: 2px; cursor: pointer; transition: all .2s; letter-spacing: 1px; }
        .btn-ghost:hover { border-color: #3a3020; color: #9a7840; }
        .btn-del { background: none; border: 1px solid #1c1010; color: #5a2a2a; padding: 4px 8px; font-family: inherit; font-size: 11px; border-radius: 2px; cursor: pointer; transition: all .2s; }
        .btn-del:hover { border-color: #5a2a2a; color: #e06060; }
        .btn-edit { background: none; border: 1px solid #1c1810; color: #5a4a30; padding: 4px 8px; font-family: inherit; font-size: 11px; border-radius: 2px; cursor: pointer; transition: all .2s; }
        .btn-edit:hover { border-color: #3a3020; color: #9a7840; }
        .add-btn { background: linear-gradient(135deg, #6b500f, #c9a120); border: none; color: #080709; padding: 10px 22px; font-family: inherit; font-size: 13px; font-weight: 700; border-radius: 2px; cursor: pointer; letter-spacing: 2px; transition: opacity .2s; }
        .add-btn:hover { opacity: .8; }

        .divider { height: 1px; background: linear-gradient(90deg, transparent, #1c1810, transparent); margin: 24px 0; }
        .empty { text-align: center; padding: 70px 0; color: #2a2010; }
        .empty-icon { font-size: 48px; margin-bottom: 14px; filter: grayscale(1) opacity(.3); }
        .ticket-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 10px; }
        .ticket-item { background: #0a0806; border: 1px solid #1c1810; border-radius: 3px; padding: 12px 16px; display: flex; justify-content: space-between; align-items: center; }
        @media (max-width: 680px) {
          .table-head, .table-row { grid-template-columns: 75px 1fr 65px 70px 60px; }
          .table-head > span:nth-child(6), .table-row > span:nth-child(6) { display: none; }
          .form-grid { grid-template-columns: 1fr; }
        }
      `}</style>

      <div className="header">
        <div>
          <div className="logo-sub">Personal Record</div>
          <div className="logo-main">競馬記録帳</div>
        </div>
        <button className="add-btn" onClick={() => { setForm(initialForm); setEditId(null); setActiveTab("input"); }}>
          ＋ 追加
        </button>
      </div>

      <div className="nav">
        {[["dashboard","ダッシュボード"],["history","レース履歴"],["input","記録入力"]].map(([k,l]) => (
          <button key={k} className={`nav-btn${activeTab===k?" active":""}`} onClick={() => setActiveTab(k)}>{l}</button>
        ))}
      </div>

      <div className="main">
        {/* Filter */}
        <div className="filter-row">
          <span style={{fontSize:10,color:"#3a3020",letterSpacing:2}}>期間</span>
          <button className={`filter-btn${filterMonth==="all"?" on":""}`} onClick={() => setFilterMonth("all")}>全期間</button>
          {months.map(m => (
            <button key={m} className={`filter-btn${filterMonth===m?" on":""}`} onClick={() => setFilterMonth(m)}>
              {m.replace("-","年")}月
            </button>
          ))}
        </div>

        {/* DASHBOARD */}
        {activeTab === "dashboard" && <>
          <div className="section-label">統計サマリー</div>
          <div className="stat-grid">
            <div className="stat-card">
              <div className="stat-label">総レース数</div>
              <div className="stat-value">{stats.total}<span style={{fontSize:14,marginLeft:4}}>戦</span></div>
            </div>
            <div className="stat-card">
              <div className="stat-label">収支合計</div>
              <div className={`stat-value ${profitClass(stats.profit)}`}>{signed(stats.profit)}</div>
              <div className="stat-sub">投資 {yen(stats.totalBet)}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">回収率</div>
              <div className={`stat-value ${Number(stats.roi)>=100?"pos":"neg"}`}>{stats.roi}%</div>
              <div className="stat-sub">払戻 {yen(stats.totalPayout)}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">的中率</div>
              <div className="stat-value">{stats.hitRate}%</div>
            </div>
          </div>

          {chartData.length > 1 && <>
            <div className="divider" />
            <div className="section-label">累計収支推移</div>
            <div className="card" style={{marginBottom:20}}>
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={chartData} margin={{top:8,right:16,left:0,bottom:0}}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#161210" />
                  <XAxis dataKey="n" stroke="#1c1810" tick={{fill:"#3a3020",fontSize:11}} />
                  <YAxis stroke="#1c1810" tick={{fill:"#3a3020",fontSize:11}} tickFormatter={v=>`¥${(v/1000).toFixed(0)}k`} />
                  <Tooltip contentStyle={{background:"#0e0c09",border:"1px solid #1c1810",borderRadius:3,fontSize:12}} labelStyle={{color:"#5a4a30"}} formatter={(v)=>[signed(v),"累計収支"]} />
                  <ReferenceLine y={0} stroke="#2a2010" strokeDasharray="4 4" />
                  <Line type="monotone" dataKey="cum" stroke="#c9a120" strokeWidth={2} dot={false} activeDot={{r:4,fill:"#e8be30"}} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="section-label">レース別損益</div>
            <div className="card" style={{marginBottom:20}}>
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={chartData} margin={{top:8,right:16,left:0,bottom:0}}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#161210" />
                  <XAxis dataKey="n" stroke="#1c1810" tick={{fill:"#3a3020",fontSize:11}} />
                  <YAxis stroke="#1c1810" tick={{fill:"#3a3020",fontSize:11}} tickFormatter={v=>`¥${(v/1000).toFixed(0)}k`} />
                  <Tooltip contentStyle={{background:"#0e0c09",border:"1px solid #1c1810",borderRadius:3,fontSize:12}} formatter={(v,_,p)=>[signed(v), p.payload.label]} />
                  <ReferenceLine y={0} stroke="#2a2010" />
                  <Bar dataKey="profit" radius={[2,2,0,0]}>
                    {chartData.map((d,i) => <Cell key={i} fill={d.profit>=0?"#4a9860":"#b04040"} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </>}

          {ticketStats.length > 0 && <>
            <div className="divider" />
            <div className="section-label">馬券種別　成績</div>
            <div className="ticket-grid">
              {ticketStats.map(t => (
                <div key={t.type} className="ticket-item">
                  <span><span className="badge">{t.type}</span><span style={{fontSize:12,color:"#3a3020",marginLeft:8}}>{t.count}回</span></span>
                  <span style={{fontSize:13,fontWeight:600}} className={profitClass(t.profit)}>{signed(t.profit)}</span>
                </div>
              ))}
            </div>
          </>}

          {races.length === 0 && (
            <div className="empty">
              <div className="empty-icon">🏇</div>
              <div style={{fontSize:13,letterSpacing:3}}>レースを追加してください</div>
            </div>
          )}
        </>}

        {/* HISTORY */}
        {activeTab === "history" && <>
          <div className="section-label">レース履歴 {filtered.length > 0 && `（${filtered.length}件）`}</div>
          {filtered.length === 0
            ? <div className="empty"><div className="empty-icon">📋</div><div style={{fontSize:13,letterSpacing:3}}>記録がありません</div></div>
            : <div className="card" style={{padding:0}}>
                <div className="table-head">
                  <span>日付</span><span>レース / 馬名</span><span>馬券</span><span>投資</span><span>払戻</span><span>損益</span><span></span>
                </div>
                {filtered.map(r => (
                  <div key={r.id} className="table-row">
                    <span style={{fontSize:12,color:"#3a3020"}}>{r.date.slice(5).replace("-","/")}{r.venue&&<span style={{display:"block",fontSize:10}}>{r.venue}{r.raceNumber&&` ${r.raceNumber}R`}</span>}</span>
                    <div>
                      <div style={{fontSize:13}}>{r.raceName||r.horse||"—"}</div>
                      {r.horse&&r.raceName&&<div style={{fontSize:11,color:"#3a3020"}}>{r.horse}{r.jockey&&` / ${r.jockey}`}</div>}
                    </div>
                    <span><span className="badge">{r.ticketType}</span></span>
                    <span>{yen(r.bet)}</span>
                    <span style={{color:r.payout>0?"#ddd5c0":"#3a3020"}}>{r.payout>0?yen(r.payout):"—"}</span>
                    <span style={{fontWeight:600}} className={profitClass(r.profit)}>{signed(r.profit)}</span>
                    <span style={{display:"flex",gap:4}}>
                      <button className="btn-edit" onClick={()=>handleEdit(r)}>編集</button>
                      <button className="btn-del" onClick={()=>handleDelete(r.id)}>×</button>
                    </span>
                  </div>
                ))}
              </div>
          }
        </>}

        {/* INPUT */}
        {activeTab === "input" && <>
          <div className="section-label">{editId?"レース編集":"新規レース追加"}</div>
          <div className="card">
            <div className="form-grid">
              {[
                {name:"date",label:"日付 *",type:"date"},
                {name:"venue",label:"競馬場",type:"select",opts:VENUES},
                {name:"raceName",label:"レース名",placeholder:"例：日本ダービー"},
                {name:"raceNumber",label:"レース番号",placeholder:"例：11"},
                {name:"horse",label:"出走馬",placeholder:"例：イクイノックス"},
                {name:"jockey",label:"騎手",placeholder:"例：ルメール"},
                {name:"ticketType",label:"馬券種類",type:"select",opts:TICKET_TYPES},
                {name:"result",label:"着順・結果",placeholder:"例：1着 / ハズレ"},
                {name:"betAmount",label:"購入金額（円） *",type:"number",placeholder:"例：1000"},
                {name:"payout",label:"払戻金額（円）",type:"number",placeholder:"例：3500"},
              ].map(f => (
                <div key={f.name}>
                  <div className="field-label">{f.label}</div>
                  {f.type === "select"
                    ? <select name={f.name} value={form[f.name]} onChange={handleChange} className="input">
                        <option value="">選択...</option>
                        {f.opts.map(o=><option key={o}>{o}</option>)}
                      </select>
                    : <input type={f.type||"text"} name={f.name} value={f.name==="payout"?form.payout:form[f.name]} onChange={handleChange} className="input" placeholder={f.placeholder} />
                  }
                </div>
              ))}
            </div>
            <div style={{marginBottom:18}}>
              <div className="field-label">メモ（出走馬の状態・オッズ・感想など）</div>
              <textarea name="memo" value={form.memo} onChange={handleChange} className="input" rows={3} placeholder="自由記述..." />
            </div>

            {form.betAmount && (
              <div className="preview">
                <span className="preview-label">損益プレビュー</span>
                <span className={`preview-value ${profitClass(Number(form.payout||0)-Number(form.betAmount||0))}`}>
                  {signed(Number(form.payout||0)-Number(form.betAmount||0))}
                </span>
                {Number(form.betAmount)>0 && (
                  <span style={{fontSize:12,color:"#3a3020",marginLeft:"auto"}}>
                    回収率 {(Number(form.payout||0)/Number(form.betAmount)*100).toFixed(0)}%
                  </span>
                )}
              </div>
            )}

            <div style={{display:"flex",gap:12}}>
              <button className="btn-primary" onClick={handleSubmit}>{editId?"更新する":"記録する"}</button>
              <button className="btn-ghost" onClick={()=>{setForm(initialForm);setEditId(null);}}>リセット</button>
            </div>
          </div>
        </>}
      </div>
    </div>
  );
}
