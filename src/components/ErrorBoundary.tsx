import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Произошла непредвиденная ошибка.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[ErrorBoundary]', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
            background: 'var(--bg)',
            color: 'var(--text)',
          }}
        >
          <div className="card" style={{ maxWidth: 460, textAlign: 'center', padding: '32px 24px' }}>
            <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: 22, margin: '0 0 10px' }}>
              Что-то пошло не так
            </h1>
            <p style={{ margin: '0 0 20px', fontSize: 14.5, color: 'var(--text-muted)', lineHeight: 1.55 }}>
              Ваши записи в безопасности. Попробуйте перезагрузить страницу.
            </p>
            {this.state.message && (
              <p style={{ margin: '0 0 18px', fontSize: 12.5, color: 'var(--text-soft)' }}>
                {this.state.message}
              </p>
            )}
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => window.location.reload()}
            >
              Перезагрузить
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
