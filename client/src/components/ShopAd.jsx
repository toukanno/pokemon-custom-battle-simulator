import { RAKUTEN_TAG } from '../utils/shopAd';

/** 開始画面の一番下に置く、楽天市場の広告。出すかどうかは utils/shopAd.js で決める。 */
export default function ShopAd() {
  return (
    <aside className="shop-ad" aria-labelledby="shop-ad-title">
      <p className="shop-ad-mark"><span>広告</span> 楽天市場</p>
      <h3 id="shop-ad-title">スマホを立てて、じっくり対戦</h3>
      <p>手を空けて次の一手を考えたいときに。サンワダイレクトの折りたたみ式スタンドは、2つの関節で画面の角度を調節できます。</p>
      <div dangerouslySetInnerHTML={{ __html: RAKUTEN_TAG }} />
      <p className="shop-ad-notice">この広告リンクから購入すると、運営者が楽天アフィリエイトの紹介料を受け取ることがあります。リンクを開くまで、楽天への通信は発生しません。開いた先での情報の扱いは、<a href="https://privacy.rakuten.co.jp/" target="_blank" rel="noopener noreferrer">楽天グループの個人情報保護方針<span className="visually-hidden">（新しいタブで開く）</span></a>をご覧ください。</p>
    </aside>
  );
}
