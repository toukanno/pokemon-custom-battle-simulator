import { SUPPORT_URL } from '../utils/supportLink';

/** 開始画面の「ほかの遊び方」の下と、対戦が終わった後の結果画面の一番下に置く応援リンク。出すかどうかは utils/supportLink.js で決める。 */
export default function SupportLink() {
  return (
    <p className="support-link">
      <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer">作者を応援する<span className="visually-hidden">（新しいタブで開く）</span></a>
      <small>同じ作者のRainbowMDのKo-fiページが開きます。</small>
    </p>
  );
}
