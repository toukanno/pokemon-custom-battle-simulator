/** 広告を出すか。false にすると、サイトから広告がなくなる。 */
export const SHOP_AD_ENABLED = true;

/** 楽天に登録したアドレス。ほかの場所に広告を載せるのは、楽天の決まりで禁止されている。 */
export const REGISTERED_HOST = 'battle.toukanno.com';

/** 楽天アフィリエイトが発行したタグ。href と属性は書き換えない（規約で禁止）。リンクの文字だけは、商品が分かる範囲で変えてよい。 */
export const RAKUTEN_TAG =
  '<a href="https://hb.afl.rakuten.co.jp/ichiba/5bbab6b9.ef8e1d7f.5bbab6ba.0d8d7af4/?pc=https%3A%2F%2Fitem.rakuten.co.jp%2Fbook%2F18210484%2F&link_type=text&ut=eyJwYWdlIjoiaXRlbSIsInR5cGUiOiJ0ZXh0Iiwic2l6ZSI6IjI0MHgyNDAiLCJuYW0iOjEsIm5hbXAiOiJyaWdodCIsImNvbSI6MSwiY29tcCI6ImRvd24iLCJwcmljZSI6MCwiYm9yIjoxLCJjb2wiOjEsImJidG4iOjEsInByb2QiOjAsImFtcCI6ZmFsc2V9" target="_blank" rel="nofollow sponsored noopener" style="word-wrap:break-word;">楽天市場でNintendo Switch 2 Proコントローラーを見る</a>';

/** `preview` は、公開前に見た目を確かめるためのビルド。 */
export const showsShopAd = (hostname, preview = false, enabled = SHOP_AD_ENABLED) => enabled && (preview || hostname === REGISTERED_HOST);
