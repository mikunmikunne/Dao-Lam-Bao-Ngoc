import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  stack: string;
  errorId: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '', stack: '', errorId: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const errorId = `ERR-${Date.now().toString(36).toUpperCase()}`;
    return {
      hasError: true,
      message: error?.message || 'Đã xảy ra lỗi ngoài ý muốn.',
      stack: error?.stack || '',
      errorId,
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    const payload = {
      errorId: this.state.errorId,
      message: error?.message || String(error),
      stack: error?.stack || '',
      componentStack: info?.componentStack || '',
      url: typeof window !== 'undefined' ? window.location.href : '',
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
      timestamp: new Date().toISOString(),
    };
    console.error('[ErrorBoundary]', JSON.stringify(payload));
    try {
      const body = JSON.stringify(payload);
      if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        navigator.sendBeacon(
          '/api/client-error',
          new Blob([body], { type: 'application/json' }),
        );
      } else if (typeof fetch === 'function') {
        void fetch('/api/client-error', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body,
          keepalive: true,
        });
      }
    } catch {
      // Ignore logging transport errors
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div id="error-boundary-screen" role="alert" className="min-h-screen flex items-center justify-center p-6 bg-white">
          <div className="max-w-md w-full bg-white rounded-md border border-[#CFECE6] p-6 shadow-lg text-center space-y-4">
            <div className="w-12 h-12 rounded-md bg-[#FFF0F1] text-[#C81E2B] flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="font-display text-2xl font-bold text-[#102A28]">
              Hệ thống tạm gián đoạn
            </h1>
            <p className="text-sm text-[#4E6B68] leading-relaxed">
              Không thể tải dữ liệu hồ sơ lúc này. Vui lòng thử tải lại trang hoặc đăng nhập lại.
            </p>
            {(this.state.message || this.state.errorId) && (
              <details className="text-left rounded-lg border border-[#FFD6D9] bg-[#FFF8F8] p-3 text-xs text-[#7F1D1D]">
                <summary className="cursor-pointer font-semibold">
                  Chi tiết lỗi ({this.state.errorId || 'CLIENT'})
                </summary>
                <p className="mt-2 font-mono break-words">{this.state.message}</p>
                {this.state.stack && (
                  <pre className="mt-2 max-h-32 overflow-auto whitespace-pre-wrap font-mono text-[11px] opacity-80">
                    {this.state.stack}
                  </pre>
                )}
              </details>
            )}
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                id="error-retry-button"
                name="retry-render"
                type="button"
                aria-label="Thử tải lại nội dung ứng dụng"
                onClick={() => this.setState({ hasError: false, message: '', stack: '', errorId: '' })}
                className="px-4 py-2.5 rounded-xl border border-[#CFECE6] bg-white hover:bg-[#F3FCF9] text-[#0F766E] text-sm font-semibold cursor-pointer transition-colors"
              >
                Thử lại
              </button>
              <button
                id="error-reload-page-button"
                name="reload-page"
                type="button"
                aria-label="Tải lại toàn bộ trang"
                onClick={() => window.location.reload()}
                className="px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>Tải lại trang</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
