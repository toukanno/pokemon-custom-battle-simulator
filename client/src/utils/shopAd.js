/** 広告を出すか。false にすると、サイトから広告がなくなる。 */
export const SHOP_AD_ENABLED = true;

/** 楽天に登録したアドレス。ほかの場所に広告を載せるのは、楽天の決まりで禁止されている。 */
export const REGISTERED_HOST = 'battle.toukanno.com';

/** 楽天アフィリエイトが発行したタグ。href、属性、文字のどれも書き換えない（規約で禁止）。 */
export const RAKUTEN_TAG =
  '<a href="https://hb.afl.rakuten.co.jp/ichiba/5bb14818.8642121e.5bb14819.bfa32aaa/?pc=https%3A%2F%2Fitem.rakuten.co.jp%2Fsanwadirect%2F200-stn036%2F&link_type=text&ut=eyJwYWdlIjoiaXRlbSIsInR5cGUiOiJ0ZXh0Iiwic2l6ZSI6IjI0MHgyNDAiLCJuYW0iOjEsIm5hbXAiOiJyaWdodCIsImNvbSI6MSwiY29tcCI6ImRvd24iLCJwcmljZSI6MSwiYm9yIjoxLCJjb2wiOjEsImJidG4iOjEsInByb2QiOjAsImFtcCI6ZmFsc2V9" target="_blank" rel="nofollow sponsored noopener" style="word-wrap:break-word;">楽天市場で折りたたみスマホスタンド（200-STN036）を見る</a>';

/** `preview` は、公開前に見た目を確かめるためのビルド。 */
export const showsShopAd = (hostname, preview = false, enabled = SHOP_AD_ENABLED) => enabled && (preview || hostname === REGISTERED_HOST);
