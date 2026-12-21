/** 還沒做的分頁：老實說還沒做，並說明之後會有什麼 */
export function Soon({ title, what }: { title: string; what: string }) {
  return (
    <main className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">下一階段製作</div>
          <h1 className="title">{title}</h1>
        </div>
      </div>
      <section className="card glass empty">
        <p style={{ margin: 0 }}>這一頁還沒做好。</p>
        <p className="small faint" style={{ marginBottom: 0 }}>{what}</p>
      </section>
    </main>
  )
}
