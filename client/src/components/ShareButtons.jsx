import CopyButton from './CopyButton';

/** Copies a text, and on a phone also hands it to another app. */
export default function ShareButtons({ text, copyLabel }) {
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  // Closing the phone's own sheet counts as a failure, which needs no words.
  const share = () => navigator.share({ text }).catch(() => {});
  return (
    <div className="share-buttons">
      <CopyButton read={() => text}>{copyLabel}</CopyButton>
      {canShare && <button type="button" className="secondary" onClick={share}>ほかのアプリで送る</button>}
    </div>
  );
}
