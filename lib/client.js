/**
 * dsh-qa browser half: official Harness Panel/Slot registration plus the
 * existing Workbench iframe. Panel selection belongs to Harness; this module
 * only contributes one sidebar entry and one matching main panel. Harness
 * provides the React runtime; dsh-qa does not bundle it as a production dep.
 */
window.__ModuleLoader__.load({
  id: 'dsh-qa',
  factory: function (require) {
    'use strict';
    var exports = {};
    var inject = ['slots', 'layout'];
    var React = typeof require === 'function' ? require('react') : window.React;

    var VIEW_URL = '/api/dsh-qa/workbench/';
    var ICON = '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="5.8"/><path d="M5.6 8.2 7.4 10l3-3.6"/></svg>';
    var POPOUT_ICON = '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 3.5H3v9h9v-3.5"/><path d="M9 2h5v5"/><path d="M7.5 8.5 14 2"/></svg>';
    var CLOSE_ICON = '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>';

    function createDshQaPanelDefinition(options) {
      var input = options || {};
      var id = input.id || 'dsh-qa';
      var label = input.label || '质量工作台';
      var icon = input.icon || ICON;
      var workbenchUrl = input.workbenchUrl || VIEW_URL;
      return {
        sidebarSlot: { name: 'sidebar.panellist', id: id, label: label, icon: icon },
        mainSlot: { name: 'main', key: id, workbenchUrl: workbenchUrl },
      };
    }

    function registerDshQaPanel(ctx, definition) {
      var sidebar = definition.sidebarSlot;
      var main = definition.mainSlot;
      var disposers = [];
      try {
        disposers.push(ctx.slots.inject('sidebar.panellist', function () {
          return ctx.slots.register({ name: 'sidebar.panellist', id: sidebar.id, label: sidebar.label }, createPanelIcon(sidebar.icon));
        }));
        disposers.push(ctx.slots.inject('main', function () {
          return ctx.slots.register({ name: 'main', key: main.key }, createWorkbenchPanel(main.workbenchUrl, function () {
            ctx.layout.selectPanel(null);
          }));
        }));
      } catch (error) {
        for (var index = disposers.length - 1; index >= 0; index -= 1) {
          if (typeof disposers[index] === 'function') disposers[index]();
        }
        throw error;
      }

      var disposed = false;
      return function () {
        if (disposed) return;
        disposed = true;
        for (var index = disposers.length - 1; index >= 0; index -= 1) {
          if (typeof disposers[index] === 'function') disposers[index]();
        }
      };
    }

    function reportPanelRegistrationError(error) {
      try {
        if (typeof console !== 'undefined' && typeof console.error === 'function') {
          console.error('[dsh-qa] Harness Panel registration failed', error);
        }
      } catch (loggingError) { /* keep the user-facing failure path available */ }
      try {
        if (typeof document === 'undefined' || !document.body || document.getElementById('dsh-qa-panel-error')) return;
        var notice = document.createElement('div');
        notice.id = 'dsh-qa-panel-error';
        notice.setAttribute('role', 'alert');
        notice.style.cssText = 'position:fixed;z-index:2147483647;top:20px;left:50%;transform:translateX(-50%);width:min(440px,calc(100vw - 32px));box-sizing:border-box;padding:16px 18px;border:1px solid #e6a5a5;border-radius:12px;background:#fff7f7;color:#5b1f1f;box-shadow:0 12px 32px rgba(37,18,18,.18);font:14px/1.55 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif';
        var title = document.createElement('strong');
        title.textContent = '质量工作台暂不可用';
        title.style.display = 'block';
        title.style.marginBottom = '5px';
        var message = document.createElement('span');
        message.textContent = 'DSH 面板注册失败。请刷新 DSH 后重试；项目数据不会因此丢失。';
        var refresh = document.createElement('button');
        refresh.type = 'button';
        refresh.textContent = '刷新 DSH';
        refresh.style.cssText = 'display:block;margin-top:12px;padding:7px 12px;border:0;border-radius:7px;background:#8d2f35;color:#fff;font:inherit;cursor:pointer';
        refresh.addEventListener('click', function () { window.location.reload(); });
        notice.append(title, message, refresh);
        document.body.appendChild(notice);
      } catch (noticeError) { /* hosts may not expose a writable document */ }
    }

    function createPanelIcon(icon) {
      return function (props) {
        if (typeof icon === 'function') return icon(props);
        return React.createElement('span', {
          'aria-hidden': 'true',
          'data-dsh-qa-panel-icon': '',
          'data-active': props.active ? 'true' : undefined,
          style: { display: 'inline-flex', width: props.size, height: props.size, alignItems: 'center', justifyContent: 'center' },
          dangerouslySetInnerHTML: { __html: String(icon || '') },
        });
      };
    }

    function createWorkbenchPanel(workbenchUrl, closePanel) {
      return function WorkbenchPanel() {
        var frameRef = React.useRef(null);
        var popoutsRef = React.useRef([]);
        var overlayRef = React.useRef(null);
        var overlayFrameRef = React.useRef(null);
        var overlayKeydownRef = React.useRef(null);

        function dismissOverlay() {
          if (overlayKeydownRef.current) {
            window.removeEventListener('keydown', overlayKeydownRef.current);
            overlayKeydownRef.current = null;
          }
          var overlay = overlayRef.current;
          overlayRef.current = null;
          overlayFrameRef.current = null;
          if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
        }

        function openOverlay() {
          if (overlayRef.current || typeof document === 'undefined' || !document.body) return;
          var overlay = document.createElement('div');
          overlay.setAttribute('data-dsh-qa-popout-overlay', '');
          overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483646;display:flex;flex-direction:column;background:#fff';
          var bar = document.createElement('div');
          bar.style.cssText = 'flex:none;display:flex;justify-content:flex-end;align-items:center;height:42px;padding:0 10px;border-bottom:1px solid #e4e9f2';
          var close = document.createElement('button');
          close.type = 'button';
          close.setAttribute('aria-label', '退出全屏');
          close.textContent = '✕';
          close.style.cssText = 'width:28px;height:28px;border:0;border-radius:7px;background:transparent;cursor:pointer';
          close.addEventListener('click', dismissOverlay);
          var frame = document.createElement('iframe');
          frame.title = '质量工作台';
          frame.src = workbenchUrl;
          frame.setAttribute('sandbox', 'allow-same-origin allow-scripts allow-forms allow-popups allow-downloads');
          frame.style.cssText = 'flex:1 1 auto;min-width:0;min-height:0;width:100%;border:0;display:block';
          bar.append(close);
          overlay.append(bar, frame);
          document.body.appendChild(overlay);
          overlayRef.current = overlay;
          overlayFrameRef.current = frame;
          var onKeydown = function (event) {
            if (event.key !== 'Escape') return;
            if (typeof event.preventDefault === 'function') event.preventDefault();
            if (typeof event.stopPropagation === 'function') event.stopPropagation();
            dismissOverlay();
          };
          overlayKeydownRef.current = onKeydown;
          window.addEventListener('keydown', onKeydown);
        }

        React.useEffect(function () {
          var onMessage = function (event) {
            if (event.origin !== window.location.origin) return;
            var data = event.data;
            if (!data || data.source !== 'dsh-qa' || data.type !== 'close-panel') return;
            if (frameRef.current && event.source === frameRef.current.contentWindow) {
              closePanel();
              return;
            }
            if (overlayFrameRef.current && event.source === overlayFrameRef.current.contentWindow) {
              dismissOverlay();
            }
          };
          window.addEventListener('message', onMessage);
          return function () {
            window.removeEventListener('message', onMessage);
            dismissOverlay();
            var popouts = popoutsRef.current;
            popoutsRef.current = [];
            for (var index = 0; index < popouts.length; index += 1) {
              try {
                if (popouts[index] && !popouts[index].closed) popouts[index].close();
              } catch (error) { /* popup may already be unavailable */ }
            }
          };
        }, []);

        return React.createElement('div', { style: styles.panel }, [
          React.createElement('div', { key: 'bar', style: styles.bar }, [
            React.createElement('span', { key: 'title', style: styles.title }, '质量工作台 · QA Workbench'),
            React.createElement('span', { key: 'actions', style: styles.actions }, [
              React.createElement('button', {
                key: 'popout',
                type: 'button',
                title: '在标签页打开',
                'aria-label': '在标签页打开',
                style: styles.button,
                onClick: function () {
                  try {
                    // Keep the WindowProxy so Panel unmount can close the same-origin popout.
                    // Chromium returns null for window.open(..., 'noopener'), which would
                    // leave the popout alive after the Harness Panel is closed.
                    // The desktop host denies this internal URL and also returns null.
                    var popup = window.open(workbenchUrl, '_blank');
                    if (popup) popoutsRef.current.push(popup);
                    else openOverlay();
                  } catch (error) { /* ignore */ }
                },
                dangerouslySetInnerHTML: { __html: POPOUT_ICON },
              }),
              React.createElement('button', {
                key: 'close',
                type: 'button',
                title: '关闭',
                'aria-label': '关闭',
                style: styles.button,
                onClick: closePanel,
                dangerouslySetInnerHTML: { __html: CLOSE_ICON },
              }),
            ]),
          ]),
          React.createElement('iframe', {
            key: 'frame',
            ref: frameRef,
            title: '质量工作台',
            src: workbenchUrl,
            sandbox: 'allow-same-origin allow-scripts allow-forms allow-popups allow-downloads',
            style: styles.frame,
          }),
        ]);
      };
    }

    function apply(ctx) {
      var dispose;
      try {
        dispose = registerDshQaPanel(ctx, createDshQaPanelDefinition());
        ctx.effect(function () { return dispose; }, 'dsh-qa: official Panel slots');
      } catch (error) {
        if (typeof dispose === 'function') dispose();
        reportPanelRegistrationError(error);
      }
    }

    var styles = {
      panel: { display: 'flex', flexDirection: 'column', width: '100%', minWidth: 0, flex: '1 1 auto', alignSelf: 'stretch', boxSizing: 'border-box', height: '100%', minHeight: 0, background: 'var(--dsw-alias-bg-base, #fff)' },
      bar: { flex: 'none', display: 'flex', alignItems: 'center', gap: 10, height: 42, padding: '0 10px 0 14px', borderBottom: '1px solid var(--dsw-alias-border-l2, #e4e9f2)', background: 'var(--dsw-alias-bg-base, #fff)' },
      title: { flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 13, fontWeight: 600, color: 'var(--dsw-alias-label-primary, #1c2333)' },
      actions: { display: 'flex', gap: 4, alignItems: 'center' },
      button: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28, border: 0, borderRadius: 7, background: 'transparent', color: 'var(--dsw-alias-label-secondary, #5b6478)', cursor: 'pointer' },
      frame: { flex: '1 1 auto', minWidth: 0, minHeight: 0, display: 'block', width: '100%', border: 0, background: '#eef3f9' },
    };

    exports.apply = apply;
    exports.inject = inject;
    exports.createDshQaPanelDefinition = createDshQaPanelDefinition;
    exports.registerDshQaPanel = registerDshQaPanel;
    return exports;
  },
});
