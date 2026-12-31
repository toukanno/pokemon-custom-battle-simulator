import { RAKUTEN_TAG } from '../utils/shopAd';

/** 開始画面の上のほうに置く、楽天市場の広告。出すかどうかは utils/shopAd.js で決める。 */
export default function ShopAd() {
  return (
    <aside className="shop-ad" aria-label="広告">
      <p className="shop-ad-mark"><span>広告</span> 楽天市場</p>
      <div dangerouslySetInnerHTML={{ __html: RAKUTEN_TAG }} />
      <p className="shop-ad-notice">このリンクから購入すると、運営者が楽天アフィリエイトの紹介料を受け取ることがあります。リンク先での情報の扱いは、<a href="https://privacy.rakuten.co.jp/" target="_blank" rel="noopener noreferrer">楽天グループの個人情報保護方針<span className="visually-hidden">（新しいタブで開く）</span></a>をご覧ください。</p>
    </aside>
  );
}
