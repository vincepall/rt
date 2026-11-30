  // --- UI Controller (Universeel op elke pagina) ---
  let assistantModal = null;
  let recognition = null;
  let isRecording = null;
  let toggleInfoPanel = function() {};

  function injectStyles() {
    if (typeof document === "undefined" || document.getElementById("rt-ai-injected-styles")) return;
    if (document.querySelector) {
      const vpMeta = document.querySelector('meta[name="viewport"]');
      if (vpMeta) {
        const vpContent = vpMeta.getAttribute("content") || "";
        if (!vpContent.includes("interactive-widget")) {
          vpMeta.setAttribute("content", vpContent + ", interactive-widget=resizes-content");
        }
      }
    }
    const style = document.createElement("style");
    style.id = "rt-ai-injected-styles";
    style.textContent = `
      .rt-ai-mic-btn {
        background-color: #F5DF4D;
        color: #111;
        border: 2px solid #333;
        border-radius: 50%;
        width: 52px;
        height: 52px;
        font-size: 22px;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        transition: transform 0.15s, background-color 0.15s;
        vertical-align: middle;
        position: relative;
        flex-shrink: 0;
        user-select: none !important;
        -webkit-user-select: none !important;
        -webkit-touch-callout: none !important;
        touch-action: none !important;
      }
      .rt-ai-mic-btn:hover {
        transform: scale(1.06);
        background-color: #ffd700;
      }
      .rt-ai-mic-btn:active, .rt-ai-mic-btn.recording {
        background-color: #ff3b30 !important;
        color: #fff !important;
        border-color: #fff !important;
        transform: scale(0.96);
        animation: rtPulse 1.2s infinite;
      }
      .rt-ai-mic-btn .ai-badge {
        position: absolute;
        bottom: -2px;
        right: -3px;
        background: #111;
        color: #F5DF4D;
        font-size: 8px;
        font-weight: 800;
        padding: 1px 3px;
        border-radius: 4px;
        border: 1px solid #F5DF4D;
        letter-spacing: 0.5px;
        font-family: 'Roboto Condensed', sans-serif;
        pointer-events: none;
      }
      .rt-ai-trigger-btn {
        background-color: #F5DF4D;
        color: #000000;
        border: 4px solid #333333;
        border-radius: 1.05em;
        padding: 6px 18px;
        font-size: 1.1rem;
        font-weight: 700;
        font-family: 'Roboto Condensed', sans-serif;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        box-shadow: 3px 3px 7px rgba(0, 0, 0, 0.25);
        transition: transform 0.2s ease, background-color 0.2s ease, box-shadow 0.2s ease;
        flex-shrink: 0;
        height: 44px;
        box-sizing: border-box;
        text-shadow: none;
      }
      .rt-ai-trigger-btn:hover {
        transform: scale(1.04);
        background-color: #ffe600;
        border-color: #000000;
        box-shadow: 3px 5px 12px rgba(0, 0, 0, 0.35);
      }
      .rt-ai-trigger-btn i {
        font-size: 1.15rem;
        color: #000000;
      }
      .rt-ai-trigger-btn.recording {
        background-color: #ff3b30;
        color: #ffffff;
        border-color: #ffffff;
        animation: rtPulse 1.2s infinite;
      }
      .rt-ai-trigger-btn.recording i {
        color: #ffffff;
      }
      @keyframes rtPulse {
        0% { box-shadow: 0 0 0 0 rgba(255, 59, 48, 0.7); }
        70% { box-shadow: 0 0 0 14px rgba(255, 59, 48, 0); }
        100% { box-shadow: 0 0 0 0 rgba(255, 59, 48, 0); }
      }
      .rt-ai-modal-overlay {
        position: fixed;
        top: 0; left: 0; width: 100%; height: 100%;
        background: rgba(0, 0, 0, 0.78);
        z-index: 10000;
        display: none;
        align-items: center;
        justify-content: center;
        padding: 16px;
        box-sizing: border-box;
        overscroll-behavior: none !important;
        touch-action: none;
      }
      .rt-ai-modal {
        background: #181a20;
        color: #e5e7eb;
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-top: 2px solid rgba(245, 223, 77, 0.7);
        border-radius: 16px;
        width: min(920px, 94vw);
        height: min(880px, 90vh);
        min-height: min(560px, 85vh);
        padding: 18px 22px;
        box-sizing: border-box;
        box-shadow: 0 20px 56px rgba(0, 0, 0, 0.78);
        font-family: 'Roboto Condensed', sans-serif;
        text-align: left;
        display: flex;
        flex-direction: column;
        overscroll-behavior: none !important;
        position: relative !important;
      }
      .rt-ai-modal-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 10px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        padding-bottom: 8px;
        flex-shrink: 0;
        touch-action: none !important;
      }
      .rt-ai-modal-header h3 {
        margin: 0;
        color: #F5DF4D;
        font-size: 1.32rem;
        font-family: 'Roboto Condensed', sans-serif;
        display: flex;
        align-items: center;
        gap: 9px;
      }
      .rt-ai-modal-title-group {
        display: flex;
        flex-direction: column;
        min-width: 0;
      }
      .rt-ai-modal-subtitle {
        font-size: 0.75rem;
        color: #94a3b8;
        margin-top: 2px;
        font-family: 'Roboto Condensed', sans-serif;
        line-height: 1.2;
        font-weight: normal;
      }
      .rt-ai-close-btn {
        background: none;
        border: none;
        color: #aaa;
        font-size: 28px;
        cursor: pointer;
        line-height: 1;
        padding: 4px;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .rt-ai-close-btn:hover { color: #fff; }
      .rt-ai-info-btn {
        background: none;
        border: none;
        color: #888;
        font-size: 19px;
        cursor: pointer;
        padding: 6px;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: color 0.2s;
      }
      .rt-ai-info-btn:hover { color: #F5DF4D !important; }
      .rt-ai-info-panel {
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: #181a20;
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-top: 2px solid rgba(245, 223, 77, 0.7);
        border-radius: 15px;
        z-index: 70;
        padding: 16px 18px;
        display: flex;
        flex-direction: column;
        box-sizing: border-box;
        box-shadow: 0 10px 32px rgba(0, 0, 0, 0.85);
      }
      .rt-ai-info-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        border-bottom: 1px solid #444;
        padding-bottom: 8px;
        margin-bottom: 12px;
        flex-shrink: 0;
      }
      .rt-ai-info-header h4 {
        margin: 0;
        color: #F5DF4D;
        font-size: 1.15rem;
        display: flex;
        align-items: center;
        font-family: 'Roboto Condensed', sans-serif;
      }
      .rt-ai-info-close {
        background: none;
        border: none;
        color: #aaa;
        font-size: 26px;
        cursor: pointer;
        line-height: 1;
        padding: 2px 6px;
      }
      .rt-ai-info-close:hover { color: #fff; }
      .rt-ai-info-body {
        flex: 1 1 auto;
        overflow-y: auto;
        -webkit-overflow-scrolling: touch;
        font-size: 0.95rem;
        color: #ddd;
        line-height: 1.5;
        padding-right: 4px;
        font-family: 'Roboto Condensed', sans-serif;
      }
      .rt-ai-info-body p {
        margin: 0 0 8px 0;
      }
      .rt-ai-info-ok-btn {
        background: #F5DF4D;
        color: #000;
        font-weight: bold;
        border: none;
        border-radius: 8px;
        padding: 10px 16px;
        font-size: 1rem;
        cursor: pointer;
        margin-top: 12px;
        flex-shrink: 0;
        transition: background 0.15s, transform 0.15s;
        font-family: 'Roboto Condensed', sans-serif;
      }
      .rt-ai-info-ok-btn:hover {
        background: #ffe642;
        transform: scale(1.02);
      }
      .rt-ai-transcript {
        font-size: 0.84rem;
        color: #94a3b8;
        margin-bottom: 8px;
        font-family: 'Roboto Condensed', sans-serif;
        flex-shrink: 0;
        min-height: 18px;
        touch-action: none !important;
      }
      .rt-ai-response-wrap {
        position: relative;
        flex: 1 1 auto;
        min-height: 0;
        display: flex;
        flex-direction: column;
        margin-bottom: 10px;
      }
      .rt-ai-response-box {
        position: relative;
        background: #1f222a;
        border: 1px solid rgba(255, 255, 255, 0.07);
        padding: 16px 18px;
        border-radius: 12px;
        margin-bottom: 0;
        line-height: 1.6;
        font-size: 1rem;
        color: #e5e7eb;
        font-family: 'Roboto Condensed', sans-serif;
        flex: 1 1 auto;
        min-height: 0;
        overflow-y: auto;
        -webkit-overflow-scrolling: touch;
        overscroll-behavior: contain !important;
        touch-action: pan-y !important;
      }
      .rt-ai-scroll-fade {
        position: absolute;
        left: 1px;
        right: 1px;
        bottom: 1px;
        height: 30px;
        border-radius: 0 0 11px 11px;
        background: linear-gradient(to bottom, rgba(31, 34, 42, 0), rgba(31, 34, 42, 0.94));
        pointer-events: none;
        opacity: 0;
        transition: opacity 0.2s ease;
        z-index: 6;
      }
      .rt-ai-scroll-fade.visible {
        opacity: 1;
      }
      .rt-ai-scroll-hint {
        position: absolute;
        right: 10px;
        bottom: 8px;
        width: 28px;
        height: 28px;
        border-radius: 50%;
        background: rgba(20, 22, 28, 0.86);
        border: 1px solid rgba(255, 255, 255, 0.16);
        color: #cbd5e1;
        font-size: 0.78rem;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.45);
        opacity: 0;
        pointer-events: none;
        transform: translateY(4px);
        transition: opacity 0.2s ease, transform 0.2s ease, border-color 0.15s ease, color 0.15s ease;
        z-index: 7;
        padding: 0;
      }
      .rt-ai-scroll-hint.visible {
        opacity: 1;
        pointer-events: auto;
        transform: translateY(0);
      }
      .rt-ai-scroll-hint:hover,
      .rt-ai-scroll-hint:active {
        border-color: rgba(245, 223, 77, 0.55);
        color: #F5DF4D;
      }
      .rt-ai-start-welcome {
        color: #ddd;
        font-size: 0.96rem;
        line-height: 1.45;
      }
      .rt-ai-start-examples {
        list-style: none;
        margin: 10px 0 0 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .rt-ai-start-example-item {
        display: flex;
        align-items: flex-start;
        gap: 8px;
      }
      .rt-ai-start-example-icon {
        background: none;
        border: 1px solid rgba(245, 223, 77, 0.35);
        color: #F5DF4D;
        width: 22px;
        height: 22px;
        min-width: 22px;
        border-radius: 50%;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 0.62rem;
        padding: 0 0 0 1px;
        margin-top: 2px;
        cursor: pointer;
        opacity: 0.8;
        transition: opacity 0.15s, background 0.15s, transform 0.15s;
      }
      .rt-ai-start-example-icon:hover,
      .rt-ai-start-example-icon:active {
        opacity: 1;
        background: rgba(245, 223, 77, 0.2);
        transform: scale(1.08);
      }
      .rt-ai-start-example-text {
        color: #ccc;
        font-size: 0.92rem;
        line-height: 1.4;
      }
      .rt-ai-response-box strong,
      .rt-ai-response-box b {
        color: #f0f0f0 !important;
        font-size: 1em !important;
        font-weight: 700 !important;
        letter-spacing: normal !important;
      }
      .rt-ai-response-box .rt-ai-focus-calc,
      .rt-ai-response-box .rt-ai-calc {
        line-height: 1.6;
      }
      .rt-ai-response-box .rt-ai-final-time,
      .rt-ai-response-box .rt-ai-final-time strong,
      .rt-ai-response-box .rt-ai-final-time b,
      .rt-ai-response-box .rt-ai-result,
      .rt-ai-response-box .rt-ai-result strong,
      .rt-ai-response-box .rt-ai-result b {
        color: #F5DF4D !important;
        font-size: 1.12em !important;
        font-weight: 800 !important;
        letter-spacing: 0.2px !important;
      }
      .rt-ai-response-box div.rt-ai-result {
        margin-top: 8px;
      }
      .rt-iqi-cards-wrapper {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        margin: 10px 0 6px 0;
      }
      .rt-iqi-card {
        position: relative;
        flex: 1 1 230px;
        max-width: 300px;
        height: 148px;
        border-radius: 10px;
        display: flex;
        flex-direction: column;
        align-items: stretch;
        padding: 9px 11px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.45);
        border: 1.5px solid rgba(255, 255, 255, 0.14);
        overflow: hidden;
        box-sizing: border-box;
      }
      .rt-iqi-card.en-set {
        background: linear-gradient(135deg, rgba(16, 72, 152, 0.45), rgba(10, 36, 92, 0.65));
        border-color: rgba(56, 139, 253, 0.35);
      }
      .rt-iqi-card.asme-set {
        background: linear-gradient(135deg, rgba(180, 92, 12, 0.45), rgba(112, 46, 6, 0.65));
        border-color: rgba(235, 134, 24, 0.35);
      }
      .rt-iqi-lead-label {
        font-weight: 800;
        font-size: 0.95rem;
        color: #e5e7eb;
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding-bottom: 5px;
        margin-bottom: 6px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.14);
        letter-spacing: 0.5px;
        user-select: none;
      }
      .rt-iqi-pos-badge {
        font-size: 0.74rem;
        font-weight: 700;
        color: #F5DF4D;
        background: rgba(245, 223, 77, 0.14);
        border: 1px solid rgba(245, 223, 77, 0.4);
        border-radius: 999px;
        padding: 1px 7px;
        letter-spacing: 0;
      }
      .rt-iqi-wires-container {
        display: flex;
        justify-content: space-between;
        align-items: stretch;
        flex-grow: 1;
        min-height: 0;
        padding: 2px 0;
        box-sizing: border-box;
      }
      .rt-iqi-wire-wrapper {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: space-between;
        flex: 1;
        min-width: 0;
      }
      .rt-iqi-wire-line {
        background-color: rgba(255, 255, 255, 0.28);
        flex-grow: 1;
        border-radius: 3px;
        margin: 0 auto;
        box-shadow: 0 0 2px rgba(0, 0, 0, 0.6);
      }
      .rt-iqi-wire-diameter {
        font-size: 0.64rem;
        color: #94a3b8;
        margin-bottom: 4px;
        line-height: 1;
      }
      .rt-iqi-wire-label {
        font-size: 0.72rem;
        color: #cbd5e1;
        margin-top: 4px;
        font-weight: 700;
        line-height: 1;
      }
      .rt-iqi-wire-wrapper.highlighted .rt-iqi-wire-line {
        background-color: #F5DF4D !important;
        box-shadow: 0 0 8px #F5DF4D, 0 0 14px rgba(245, 223, 77, 0.75);
        transform: scaleX(1.25);
      }
      .rt-iqi-wire-wrapper.highlighted .rt-iqi-wire-label {
        color: #F5DF4D !important;
        font-size: 0.78rem;
      }
      .rt-iqi-wire-wrapper.highlighted .rt-iqi-wire-diameter {
        color: #ffffff !important;
        font-weight: 700;
      }
      .rt-ai-timer-row {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        margin-top: 8px;
      }
      .rt-ai-timer-btn {
        background: rgba(245, 223, 77, 0.12);
        color: #F5DF4D;
        border: 1px solid rgba(245, 223, 77, 0.55);
        border-radius: 999px;
        padding: 5px 11px;
        font-family: 'Roboto Condensed', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        font-size: 0.82rem;
        font-weight: 700;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 5px;
        transition: background 0.15s, color 0.15s, transform 0.1s;
      }
      .rt-ai-timer-btn:hover {
        background: #F5DF4D;
        color: #16181d;
      }
      .rt-ai-timer-btn:active {
        transform: scale(0.96);
      }
      #rt-ai-timer-overlay {
        position: fixed;
        inset: 0;
        z-index: 100005;
        background: rgba(0, 0, 0, 0.82);
        backdrop-filter: blur(4px);
        display: none;
        align-items: center;
        justify-content: center;
        padding: 16px;
      }
      #rt-ai-timer-overlay.open {
        display: flex;
      }
      .rt-ai-timer-card {
        width: 100%;
        max-width: 340px;
        background: #1c1f26;
        border: 2px solid #3c4252;
        border-radius: 16px;
        padding: 20px 18px;
        color: #f4f4f4;
        text-align: center;
        box-shadow: 0 14px 36px rgba(0, 0, 0, 0.8);
        font-family: 'Roboto Condensed', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        text-shadow: none;
      }
      .rt-ai-timer-card button {
        font-family: 'Roboto Condensed', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      }
      .rt-ai-timer-card.is-alarm {
        border-color: #ef4444;
        animation: rtAiTimerFlash 0.55s infinite alternate;
      }
      @keyframes rtAiTimerFlash {
        from { background: #1c1f26; box-shadow: 0 0 12px rgba(239, 68, 68, 0.45); }
        to { background: #4c1518; box-shadow: 0 0 28px rgba(239, 68, 68, 0.9); }
      }
      .rt-ai-timer-title {
        font-size: 0.95rem;
        font-weight: 700;
        color: #cbd5e1;
        margin-bottom: 10px;
      }
      .rt-ai-timer-clock {
        font-size: 3.1rem;
        font-weight: 800;
        color: #F5DF4D;
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        letter-spacing: 2px;
        background: #12141a;
        border: 1px solid #323746;
        border-radius: 12px;
        padding: 14px 10px;
        margin-bottom: 14px;
      }
      .rt-ai-timer-actions {
        display: flex;
        gap: 8px;
        justify-content: center;
      }
      .rt-ai-timer-actions button {
        flex: 1;
        padding: 10px 8px;
        border: none;
        border-radius: 8px;
        font-weight: 700;
        font-size: 0.9rem;
        cursor: pointer;
      }
      .rt-ai-timer-start { background: #F5DF4D; color: #14161b; }
      .rt-ai-timer-pause { background: #f59e0b; color: #14161b; }
      .rt-ai-timer-reset { background: #374151; color: #f4f4f4; }
      .rt-ai-timer-stop-alarm { background: #ef4444; color: #fff; width: 100%; margin-bottom: 8px; padding: 11px; border: none; border-radius: 8px; font-weight: 800; font-size: 0.95rem; cursor: pointer; display: none; }
      .rt-ai-timer-footer { display: flex; gap: 8px; margin-top: 10px; }
      .rt-ai-timer-min,
      .rt-ai-timer-close { flex: 1; background: transparent; color: #cbd5e1; border: 1px solid #3c4252 !important; padding: 8px 6px; border-radius: 8px; font-weight: 600; font-size: 0.85rem; cursor: pointer; }
      .rt-ai-timer-min:hover { color: #F5DF4D; border-color: rgba(245, 223, 77, 0.55) !important; }
      .rt-ai-timer-close { color: #9ca3af; }
      .rt-ai-timer-close:hover { color: #f87171; border-color: rgba(248, 113, 113, 0.55) !important; }
      #rt-ai-timer-mini {
        position: fixed;
        bottom: max(76px, calc(env(safe-area-inset-bottom) + 74px));
        right: 14px;
        z-index: 100004;
        display: none;
        align-items: center;
        gap: 6px;
        background: #181a20;
        color: #F5DF4D;
        border: 1.5px solid rgba(245, 223, 77, 0.75);
        border-radius: 999px;
        padding: 7px 13px;
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 0.95rem;
        font-weight: 800;
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.65);
        cursor: pointer;
        user-select: none;
      }
      #rt-ai-timer-mini.visible { display: inline-flex; }
      #rt-ai-timer-mini.is-paused { opacity: 0.8; border-color: rgba(255, 255, 255, 0.25); color: #e2e8f0; }
      #rt-ai-timer-mini.is-alarm { border-color: #ef4444; background: #7f1d1d; color: #fff; animation: rtAiTimerFlash 0.55s infinite alternate; }
      .rt-ai-history-entry {
        padding-bottom: 8px;
      }
      .rt-ai-history-entry + .rt-ai-history-entry {
        margin-top: 12px;
        padding-top: 12px;
        border-top: 1px dashed rgba(255, 255, 255, 0.16);
      }
      .rt-ai-history-entry:not(.is-latest) {
        opacity: 0.78;
      }
      .rt-ai-history-entry:last-child {
        padding-bottom: 2px;
      }
      .rt-ai-history-q {
        font-size: 0.85rem;
        color: #9fb3c8;
        margin-bottom: 5px;
        word-break: break-word;
      }
      .rt-ai-history-q strong {
        color: #e2e8f0 !important;
        font-size: 1em !important;
        font-weight: 700 !important;
      }
      .rt-ai-chips-row {
        display: grid !important;
        grid-template-columns: repeat(auto-fit, minmax(135px, 1fr)) !important;
        gap: 8px !important;
        margin-top: 12px !important;
        width: 100% !important;
      }
      .rt-ai-chip-btn {
        background: #262a34 !important;
        border: 1px solid rgba(255, 255, 255, 0.13) !important;
        color: #e2e8f0 !important;
        padding: 7px 10px !important;
        border-radius: 10px !important;
        font-size: 0.85rem !important;
        font-family: 'Roboto Condensed', sans-serif !important;
        font-weight: 600 !important;
        cursor: pointer !important;
        width: 100% !important;
        min-height: 36px !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        text-align: center !important;
        line-height: 1.25 !important;
        white-space: normal !important;
        word-break: break-word !important;
        box-sizing: border-box !important;
        transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease, transform 0.1s ease !important;
      }
      .rt-ai-chip-btn:hover {
        background: rgba(245, 223, 77, 0.15) !important;
        border-color: rgba(245, 223, 77, 0.55) !important;
        color: #F5DF4D !important;
      }
      .rt-ai-memory-bar {
        background: #14161c !important;
        border: 1px solid rgba(255, 255, 255, 0.08) !important;
        border-radius: 10px !important;
        padding: 7px 9px !important;
        margin-bottom: 10px !important;
        flex-shrink: 0 !important;
        max-height: 182px !important;
        overflow-y: auto !important;
        -webkit-overflow-scrolling: touch !important;
        overscroll-behavior: contain !important;
        touch-action: pan-y !important;
        box-sizing: border-box !important;
      }
      .rt-ai-context-container {
        font-size: 0.82rem;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .rt-ai-memory-empty {
        font-size: 0.8rem;
        opacity: 0.7;
      }
      .rt-ai-memory-items {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
        gap: 5px;
        width: 100%;
      }
      .rt-ai-param-badge {
        display: inline-flex;
        align-items: center;
        justify-content: space-between;
        background: #20232c;
        border: 1px solid rgba(255, 255, 255, 0.12);
        border-radius: 8px;
        padding: 4px 8px;
        font-size: 0.78rem;
        color: #cbd5e1;
        gap: 4px;
        width: 100%;
        min-width: 0;
        box-sizing: border-box;
        box-shadow: none;
      }
      .rt-ai-param-badge-edit {
        border-color: rgba(245, 223, 77, 0.45);
        color: #f3e58d;
        cursor: pointer;
      }
      .rt-ai-param-badge-edit .rt-ai-badge-text {
        text-decoration: underline dotted;
        text-underline-offset: 2px;
      }
      .rt-ai-badge-text {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        min-width: 0;
      }
      .rt-ai-badge-del {
        background: none;
        border: none;
        color: rgba(255, 255, 255, 0.45);
        cursor: pointer;
        padding: 2px 3px;
        margin: 0;
        font-size: 1.05rem;
        line-height: 1;
        font-weight: bold;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 18px;
        min-height: 22px;
        flex-shrink: 0;
        transition: color 0.15s ease;
      }
      .rt-ai-badge-del:hover {
        color: #f87171;
      }
      .rt-ai-memory-controls {
        display: flex;
        align-items: center;
        gap: 6px;
        width: 100%;
      }
      .rt-ai-memory-controls .rt-ai-bron-pill,
      .rt-ai-memory-controls .rt-ai-norm-pill {
        flex: 1 1 0 !important;
        min-width: 0 !important;
        justify-content: space-between !important;
        box-sizing: border-box !important;
        background: #20232c !important;
        border: 1px solid rgba(255, 255, 255, 0.12) !important;
        border-radius: 8px !important;
        box-shadow: none !important;
        padding: 3px 9px !important;
        min-height: 32px !important;
      }
      .rt-ai-memory-controls .rt-ai-bron-pill.active,
      .rt-ai-memory-controls .rt-ai-norm-pill.active {
        border-color: rgba(245, 223, 77, 0.5) !important;
      }
      .rt-ai-memory-controls .rt-ai-bron-select,
      .rt-ai-memory-controls .rt-ai-norm-select {
        flex: 1 1 0 !important;
        min-width: 0 !important;
        width: 100% !important;
        max-width: none !important;
      }
      .rt-ai-clear-mem-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
        background: rgba(255, 255, 255, 0.07);
        border: 1px solid rgba(255, 255, 255, 0.15);
        border-radius: 8px;
        padding: 5px 10px;
        font-size: 0.8rem;
        font-weight: 600;
        color: #cbd5e1;
        cursor: pointer;
        flex-shrink: 0;
        min-height: 32px;
        box-shadow: none;
        transition: all 0.15s ease;
      }
      .rt-ai-clear-mem-btn:hover {
        background: rgba(245, 223, 77, 0.15);
        color: #F5DF4D;
        border-color: rgba(245, 223, 77, 0.55);
      }
      .rt-ai-input-bar {
        display: flex !important;
        gap: 8px !important;
        align-items: flex-end !important;
        width: 100% !important;
        box-sizing: border-box !important;
        flex-shrink: 0 !important;
        margin: 0 !important;
        padding: 0 !important;
        touch-action: none !important;
      }
      .rt-ai-text-input {
        flex: 1 1 0 !important;
        width: 0 !important;
        min-width: 0 !important;
        min-height: 42px !important;
        max-height: 112px !important;
        padding: 9px 14px !important;
        border-radius: 20px !important;
        border: 1.5px solid rgba(255, 255, 255, 0.16) !important;
        background-color: #20232c !important;
        color: #f3f4f6 !important;
        font-size: 1rem !important;
        line-height: 1.35 !important;
        font-family: 'Roboto Condensed', sans-serif !important;
        text-align: left !important;
        max-width: none !important;
        box-shadow: none !important;
        box-sizing: border-box !important;
        resize: none !important;
        overflow-y: hidden;
        touch-action: pan-y !important;
      }
      .rt-ai-text-input:focus {
        outline: none !important;
        border-color: rgba(245, 223, 77, 0.7) !important;
        background-color: #242833 !important;
        color: #ffffff !important;
      }
      .rt-ai-text-input::placeholder {
        color: #94a3b8 !important;
        font-family: 'Roboto Condensed', sans-serif !important;
      }
      .rt-ai-send-btn {
        background: #F5DF4D !important;
        color: #14161b !important;
        border: none !important;
        border-radius: 50% !important;
        width: 42px !important;
        height: 42px !important;
        padding: 0 !important;
        font-size: 1.05rem !important;
        cursor: pointer !important;
        transition: transform 0.15s, background-color 0.15s !important;
        flex-shrink: 0 !important;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
      }
      .rt-ai-send-btn:hover {
        background-color: #ffd700 !important;
        transform: scale(1.08) !important;
      }
      .rt-ai-link {
        color: #F5DF4D;
        text-decoration: underline;
      }
      .rt-math-box {
        background: rgba(255, 255, 255, 0.04);
        border: 1px solid rgba(245, 223, 77, 0.35);
        border-left: 3px solid #F5DF4D;
        border-radius: 8px;
        padding: 10px 16px;
        margin: 8px 0;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 1.12rem;
        color: #fff;
        font-family: 'Cambria Math', 'Times New Roman', Georgia, serif;
        letter-spacing: 0.3px;
      }
      .rt-math-inline {
        font-family: 'Cambria Math', 'Times New Roman', Georgia, serif;
        font-size: 1.04em;
        white-space: nowrap;
      }
      .rt-math-frac {
        display: inline-flex;
        flex-direction: column;
        align-items: center;
        vertical-align: middle;
        margin: 0 4px;
        line-height: 1.15;
        font-size: 0.94em;
        font-family: 'Cambria Math', 'Times New Roman', Georgia, serif;
      }
      .rt-math-num {
        border-bottom: 1.5px solid #F5DF4D;
        padding: 0 5px 2px 5px;
        color: #fff;
        font-weight: 600;
      }
      .rt-math-den {
        padding: 2px 5px 0 5px;
        color: #fff;
        font-weight: 600;
      }
      .rt-ai-examples-btn {
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.13);
        border-radius: 8px;
        color: #cbd5e1;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
        padding: 4px 10px;
        display: inline-flex;
        align-items: center;
        gap: 5px;
        transition: all 0.2s;
        font-family: 'Roboto Condensed', sans-serif;
      }
      .rt-ai-examples-btn:hover {
        background: rgba(245, 223, 77, 0.15);
        border-color: rgba(245, 223, 77, 0.55);
        color: #F5DF4D;
      }
      .rt-ai-examples-btn.active {
        background: rgba(245, 223, 77, 0.2);
        color: #F5DF4D;
        border-color: rgba(245, 223, 77, 0.65);
      }
      .rt-ai-ex-toolbar {
        position: sticky;
        top: -16px;
        background: #1f222a;
        padding: 10px 0 8px 0;
        margin-top: -6px;
        margin-bottom: 10px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        z-index: 5;
      }
      .rt-ai-ex-search {
        width: 100%;
        box-sizing: border-box;
        padding: 8px 12px;
        border-radius: 8px;
        border: 1px solid rgba(255, 255, 255, 0.14);
        background: #14161c;
        color: #f3f4f6;
        font-size: 0.92rem;
        font-family: 'Roboto Condensed', sans-serif;
        margin-bottom: 8px;
      }
      .rt-ai-ex-search:focus {
        outline: none;
        border-color: #F5DF4D;
      }
      .rt-ai-ex-cats {
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
      }
      .rt-ai-ex-cat-pill {
        background: #2b2b2b;
        border: 1px solid #444;
        color: #ccc;
        border-radius: 14px;
        padding: 3px 9px;
        font-size: 0.78rem;
        cursor: pointer;
        font-family: 'Roboto Condensed', sans-serif;
        transition: all 0.15s;
      }
      .rt-ai-ex-cat-pill:hover {
        border-color: #F5DF4D;
        color: #fff;
      }
      .rt-ai-ex-cat-pill.active {
        background: #F5DF4D;
        border-color: #F5DF4D;
        color: #000;
        font-weight: bold;
      }
      .rt-ai-ex-card {
        background: #262626;
        border: 1px solid #383838;
        border-radius: 8px;
        padding: 9px 11px;
        margin-bottom: 8px;
        transition: border-color 0.15s, background 0.15s;
      }
      .rt-ai-ex-card:hover {
        border-color: rgba(245, 223, 77, 0.6);
        background: #2b2b2b;
      }
      .rt-ai-ex-card-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
        margin-bottom: 4px;
      }
      .rt-ai-ex-badge {
        background: rgba(245, 223, 77, 0.14);
        color: #F5DF4D;
        border: 1px solid rgba(245, 223, 77, 0.3);
        border-radius: 4px;
        padding: 1px 6px;
        font-size: 0.72rem;
        font-weight: bold;
      }
      .rt-ai-ex-question {
        color: #fff;
        font-size: 0.96rem;
        margin: 4px 0;
        cursor: pointer;
      }
      .rt-ai-ex-actions {
        display: flex;
        gap: 6px;
        margin-top: 6px;
      }
      .rt-ai-ex-action-btn {
        background: #333;
        border: 1px solid #555;
        color: #eee;
        border-radius: 5px;
        padding: 3px 8px;
        font-size: 0.78rem;
        cursor: pointer;
        font-family: 'Roboto Condensed', sans-serif;
      }
      .rt-ai-ex-action-btn.primary {
        background: rgba(245, 223, 77, 0.18);
        border-color: rgba(245, 223, 77, 0.5);
        color: #F5DF4D;
        font-weight: bold;
      }
      .rt-ai-ex-action-btn:hover {
        border-color: #F5DF4D;
        color: #fff;
      }
      /* Volledig scherm en geoptimaliseerd voor mobiel */
      @media (max-width: 768px) {
        .rt-ai-modal-overlay {
          padding: 0 !important;
          align-items: stretch !important;
          justify-content: stretch !important;
          background: #1e1e1e !important;
          overscroll-behavior: none !important;
          touch-action: none !important;
          position: fixed !important;
          top: var(--rt-ai-vtop, 0px) !important;
          left: 0 !important;
          right: 0 !important;
          bottom: auto !important;
          width: 100vw !important;
          height: var(--rt-ai-vh, 100vh) !important;
          max-height: var(--rt-ai-vh, 100vh) !important;
        }
        .rt-ai-modal {
          width: 100vw !important;
          max-width: 100vw !important;
          height: 100% !important;
          max-height: 100% !important;
          min-height: 0 !important;
          border-radius: 0 !important;
          border: none !important;
          border-top: 2px solid rgba(245, 223, 77, 0.7) !important;
          padding: 10px 12px !important;
          padding-top: max(8px, env(safe-area-inset-top)) !important;
          padding-bottom: max(8px, env(safe-area-inset-bottom)) !important;
          display: flex !important;
          flex-direction: column !important;
          box-sizing: border-box !important;
          margin: 0 !important;
          background: #181a20 !important;
          overscroll-behavior: none !important;
        }
        .rt-ai-modal-overlay.rt-ai-kb-open .rt-ai-modal {
          padding-top: 6px !important;
          padding-bottom: 6px !important;
        }
        .rt-ai-modal-overlay.rt-ai-kb-open .rt-ai-modal-subtitle {
          display: none !important;
        }
        .rt-ai-modal-overlay.rt-ai-kb-open .rt-ai-modal-header {
          margin-bottom: 4px !important;
          padding-bottom: 3px !important;
        }
        .rt-ai-modal-overlay.rt-ai-kb-open .rt-ai-transcript {
          display: none !important;
        }
        .rt-ai-modal-overlay.rt-ai-kb-open .rt-ai-response-wrap {
          margin-bottom: 6px !important;
        }
        .rt-ai-modal-overlay.rt-ai-kb-open .rt-ai-response-box {
          margin-bottom: 0 !important;
          padding: 8px 10px !important;
        }
        .rt-ai-modal-overlay.rt-ai-kb-open .rt-ai-memory-bar {
          max-height: 64px !important;
          margin-bottom: 5px !important;
          padding: 4px 6px !important;
        }
        .rt-ai-modal-overlay.rt-ai-kb-open .rt-ai-mic-btn {
          width: 44px !important;
          height: 44px !important;
          font-size: 20px !important;
        }
        .rt-ai-modal-header {
          margin-bottom: 4px !important;
          padding-bottom: 4px !important;
          min-height: 0 !important;
          flex-shrink: 0 !important;
          touch-action: none !important;
        }
        .rt-ai-modal-header h3 {
          font-size: 1.05rem !important;
          margin: 0 !important;
          line-height: 1.1 !important;
        }
        .rt-ai-modal-subtitle {
          display: none !important;
        }
        .rt-ai-reset-header-btn {
          display: none !important;
        }
        .rt-ai-info-btn,
        .rt-ai-tts-btn {
          padding: 4px !important;
          font-size: 16px !important;
        }
        .rt-ai-close-btn {
          padding: 0 4px !important;
          font-size: 22px !important;
          line-height: 1 !important;
        }
        .rt-ai-examples-btn {
          background: none !important;
          border: none !important;
          color: #888 !important;
          padding: 4px !important;
          font-size: 16px !important;
          border-radius: 6px !important;
          gap: 0 !important;
        }
        .rt-ai-examples-btn span {
          display: none !important;
        }
        .rt-ai-examples-btn.active {
          background: rgba(245, 223, 77, 0.14) !important;
          color: #F5DF4D !important;
        }
        .rt-ai-transcript {
          font-size: 0.78rem !important;
          color: #94a3b8 !important;
          min-height: 0 !important;
          margin-bottom: 6px !important;
          flex-shrink: 0 !important;
          touch-action: none !important;
        }
        .rt-ai-response-wrap {
          margin-bottom: 8px !important;
        }
        .rt-ai-response-box {
          flex: 1 1 auto !important;
          min-height: 40px !important;
          max-height: none !important;
          overflow-y: auto !important;
          -webkit-overflow-scrolling: touch !important;
          overscroll-behavior: contain !important;
          touch-action: pan-y !important;
          padding: 12px 12px !important;
          font-size: 0.94rem !important;
          line-height: 1.58 !important;
          margin-bottom: 0 !important;
          border-radius: 10px !important;
          background: #1f222a !important;
          border: 1px solid rgba(255, 255, 255, 0.07) !important;
          color: #e5e7eb !important;
        }
        .rt-ai-scroll-fade {
          border-radius: 0 0 9px 9px !important;
        }
        .rt-ai-response-box strong,
        .rt-ai-response-box b {
          color: #f3f4f6 !important;
          font-size: 1em !important;
          font-weight: 700 !important;
        }
        .rt-ai-chips-row {
          grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
          gap: 6px !important;
          margin-top: 10px !important;
        }
        .rt-ai-chip-btn {
          background: #262a34 !important;
          border: 1px solid rgba(255, 255, 255, 0.13) !important;
          color: #e2e8f0 !important;
          padding: 6px 9px !important;
          font-size: 0.8rem !important;
          font-weight: 600 !important;
          min-height: 34px !important;
          border-radius: 10px !important;
        }
        .rt-ai-chip-btn:active {
          background: rgba(245, 223, 77, 0.18) !important;
          border-color: rgba(245, 223, 77, 0.6) !important;
          color: #F5DF4D !important;
        }
        .rt-ai-memory-bar {
          background: #14161c !important;
          border: 1px solid rgba(255, 255, 255, 0.08) !important;
          padding: 6px 7px !important;
          margin-bottom: 6px !important;
          max-height: 168px !important;
          border-radius: 10px !important;
        }
        .rt-ai-context-container {
          gap: 5px !important;
        }
        .rt-ai-memory-items {
          grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
          gap: 5px !important;
        }
        .rt-ai-param-badge {
          background: #20232c !important;
          border: 1px solid rgba(255, 255, 255, 0.12) !important;
          color: #cbd5e1 !important;
          box-shadow: none !important;
          padding: 4px 7px !important;
          font-size: 0.76rem !important;
          border-radius: 8px !important;
          min-height: 30px !important;
          gap: 4px !important;
        }
        .rt-ai-param-badge-edit {
          border-color: rgba(245, 223, 77, 0.45) !important;
          color: #f3e58d !important;
        }
        .rt-ai-badge-del {
          color: rgba(255, 255, 255, 0.45) !important;
          font-size: 1.05rem !important;
          min-width: 20px !important;
          min-height: 24px !important;
          padding: 2px 3px !important;
        }
        .rt-ai-badge-del:active {
          color: #f87171 !important;
        }
        .rt-ai-memory-controls {
          gap: 5px !important;
        }
        .rt-ai-clear-mem-btn {
          background: rgba(255, 255, 255, 0.08) !important;
          border: 1px solid rgba(255, 255, 255, 0.16) !important;
          color: #e2e8f0 !important;
          box-shadow: none !important;
          padding: 4px 10px !important;
          font-size: 0.92rem !important;
          border-radius: 8px !important;
          min-width: 38px !important;
          min-height: 34px !important;
          height: 34px !important;
        }
        .rt-ai-clear-mem-btn:active {
          background: rgba(245, 223, 77, 0.18) !important;
          border-color: rgba(245, 223, 77, 0.6) !important;
          color: #F5DF4D !important;
        }
        .rt-ai-clear-text {
          display: none !important;
        }
        .rt-ai-bron-pill,
        .rt-ai-norm-pill {
          background: #20232c !important;
          border: 1px solid rgba(255, 255, 255, 0.12) !important;
          box-shadow: none !important;
          padding: 2px 8px !important;
          font-size: 0.78rem !important;
          border-radius: 8px !important;
          min-height: 32px !important;
          height: 32px !important;
          margin: 0 !important;
          max-width: none !important;
        }
        .rt-ai-bron-pill i,
        .rt-ai-norm-pill i {
          font-size: 0.74rem !important;
          margin-right: 4px !important;
          flex-shrink: 0 !important;
        }
        .rt-ai-bron-select,
        .rt-ai-norm-select {
          font-size: 0.78rem !important;
          max-width: none !important;
          padding: 0 2px 0 0 !important;
          margin: 0 !important;
          height: 28px !important;
          min-height: 0 !important;
          line-height: 1.2 !important;
        }
        .rt-ai-input-bar {
          gap: 6px !important;
          width: 100% !important;
          touch-action: none !important;
          flex-shrink: 0 !important;
        }
        .rt-ai-mic-btn {
          width: 54px !important;
          height: 54px !important;
          font-size: 24px !important;
          flex-shrink: 0 !important;
        }
        .rt-ai-text-input {
          padding: 8px 12px !important;
          font-size: 0.98rem !important;
          line-height: 1.3 !important;
          min-height: 40px !important;
          max-height: 96px !important;
          flex: 1 1 0 !important;
          width: 0 !important;
          min-width: 0 !important;
          border-radius: 20px !important;
        }
        .rt-ai-send-btn {
          width: 40px !important;
          height: 40px !important;
          padding: 0 !important;
          font-size: 1.05rem !important;
          border-radius: 50% !important;
          flex-shrink: 0 !important;
        }
        .rt-ai-info-panel {
          border-radius: 0 !important;
          border: none !important;
          border-top: 4px solid #F5DF4D !important;
          padding: 14px 14px !important;
          padding-top: max(12px, env(safe-area-inset-top)) !important;
          padding-bottom: max(14px, env(safe-area-inset-bottom)) !important;
        }
      }
      .rt-ai-img-lightbox {
        position: fixed;
        inset: 0;
        z-index: 100005;
        background: rgba(10, 12, 16, 0.96);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: space-between;
        padding: max(10px, env(safe-area-inset-top)) 12px max(12px, env(safe-area-inset-bottom)) 12px;
        box-sizing: border-box;
        user-select: none;
        -webkit-user-select: none;
        touch-action: none;
      }
      .rt-ai-img-lightbox-bar {
        width: 100%;
        max-width: 900px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        color: #fff;
        font-family: 'Roboto Condensed', sans-serif;
      }
      .rt-ai-img-lightbox-title {
        font-size: 0.95rem;
        font-weight: 700;
        color: #F5DF4D;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .rt-ai-img-lightbox-controls {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-shrink: 0;
      }
      .rt-ai-img-zoom-btn {
        background: #2b2f3a;
        color: #fff;
        border: 1px solid rgba(255, 255, 255, 0.25);
        border-radius: 8px;
        padding: 6px 11px;
        font-size: 0.95rem;
        font-weight: 700;
        cursor: pointer;
        font-family: 'Roboto Condensed', sans-serif;
      }
      .rt-ai-img-zoom-btn:active {
        background: #F5DF4D;
        color: #000;
      }
      .rt-ai-img-stage {
        position: relative;
        flex: 1 1 auto;
        width: 100%;
        max-width: 960px;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        margin: 8px 0;
        touch-action: none;
      }
      .rt-ai-img-stage img {
        max-width: 100%;
        max-height: 100%;
        object-fit: contain;
        background: #fff;
        border-radius: 8px;
        padding: 6px;
        box-sizing: border-box;
        transform-origin: center center;
        transition: transform 0.08s ease-out;
        touch-action: none;
        -webkit-user-drag: none;
      }
      .rt-ai-img-loupe {
        position: fixed;
        width: 156px;
        height: 156px;
        border-radius: 50%;
        border: 3px solid #F5DF4D;
        box-shadow: 0 8px 28px rgba(0, 0, 0, 0.75), inset 0 0 0 1px rgba(0, 0, 0, 0.4);
        background-color: #fff;
        background-repeat: no-repeat;
        pointer-events: none;
        display: none;
        z-index: 100010;
      }
      .rt-ai-img-loupe::after {
        content: "";
        position: absolute;
        left: 50%;
        top: 50%;
        width: 8px;
        height: 8px;
        margin: -4px 0 0 -4px;
        border-radius: 50%;
        border: 1.5px solid rgba(255, 60, 60, 0.85);
        box-sizing: border-box;
      }
      .rt-ai-img-lightbox-hint {
        font-size: 0.82rem;
        color: #ccc;
        text-align: center;
        font-family: 'Roboto Condensed', sans-serif;
      }
      /* Strakke donkere scrollbalk op PC (Chrome, Edge, Firefox) */
      @media (min-width: 769px) {
        .rt-ai-response-box,
        .rt-ai-info-body,
        .rt-ai-memory-bar,
        .rt-ai-text-input,
        .rt-ai-examples-list {
          scrollbar-width: thin;
          scrollbar-color: rgba(245, 223, 77, 0.35) transparent;
        }
        .rt-ai-response-box::-webkit-scrollbar,
        .rt-ai-info-body::-webkit-scrollbar,
        .rt-ai-memory-bar::-webkit-scrollbar,
        .rt-ai-text-input::-webkit-scrollbar,
        .rt-ai-examples-list::-webkit-scrollbar {
          width: 7px;
          height: 7px;
        }
        .rt-ai-response-box::-webkit-scrollbar-track,
        .rt-ai-info-body::-webkit-scrollbar-track,
        .rt-ai-memory-bar::-webkit-scrollbar-track,
        .rt-ai-text-input::-webkit-scrollbar-track,
        .rt-ai-examples-list::-webkit-scrollbar-track {
          background: rgba(255, 255, 255, 0.04);
          border-radius: 999px;
        }
        .rt-ai-response-box::-webkit-scrollbar-thumb,
        .rt-ai-info-body::-webkit-scrollbar-thumb,
        .rt-ai-memory-bar::-webkit-scrollbar-thumb,
        .rt-ai-text-input::-webkit-scrollbar-thumb,
        .rt-ai-examples-list::-webkit-scrollbar-thumb {
          background: rgba(245, 223, 77, 0.3);
          border-radius: 999px;
          transition: background 0.15s ease;
        }
        .rt-ai-response-box::-webkit-scrollbar-thumb:hover,
        .rt-ai-info-body::-webkit-scrollbar-thumb:hover,
        .rt-ai-memory-bar::-webkit-scrollbar-thumb:hover,
        .rt-ai-text-input::-webkit-scrollbar-thumb:hover,
        .rt-ai-examples-list::-webkit-scrollbar-thumb:hover {
          background: rgba(245, 223, 77, 0.65);
        }
        .rt-ai-response-box::-webkit-scrollbar-corner,
        .rt-ai-info-body::-webkit-scrollbar-corner,
        .rt-ai-memory-bar::-webkit-scrollbar-corner,
        .rt-ai-text-input::-webkit-scrollbar-corner,
        .rt-ai-examples-list::-webkit-scrollbar-corner {
          background: transparent;
        }
      }
    `;
    document.head.appendChild(style);
  }

  function maakAssistantUI() {
    if (document.getElementById("rt-global-assistant-container")) return;
    injectStyles();

    // Maak Modal HTML
    const overlay = document.createElement("div");
    overlay.id = "rt-global-assistant-container";
    overlay.className = "rt-ai-modal-overlay";
    overlay.innerHTML = `
      <div class="rt-ai-modal">
        <div class="rt-ai-modal-header">
          <div class="rt-ai-modal-title-group">
            <h3><i class="fas fa-robot"></i> R.A.D.I</h3>
            <small class="rt-ai-modal-subtitle">(Radiografie Assistent Deterministische Inferentie)</small>
          </div>
          <div style="display:flex; align-items:center; gap:6px;">
            <button type="button" class="rt-ai-copy-header-btn" id="rt-ai-copy-chat" onclick="window.RtAssistant && window.RtAssistant.kopieerGesprek();" title="Kopieer het gehele gesprek" aria-label="Gesprek kopiëren" style="background:none; border:none; color:#888; font-size:17px; cursor:pointer; padding:5px; display:flex; align-items:center; justify-content:center; transition:color 0.2s;" onmouseover="this.style.color='#F5DF4D'" onmouseout="this.style.color='#888'">
              <i class="fas fa-copy"></i>
            </button>
            <button type="button" class="rt-ai-bug-header-btn" id="rt-ai-report-bug" onclick="window.RtAssistant && window.RtAssistant.meldFoutViaMail();" title="Meld fout via e-mail (vult gesprek automatisch in)" aria-label="Meld fout" style="background:none; border:none; color:#888; font-size:17px; cursor:pointer; padding:5px; display:flex; align-items:center; justify-content:center; transition:color 0.2s;" onmouseover="this.style.color='#ffb74d'" onmouseout="this.style.color='#888'">
              <i class="fas fa-bug"></i>
            </button>
            <button type="button" class="rt-ai-reset-header-btn" id="rt-ai-reset-header" onclick="window.RtAssistant && window.RtAssistant.resetGespreksGeheugen();" title="Opnieuw beginnen (nieuw gesprek)" aria-label="Opnieuw beginnen" style="background:none; border:none; color:#888; font-size:17px; cursor:pointer; padding:5px; display:flex; align-items:center; justify-content:center; transition:color 0.2s;" onmouseover="this.style.color='#F5DF4D'" onmouseout="this.style.color='#888'">
              <i class="fas fa-redo"></i>
            </button>
            <button type="button" class="rt-ai-examples-btn" id="rt-ai-examples-toggle" title="Bekijk alle mogelijke vragen &amp; voorbeelden (zoeken &amp; filteren)" aria-label="Voorbeeldvragen">
              <i class="fas fa-list-ul"></i><span>Voorbeelden</span>
            </button>
            <button type="button" class="rt-ai-info-btn" id="rt-ai-info-toggle" title="Over R.A.D.I. &amp; Disclaimer" aria-label="Informatie" style="background:none; border:none; color:#888; font-size:19px; cursor:pointer; padding:6px; display:flex; align-items:center; justify-content:center; transition:color 0.2s;">
              <i class="fas fa-info-circle"></i>
            </button>
            <button type="button" class="rt-ai-tts-btn" id="rt-ai-tts-toggle" title="Spraakweergave (TTS) aan/uit" style="background:none; border:none; color:#888; font-size:20px; cursor:pointer; padding:6px; display:flex; align-items:center; justify-content:center; transition:color 0.2s;">
              <i class="fas fa-volume-mute"></i>
            </button>
            <button type="button" class="rt-ai-close-btn" id="rt-ai-close" title="Sluiten">&times;</button>
          </div>
        </div>
        <div class="rt-ai-transcript" id="rt-ai-transcript">
          Houd 🎙️ ingedrukt om in te spreken (PTT), of typ je vraag...
        </div>
        <div class="rt-ai-response-wrap">
          <div class="rt-ai-response-box" id="rt-ai-response">
            ${genereerStartSchermHtml()}
          </div>
          <div class="rt-ai-scroll-fade" id="rt-ai-scroll-fade" aria-hidden="true"></div>
          <button type="button" class="rt-ai-scroll-hint" id="rt-ai-scroll-hint" title="Scroll naar beneden" aria-label="Scroll naar beneden">
            <i class="fas fa-chevron-down"></i>
          </button>
        </div>
        <div id="rt-ai-memory-bar" class="rt-ai-memory-bar">
          ${geefGeheugenBadgesHtml()}
        </div>
        <form id="rt-ai-form" class="rt-ai-input-bar" onsubmit="event.preventDefault(); window.RtAssistant.verstuurTekst();">
          <textarea id="rt-ai-input" class="rt-ai-text-input" rows="1" placeholder="Typ je vraag..." autocomplete="off"></textarea>
          <button type="submit" class="rt-ai-send-btn" title="Vraag versturen"><i class="fas fa-paper-plane"></i></button>
          <button type="button" class="rt-ai-mic-btn" id="rt-ai-mic-toggle" title="Houd ingedrukt om in te spreken (Push-to-Talk)">
            <i class="fas fa-microphone"></i>
            <span class="ai-badge">PTT</span>
          </button>
        </form>
        <div id="rt-ai-info-panel" class="rt-ai-info-panel" style="display:none;">
          <div class="rt-ai-info-header">
            <h4><i class="fas fa-info-circle" style="color:#F5DF4D; margin-right:8px;"></i> Over R.A.D.I. &amp; Disclaimer</h4>
            <button type="button" class="rt-ai-info-close" id="rt-ai-info-close" title="Sluiten">&times;</button>
          </div>
          <div class="rt-ai-info-body">
            <p><strong>R.A.D.I.</strong> (<em>Radiografie Assistent Deterministische Inferentie</em>) is een offline rekenassistent voor radiografisch onderzoek en lasonderzoek binnen RT-Tools.</p>
            
            <h5 style="color:#F5DF4D; margin:14px 0 6px 0; font-size:1.02rem;"><i class="fas fa-cogs"></i> Hoe werkt het?</h5>
            <p>Typ je vraag in het invoerveld of houd de microfoonknop 🎙️ ingedrukt om in te spreken (Push-to-Talk). R.A.D.I. herkent technische parameters en voert direct de berekening uit conform de geldende normen en RT-Tools modules:</p>
            <ul style="margin:4px 0 10px 18px; padding:0; line-height:1.55; font-size:0.92rem;">
              <li><strong>Minimale FFD &amp; bundelbreedte:</strong> Kwadratische geometrie, Balteau Ceram en focusberekening.</li>
              <li><strong>Focusverandering &amp; kwadratenwet:</strong> Tijdscorrectie bij afstand- en filmveranderingen.</li>
              <li><strong>Bronkeuze &amp; wanddikte (W<sub>max</sub>):</strong> Conform Tabel 1 en procedure RT21021 / RT21022.</li>
              <li><strong>Draadjes (IQI):</strong> Bepaling volgens EN ISO 19232-1 &amp; ASME Sec. V.</li>
              <li><strong>Opnames &amp; geometrie:</strong> Aantal opnames (DWSI, DWDI, ellips) en afzetting.</li>
              <li><strong>Lasfout acceptatie:</strong> Criteria voor 14 fouttypes volgens EN Level 1, 2, 3 en ASME.</li>
            </ul>

            <h5 style="color:#ffb74d; margin:14px 0 6px 0; font-size:1.02rem;"><i class="fas fa-triangle-exclamation"></i> Eigen risico &amp; Disclaimer</h5>
            <p style="font-size:0.92rem; line-height:1.45;">
              Het gebruik van deze applicatie is geheel op <strong>eigen risico</strong>. Ondanks dat alle formules en tabellen met grote zorgvuldigheid zijn geïmplementeerd en gecontroleerd, kunnen er onverhoopt nog fouten of onvolkomenheden in staan. De radiograaf / lasonderzoeker blijft te allen tijde zelf verantwoordelijk voor de definitieve controle conform de geldende procedures, projecteisen en normen.
            </p>

            <h5 style="color:#F5DF4D; margin:14px 0 6px 0; font-size:1.02rem;"><i class="fas fa-envelope"></i> Fout gevonden of suggesties?</h5>
            <p style="font-size:0.92rem; line-height:1.45;">
              Ontdek je een afwijking, rekenfout of heb je een verbetersuggestie? Dat wordt enorm gewaardeerd! Stuur gerust een e-mail naar:<br>
              <a href="mailto:vincepall@gmail.com?subject=R.A.D.I.%20Feedback" style="display:inline-flex; align-items:center; gap:6px; margin-top:6px; color:#F5DF4D; text-decoration:underline; font-weight:bold; font-size:0.96rem;">
                <i class="fas fa-paper-plane"></i> vincepall@gmail.com
              </a>
            </p>
          </div>
          <button type="button" id="rt-ai-info-ok" class="rt-ai-info-ok-btn">Begrepen</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    assistantModal = overlay;

    toggleInfoPanel = function(force) {
      const panel = document.getElementById("rt-ai-info-panel");
      const infoBtn = document.getElementById("rt-ai-info-toggle");
      if (!panel) return;
      const isVisible = panel.style.display === "flex";
      const willShow = typeof force === "boolean" ? force : !isVisible;
      panel.style.display = willShow ? "flex" : "none";
      if (infoBtn) {
        infoBtn.style.color = willShow ? "#F5DF4D" : "#888";
      }
    };

    const infoToggle = document.getElementById("rt-ai-info-toggle");
    if (infoToggle) {
      infoToggle.addEventListener("click", () => {
        toggleInfoPanel();
      });
    }

    const examplesToggle = document.getElementById("rt-ai-examples-toggle");
    if (examplesToggle) {
      examplesToggle.addEventListener("click", () => {
        toggleInfoPanel(false);
        toggleVoorbeeldVragen();
      });
    }

    const infoClose = document.getElementById("rt-ai-info-close");
    if (infoClose) {
      infoClose.addEventListener("click", () => {
        toggleInfoPanel(false);
      });
    }

    const infoOk = document.getElementById("rt-ai-info-ok");
    if (infoOk) {
      infoOk.addEventListener("click", () => {
        toggleInfoPanel(false);
      });
    }

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && assistantModal && assistantModal.style.display !== "none") {
        const panel = document.getElementById("rt-ai-info-panel");
        if (panel && panel.style.display === "flex") {
          toggleInfoPanel(false);
          e.preventDefault();
          return;
        }
        sluitAssistant();
      }
    });

    document.getElementById("rt-ai-close").addEventListener("click", () => {
      sluitAssistant();
    });

    const ttsToggle = document.getElementById("rt-ai-tts-toggle");
    if (ttsToggle) {
      ttsToggle.addEventListener("click", () => {
        toggleTts();
      });
      updateTtsButtonUi();
    }

    const micToggle = document.getElementById("rt-ai-mic-toggle");
    if (micToggle) {
      micToggle.addEventListener("touchstart", onPushToTalkStart, { passive: false });
      micToggle.addEventListener("touchend", onPushToTalkEnd, { passive: false });
      micToggle.addEventListener("touchcancel", onPushToTalkEnd, { passive: false });
      micToggle.addEventListener("touchmove", (e) => {
        if (e.cancelable) e.preventDefault();
      }, { passive: false });
      micToggle.addEventListener("mousedown", onPushToTalkStart);
      micToggle.addEventListener("mouseup", onPushToTalkEnd);
      micToggle.addEventListener("mouseleave", () => {
        if (isPushing) onPushToTalkEnd();
      });
      micToggle.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        return false;
      });
      micToggle.addEventListener("click", (e) => {
        e.preventDefault();
      });
    }

    window.addEventListener("mouseup", () => {
      if (isPushing) onPushToTalkEnd();
    });
    window.addEventListener("touchend", (e) => {
      if (isPushing && (!e.touches || e.touches.length === 0)) {
        onPushToTalkEnd(e);
      }
    });

    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) sluitAssistant();
    });

    // Voorkom achtergrond scrollen op mobiel bij vegen buiten de response/memory/input box
    overlay.addEventListener("touchmove", (e) => {
      const target = e.target;
      const isInsideScrollable = target && target.closest && (target.closest(".rt-ai-response-box") || target.closest(".rt-ai-memory-bar") || target.closest(".rt-ai-text-input"));
      if (!isInsideScrollable) {
        if (e.cancelable) e.preventDefault();
      }
    }, { passive: false });

    // Subtiele scroll-indicator (fade + pijltje rechtsonder) als er meer tekst onderaan staat
    const respBoxEl = document.getElementById("rt-ai-response");
    const scrollFadeEl = document.getElementById("rt-ai-scroll-fade");
    const scrollHintEl = document.getElementById("rt-ai-scroll-hint");
    if (respBoxEl && scrollFadeEl && scrollHintEl) {
      const updateScrollHint = () => {
        const remaining = respBoxEl.scrollHeight - respBoxEl.scrollTop - respBoxEl.clientHeight;
        const canScrollDown = remaining > 14;
        scrollFadeEl.classList.toggle("visible", canScrollDown);
        scrollHintEl.classList.toggle("visible", canScrollDown);
      };
      respBoxEl.addEventListener("scroll", updateScrollHint, { passive: true });
      scrollHintEl.addEventListener("click", () => {
        const step = Math.max(160, Math.round(respBoxEl.clientHeight * 0.65));
        if (typeof respBoxEl.scrollBy === "function") {
          respBoxEl.scrollBy({ top: step, behavior: "smooth" });
        } else {
          respBoxEl.scrollTop += step;
        }
      });
      if (typeof MutationObserver !== "undefined") {
        const mo = new MutationObserver(() => {
          setTimeout(updateScrollHint, 40);
          setTimeout(updateScrollHint, 180);
        });
        mo.observe(respBoxEl, { childList: true, subtree: true });
      }
      if (typeof ResizeObserver !== "undefined") {
        const ro = new ResizeObserver(updateScrollHint);
        ro.observe(respBoxEl);
      }
      window.addEventListener("resize", updateScrollHint);
      setTimeout(updateScrollHint, 60);
    }

    const txtInp = document.getElementById("rt-ai-input");
    if (txtInp) {
      const autoResizeInput = () => {
        const maxH = (typeof window !== "undefined" && window.innerWidth <= 768) ? 96 : 112;
        txtInp.style.height = "auto";
        const needed = txtInp.scrollHeight + 4;
        txtInp.style.height = `${Math.min(needed, maxH)}px`;
        txtInp.style.overflowY = needed > maxH ? "auto" : "hidden";
      };
      txtInp.addEventListener("input", autoResizeInput);
      txtInp.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          verstuurTekst();
        }
      });
    }

    overlay.addEventListener("focusin", (e) => {
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") && typeof window !== "undefined" && window.innerWidth <= 768) {
        window.scrollTo(0, 0);
        updateMobileViewport();
        setTimeout(updateMobileViewport, 60);
        setTimeout(updateMobileViewport, 180);
        setTimeout(updateMobileViewport, 350);
        setTimeout(updateMobileViewport, 550);
      }
    });
    overlay.addEventListener("focusout", (e) => {
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") && typeof window !== "undefined" && window.innerWidth <= 768) {
        setTimeout(updateMobileViewport, 60);
        setTimeout(updateMobileViewport, 250);
        setTimeout(updateMobileViewport, 450);
      }
    });
  }

