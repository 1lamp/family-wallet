import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { listPriceSourcesFn, createPriceSourceFn, fetchPriceSourceFn, setPriceSourceActiveFn, deletePriceSourceFn } from "./prices.functions";

type AssetOption = { id: string; name: string; type: string; purity: string | null };
type Source = Awaited<ReturnType<typeof listPriceSourcesFn>>[number];

export function PriceSourcesPanel({ assets, onRefresh }: { assets: AssetOption[]; onRefresh: () => Promise<void> }) {
  const [sources, setSources] = useState<Source[]>([]);
  const [name, setName] = useState("");
  const configurableAssets = assets.filter((asset) => !["gold", "coin", "currency", "crypto"].includes(asset.type));
  const [assetId, setAssetId] = useState(assets.find((asset) => !["gold", "coin", "currency", "crypto"].includes(asset.type))?.id ?? "");
  const [url, setUrl] = useState("");
  const [jsonPath, setJsonPath] = useState("data.price");
  const [provider, setProvider] = useState<"custom"|"tabloo"|"tsetmc">("tabloo");
  const [externalSymbol, setExternalSymbol] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const selectedAsset = configurableAssets.find((asset) => asset.id === assetId);
  const goldMarketSymbol = Number(selectedAsset?.purity) === 18 ? "GOLD_18K_IRR" : "GOLD_24K_IRR";
  const usesPurityPrice = selectedAsset?.type === "gold" && provider === "tabloo";

  useEffect(() => {
    if (!assetId && configurableAssets[0]?.id) setAssetId(configurableAssets[0].id);
  }, [assetId, configurableAssets]);

  useEffect(() => {
    let cancelled = false;
    void listPriceSourcesFn().then((rows) => { if (!cancelled) setSources(rows); })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : "دریافت منابع قیمت ناموفق بود."); });
    return () => { cancelled = true; };
  }, []);

  async function reload() {
    setSources(await listPriceSourcesFn());
  }
  async function run(action: () => Promise<unknown>) {
    setBusy(true); setError("");
    try { await action(); await reload(); await onRefresh(); }
    catch (e) { setError(e instanceof Error ? e.message : "عملیات انجام نشد."); }
    finally { setBusy(false); }
  }

  return <section className="rounded-2xl border p-4 grid gap-3">
    <div><h3 className="font-semibold">منابع قیمت آنلاین</h3><p className="text-xs text-muted-foreground mt-1">قیمت ارز، طلا، سکه و رمزارز از Iran Market و سهام و صندوق‌های بورسی از TSETMC دریافت می‌شوند. دریافت منابع سفارشی JSON نیز پشتیبانی می‌شود.</p></div>
    {configurableAssets.length ? <form className="grid md:grid-cols-2 gap-2" onSubmit={(event) => {
      event.preventDefault();
      void run(() => createPriceSourceFn({ data: { assetId, name, url, jsonPath, provider, externalSymbol: usesPurityPrice ? goldMarketSymbol : externalSymbol } }));
      setName(""); setUrl(""); setExternalSymbol("");
    }}>
      <label className="form-field">دارایی<select className="form-input" required value={assetId} onChange={(e) => setAssetId(e.target.value)}>{configurableAssets.map((asset) => <option key={asset.id} value={asset.id}>{asset.name}</option>)}</select></label>
      <label className="form-field">نام منبع<input className="form-input" required minLength={2} value={name} onChange={(e) => setName(e.target.value)} placeholder="مثلاً منبع قیمت صندوق"/></label>
      <label className="form-field">نوع منبع<select className="form-input" value={provider} onChange={(e) => setProvider(e.target.value as typeof provider)}><option value="tabloo">Iran Market</option><option value="tsetmc">TSETMC</option><option value="custom">سایت اختصاصی صندوق / JSON</option></select></label>
      {usesPurityPrice ? <div className="form-field rounded-lg border p-3"><span>شناسه قیمت بازار طلا</span><strong dir="ltr" className="block mt-1">{goldMarketSymbol}</strong><span className="text-xs text-muted-foreground block mt-1">قیمت بر اساس عیار {selectedAsset?.purity} انتخاب می‌شود؛ نام و نماد قلم طلا اثری ندارد.</span></div> : <label className="form-field">شناسه نماد / InsCode<input className="form-input" value={externalSymbol} onChange={(e) => setExternalSymbol(e.target.value)} placeholder={provider === "tabloo" ? "مثلاً USD_IRR_FREE یا COIN_QUARTER_IRR" : "کد نماد در TSETMC"}/></label>}
      {provider === "custom" && <><label className="form-field md:col-span-2">آدرس API (HTTPS)<input className="form-input" type="url" required value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://api.example.com/quote"/></label>
      <label className="form-field">مسیر JSON قیمت<input className="form-input" required value={jsonPath} onChange={(e) => setJsonPath(e.target.value)} placeholder="data.price"/></label>
      </>}
      <div className="flex items-end"><Button type="submit" disabled={busy || !assetId || (!usesPurityPrice && !externalSymbol.trim()) || (provider === "custom" && (!url || !jsonPath))}>افزودن منبع</Button></div>
    </form> : <p className="text-sm text-muted-foreground">قیمت طلا، سکه، ارز و رمزارز به‌صورت خودکار از روی عیار یا شناسه Iran Market دریافت می‌شود؛ برای این گروه‌ها نیازی به تعریف منبع جداگانه نیست.</p>}
    {sources.filter((source) => !["gold", "coin", "currency", "crypto"].includes(source.assetType)).length ? <div className="grid gap-2">{sources.filter((source) => !["gold", "coin", "currency", "crypto"].includes(source.assetType)).map((source) => <div key={source.id} className="rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2">
      <div className="min-w-0"><strong className="text-sm">{source.name}</strong><p className="text-xs text-muted-foreground">{source.assetName} · {source.provider} · {source.externalSymbol ?? source.jsonPath} · {source.isActive ? "فعال" : "غیرفعال"}</p>{source.url && <p className="text-xs text-muted-foreground truncate max-w-xl" dir="ltr">{source.url}</p>}{source.lastError && <p className="text-xs text-expense mt-1">{source.lastError}</p>}{source.lastFetchedAt && <p className="text-xs text-muted-foreground mt-1">آخرین دریافت: {new Date(source.lastFetchedAt).toLocaleString("fa-IR")}</p>}</div>
      <div className="flex gap-2"><Button size="sm" disabled={busy || !source.isActive} onClick={() => void run(() => fetchPriceSourceFn({ data: { id: source.id } }))}>دریافت قیمت</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => void run(() => setPriceSourceActiveFn({ data: { id: source.id, isActive: !source.isActive } }))}>{source.isActive ? "غیرفعال‌سازی" : "فعال‌سازی"}</Button><Button size="sm" variant="outline" className="text-expense" disabled={busy} onClick={() => { if (window.confirm(`منبع قیمت «${source.name}» حذف شود؟ تاریخچه قیمت‌ها حفظ خواهد شد.`)) void run(() => deletePriceSourceFn({ data: { id: source.id } })); }}><Trash2 size={14}/>حذف</Button></div>
    </div>)}</div> : <p className="text-sm text-muted-foreground">هنوز منبعی تعریف نشده است.</p>}
    {error && <p className="form-error" role="alert">{error}</p>}
    <p className="text-xs text-muted-foreground">فقط دامنه‌های HTTPS که در PRICE_SOURCE_ALLOWED_HOSTS سرور مجاز شده‌اند پذیرفته می‌شوند. قیمت دستی همچنان به‌عنوان روش جایگزین در دسترس است.</p>
  </section>;
}
