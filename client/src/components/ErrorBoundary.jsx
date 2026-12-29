import { Component } from 'react';
import { forgetMatch } from '../utils/storage';

/** Keeps a match that can't be shown from leaving an empty page behind on every visit. */
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="page-failed">
        <p role="alert">画面を表示できませんでした。途中の対戦を終わらせて、最初の画面に戻ります。チームは残ります。</p>
        <button type="button" className="quick-match" onClick={() => { forgetMatch(); window.location.reload(); }}>最初の画面に戻る</button>
      </main>
    );
  }
}
